import React from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { FolderOpen, Package, FolderArchive, Upload, Image as ImageIcon, Film, HardDrive } from 'lucide-react';
import { db } from '../../../db';

export interface WorkshopAssetsTabProps {
  onOpenResourcePacksModal: () => void;
  onOpenAssetPicker: () => void;
  onImportAsset: () => void;
  onOpenStorageAudit: () => void;
  onOpenBackupModal: () => void;
}

const primaryButtonStyle: React.CSSProperties = {
  background: 'linear-gradient(135deg, #d97706, #b45309)',
  border: 'none',
  color: '#fff',
  borderRadius: '10px',
  padding: '11px 16px',
  fontWeight: 600,
  fontSize: '0.88rem',
  cursor: 'pointer',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '8px',
};

const secondaryButtonStyle: React.CSSProperties = {
  ...primaryButtonStyle,
  background: 'rgba(255, 255, 255, 0.07)',
  border: '1px solid rgba(255, 255, 255, 0.16)',
  color: '#e2e8f0',
};

export const WorkshopAssetsTab: React.FC<WorkshopAssetsTabProps> = ({
  onOpenResourcePacksModal,
  onOpenAssetPicker,
  onImportAsset,
  onOpenStorageAudit,
  onOpenBackupModal,
}) => {
  const assetCounts = useLiveQuery(async () => {
    const [images, videos] = await Promise.all([
      db.assets.where('type').equals('image').count(),
      db.assets.where('type').equals('video').count(),
    ]);
    return { images, videos };
  }, [], null);

  const totalAssets = (assetCounts?.images || 0) + (assetCounts?.videos || 0);

  return (
    <div style={{ maxWidth: '900px', margin: '0 auto', padding: '20px 8px' }}>
      <header style={{ textAlign: 'center', marginBottom: '22px' }}>
        <FolderOpen size={42} className="text-amber-400" style={{ margin: '0 auto 10px', opacity: 0.85 }} />
        <h2 style={{ fontSize: '1.2rem', color: '#fff', margin: '0 0 6px' }}>Banco de Imágenes y Videos</h2>
        <p style={{ fontSize: '0.86rem', color: '#94a3b8', maxWidth: '500px', margin: '0 auto' }}>
          Revisá los recursos guardados en este dispositivo o importá imágenes y videos para reutilizarlos en tus escenas.
        </p>
      </header>

      <section aria-label="Recursos guardados" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px', marginBottom: '18px' }}>
        <div style={assetStatStyle}>
          <ImageIcon size={18} color="#fbbf24" />
          <span style={assetStatNumberStyle}>{assetCounts ? assetCounts.images : '…'}</span>
          <span style={assetStatLabelStyle}>imágenes guardadas</span>
        </div>
        <div style={assetStatStyle}>
          <Film size={18} color="#fbbf24" />
          <span style={assetStatNumberStyle}>{assetCounts ? assetCounts.videos : '…'}</span>
          <span style={assetStatLabelStyle}>videos guardados</span>
        </div>
      </section>

      {totalAssets === 0 && assetCounts && (
        <p role="status" style={{ textAlign: 'center', color: '#cbd5e1', fontSize: '0.82rem', margin: '0 0 18px' }}>
          Todavía no hay imágenes ni videos en la biblioteca.
        </p>
      )}

      <div style={{ display: 'flex', gap: '9px', justifyContent: 'center', flexWrap: 'wrap' }}>
        <button type="button" onClick={onOpenAssetPicker} style={primaryButtonStyle}>
          <FolderOpen size={17} />
          <span>Explorar biblioteca</span>
        </button>
        <button type="button" onClick={onImportAsset} style={secondaryButtonStyle}>
          <Upload size={17} />
          <span>Importar imagen o video</span>
        </button>
      </div>

      <div style={{ display: 'flex', gap: '9px', justifyContent: 'center', flexWrap: 'wrap', marginTop: '13px' }}>
        <button type="button" onClick={onOpenResourcePacksModal} style={secondaryButtonStyle}>
          <Package size={17} className="text-amber-400" />
          <span>Instalar Packs de Recursos (.vppack)</span>
        </button>
        <button type="button" onClick={onOpenBackupModal} style={secondaryButtonStyle}>
          <FolderArchive size={17} className="text-amber-400" />
          <span>Respaldos y restauración</span>
        </button>
        <button type="button" onClick={onOpenStorageAudit} style={secondaryButtonStyle}>
          <HardDrive size={17} className="text-amber-400" />
          <span>Revisar almacenamiento</span>
        </button>
      </div>

      <p style={{ textAlign: 'center', color: '#64748b', fontSize: '0.72rem', marginTop: '18px' }}>
        La biblioteca se guarda en esta instalación. Los recursos de un dispositivo no se comparten automáticamente con otros.
      </p>
    </div>
  );
};

const assetStatStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '8px',
  minHeight: '66px',
  padding: '10px 12px',
  border: '1px solid rgba(148,163,184,0.18)',
  borderRadius: '10px',
  background: 'rgba(15,23,42,0.55)',
};

const assetStatNumberStyle: React.CSSProperties = {
  color: '#f8fafc',
  fontSize: '1.1rem',
  fontWeight: 700,
};

const assetStatLabelStyle: React.CSSProperties = {
  color: '#94a3b8',
  fontSize: '0.74rem',
};
