import type { DisplayState } from '../types';
import { isAssetRef, syncAssetDeduplicator } from './syncAssetDeduplicator';
import type {
  CommandResultPayload,
  DisplayViewportTelemetry,
  DisplayAssetsStatus,
  DisplayAudioStatus,
  VersionedSyncMessage,
} from '../domain/protocol/types';
import {
  reduceDisplayCommand,
  type DisplayCommandSideEffect,
} from '../domain/display/displayCommandReducer';
import {
  StreamConflationBuffer,
  type ConflationMetrics,
  type StreamConflationBufferOptions,
} from '../domain/display/streamConflationBuffer';
import { computeStateChecksum } from './sessionRecovery';

export interface DisplayExecutorCallbacks {
  getCurrentState: () => DisplayState;
  onCommitState: (nextState: DisplayState) => void;
  transportSend: (msg: { type: string; payload: CommandResultPayload }) => void;
  onSideEffect?: (effect: DisplayCommandSideEffect) => void;
  getViewportInfo?: () => DisplayViewportTelemetry;
  getAssetsStatus?: () => DisplayAssetsStatus;
  getAudioStatus?: () => DisplayAudioStatus;
}

export class DisplayCommandExecutor {
  private queue: Promise<void> = Promise.resolve();
  private appliedCommands: Map<string, CommandResultPayload> = new Map();
  private maxCacheSize: number = 200;
  private activeSessionId: string | null = null;
  private activeConnectionEpoch: number = 1;
  private currentRevision: number = 1;
  private conflationBuffer: StreamConflationBuffer;

  constructor(maxCacheSize: number = 200, bufferOptions?: StreamConflationBufferOptions) {
    this.maxCacheSize = maxCacheSize;
    this.conflationBuffer = new StreamConflationBuffer(bufferOptions);
  }

  public setSessionContext(sessionId: string | null, connectionEpoch: number = 1): void {
    if (this.activeSessionId !== sessionId) {
      // New session invalidates cached commands from previous session
      this.appliedCommands.clear();
      this.activeSessionId = sessionId;
      this.conflationBuffer.resetSession();
    }
    this.activeConnectionEpoch = connectionEpoch;
  }

  public reset(): void {
    this.appliedCommands.clear();
    this.activeSessionId = null;
    this.activeConnectionEpoch = 1;
    this.currentRevision = 1;
    this.queue = Promise.resolve();
    this.conflationBuffer.resetSession();
  }

  public getConflationMetrics(): Readonly<ConflationMetrics> {
    return this.conflationBuffer.getMetrics();
  }

  public flushConflationSync(): void {
    this.conflationBuffer.flushSync();
  }

  /**
   * Enqueue a command message into the strict FIFO execution queue.
   * Ensures that asynchronous SHA-256 calculation and state commits run strictly one-by-one.
   */
  public enqueueCommand(
    msg: VersionedSyncMessage,
    callbacks: DisplayExecutorCallbacks
  ): Promise<CommandResultPayload | null> {
    // Fast-path for ephemeral / continuous streaming (e.g. live token drag or slider updates)
    // Coalesces packets and drops stale bursts via StreamConflationBuffer, bypassing the heavy SHA-256 queue.
    if (
      msg.tier === 'continuous' ||
      msg.type === 'STREAM_CHARACTER_TRANSFORM' ||
      msg.type === 'STREAM_CONTROL_VALUE'
    ) {
      if (
        msg.sessionId &&
        this.activeSessionId &&
        msg.sessionId !== this.activeSessionId
      ) {
        return Promise.resolve(null);
      }
      this.conflationBuffer.ingest(msg, callbacks);
      return Promise.resolve(null);
    }

    // Critical / sequential command: immediately cancel and purge any pending continuous frames
    // so that authoritative state mutations take immediate effect without residual drag overwrites.
    this.conflationBuffer.cancelPending();

    return new Promise((resolve) => {
      this.queue = this.queue.then(async () => {
        try {
          const result = await this.executeSingleCommand(msg, callbacks);
          resolve(result);
        } catch (err) {
          console.error('[DisplayCommandExecutor] Unexpected execution failure:', err);
          resolve(null);
        }
      });
    });
  }

