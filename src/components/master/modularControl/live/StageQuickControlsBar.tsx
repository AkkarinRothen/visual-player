import React, { useEffect, useState } from 'react';
import {
  Activity,
  ChevronUp,
  FolderHeart,
  MonitorPlay,
  Save,
  Search,
  Sparkles,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import type { LightingFilter, WeatherType } from '../../../../types';
import { triggerHaptic } from '../../../../utils/haptics';

const WEATHER_OPTIONS: Array<{ id: WeatherType; label: string }> = [
  { id: 'rain', label: 'Lluvia' },
  { id: 'storm', label: 'Tormenta' },
  { id: 'fog', label: 'Niebla' },
  { id: 'snow', label: 'Nieve' },
  { id: 'embers', label: 'Cenizas' },
  { id: 'fireflies', label: 'Luciérnagas' },
];

const LIGHTING_OPTIONS: Array<{ id: LightingFilter; label: string; color: string }> = [
  { id: 'normal', label: 'Natural', color: '#0ea5e9' },
  { id: 'night', label: 'Noche', color: '#3b82f6' },
  { id: 'sunset', label: 'Atardecer', color: '#f97316' },
  { id: 'torch_flicker', label: 'Antorchas', color: '#eab308' },
  { id: 'mystic_violet', label: 'Místico', color: '#a855f7' },
  { id: 'blood_moon', label: 'Sangre', color: '#ef4444' },
];

const MAP_MOOD_PRESETS: Array<{
  id: string;
  label: string;
  weather: WeatherType;
  lighting: LightingFilter;
}> = [
  { id: 'clean', label: '☀ Limpio', weather: 'none', lighting: 'normal' },
  { id: 'sunset', label: '🌅 Atardecer', weather: 'none', lighting: 'sunset' },
  { id: 'night', label: '🌙 Noche', weather: 'none', lighting: 'night' },
  { id: 'rain', label: '🌧 Lluvia', weather: 'rain', lighting: 'night' },
  { id: 'storm', label: '⛈ Tormenta', weather: 'storm', lighting: 'night' },
  { id: 'torch', label: '🔥 Antorchas', weather: 'embers', lighting: 'torch_flicker' },
  { id: 'blood', label: '🩸 Sangre', weather: 'fog', lighting: 'blood_moon' },
];

export interface StageQuickControlsBarProps {
  isSimpleMode?: boolean;
  bannerText: string;
  bannerVisible: boolean;
  ambientPlaying: boolean;
  hasAmbientAudio: boolean;
  weather?: WeatherType;
  lighting?: LightingFilter;
  hasMapFog?: boolean;
  hasAoeTemplates?: boolean;
  hasSceneLightsOrEmitters?: boolean;
  onWeatherChange?: (weather: WeatherType) => void;
  onLightingChange?: (lighting: LightingFilter) => void;
  onApplyMapMoodPreset?: (weather: WeatherType, lighting: LightingFilter, label: string) => void;
  onClearAllMapEffects?: () => void;
  onClearMapFog?: () => void;
  onClearAoeTemplates?: () => void;
  onClearLightsAndEmitters?: () => void;
  onSaveAtmosphereToScene?: () => void;
  onToggleBanner: () => void;
  onCommitBannerText: (text: string) => void;
  onTriggerLightning: () => void;
  onTriggerShake: () => void;
  onToggleAmbientAudio?: () => void;
  onToggleFxDrawer?: () => void;
  isFxDrawerOpen?: boolean;
  onToggleResourcesDrawer?: () => void;
  isResourcesDrawerOpen?: boolean;
  onOpenCommandPalette?: () => void;
  /** Phones only: folds the live stage to free vertical space for the cards. */
  onCollapseStage?: () => void;
}

export const StageQuickControlsBar: React.FC<StageQuickControlsBarProps> = ({
  isSimpleMode = false,
  bannerText,
  bannerVisible,
  ambientPlaying,
  hasAmbientAudio,
  weather = 'none',
  lighting = 'normal',
  hasMapFog = false,
  hasAoeTemplates = false,
  hasSceneLightsOrEmitters = false,
  onWeatherChange,
  onLightingChange,
  onApplyMapMoodPreset,
  onClearAllMapEffects,
  onClearMapFog,
  onClearAoeTemplates,
  onClearLightsAndEmitters,
  onSaveAtmosphereToScene,
  onToggleBanner,
  onCommitBannerText,
  onTriggerLightning,
  onTriggerShake,
  onToggleAmbientAudio,
  onToggleFxDrawer,
  isFxDrawerOpen = false,
  onToggleResourcesDrawer,
  isResourcesDrawerOpen = false,
  onOpenCommandPalette,
  onCollapseStage,
}) => {
  const [draftBanner, setDraftBanner] = useState(bannerText);
  const [isQuickFxOpen, setIsQuickFxOpen] = useState(false);

  const weatherLabel = WEATHER_OPTIONS.find((w) => w.id === weather)?.label || weather;
  const lightingLabel = LIGHTING_OPTIONS.find((l) => l.id === lighting)?.label || lighting;
  const activeEffectChips: Array<{ id: string; label: string; onClear: () => void }> = [];
  if (weather && weather !== 'none' && onWeatherChange) {
    activeEffectChips.push({
      id: 'weather',
      label: weatherLabel,
      onClear: () => onWeatherChange('none'),
    });
  }
  if (lighting && lighting !== 'normal' && onLightingChange) {
    activeEffectChips.push({
      id: 'lighting',
      label: lightingLabel,
      onClear: () => onLightingChange('normal'),
    });
  }
  if (hasMapFog && onClearMapFog) {
    activeEffectChips.push({
      id: 'fog',
      label: 'Niebla mapa',
      onClear: onClearMapFog,
    });
  }
  if (hasAoeTemplates && onClearAoeTemplates) {
    activeEffectChips.push({
      id: 'aoe',
      label: 'AoE',
      onClear: onClearAoeTemplates,
    });
  }
  if (hasSceneLightsOrEmitters && onClearLightsAndEmitters) {
    activeEffectChips.push({
      id: 'lights',
      label: 'Luces',
      onClear: onClearLightsAndEmitters,
    });
  }
  const hasQuickEffectsSupport = Boolean(onWeatherChange || onLightingChange || onClearAllMapEffects);

  useEffect(() => {
    setDraftBanner(bannerText);
  }, [bannerText]);

  const commitIfChanged = () => {
    const trimmed = draftBanner.trim();
    if (trimmed !== bannerText.trim()) {
      onCommitBannerText(trimmed);
    }
  };

  return (
    <div
      className="stage-quick-controls-bar"
      role="toolbar"
      aria-label="Controles rápidos del escenario"
      data-testid="stage-quick-controls-bar"
    >
      {/* Banner toggle + inline quick title */}
      <div className="stage-quick-banner-group">
        <button
          type="button"
          className={`stage-quick-chip ${bannerVisible ? 'is-active' : ''}`}
          onClick={onToggleBanner}
          title={bannerVisible ? 'Ocultar cartel de ubicación' : 'Mostrar cartel de ubicación'}
          aria-pressed={bannerVisible}
          data-testid="stage-quick-banner-toggle"
        >
          <MonitorPlay size={14} />
          <span>Cartel</span>
        </button>
        <div style={{ position: 'relative', flex: 1, display: 'flex', alignItems: 'center', minWidth: 0 }}>
          <input
            type="text"
            value={draftBanner}
            onChange={(e) => setDraftBanner(e.target.value)}
            onBlur={commitIfChanged}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                commitIfChanged();
                (e.target as HTMLInputElement).blur();
              }
            }}
            placeholder="Título del cartel en mesa..."
            aria-label="Título rápido del cartel"
            className="stage-quick-banner-input"
            style={{ width: '100%', paddingRight: draftBanner ? '34px' : undefined }}
          />
          {draftBanner && (
            <button
              type="button"
              className="stage-hud-btn"
              data-testid="stage-quick-banner-clear"
              aria-label="Borrar título del cartel"
              title="Limpiar texto del cartel"
              onClick={() => {
                setDraftBanner('');
                onCommitBannerText('');
              }}
              style={{
                position: 'absolute',
                right: '2px',
                background: 'transparent',
                border: 'none',
                color: '#94a3b8',
                cursor: 'pointer',
              }}
            >
              <X size={15} />
            </button>
          )}
        </div>
      </div>

      {/* On phones this wrapper becomes one swipeable row; elsewhere it is layout-neutral */}
      <div className="stage-quick-secondary-row">
        {/* Instant FX, Audio & Command Palette */}
        <div className="stage-quick-actions-group">
          {hasQuickEffectsSupport && (
            <button
              type="button"
              data-testid="stage-quick-fx-toggle"
              className={`stage-quick-chip ${isQuickFxOpen || activeEffectChips.length > 0 ? 'is-active' : ''}`}
              onClick={() => {
                triggerHaptic('light');
                setIsQuickFxOpen((v) => !v);
              }}
              aria-expanded={isQuickFxOpen}
              title="Cambiar o quitar efectos (clima, luz, relámpago) en este mapa"
            >
              <Sparkles size={14} className="text-amber-300" />
              <span>
                Efectos{activeEffectChips.length > 0 ? ` (${activeEffectChips.length})` : ''}
              </span>
            </button>
          )}

          {!isSimpleMode && (
            <>
              <button
                type="button"
                className="stage-quick-chip"
                onClick={onTriggerLightning}
                title="Disparar relámpago en vivo"
                aria-label="Relámpago rápido"
              >
                <Zap size={14} className="text-amber-400" />
                <span>Relámpago</span>
              </button>

              <button
                type="button"
                className="stage-quick-chip"
                onClick={onTriggerShake}
                title="Sacudir pantalla en vivo"
                aria-label="Sacudir pantalla rápido"
              >
                <Activity size={14} className="text-rose-400" />
                <span>Sacudir</span>
              </button>

              {onToggleAmbientAudio && (
                <button
                  type="button"
                  className={`stage-quick-chip ${ambientPlaying ? 'is-active-audio' : ''}`}
                  onClick={onToggleAmbientAudio}
                  disabled={!hasAmbientAudio && !ambientPlaying}
                  title={ambientPlaying ? 'Pausar música ambiental' : 'Reproducir música ambiental'}
                  aria-label={ambientPlaying ? 'Pausar música ambiental' : 'Reproducir música ambiental'}
                >
                  {ambientPlaying ? <Volume2 size={14} /> : <VolumeX size={14} />}
                  <span>{ambientPlaying ? 'Música' : 'Pausa'}</span>
                </button>
              )}

              {onToggleFxDrawer && (
                <button
                  type="button"
                  className={`stage-quick-chip stage-quick-desktop-only ${isFxDrawerOpen ? 'is-active' : ''}`}
                  onClick={onToggleFxDrawer}
                  title="Abrir cajón de FX, SFX y Dados"
                  aria-label="Abrir cajón de FX y Dados"
                  aria-pressed={isFxDrawerOpen}
                >
                  <Sparkles size={14} className="text-amber-300" />
                  <span>FX / Dados</span>
                </button>
              )}

              {onToggleResourcesDrawer && (
                <button
                  type="button"
                  className={`stage-quick-chip stage-quick-desktop-only ${isResourcesDrawerOpen ? 'is-active' : ''}`}
                  onClick={onToggleResourcesDrawer}
                  title="Abrir cajón de Recursos, Favoritos y Packs"
                  aria-label="Abrir cajón de Recursos"
                  aria-pressed={isResourcesDrawerOpen}
                >
                  <FolderHeart size={14} className="text-sky-300" />
                  <span>Recursos</span>
                </button>
              )}
            </>
          )}

          {onOpenCommandPalette && (
            <button
              type="button"
              className="stage-quick-chip is-palette"
              onClick={onOpenCommandPalette}
              title="Buscar mapa o herramienta (Ctrl+K)"
              aria-label="Abrir paleta rápida de mapas y herramientas"
            >
              <Search size={14} />
              <kbd className="stage-quick-kbd-label">Ctrl+K</kbd>
            </button>
          )}

          {onCollapseStage && (
            <button
              type="button"
              className="stage-quick-chip modular-mobile-collapse-stage-pill"
              data-testid="mobile-stage-collapse-btn"
              onClick={() => {
                triggerHaptic('light');
                onCollapseStage();
              }}
              title="Plegar visor para ver más espacio en la lista"
              aria-label="Plegar visor"
            >
              <ChevronUp size={14} />
              <span className="stage-quick-collapse-label">Plegar</span>
            </button>
          )}
        </div>

        {/* Active Map Effects Removable Chips (1-tap remove individual or all) */}
        {activeEffectChips.length > 0 && (
          <div data-testid="stage-active-effects-strip" className="stage-active-effects-strip">
            <span className="stage-active-effects-label">Activos:</span>
            {activeEffectChips.map((chip) => (
              <button
                key={chip.id}
                type="button"
                className="stage-fx-pill"
                data-testid={`stage-clear-effect-${chip.id}`}
                onClick={() => {
                  triggerHaptic('light');
                  chip.onClear();
                }}
                title={`Quitar ${chip.label} del mapa`}
                style={{
                  gap: '4px',
                  borderRadius: '999px',
                  border: '1px solid rgba(251, 191, 36, 0.45)',
                  background: 'rgba(245, 158, 11, 0.14)',
                  color: '#fde68a',
                  fontSize: '0.7rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                <span>{chip.label}</span>
                <X size={12} />
              </button>
            ))}
            {onClearAllMapEffects && (
              <button
                type="button"
                className="stage-fx-pill"
                data-testid="stage-clear-all-effects-btn"
                onClick={() => {
                  triggerHaptic('medium');
                  onClearAllMapEffects();
                }}
                title="Quitar todos los efectos visuales de este mapa en 1 toque"
                style={{
                  gap: '3px',
                  borderRadius: '999px',
                  border: '1px solid rgba(248, 113, 113, 0.45)',
                  background: 'rgba(239, 68, 68, 0.16)',
                  color: '#fecaca',
                  fontSize: '0.7rem',
                  fontWeight: 800,
                  cursor: 'pointer',
                  marginLeft: 'auto',
                }}
              >
                <span>Sin efectos</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Collapsible 1-Tap Quick Effects Panel (works in both Simple & Full Mode) */}
      {isQuickFxOpen && hasQuickEffectsSupport && (
        <div
          data-testid="stage-quick-fx-panel"
          style={{
            flexBasis: '100%',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
            padding: '8px 10px',
            marginTop: '4px',
            borderRadius: '10px',
            background: 'rgba(15, 23, 42, 0.92)',
            border: '1px solid rgba(251, 191, 36, 0.35)',
            maxHeight: '38vh',
            overflowY: 'auto',
          }}
        >
          {/* 1. Same-Map Mood Presets */}
          {(onApplyMapMoodPreset || (onWeatherChange && onLightingChange)) && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '0.66rem', color: '#94a3b8', fontWeight: 700, minWidth: '54px' }}>
                Escena:
              </span>
              {MAP_MOOD_PRESETS.map((preset) => {
                const isSelected = weather === preset.weather && lighting === preset.lighting;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    className="stage-fx-pill"
                    data-testid={`quick-fx-mood-${preset.id}`}
                    aria-pressed={isSelected}
                    onClick={() => {
                      triggerHaptic('medium');
                      if (onApplyMapMoodPreset) {
                        onApplyMapMoodPreset(preset.weather, preset.lighting, preset.label);
                      } else {
                        onWeatherChange?.(preset.weather);
                        onLightingChange?.(preset.lighting);
                      }
                    }}
                    style={{
                      borderRadius: '999px',
                      fontSize: '0.72rem',
                      fontWeight: isSelected ? 800 : 600,
                      border: isSelected
                        ? '1px solid #fbbf24'
                        : '1px solid rgba(148, 163, 184, 0.22)',
                      background: isSelected ? 'rgba(245, 158, 11, 0.22)' : 'rgba(30, 41, 59, 0.7)',
                      color: isSelected ? '#fef3c7' : '#e2e8f0',
                      cursor: 'pointer',
                    }}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          )}

          {/* 2. Individual Weather Pills (re-tap to turn off) */}
          {onWeatherChange && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '0.66rem', color: '#94a3b8', fontWeight: 700, minWidth: '54px' }}>
                Clima:
              </span>
              {WEATHER_OPTIONS.map((w) => {
                const isActive = weather === w.id;
                return (
                  <button
                    key={w.id}
                    type="button"
                    className="stage-fx-pill"
                    data-testid={`quick-fx-weather-${w.id}`}
                    aria-pressed={isActive}
                    onClick={() => {
                      triggerHaptic('light');
                      onWeatherChange(isActive ? 'none' : w.id);
                    }}
                    title={isActive ? `Quitar ${w.label}` : `Activar ${w.label}`}
                    style={{
                      borderRadius: '999px',
                      fontSize: '0.72rem',
                      fontWeight: isActive ? 800 : 600,
                      border: isActive
                        ? '1px solid #38bdf8'
                        : '1px solid rgba(148, 163, 184, 0.2)',
                      background: isActive ? 'rgba(56, 189, 248, 0.22)' : 'rgba(30, 41, 59, 0.6)',
                      color: isActive ? '#bae6fd' : '#cbd5e1',
                      cursor: 'pointer',
                    }}
                  >
                    {w.label}
                  </button>
                );
              })}
            </div>
          )}

          {/* 3. Individual Lighting Pills (re-tap to return to Natural) */}
          {onLightingChange && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '0.66rem', color: '#94a3b8', fontWeight: 700, minWidth: '54px' }}>
                Luz:
              </span>
              {LIGHTING_OPTIONS.map((l) => {
                const isActive = lighting === l.id;
                return (
                  <button
                    key={l.id}
                    type="button"
                    className="stage-fx-pill"
                    data-testid={`quick-fx-lighting-${l.id}`}
                    aria-pressed={isActive}
                    onClick={() => {
                      triggerHaptic('light');
                      onLightingChange(isActive && l.id !== 'normal' ? 'normal' : l.id);
                    }}
                    style={{
                      gap: '5px',
                      borderRadius: '999px',
                      fontSize: '0.72rem',
                      fontWeight: isActive ? 800 : 600,
                      border: isActive ? `1px solid ${l.color}` : '1px solid rgba(148, 163, 184, 0.2)',
                      background: isActive ? `${l.color}2b` : 'rgba(30, 41, 59, 0.6)',
                      color: isActive ? '#f8fafc' : '#cbd5e1',
                      cursor: 'pointer',
                    }}
                  >
                    <span
                      style={{
                        width: '8px',
                        height: '8px',
                        borderRadius: '999px',
                        background: l.color,
                        display: 'inline-block',
                      }}
                    />
                    <span>{l.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* 4. Instant Impacts + Save / Clear */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', paddingTop: '4px', borderTop: '1px solid rgba(148, 163, 184, 0.14)' }}>
            <button
              type="button"
              className="stage-fx-pill"
              data-testid="quick-fx-lightning-btn"
              onClick={() => {
                triggerHaptic('warning');
                onTriggerLightning();
              }}
              style={{
                gap: '4px',
                borderRadius: '8px',
                border: '1px solid rgba(251, 191, 36, 0.4)',
                background: 'rgba(245, 158, 11, 0.14)',
                color: '#fde68a',
                fontSize: '0.74rem',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              <Zap size={14} />
              <span>Relámpago</span>
            </button>
            <button
              type="button"
              className="stage-fx-pill"
              data-testid="quick-fx-shake-btn"
              onClick={() => {
                triggerHaptic('warning');
                onTriggerShake();
              }}
              style={{
                gap: '4px',
                borderRadius: '8px',
                border: '1px solid rgba(248, 113, 113, 0.4)',
                background: 'rgba(239, 68, 68, 0.14)',
                color: '#fecaca',
                fontSize: '0.74rem',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              <Activity size={14} />
              <span>Sacudir</span>
            </button>
            {onSaveAtmosphereToScene && (
              <button
                type="button"
                className="stage-fx-pill"
                data-testid="quick-fx-save-scene-btn"
                onClick={() => {
                  triggerHaptic('confirm');
                  onSaveAtmosphereToScene();
                }}
                title="Guardar este clima e iluminación (o sin efectos) como predeterminado de este mapa"
                style={{
                  gap: '4px',
                  borderRadius: '8px',
                  border: '1px solid rgba(56, 189, 248, 0.4)',
                  background: 'rgba(56, 189, 248, 0.14)',
                  color: '#bae6fd',
                  fontSize: '0.74rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  marginLeft: 'auto',
                }}
              >
                <Save size={14} />
                <span>Guardar en mapa</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
