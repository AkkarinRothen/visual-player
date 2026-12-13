import React, { useState, useEffect } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import {
  HardDrive,
  X,
  Trash2,
  CheckCircle2,
  FileImage,
  FileAudio,
  Film,
  ShieldCheck,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import type { StorageAuditReport } from '../../../types';
import { gameSessionService } from '../../../services/gameSessionService';

export interface StorageAuditModalProps {
  onClose: () => void;
}

const formatStorageBytes = (bytes: number) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

export const StorageAuditModal: React.FC<StorageAuditModalProps> = ({ onClose }) => {
  const [report, setReport] = useState<StorageAuditReport | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isPurging, setIsPurging] = useState(false);
  const [isConfirmingPurge, setIsConfirmingPurge] = useState(false);
  const [selectedOrphanIds, setSelectedOrphanIds] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);

  const selectedAssets = report?.orphanAssets.filter((asset) => selectedOrphanIds.includes(asset.id)) ?? [];
  const selectedBytes = selectedAssets.reduce((total, asset) => total + asset.sizeBytes, 0);

  const loadAudit = async () => {
    try {
      setIsConfirmingPurge(false);
      setSelectedOrphanIds([]);
      setIsLoading(true);
      const res = await gameSessionService.getStorageAudit();
      setReport(res);
    } catch (err: any) {
      console.error('Error al auditar almacenamiento:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadAudit();
  }, []);

  const handlePurge = async () => {
    try {
      setIsPurging(true);
      setIsConfirmingPurge(false);
      setFeedback(null);
      const res = await gameSessionService.purgeOrphans(selectedOrphanIds);
      const skippedCount = selectedOrphanIds.length - res.purgedCount;
      setFeedback(`Se eliminaron ${res.purgedCount} archivos sin referencias, recuperando ${formatStorageBytes(res.reclaimedBytes)}.${skippedCount > 0 ? ` Se conservaron ${skippedCount} que ahora tienen referencias.` : ''}`);
      await loadAudit();
    } catch (err: any) {
      setFeedback(`Error al purgar archivos: ${err.message}`);
    } finally {
      setIsPurging(false);
    }
  };

  return (
    <Dialog.Root open onOpenChange={(open) => { if (!open) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="modal-overlay session-library-overlay">
          <Dialog.Content
            className="session-library-modal"
            style={{ maxWidth: 620 }}
            onPointerDownOutside={() => onClose()}
          >
        <div className="session-library-header">
          <div className="session-library-title">
            <HardDrive size={18} color="#a78bfa" />
            <Dialog.Title>Auditoría de Almacenamiento & Recursos</Dialog.Title>
          </div>
          <button className="btn-icon" onClick={onClose} aria-label="Cerrar">
            <X size={16} />
          </button>
        </div>

        <div style={{ padding: '16px 20px', overflowY: 'auto', maxHeight: '70vh' }}>
          {isLoading ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: 40, gap: 12, color: 'var(--text-muted)' }}>
              <Loader2 size={24} className="animate-spin" />
              <span>Escaneando campañas, sesiones, plantillas, presets y checkpoints...</span>
            </div>
          ) : report ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {/* Resumen Principal */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, 1fr)',
                  gap: 10,
                }}
              >
                <div style={{ padding: '12px', background: 'rgba(255, 255, 255, 0.04)', borderRadius: 6, border: '1px solid var(--border-subtle)' }}>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Espacio Ocupado</div>
                  <div style={{ fontSize: 20, fontWeight: 800, color: '#c4b5fd', marginTop: 4 }}>
                    {report.totalSizeFormatted}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                    {report.totalAssets} archivos totales
                  </div>
                </div>

                <div style={{ padding: '12px', background: 'rgba(16, 185, 129, 0.08)', borderRadius: 6, border: '1px solid rgba(16, 185, 129, 0.2)' }}>
                  <div style={{ fontSize: 11, color: '#34d399', textTransform: 'uppercase' }}>En Uso Activo</div>
                  <div style={{ fontSize: 20, fontWeight: 800, color: '#34d399', marginTop: 4 }}>
                    {report.inUseCount}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                    Campañas, sesiones y packs
                  </div>
                </div>

                <div style={{ padding: '12px', background: report.orphanCount > 0 ? 'rgba(244, 63, 94, 0.08)' : 'rgba(255, 255, 255, 0.04)', borderRadius: 6, border: report.orphanCount > 0 ? '1px solid rgba(244, 63, 94, 0.25)' : '1px solid var(--border-subtle)' }}>
                  <div style={{ fontSize: 11, color: report.orphanCount > 0 ? '#f87171' : 'var(--text-muted)', textTransform: 'uppercase' }}>Recuperable</div>
                  <div style={{ fontSize: 20, fontWeight: 800, color: report.orphanCount > 0 ? '#f87171' : 'var(--text-muted)', marginTop: 4 }}>
                    {report.reclaimableFormatted}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                    {report.orphanCount} archivos huérfanos
                  </div>
                </div>
              </div>

              {feedback && (
                <div style={{ padding: '8px 12px', background: 'rgba(16, 185, 129, 0.15)', border: '1px solid rgba(16, 185, 129, 0.3)', borderRadius: 6, fontSize: 12, color: '#34d399' }}>
                  {feedback}
                </div>
              )}

              {/* Desglose por tipo */}
              <div style={{ padding: '12px 14px', borderRadius: 6, background: 'rgba(255, 255, 255, 0.02)', border: '1px solid var(--border-subtle)', display: 'flex', flexDirection: 'column', gap: 10 }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-main)' }}>
                  Desglose por Tipo de Medio
                </span>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: 'var(--text-muted)' }}>
                    <Film size={16} color="#c084fc" />
                    <span>Videos: <strong>{report.breakdownByType.videos.count}</strong></span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: 'var(--text-muted)' }}>
                    <FileImage size={16} color="#60a5fa" />
                    <span>Imágenes y Retratos: <strong>{report.breakdownByType.images.count}</strong></span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: 'var(--text-muted)' }}>
                    <FileAudio size={16} color="#fbbf24" />
                    <span>Música y Efectos SFX: <strong>{report.breakdownByType.audio.count}</strong></span>
                  </div>
                </div>
              </div>

              {/* Detalle de Referencias y Protección */}
              <div style={{ padding: '12px 14px', borderRadius: 6, background: 'rgba(96, 165, 250, 0.08)', border: '1px solid rgba(96, 165, 250, 0.2)', fontSize: 12, color: '#93c5fd', display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                <ShieldCheck size={18} style={{ flexShrink: 0, marginTop: 2 }} />
                <div>
                  <strong>Protección Integral de Referencias:</strong> El medidor revisa campañas, escenas, personajes, plantillas, presets, sesiones, packs instalados y checkpoints históricos. La depuración solo borra archivos que ya no tienen ningún vínculo guardado.
                </div>
              </div>

      {/* Revisión y confirmación de archivos sin referencias */}
              {report.orphanCount > 0 ? (
                <div style={{ display: 'grid', gap: 9, padding: '12px 14px', background: 'rgba(244, 63, 94, 0.08)', border: '1px solid rgba(244, 63, 94, 0.25)', borderRadius: 6 }}>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 13, color: '#f87171' }}>
                      {report.orphanCount} recurso(s) sin referencias guardadas
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 3 }}>
                      Podrían ser archivos de biblioteca que todavía quieras usar en futuras escenas. Revisá la lista antes de liberar {report.reclaimableFormatted}.
                    </div>
                  </div>
                  <details open>
                    <summary style={{ color: '#fda4af', fontSize: 12, cursor: 'pointer' }}>Ver archivos candidatos</summary>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginTop: 7, fontSize: 11 }}>
                      <span style={{ color: 'var(--text-muted)' }}>{selectedAssets.length} seleccionados · {formatStorageBytes(selectedBytes)}</span>
                      <button type="button" className="btn-secondary" onClick={() => setSelectedOrphanIds(selectedOrphanIds.length === report.orphanAssets.length ? [] : report.orphanAssets.map((asset) => asset.id))} style={{ padding: '4px 8px', fontSize: 10 }}>
                        {selectedOrphanIds.length === report.orphanAssets.length ? 'Quitar selección' : 'Seleccionar todos'}
                      </button>
                    </div>
                    <div style={{ maxHeight: 150, overflowY: 'auto', marginTop: 7, border: '1px solid rgba(244,63,94,0.16)', borderRadius: 5 }}>
                      {report.orphanAssets.map((asset) => (
                        <label key={asset.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: '5px 8px', borderBottom: '1px solid rgba(148,163,184,0.1)', fontSize: 11, cursor: 'pointer' }}>
                          <span style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                            <input type="checkbox" checked={selectedOrphanIds.includes(asset.id)} aria-label={`Seleccionar ${asset.name} para eliminar`} onChange={(event) => setSelectedOrphanIds((current) => event.target.checked ? [...current, asset.id] : current.filter((id) => id !== asset.id))} />
                            <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: '#e2e8f0' }}>{asset.name}</span>
                          </span>
                          <span style={{ flexShrink: 0, color: '#94a3b8' }}>{asset.type === 'video' ? 'Video' : asset.type === 'audio' ? 'Audio' : 'Imagen'} · {formatStorageBytes(asset.sizeBytes)}</span>
                        </label>
                      ))}
                    </div>
                  </details>
                  {isConfirmingPurge ? (
                    <div role="group" aria-label="Confirmar liberación de espacio" style={{ padding: '9px', borderRadius: 6, background: 'rgba(127,29,29,0.25)', border: '1px solid rgba(248,113,113,0.25)' }}>
                      <p style={{ margin: '0 0 9px', color: '#fecaca', fontSize: 11, lineHeight: 1.45 }}>
                        Se eliminarán definitivamente los {selectedAssets.length} recursos seleccionados ({formatStorageBytes(selectedBytes)}). Antes de borrar, se comprobará otra vez que sigan sin referencias. ¿Querés continuar?
                      </p>
                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 7 }}>
                        <button type="button" className="btn-secondary" onClick={() => setIsConfirmingPurge(false)} disabled={isPurging} style={{ fontSize: 11, padding: '6px 10px' }}>Cancelar</button>
                        <button type="button" className="btn-primary" onClick={handlePurge} disabled={isPurging} style={{ background: '#e11d48', borderColor: '#be123c', fontSize: 11, padding: '6px 10px', display: 'flex', alignItems: 'center', gap: 5 }}>
                          {isPurging ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
                          Eliminar {selectedAssets.length} recursos
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                      <button type="button" className="btn-primary" onClick={() => setIsConfirmingPurge(true)} disabled={selectedAssets.length === 0} style={{ background: '#e11d48', borderColor: '#be123c', fontSize: 12, padding: '6px 14px', display: 'flex', alignItems: 'center', gap: 6 }}>
                        <Trash2 size={13} /> Liberar espacio seleccionado
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 14px', background: 'rgba(16, 185, 129, 0.08)', borderRadius: 6, color: '#34d399', fontSize: 12 }}>
                  <CheckCircle2 size={16} />
                  <span>Tu almacenamiento está 100% optimizado. Cero archivos huérfanos detectados.</span>
                </div>
              )}
            </div>
          ) : null}
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 20px', borderTop: '1px solid var(--border-subtle)' }}>
          <button className="btn-secondary" onClick={loadAudit} disabled={isLoading} style={{ fontSize: 12, display: 'flex', alignItems: 'center', gap: 5 }}>
            <RefreshCw size={12} className={isLoading ? 'animate-spin' : ''} />
            Actualizar
          </button>
          <button className="btn-secondary" onClick={onClose} style={{ fontSize: 12, padding: '6px 16px' }}>
            Cerrar
          </button>
        </div>
          </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  );
};