  private async executeSingleCommand(
    msg: VersionedSyncMessage,
    callbacks: DisplayExecutorCallbacks
  ): Promise<CommandResultPayload | null> {
    const commandId = msg.commandId;

    // 1. Idempotency Check: if already processed, re-send cached receipt without re-executing
    if (commandId && this.appliedCommands.has(commandId)) {
      const cached = this.appliedCommands.get(commandId)!;
      callbacks.transportSend({
        type: 'COMMAND_RESULT',
        payload: { ...cached },
      });
      return cached;
    }

    // 2. Validate Session Context and Epoch Authority
    if (
      msg.sessionId &&
      this.activeSessionId &&
      msg.sessionId !== this.activeSessionId
    ) {
      const rejection: CommandResultPayload = {
        commandId: commandId || 'unknown',
        status: 'rejected',
        revision: this.currentRevision,
        checksum: '',
        appliedAt: Date.now(),
        sessionId: this.activeSessionId,
        connectionEpoch: this.activeConnectionEpoch,
        errorCode: 'SESSION_MISMATCH',
        errorMessage: `El comando pertenece a la sesión "${msg.sessionId}", pero la Mesa está en "${this.activeSessionId}"`,
      };

      if (commandId) {
        callbacks.transportSend({ type: 'COMMAND_RESULT', payload: rejection });
      }
      return rejection;
    }

    if (
      msg.connectionEpoch !== undefined &&
      this.activeConnectionEpoch !== undefined &&
      msg.connectionEpoch < this.activeConnectionEpoch
    ) {
      const rejection: CommandResultPayload = {
        commandId: commandId || 'unknown',
        status: 'rejected',
        revision: this.currentRevision,
        checksum: '',
        appliedAt: Date.now(),
        sessionId: this.activeSessionId || undefined,
        connectionEpoch: this.activeConnectionEpoch,
        errorCode: 'STALE_EPOCH',
        errorMessage: `El epoch del comando (${msg.connectionEpoch}) es anterior al epoch actual (${this.activeConnectionEpoch})`,
      };

      if (commandId) {
        callbacks.transportSend({ type: 'COMMAND_RESULT', payload: rejection });
      }
      return rejection;
    } else if (
      msg.connectionEpoch !== undefined &&
      (this.activeConnectionEpoch === undefined || msg.connectionEpoch > this.activeConnectionEpoch)
    ) {
      // Advance epoch authority to latest epoch (e.g. from resync)
      this.activeConnectionEpoch = msg.connectionEpoch;
    }

    // 3. Hydrate deduplicated asset refs (FULL_STATE) & Pure Reducer evaluation
    const currentState = callbacks.getCurrentState();
    let effectiveMsg = msg;
    if (msg.type === 'FULL_STATE' && msg.payload && typeof msg.payload === 'object') {
      const rawPayload = msg.payload as DisplayState;
      const { state: hydratedPayload, missingRefs } = syncAssetDeduplicator.hydrateDisplayState(
        rawPayload
      );
      if (missingRefs.length > 0) {
        callbacks.transportSend({
          type: 'REQUEST_FULL_STATE',
          payload: { resetAssetCache: true },
        } as unknown as Parameters<typeof callbacks.transportSend>[0]);

        // Never flash black or commit raw __VP_ASSET_REF__: tokens on cache miss; keep previous valid URLs until resync arrives
        const safeBackgroundUrl =
          isAssetRef(rawPayload.backgroundUrl) && (!hydratedPayload.backgroundUrl || isAssetRef(hydratedPayload.backgroundUrl))
            ? isAssetRef(currentState.backgroundUrl)
              ? ''
              : currentState.backgroundUrl
            : hydratedPayload.backgroundUrl;

        const safeCharacters = Array.isArray(hydratedPayload.characters)
          ? hydratedPayload.characters.map((ch, idx) => {
              const rawChar = Array.isArray(rawPayload.characters) ? rawPayload.characters[idx] : undefined;
              const wasMissingRef =
                isAssetRef(rawChar?.avatarUrl) && (!ch.avatarUrl || isAssetRef(ch.avatarUrl));
              if (!wasMissingRef) return ch;
              const prev = currentState.characters?.find((c) => c.id === ch.id);
              return {
                ...ch,
                avatarUrl: prev && !isAssetRef(prev.avatarUrl) ? prev.avatarUrl : '',
              };
            })
          : hydratedPayload.characters;

        const safeProps = Array.isArray(hydratedPayload.props)
          ? hydratedPayload.props.map((p, idx) => {
              const rawProp = Array.isArray(rawPayload.props) ? rawPayload.props[idx] : undefined;
              const wasMissingRef =
                isAssetRef(rawProp?.assetUrl) && (!p.assetUrl || isAssetRef(p.assetUrl));
              if (!wasMissingRef) return p;
              const prev = currentState.props?.find((old) => old.id === p.id);
              return {
                ...p,
                assetUrl: prev && !isAssetRef(prev.assetUrl) ? prev.assetUrl : '',
              };
            })
          : hydratedPayload.props;

        effectiveMsg = {
          ...msg,
          payload: {
            ...hydratedPayload,
            backgroundUrl: safeBackgroundUrl,
            characters: safeCharacters,
            props: safeProps,
          },
        };
      } else {
        effectiveMsg = { ...msg, payload: hydratedPayload };
      }
    }

    const reduction = reduceDisplayCommand(currentState, effectiveMsg);

    if (!reduction.success) {
      const rejection: CommandResultPayload = {
        commandId: commandId || 'unknown',
        status: 'rejected',
        revision: this.currentRevision,
        checksum: '',
        appliedAt: Date.now(),
        sessionId: this.activeSessionId || undefined,
        connectionEpoch: this.activeConnectionEpoch,
        errorCode: reduction.errorCode,
        errorMessage: reduction.errorMessage,
      };

      if (commandId) {
        callbacks.transportSend({ type: 'COMMAND_RESULT', payload: rejection });
      }
      return rejection;
    }

    // 4. Commit State
    callbacks.onCommitState(reduction.nextState);

    // 5. Compute Authentic Canonical Web Crypto SHA-256 on the committed nextState
    const canonicalChecksum = await computeStateChecksum(reduction.nextState);

    // 6. Monotonic revision advancement
    const revision =
      msg.sessionRevision && msg.sessionRevision > this.currentRevision
        ? msg.sessionRevision
        : ++this.currentRevision;
    this.currentRevision = revision;

    const viewport = callbacks.getViewportInfo?.();
    const assetsStatus = callbacks.getAssetsStatus?.();
    const audioStatus = callbacks.getAudioStatus?.();

    const appliedPayload: CommandResultPayload = {
      commandId: commandId || 'unknown',
      status: 'applied',
      revision,
      checksum: canonicalChecksum,
      appliedAt: Date.now(),
      sessionId: this.activeSessionId || undefined,
      connectionEpoch: this.activeConnectionEpoch,
      viewport,
      assetsStatus,
      audioStatus,
    };

    // Cache result for idempotency
    if (commandId) {
      this.appliedCommands.set(commandId, appliedPayload);
      if (this.appliedCommands.size > this.maxCacheSize) {
        const firstKey = this.appliedCommands.keys().next().value;
        if (firstKey) this.appliedCommands.delete(firstKey);
      }

      // Dispatch COMMAND_RESULT confirmation to Master
      callbacks.transportSend({
        type: 'COMMAND_RESULT',
        payload: appliedPayload,
      });
    }

    // 7. Execute side-effects safely after commit
    if (reduction.sideEffects && reduction.sideEffects.length > 0 && callbacks.onSideEffect) {
      const isResync = !!(msg as any).isResync;
      reduction.sideEffects.forEach((eff) => {
        try {
          if (isResync && (eff.type === 'play_synth' || eff.type === 'storm_lightning')) {
            return; // Skip explosive audio/effects during resynchronization
          }
          callbacks.onSideEffect!(eff);
        } catch (effErr) {
          console.error('[DisplayCommandExecutor] Side effect error:', effErr);
        }
      });
    }

    return appliedPayload;
  }

  public getCurrentRevision(): number {
    return this.currentRevision;
  }

  public getLastChecksum(): string {
    const last = Array.from(this.appliedCommands.values()).pop();
    return last?.checksum || '';
  }
}

export const displayCommandExecutor = new DisplayCommandExecutor();
