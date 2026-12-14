import React from 'react';
import { CloudRain, CloudFog, CloudLightning, Sun, Droplets, ChevronRight, Check, X } from 'lucide-react';
import type { WeatherType, LightingFilter } from '../../../types';
import { useLiveStreamSlider } from '../../../hooks/useLiveStreamSlider';
import { sessionCommandBus } from '../../../services/sessionCommandBus';
import { triggerHaptic } from '../../../utils/haptics';

const WEATHER_CHIPS: { id: WeatherType; label: string }[] = [
  { id: 'none', label: 'Off' },
  { id: 'rain', label: 'Lluvia' },
  { id: 'storm', label: 'Tormenta' },
  { id: 'fog', label: 'Niebla' },
  { id: 'snow', label: 'Nieve' },
  { id: 'embers', label: 'Cenizas' },
  { id: 'fireflies', label: 'Luciérnagas' },
];

export interface ModularAtmosphereCardProps {
  weather: WeatherType;
  weatherIntensity: number; // 0 to 1
  lighting: LightingFilter;
  onWeatherChange: (weather: WeatherType) => void;
  onWeatherIntensityChange: (intensity: number) => void;
  onLightingChange: (filter: LightingFilter) => void;
  onOpenAtmospherePresets?: () => void;
}

const LIGHTING_PALETTES: { id: LightingFilter; name: string; color: string }[] = [
  { id: 'normal', name: 'Natural', color: '#0ea5e9' },
  { id: 'night', name: 'Noche', color: '#1e40af' },
  { id: 'mystic_violet', name: 'Místico', color: '#9333ea' },
  { id: 'blood_moon', name: 'Luna de sangre', color: '#dc2626' },
  { id: 'torch_flicker', name: 'Antorchas', color: '#eab308' },
  { id: 'sunset', name: 'Atardecer', color: '#ea580c' },
];

export const ModularAtmosphereCard: React.FC<ModularAtmosphereCardProps> = ({
  weather,
  weatherIntensity,
  lighting,
  onWeatherChange,
  onWeatherIntensityChange,
  onLightingChange,
  onOpenAtmospherePresets,
}) => {
  const isWeatherActive = weather !== 'none';

  const { localValue: localIntensity, sliderProps: intensitySliderProps } = useLiveStreamSlider({
    value: Math.round(weatherIntensity * 100),
    min: 0,
    max: 100,
    onStreamChange: (val) => {
      sessionCommandBus.dispatchStreamControl('weatherIntensity', val / 100);
    },
    onCommit: (val) => {
      onWeatherIntensityChange(val / 100);
    },
  });

  const getWeatherIcon = () => {
    switch (weather) {
      case 'rain': return <CloudRain size={18} style={{ color: '#38bdf8' }} />;
      case 'fog': return <CloudFog size={18} style={{ color: '#94a3b8' }} />;
      case 'storm': return <CloudLightning size={18} style={{ color: '#f59e0b' }} />;
      default: return isWeatherActive ? <CloudRain size={18} style={{ color: '#38bdf8' }} /> : <Sun size={18} style={{ color: '#cbd5e1' }} />;
    }
  };

  const getWeatherLabel = () => {
    switch (weather) {
      case 'rain': return 'Lluvia';
      case 'storm': return 'Tormenta';
      case 'fog': return 'Niebla';
      case 'snow': return 'Nieve';
      case 'embers': return 'Cenizas';
      case 'fireflies': return 'Luciérnagas';
      default: return isWeatherActive ? weather : 'Despejado';
    }
  };

  return (
    <section className="modular-card" aria-label="Ambiente y clima">
      <div className="modular-card-header">
        <div className="modular-card-title-group">
          <CloudRain size={18} className="modular-card-icon" />
          <span>Ambiente</span>
        </div>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
          {(isWeatherActive || lighting !== 'normal') && (
            <button
              type="button"
              data-testid="atmo-clear-effects-btn"
              onClick={() => {
                triggerHaptic('medium');
                onWeatherChange('none');
                onLightingChange('normal');
              }}
              title="Quitar clima e iluminación del mapa actual"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '3px',
                padding: '2px 8px',
                borderRadius: '999px',
                border: '1px solid rgba(248, 113, 113, 0.45)',
                background: 'rgba(239, 68, 68, 0.14)',
                color: '#fecaca',
                fontSize: '0.68rem',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              <X size={11} />
              <span>Sin efectos</span>
            </button>
          )}
          {onOpenAtmospherePresets && (
            <button
              type="button"
              className="modular-card-arrow"
              onClick={onOpenAtmospherePresets}
              aria-label="Presets atmosféricos"
              title="Ver presets de iluminación y clima"
            >
              <ChevronRight size={18} />
            </button>
          )}
        </div>
      </div>

      {/* Row 1: All 6 Weather Types (1-tap toggle) */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <div className="modular-atmo-state" style={{ fontSize: '0.78rem' }}>
          {getWeatherIcon()}
          <span>{getWeatherLabel()}</span>
        </div>
        <div className="modular-chip-row" style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
          {WEATHER_CHIPS.map((w) => {
            const isSelected = weather === w.id;
            return (
              <button
                key={w.id}
                type="button"
                data-testid={`atmo-weather-${w.id}`}
                aria-pressed={isSelected}
                onClick={() => {
                  triggerHaptic('light');
                  onWeatherChange(isSelected && w.id !== 'none' ? 'none' : w.id);
                }}
                style={{
                  padding: '4px 9px',
                  borderRadius: '999px',
                  fontSize: '0.72rem',
                  fontWeight: isSelected ? 800 : 600,
                  border: isSelected
                    ? '1px solid #38bdf8'
                    : '1px solid rgba(148, 163, 184, 0.2)',
                  background: isSelected ? 'rgba(56, 189, 248, 0.22)' : 'rgba(15, 23, 42, 0.6)',
                  color: isSelected ? '#bae6fd' : '#cbd5e1',
                  cursor: 'pointer',
                }}
              >
                {w.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Row 2: Intensity Slider (visible if weather active or default) */}
      <div className="modular-slider-group">
        <div className="modular-slider-label-row">
          <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
            <Droplets size={13} />
            <span>Intensidad</span>
          </span>
          <span className="modular-slider-val">
            {Math.round(localIntensity)}%
          </span>
        </div>
        <input
          className="modular-range-slider"
          aria-label="Intensidad del clima"
          {...intensitySliderProps}
        />
      </div>

      {/* Row 3: Mood / Lighting Tone Palette */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
          Tono / Estado de ánimo
        </span>
        <div className="modular-mood-swatches">
          {LIGHTING_PALETTES.map((palette) => {
            const isActive = lighting === palette.id;
            return (
              <button
                key={palette.id}
                type="button"
                className={`modular-mood-circle ${isActive ? 'active' : ''}`}
                style={{ backgroundColor: palette.color }}
                onClick={() => {
                  triggerHaptic('light');
                  onLightingChange(isActive && palette.id !== 'normal' ? 'normal' : palette.id);
                }}
                title={palette.name}
                aria-label={palette.name}
              >
                {isActive && <Check size={14} color="#ffffff" strokeWidth={3} />}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};
