import Dexie, { type Table } from 'dexie';
import type {
  Campaign,
  Character,
  Scene,
  SessionCheckpoint,
  SavedEncounter,
  GameSession,
  GameSessionTemplate,
  SceneCompositionPreset,
  InstalledResourcePack,
} from '../types';
import type { FullRecoverySnapshot } from '../services/sessionRecovery';
import type { StoredAsset } from './assetDb';
import { rowPatchesMiddleware, type RowPatch } from './rowPatches';

export type { StoredAsset } from './assetDb';

export interface AppSetting {
  key: string;
  value: string;
}

export interface SceneEditorDraft {
  id: string;
  campaignId: string;
  sceneId: string;
  updatedAt: number;
  form: unknown;
}

export class VisualPlayerDB extends Dexie {
  campaigns!: Table<Campaign, string>;
  characters!: Table<Character, string>;
  scenes!: Table<Scene, string>;
  assets!: Table<StoredAsset, string>;
  settings!: Table<AppSetting, string>;
  checkpoints!: Table<SessionCheckpoint, string>;
  encounters!: Table<SavedEncounter, string>;
  recoverySnapshots!: Table<FullRecoverySnapshot, string>;
  sessions!: Table<GameSession, string>;
  sessionTemplates!: Table<GameSessionTemplate, string>;
  scenePresets!: Table<SceneCompositionPreset, string>;
  resourcePacks!: Table<InstalledResourcePack, string>;
  sceneEditorDrafts!: Table<SceneEditorDraft, string>;
  rowPatches!: Table<RowPatch, string>;

  constructor() {
    super('VisualPlayerDB');
    // v5 — esquema original
    this.version(5).stores({
      campaigns: 'id, title, createdAt, updatedAt',
      characters: 'id, name, roleOrTitle',
      scenes: 'id, name',
      assets: 'id, name, type, createdAt',
      settings: 'key',
      checkpoints: 'id, campaignId, type, createdAt',
      encounters: 'id, campaignId, name, difficulty',
      recoverySnapshots: 'id, roomId, sessionRevision, savedAt, exitType',
    });
    // v6 — añade Biblioteca de Preparaciones y Sesiones
    this.version(6).stores({
      campaigns: 'id, title, createdAt, updatedAt',
      characters: 'id, name, roleOrTitle',
      scenes: 'id, name',
      assets: 'id, name, type, createdAt',
      settings: 'key',
      checkpoints: 'id, campaignId, type, createdAt',
      encounters: 'id, campaignId, name, difficulty',
      recoverySnapshots: 'id, roomId, sessionRevision, savedAt, exitType',
      sessions: 'id, campaignId, status, createdAt, updatedAt',
      sessionTemplates: 'id, campaignId, createdAt',
    });
    // v7 — añade índices para papelera (isDeleted), checkpoints vinculados por sessionId y originUrl de assets
    this.version(7).stores({
      campaigns: 'id, title, createdAt, updatedAt',
      characters: 'id, name, roleOrTitle',
      scenes: 'id, name',
      assets: 'id, name, type, createdAt, originUrl',
      settings: 'key',
      checkpoints: 'id, campaignId, sessionId, type, createdAt',
      encounters: 'id, campaignId, name, difficulty',
      recoverySnapshots: 'id, roomId, sessionRevision, savedAt, exitType',
      sessions: 'id, campaignId, status, isDeleted, createdAt, updatedAt',
      sessionTemplates: 'id, campaignId, isDeleted, createdAt',
    });
    // v8 — añade tabla para Presets de Escena Completa (composiciones reutilizables)
    this.version(8).stores({
      campaigns: 'id, title, createdAt, updatedAt',
      characters: 'id, name, roleOrTitle',
      scenes: 'id, name',
      assets: 'id, name, type, createdAt, originUrl',
      settings: 'key',
      checkpoints: 'id, campaignId, sessionId, type, createdAt',
      encounters: 'id, campaignId, name, difficulty',
      recoverySnapshots: 'id, roomId, sessionRevision, savedAt, exitType',
      sessions: 'id, campaignId, status, isDeleted, createdAt, updatedAt',
      sessionTemplates: 'id, campaignId, isDeleted, createdAt',
      scenePresets: 'id, campaignId, sceneId, isDeleted, createdAt, updatedAt',
    });
    // v9 — añade tabla para Packs de Recursos Instalables (.vppack) y campos packId a assets
    this.version(9).stores({
      campaigns: 'id, title, createdAt, updatedAt',
      characters: 'id, name, roleOrTitle',
      scenes: 'id, name',
      assets: 'id, name, type, createdAt, originUrl, packId',
      settings: 'key',
      checkpoints: 'id, campaignId, sessionId, type, createdAt',
      encounters: 'id, campaignId, name, difficulty',
      recoverySnapshots: 'id, roomId, sessionRevision, savedAt, exitType',
      sessions: 'id, campaignId, status, isDeleted, createdAt, updatedAt',
      sessionTemplates: 'id, campaignId, isDeleted, createdAt',
      scenePresets: 'id, campaignId, sceneId, isDeleted, createdAt, updatedAt',
      resourcePacks: 'id, name, category, author, installedAt',
    });
    // v10 — añade índice sha256 a assets para deduplicación O(log N) sin full table scans
    this.version(10).stores({
      campaigns: 'id, title, createdAt, updatedAt',
      characters: 'id, name, roleOrTitle',
      scenes: 'id, name',
      assets: 'id, name, type, createdAt, originUrl, packId, sha256',
      settings: 'key',
      checkpoints: 'id, campaignId, sessionId, type, createdAt',
      encounters: 'id, campaignId, name, difficulty',
      recoverySnapshots: 'id, roomId, sessionRevision, savedAt, exitType',
      sessions: 'id, campaignId, status, isDeleted, createdAt, updatedAt',
      sessionTemplates: 'id, campaignId, isDeleted, createdAt',
      scenePresets: 'id, campaignId, sceneId, isDeleted, createdAt, updatedAt',
      resourcePacks: 'id, name, category, author, installedAt',
    });
    // v11 — borradores recuperables del Estudio de Escena (incluye imágenes grandes)
    this.version(11).stores({
      sceneEditorDrafts: 'id, campaignId, sceneId, updatedAt',
    });
    // v12 — cambios sueltos de campañas y sesiones, para no reescribir todas sus imágenes
    this.version(12).stores({
      rowPatches: 'id',
    });
    this.use(rowPatchesMiddleware);
  }
}

export const db = new VisualPlayerDB();

// ─── Re-exportaciones Modulares de la Capa de Datos ──────────────────────────

export * from './dbUtils';
export * from './campaignDb';
export * from './checkpointDb';
export * from './assetDb';
export * from './sessionDb';
export { BUILTIN_SFX } from '../domain/audio/builtinSfx';

