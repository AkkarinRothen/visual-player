import { lazyWindow } from './lazyWindow';

/**
 * Large windows, downloaded when they are opened. Import them from here and not from
 * their own file: a direct import puts them back into the first download.
 */
export const AssetPickerModal = lazyWindow(() => import('./AssetPickerModal').then((m) => m.AssetPickerModal));
export const ResourcePacksModal = lazyWindow(() => import('../master/modals/ResourcePacksModal').then((m) => m.ResourcePacksModal));
export const SceneEditModal = lazyWindow(() => import('../master/modals/SceneEditModal').then((m) => m.SceneEditModal));
export const CharacterEditModal = lazyWindow(() => import('../master/modals/CharacterEditModal').then((m) => m.CharacterEditModal));
export const ScenePreviewModal = lazyWindow(() => import('../master/modals/ScenePreviewModal').then((m) => m.ScenePreviewModal));
export const BackupManagerModal = lazyWindow(() => import('../master/modals/BackupManagerModal').then((m) => m.BackupManagerModal));
export const StorageAuditModal = lazyWindow(() => import('../master/modals/StorageAuditModal').then((m) => m.StorageAuditModal));
export const TransferSceneModal = lazyWindow(() => import('../master/workshop/TransferSceneModal').then((m) => m.TransferSceneModal));
export const SceneCanvasComposer = lazyWindow(() => import('../master/composer/SceneCanvasComposer').then((m) => m.SceneCanvasComposer));
export const ComposerDialogueQuickModal = lazyWindow(() =>
  import('../master/composer/ComposerDialogueQuickModal').then((m) => m.ComposerDialogueQuickModal),
);

/** Views of the Control that are not on screen when it starts. */
export const CombatTab = lazyWindow(() => import('../master/CombatTab').then((m) => m.CombatTab));
export const MomentsTab = lazyWindow(() => import('../master/MomentsTab').then((m) => m.MomentsTab));
export const LiveQuickSessionView = lazyWindow(() => import('../master/LiveQuickSessionView').then((m) => m.LiveQuickSessionView));
export const SessionClassicConsoleView = lazyWindow(() =>
  import('../master/sessionPanel/SessionClassicConsoleView').then((m) => m.SessionClassicConsoleView),
);
export const CharacterDirectorOverlay = lazyWindow(() =>
  import('../master/CharacterDirectorOverlay').then((m) => m.CharacterDirectorOverlay),
);
export const MobileToolsDrawer = lazyWindow(() => import('../master/navigation/MobileToolsDrawer').then((m) => m.MobileToolsDrawer));
