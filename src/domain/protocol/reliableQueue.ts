import type { VersionedSyncMessage, AckPayload } from './types';

export interface PendingAckItem {
  message: VersionedSyncMessage;
  attempt: number;
  maxAttempts: number;
  timer: number | null;
  resolve: (value: boolean) => void;
}

export class ReliableDeliveryQueue {
  private pending: Map<string, PendingAckItem> = new Map();
  private sendRaw: (msg: VersionedSyncMessage) => void;
  private readonly smallRetryDelays: number[] = [300, 600, 1200];
  private readonly largeRetryDelays: number[] = [2500, 4500, 7000];
  private readonly largePayloadThresholdBytes = 32 * 1024;

  constructor(sendRaw: (msg: VersionedSyncMessage) => void) {
    this.sendRaw = sendRaw;
  }

  private getRetryDelaysForMessage(message: VersionedSyncMessage): number[] {
    try {
      const approxSize = JSON.stringify(message.payload ?? '').length;
      if (approxSize >= this.largePayloadThresholdBytes) {
        return this.largeRetryDelays;
      }
    } catch {
      // Fallback to small retry delays
    }
    return this.smallRetryDelays;
  }

  /**
   * Enqueues a critical message and waits for ACK with size-adaptive retry backoff.
   * For FULL_STATE, supersedes any older in-flight FULL_STATE so stale maps never overwrite newer ones.
   */
  public sendWithAck(
    message: VersionedSyncMessage,
    maxAttempts: number = 3
  ): Promise<boolean> {
    if (message.type === 'FULL_STATE') {
      for (const [id, existing] of this.pending.entries()) {
        if (existing.message.type === 'FULL_STATE') {
          if (existing.timer !== null) {
            clearTimeout(existing.timer);
          }
          this.pending.delete(id);
          existing.resolve(false);
        }
      }
    }

    return new Promise((resolve) => {
      // Send initial transmission
      this.sendRaw(message);

      const item: PendingAckItem = {
        message,
        attempt: 1,
        maxAttempts,
        timer: null,
        resolve,
      };

      this.scheduleRetry(item, this.getRetryDelaysForMessage(message));
      this.pending.set(message.messageId, item);
    });
  }

  private scheduleRetry(item: PendingAckItem, retryDelays: number[]): void {
    if (item.attempt >= item.maxAttempts) {
      return;
    }

    const delay =
      retryDelays[item.attempt - 1] ||
      retryDelays[retryDelays.length - 1];

    item.timer = window.setTimeout(() => {
      if (!this.pending.has(item.message.messageId)) {
        return; // Already ACKed or superseded
      }

      item.attempt++;
      this.sendRaw(item.message);
      this.scheduleRetry(item, retryDelays);

      if (item.attempt >= item.maxAttempts) {
        // If max attempts reached, settle as unresolved
        window.setTimeout(() => {
          if (this.pending.has(item.message.messageId)) {
            this.pending.delete(item.message.messageId);
            item.resolve(false);
          }
        }, delay);
      }
    }, delay);
  }

  /**
   * Processes incoming ACK_MESSAGE. Returns true if it matched a pending item.
   */
  public handleAck(payload: AckPayload): boolean {
    const item = this.pending.get(payload.ackMessageId);
    if (!item) return false;

    if (item.timer !== null) {
      clearTimeout(item.timer);
    }
    this.pending.delete(payload.ackMessageId);
    item.resolve(true);
    return true;
  }

  public clear(): void {
    this.pending.forEach((item) => {
      if (item.timer !== null) {
        clearTimeout(item.timer);
      }
      item.resolve(false);
    });
    this.pending.clear();
  }

  public getPendingCount(): number {
    return this.pending.size;
  }
}
