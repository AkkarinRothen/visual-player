import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, Package, Sparkles, Play, Eye } from 'lucide-react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { formatVideoDuration } from '../../../utils/videoOptimizer';
import type { AssetPickerLibraryTabProps } from './assetPickerTypes';

export const AssetPickerLibraryTab: React.FC<AssetPickerLibraryTabProps> = ({
  mode,
  storedAssets,
  browseOnly = false,
  selectedAssetId,
  resolvingImageMetadataId,
  searchQuery,
  setSearchQuery,
  filterType,
  setFilterType,
  selectedPackFilter,
  setSelectedPackFilter,
  qualitySort,
  setQualitySort,
  originalsOnly,
  setOriginalsOnly,
  visibleCount,
  setVisibleCount,
  onSelectFromLibrary,
  onPreviewFromLibrary,
  onRequestHigherQuality,
  onOpenResourcePacksModal,
}) => {
  // Identificar colecciones y packs disponibles entre los recursos guardados
  const availablePacks = useMemo(() => {
    const map = new Map<string, string>();
    storedAssets.forEach((a) => {
      if (a.packId && a.packName) {
        map.set(a.packId, a.packName);
      }
    });
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [storedAssets]);

  // Filtrar assets de la biblioteca con búsqueda segura y coincidencia flexible (nombre, pack, tags)
  const filteredAssets = useMemo(() => {
    const q = (searchQuery || '').trim().toLowerCase();
    return storedAssets.filter((a) => {
      const safeName = (a.name || '').toLowerCase();
      const safePack = (a.packName || '').toLowerCase();
      const matchesSearch =
        !q ||
        safeName.includes(q) ||
        safePack.includes(q) ||
        (Array.isArray(a.tags) && a.tags.some((t) => (t || '').toLowerCase().includes(q)));

      if (!matchesSearch) return false;
      if (originalsOnly && !a.hasOriginal) return false;
      if (filterType === 'image') return a.type === 'image' || !a.type;
      if (filterType === 'video') return a.type === 'video';
      if (selectedPackFilter !== 'all') {
        if (selectedPackFilter === 'none') return !a.packId;
        return a.packId === selectedPackFilter;
      }
      return true;
    });
  }, [storedAssets, searchQuery, filterType, selectedPackFilter, originalsOnly]);

  const sortedAssets = useMemo(() => {
    const getResolution = (asset: (typeof storedAssets)[number]) => {
      const dimensions = asset.hasOriginal
        ? asset.sourceDimensions || asset.dimensions
        : asset.dimensions || asset.sourceDimensions;
      return Math.max(dimensions?.width || 0, dimensions?.height || 0);
    };
    return [...filteredAssets].sort((a, b) => {
      if (qualitySort === 'originals' && a.hasOriginal !== b.hasOriginal) {
        return a.hasOriginal ? -1 : 1;
      }
      if (qualitySort !== 'recent') {
        const resolutionDifference = getResolution(b) - getResolution(a);
        if (resolutionDifference !== 0) return resolutionDifference;
      }
      return (b.createdAt || 0) - (a.createdAt || 0);
    });
  }, [filteredAssets, qualitySort, storedAssets]);

  const visibleAssets = sortedAssets.slice(0, visibleCount);
  const selectedAsset = storedAssets.find((asset) => asset.id === selectedAssetId) || null;
  const getLowResolutionThreshold = (asset: (typeof storedAssets)[number]) =>
    mode === 'background' || (mode === 'all' && asset.category === 'background') ? 1200 : 700;
  const getAssetDimensions = (asset: (typeof storedAssets)[number]) => asset.hasOriginal
    ? asset.sourceDimensions || asset.dimensions
    : asset.dimensions || asset.sourceDimensions;
  const needsHigherResolution = (asset: (typeof storedAssets)[number]) => {
    const dimensions = getAssetDimensions(asset);
    return Boolean(
      asset.type === 'image'
      && dimensions
      && Math.max(dimensions.width, dimensions.height) < getLowResolutionThreshold(asset)
    );
  };
  const selectedAssetDimensions = selectedAsset ? getAssetDimensions(selectedAsset) : undefined;
  const selectedAssetNeedsHigherResolution = Boolean(
    selectedAsset && needsHigherResolution(selectedAsset)
  );
  const getAssetQualityDetails = (asset: (typeof storedAssets)[number]) => {
    const stored = asset.dimensions;
    const source = asset.sourceDimensions;
    if (asset.hasOriginal) {
      const original = source || stored;
      return original
        ? `Se usará el original guardado de ${original.width} × ${original.height} px`
        : 'Se usará el original guardado';
    }
    if (stored && source && (stored.width !== source.width || stored.height !== source.height)) {
      return `Se usará la versión guardada de ${stored.width} × ${stored.height} px; archivo de origen: ${source.width} × ${source.height} px`;
    }
    return stored
      ? `Se usará la versión guardada de ${stored.width} × ${stored.height} px`
      : 'Se usará el archivo completo guardado';
  };
  const getAssetDimensionsLabel = (asset: (typeof storedAssets)[number]) => {
    const dimensions = asset.hasOriginal
      ? asset.sourceDimensions || asset.dimensions
      : asset.dimensions || asset.sourceDimensions;
    return dimensions ? `${dimensions.width} × ${dimensions.height} px` : null;
  };
  const libraryScrollRef = useRef<HTMLDivElement>(null);
  const [columnCount, setColumnCount] = useState(1);
  const rowCount = Math.ceil(visibleAssets.length / columnCount);
  const rowVirtualizer = useVirtualizer({
    count: rowCount,
    getScrollElement: () => libraryScrollRef.current,
    estimateSize: () => (mode === 'background' ? 96 : 126),
    overscan: 2,
  });
  const virtualRows = rowVirtualizer.getVirtualItems();
  const rowsToRender = virtualRows.length > 0
    ? virtualRows
    : Array.from({ length: Math.min(rowCount, 4) }, (_, index) => ({
        index,
        key: `fallback-${index}`,
        start: index * (mode === 'background' ? 96 : 126),
      }));

  useEffect(() => {
    const element = libraryScrollRef.current;
    if (!element) return;

    const updateColumns = () => {
      const availableWidth = element.clientWidth;
      setColumnCount(Math.max(1, Math.floor((availableWidth + 12) / 122)));
    };

    updateColumns();
    const observer = new ResizeObserver(updateColumns);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      {/* Buscador y Filtros */}
      <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: 1 }}>
          <Search size={16} style={{ position: 'absolute', left: '12px', top: '12px', color: '#9ca3af' }} />
          <input
            type="text"
            placeholder="Buscar en recursos guardados..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              width: '100%',
              padding: '10px 14px 10px 38px',
              background: 'rgba(255,255,255,0.06)',
              border: '1px solid rgba(255,255,255,0.12)',
              borderRadius: '8px',
              color: '#fff',
              fontSize: '0.9rem',
              outline: 'none',
            }}
          />
        </div>
        {(mode === 'background' || mode === 'all') && (
          <div style={{ display: 'flex', gap: '4px', background: 'rgba(255,255,255,0.06)', padding: '2px', borderRadius: '8px' }}>
            <button
              type="button"
              onClick={() => setFilterType('all')}
              style={{
                padding: '6px 10px',
                border: 'none',
                borderRadius: '6px',
                background: filterType === 'all' ? 'rgba(245, 158, 11, 0.25)' : 'transparent',
                color: filterType === 'all' ? '#fbbf24' : '#94a3b8',
                fontSize: '0.78rem',
                cursor: 'pointer',
                fontWeight: filterType === 'all' ? 600 : 400,
              }}
            >
              Todos
            </button>
            <button
              type="button"
              onClick={() => setFilterType('image')}
              style={{
                padding: '6px 10px',
                border: 'none',
                borderRadius: '6px',
                background: filterType === 'image' ? 'rgba(245, 158, 11, 0.25)' : 'transparent',
                color: filterType === 'image' ? '#fbbf24' : '#94a3b8',
                fontSize: '0.78rem',
                cursor: 'pointer',
                fontWeight: filterType === 'image' ? 600 : 400,
              }}
            >
              Fotos
            </button>
            <button
              type="button"
              onClick={() => setFilterType('video')}
              style={{
                padding: '6px 10px',
                border: 'none',
                borderRadius: '6px',
                background: filterType === 'video' ? 'rgba(245, 158, 11, 0.25)' : 'transparent',
                color: filterType === 'video' ? '#fbbf24' : '#94a3b8',
                fontSize: '0.78rem',
                cursor: 'pointer',
                fontWeight: filterType === 'video' ? 600 : 400,
              }}
            >
              Videos
            </button>
          </div>
        )}
      </div>

      {/* Barra de Filtro por Colección/Pack + Botón de Gestor */}
      <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flex: 1, minWidth: '200px' }}>
          <Package size={14} style={{ color: '#fbbf24', flexShrink: 0 }} />
          <select
            value={selectedPackFilter}
            onChange={(e) => setSelectedPackFilter(e.target.value)}
            aria-label="Filtrar por pack de recursos"
            style={{
              padding: '6px 10px',
              background: 'rgba(255,255,255,0.06)',
              border: '1px solid rgba(255,255,255,0.14)',
              borderRadius: '8px',
              color: '#fbbf24',
              fontSize: '0.8rem',
              fontWeight: 500,
              outline: 'none',
              cursor: 'pointer',
              width: '100%',
              maxWidth: '280px',
            }}
          >
            <option value="all" style={{ background: '#0f172a', color: '#fff' }}>
              Todas las colecciones ({storedAssets.length})
            </option>
            {availablePacks.map((p) => {
              const count = storedAssets.filter((a) => a.packId === p.id).length;
              return (
                <option key={p.id} value={p.id} style={{ background: '#0f172a', color: '#fff' }}>
                  Pack: {p.name} ({count})
                </option>
              );
            })}
            <option value="none" style={{ background: '#0f172a', color: '#fff' }}>
              Sin pack / Subidos manualmente
            </option>
          </select>
        </div>

        <select
          value={qualitySort}
          onChange={(event) => setQualitySort(event.target.value as 'recent' | 'resolution' | 'originals')}
          aria-label="Ordenar recursos de Mi Biblioteca"
          style={{
            padding: '6px 10px',
            background: 'rgba(255,255,255,0.06)',
            border: '1px solid rgba(148,163,184,0.28)',
            borderRadius: '8px',
            color: '#e2e8f0',
            fontSize: '0.78rem',
            outline: 'none',
            cursor: 'pointer',
            maxWidth: '100%',
          }}
        >
          <option value="recent" style={{ background: '#0f172a', color: '#fff' }}>Más recientes</option>
          <option value="resolution" style={{ background: '#0f172a', color: '#fff' }}>Mayor resolución</option>
          <option value="originals" style={{ background: '#0f172a', color: '#fff' }}>Originales primero</option>
        </select>

        <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: '#cbd5e1', fontSize: '0.74rem', whiteSpace: 'nowrap', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={originalsOnly}
            onChange={(event) => setOriginalsOnly(event.target.checked)}
            style={{ accentColor: '#22c55e' }}
          />
          Solo con original
        </label>

        <button
          type="button"
          onClick={onOpenResourcePacksModal}
          style={{
            padding: '6px 12px',
            background: 'rgba(245, 158, 11, 0.12)',
            border: '1px solid rgba(245, 158, 11, 0.3)',
            borderRadius: '8px',
            color: '#fbbf24',
            fontSize: '0.78rem',
            fontWeight: 600,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            whiteSpace: 'nowrap',
          }}
          title="Instalar nuevos packs (.vppack) o desinstalar existentes"
        >
          <Package size={14} />
          <span>Packs de Recursos</span>
        </button>
      </div>

      {(browseOnly || selectedAsset) && (
        <div aria-live="polite" style={{ display: 'flex', alignItems: 'center', gap: '10px', minHeight: '54px', padding: '8px 10px', border: '1px solid rgba(148,163,184,0.18)', borderRadius: '9px', background: 'rgba(15,23,42,0.55)', flexWrap: 'wrap' }}>
          {selectedAsset ? (
            <>
              <img src={selectedAsset.thumbnailUrl || selectedAsset.dataUrl} alt="" style={{ width: '42px', height: '42px', borderRadius: '6px', objectFit: 'cover', background: '#020617' }} />
              <span style={{ minWidth: 0, display: 'grid', gap: '2px' }}>
                <strong style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: '#e2e8f0', fontSize: '0.78rem' }}>{selectedAsset.name}</strong>
                <span style={{ color: '#94a3b8', fontSize: '0.68rem' }}>
                  {selectedAsset.type === 'video' ? 'Video' : 'Imagen'}{selectedAsset.packName ? ` · ${selectedAsset.packName}` : ' · Subido en esta instalación'}
                </span>
                {selectedAsset.type !== 'video' && (
                  <span style={{ color: selectedAsset.hasOriginal ? '#86efac' : '#94a3b8', fontSize: '0.66rem', lineHeight: 1.35 }}>
                    {selectedAsset.hasOriginal
                      ? `Original guardado${(selectedAsset.sourceDimensions || selectedAsset.dimensions)
                        ? ` · ${(selectedAsset.sourceDimensions || selectedAsset.dimensions)!.width} × ${(selectedAsset.sourceDimensions || selectedAsset.dimensions)!.height} px`
                        : ''}`
                      : selectedAsset.dimensions
                      ? `Guardada · ${selectedAsset.dimensions.width} × ${selectedAsset.dimensions.height} px${selectedAsset.sourceDimensions
                        ? ` · archivo de origen: ${selectedAsset.sourceDimensions.width} × ${selectedAsset.sourceDimensions.height} px`
                        : ''}`
                      : resolvingImageMetadataId === selectedAsset.id
                      ? 'Midiendo resolución del archivo completo…'
                      : 'Dimensiones no registradas'}
                  </span>
                )}
              </span>
            </>
          ) : (
            <span style={{ color: '#94a3b8', fontSize: '0.74rem' }}>Elegí una miniatura para ver el nombre y su colección.</span>
          )}
          {selectedAsset && (
            <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
              {selectedAssetNeedsHigherResolution && !browseOnly && (
                <button
                  type="button"
                  onClick={() => onRequestHigherQuality(selectedAsset)}
                  style={{ padding: '7px 9px', border: '1px solid rgba(245,158,11,0.38)', borderRadius: '7px', background: 'rgba(245,158,11,0.12)', color: '#fde68a', fontSize: '0.7rem', cursor: 'pointer' }}
                >
                  Importar mejor versión
                </button>
              )}
              <button
                type="button"
                onClick={() => onPreviewFromLibrary(selectedAsset)}
                style={{ padding: '7px 9px', display: 'inline-flex', alignItems: 'center', gap: '5px', border: '1px solid rgba(148,163,184,0.3)', borderRadius: '7px', background: 'rgba(255,255,255,0.05)', color: '#e2e8f0', fontSize: '0.7rem', cursor: 'pointer' }}
              >
                <Eye size={13} />
                Vista previa grande
              </button>
            </div>
          )}
        </div>
      )}

      {selectedAssetNeedsHigherResolution && selectedAsset && selectedAssetDimensions && (
        <p role="status" style={{ margin: '-6px 0 0', padding: '8px 10px', border: '1px solid rgba(245,158,11,0.25)', borderRadius: '8px', background: 'rgba(245,158,11,0.07)', color: '#fcd34d', fontSize: '0.72rem', lineHeight: 1.4 }}>
          {`${selectedAsset.hasOriginal ? 'El original guardado' : 'La copia guardada'} tiene ${selectedAssetDimensions.width} × ${selectedAssetDimensions.height} px y puede perder nitidez al ampliarla.`}
          {!browseOnly && ' Importá una fuente de mayor resolución para mejorarla.'}
        </p>
      )}

      {filteredAssets.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '40px 20px', color: '#9ca3af' }}>
          <Sparkles size={32} className="text-amber-400" style={{ margin: '0 auto 12px', opacity: 0.7 }} />
          {storedAssets.length === 0 ? (
            <>
              <p style={{ margin: 0, fontSize: '0.95rem' }}>No hay imágenes guardadas aún.</p>
              <span style={{ fontSize: '0.8rem', color: '#6b7280' }}>
                {browseOnly
                  ? 'Cerrá la biblioteca y tocá «Importar imagen o video» en el Banco de Imágenes para empezar tu colección.'
                  : 'Subí una desde la pestaña «Desde Dispositivo» para empezar tu colección local.'}
              </span>
            </>
          ) : (
            <>
              <p style={{ margin: '0 0 6px', fontSize: '0.95rem' }}>No hay recursos que coincidan con esta búsqueda y estos filtros.</p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setFilterType('all');
                  setSelectedPackFilter('all');
                  setOriginalsOnly(false);
                  setVisibleCount(24);
                }}
                style={{ padding: '6px 10px', border: '1px solid rgba(245,158,11,0.35)', borderRadius: '7px', background: 'rgba(245,158,11,0.12)', color: '#fde68a', fontSize: '0.76rem', cursor: 'pointer' }}
              >
                Limpiar búsqueda y filtros
              </button>
            </>
          )}
        </div>
      ) : (
        <>
          <div
            ref={libraryScrollRef}
            style={{
              maxHeight: '380px',
              overflowY: 'auto',
              paddingRight: '4px',
            }}
          >
            <div style={{ height: `${rowVirtualizer.getTotalSize()}px`, position: 'relative', width: '100%' }}>
              {rowsToRender.map((virtualRow) => (
                <div
                  key={virtualRow.key}
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    width: '100%',
                    display: 'grid',
                    gridTemplateColumns: `repeat(${columnCount}, minmax(0, 1fr))`,
                    gap: '12px',
                    transform: `translateY(${virtualRow.start}px)`,
                  }}
                >
                  {visibleAssets.slice(virtualRow.index * columnCount, (virtualRow.index + 1) * columnCount).map((asset) => (
              <div
                key={asset.id}
                onClick={() => onSelectFromLibrary(asset)}
                role="button"
                tabIndex={0}
                aria-label={`${browseOnly ? 'Ver detalles de' : 'Seleccionar'} ${asset.name}. ${asset.type === 'video' ? 'Video' : getAssetQualityDetails(asset)}`}
                aria-pressed={selectedAssetId === asset.id}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    onSelectFromLibrary(asset);
                  }
                }}
                style={{
                  position: 'relative',
                  aspectRatio: mode === 'background' ? '16/9' : '1/1',
                  borderRadius: '8px',
                  overflow: 'hidden',
                  border: selectedAssetId === asset.id ? '2px solid rgba(245,158,11,0.85)' : '1px solid rgba(255,255,255,0.12)',
                  background: '#090d16',
                  cursor: 'pointer',
                  transition: 'transform 0.15s, border-color 0.15s',
                }}
                title={`${asset.name} · ${asset.type === 'video' ? 'Video' : getAssetQualityDetails(asset)}`}
              >
                <img
                  src={asset.thumbnailUrl || asset.dataUrl}
                  alt={asset.name}
                  loading="lazy"
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: mode === 'background' ? 'cover' : 'contain',
                  }}
                />
                {asset.type !== 'video' && asset.hasOriginal && (
                  <span
                    style={{
                      position: 'absolute',
                      top: '5px',
                      left: '5px',
                      padding: '2px 5px',
                      borderRadius: '5px',
                      border: '1px solid rgba(34,197,94,0.42)',
                      background: 'rgba(2,6,23,0.82)',
                      color: '#bbf7d0',
                      fontSize: '0.58rem',
                      fontWeight: 700,
                    }}
                    title="Se conservaron los bytes originales para reutilizarlos"
                  >
                    Original
                  </span>
                )}
                {asset.type !== 'video' && (asset.dimensions || asset.sourceDimensions) && (
                  (() => {
                    const dimensions = getAssetDimensions(asset)!;
                    const lowResolution = needsHigherResolution(asset);
                    const maxSide = Math.max(dimensions.width, dimensions.height);
                    return (
                  <span
                    style={{
                      position: 'absolute',
                      top: '5px',
                      right: '5px',
                      padding: '2px 5px',
                      borderRadius: '5px',
                      border: lowResolution ? '1px solid rgba(251,191,36,0.6)' : '1px solid rgba(148,163,184,0.35)',
                      background: lowResolution ? 'rgba(120,53,15,0.92)' : 'rgba(2,6,23,0.82)',
                      color: lowResolution ? '#fde68a' : '#e2e8f0',
                      fontSize: '0.56rem',
                      fontWeight: 700,
                    }}
                    title={lowResolution
                      ? `Resolución baja para este uso (${maxSide} px). Puede verse borrosa al ampliarla; importá una mejor versión.`
                      : getAssetQualityDetails(asset)}
                  >
                    {lowResolution
                      ? `Baja · ${asset.hasOriginal ? 'Original ' : ''}`
                      : asset.hasOriginal ? '' : 'Guardada · '}{maxSide} px
                  </span>
                    );
                  })()
                )}
                {asset.type === 'video' && (
                  <div
                    style={{
                      position: 'absolute',
                      top: '4px',
                      right: '4px',
                      padding: '2px 5px',
                      background: 'rgba(0,0,0,0.75)',
                      border: '1px solid rgba(245, 158, 11, 0.4)',
                      borderRadius: '4px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '3px',
                      fontSize: '0.65rem',
                      color: '#fbbf24',
                      fontWeight: 600,
                    }}
                  >
                    <Play size={8} fill="#fbbf24" />
                    <span>{formatVideoDuration(asset.durationSeconds || 0)}</span>
                  </div>
                )}
                <div
                  style={{
                    position: 'absolute',
                    bottom: 0,
                    left: 0,
                    right: 0,
                    background: 'linear-gradient(to top, rgba(0,0,0,0.85), transparent)',
                    padding: '4px 6px',
                    fontSize: '0.72rem',
                    color: '#fff',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <span style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {asset.packName && (
                    <span
                      style={{
                        display: 'inline-block',
                        fontSize: '0.6rem',
                        padding: '0 4px',
                        borderRadius: '3px',
                        background: 'rgba(245, 158, 11, 0.3)',
                        color: '#fef08a',
                        marginRight: '4px',
                        border: '1px solid rgba(245, 158, 11, 0.4)',
                      }}
                      title={`Pack: ${asset.packName}`}
                    >
                      Pack
                    </span>
                    )}
                    {asset.name}
                  </span>
                  {asset.type !== 'video' && getAssetDimensionsLabel(asset) && (
                    <span style={{ display: 'block', marginTop: '1px', color: '#cbd5e1', fontSize: '0.56rem', lineHeight: 1.1 }}>
                      {getAssetDimensionsLabel(asset)}
                    </span>
                  )}
                </div>
              </div>
                  ))}
                </div>
              ))}
            </div>
          </div>

          {filteredAssets.length > visibleCount && (
            <button
              type="button"
              onClick={() => setVisibleCount((prev) => prev + 24)}
              style={{
                padding: '8px 16px',
                background: 'rgba(255,255,255,0.06)',
                border: '1px solid rgba(255,255,255,0.12)',
                borderRadius: '8px',
                color: '#cbd5e1',
                fontSize: '0.85rem',
                cursor: 'pointer',
                margin: '8px auto 0',
                display: 'block',
              }}
            >
              Cargar más recursos ({filteredAssets.length - visibleCount} restantes)
            </button>
          )}
        </>
      )}
    </div>
  );
};
