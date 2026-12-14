import React from 'react';
import { Music, Play, Pause, SkipBack, SkipForward, Volume2, VolumeX, ChevronRight, Waves } from 'lucide-react';
import type { AmbientLayerState, AmbientSoundscapePreset } from '../../../types';
import { useLiveStreamSlider } from '../../../hooks/useLiveStreamSlider';
import { sessionCommandBus } from '../../../services/sessionCommandBus';

const AMBIENT_LAYER_PRESETS: Array<{ id: AmbientSoundscapePreset; label: string }> = [
  { id: 'none', label: 'Off' },
  { id: 'rain', label: 'Lluvia' },
  { id: 'wind', label: 'Viento' },
  { id: 'fireplace', label: 'Hoguera' },
  { id: 'tavern_murmur', label: 'Taberna' },
  { id: 'dungeon_drone', label: 'Mazmorra' },
];

export interface ModularAudioCardProps {
  trackTitle?: string;
  isPlaying: boolean;
  volume: number; // 0 to 1
  onTogglePlay: () => void;
  onVolumeChange: (volume: number) => void;
  onNextTrack?: () => void;
  onPrevTrack?: () => void;
  onOpenSoundtrack?: () => void;
  ambientLayer?: AmbientLayerState;
  onChangeAmbientLayer?: (next: AmbientLayerState) => void;
}

export const ModularAudioCard: React.FC<ModularAudioCardProps> = ({
  trackTitle,
  isPlaying,
  volume,
  onTogglePlay,
  onVolumeChange,
  onNextTrack,
  onPrevTrack,
  onOpenSoundtrack,
  ambientLayer,
  onChangeAmbientLayer,
}) => {
  const { localValue, sliderProps } = useLiveStreamSlider({
    value: Math.round(volume * 100),
    min: 0,
    max: 100,
    onStreamChange: (val) => {
      sessionCommandBus.dispatchStreamControl('ambientVolume', val / 100);
    },
    onCommit: (val) => {
      onVolumeChange(val / 100);
    },
  });

  const handleToggleMute = () => {
    const nextVal = (localValue > 0 ? 0 : 60);
    sessionCommandBus.dispatchStreamControl('ambientVolume', nextVal / 100);
    onVolumeChange(nextVal / 100);
  };
  return (
    <section className="modular-card" aria-label="Control de Audio">
      <div className="modular-card-header">
        <div className="modular-card-title-group">
          <Music size={18} className="modular-card-icon" style={{ color: '#c084fc' }} />
          <span>Audio</span>
        </div>
        {onOpenSoundtrack && (
          <button
            type="button"
            className="modular-card-arrow"
            onClick={onOpenSoundtrack}
            aria-label="Abrir catálogo de música"
            title="Ver catálogo de música ambiental y efectos"
          >
            <ChevronRight size={18} />
          </button>
        )}
      </div>

      <div className="modular-audio-row">
        <div className="modular-audio-cover">
          <Music size={22} />
        </div>

        <div className="modular-audio-meta">
          <span className="modular-audio-title" title={trackTitle || 'Pista ambiental'}>
            {trackTitle || 'Pista ambiental'}
          </span>
          <span className="modular-audio-subtitle">
            {isPlaying ? 'Reproduciendo en mesa' : 'Pausado'}
          </span>
        </div>

        <div className="modular-audio-controls">
          {onPrevTrack && (
            <button
              type="button"
              className="modular-audio-btn"
              onClick={onPrevTrack}
              title="Pista anterior"
              aria-label="Pista anterior"
            >
              <SkipBack size={15} />
            </button>
          )}

          <button
            type="button"
            className={`modular-audio-btn ${isPlaying ? 'play-pulse' : ''}`}
            onClick={onTogglePlay}
            title={isPlaying ? 'Pausar música' : 'Reproducir música'}
            aria-label={isPlaying ? 'Pausar música' : 'Reproducir música'}
          >
            {isPlaying ? <Pause size={17} /> : <Play size={17} style={{ marginLeft: '2px' }} />}
          </button>

          {onNextTrack && (
            <button
              type="button"
              className="modular-audio-btn"
              onClick={onNextTrack}
              title="Siguiente pista"
              aria-label="Siguiente pista"
            >
              <SkipForward size={15} />
            </button>
          )}
        </div>
      </div>

      {/* Volume slider row */}
      <div className="modular-audio-volume-row">
        <button
          type="button"
          onClick={handleToggleMute}
          style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: 0 }}
          title={localValue === 0 ? 'Activar sonido' : 'Silenciar'}
        >
          {localValue === 0 ? <VolumeX size={16} /> : <Volume2 size={16} />}
        </button>

        <input
          className="modular-range-slider"
          style={{ accentColor: '#c084fc' }}
          aria-label="Volumen de audio"
          {...sliderProps}
        />

        <span style={{ fontSize: '0.75rem', color: '#c084fc', fontWeight: 700, minWidth: '32px', textAlign: 'right' }}>
          {Math.round(localValue)}%
        </span>
      </div>

      {/* Independent Procedural Ambient Soundscape Layer */}
      {onChangeAmbientLayer && (
        <div
          style={{
            marginTop: '10px',
            paddingTop: '10px',
            borderTop: '1px solid rgba(148, 163, 184, 0.16)',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.74rem', color: '#94a3b8', fontWeight: 600 }}>
              <Waves size={14} style={{ color: '#38bdf8' }} />
              Capa ambiental
            </span>
            {ambientLayer?.playing && ambientLayer.preset !== 'none' && (
              <span style={{ fontSize: '0.72rem', color: '#38bdf8', fontWeight: 700 }}>
                {Math.round((ambientLayer.volume ?? 0.4) * 100)}%
              </span>
            )}
          </div>

          <div className="modular-chip-row" style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
            {AMBIENT_LAYER_PRESETS.map((item) => {
              const activePreset = ambientLayer?.playing ? ambientLayer.preset : 'none';
              const isSelected = activePreset === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() =>
                    onChangeAmbientLayer({
                      preset: item.id,
                      playing: item.id !== 'none',
                      volume: ambientLayer?.volume ?? 0.4,
                    })
                  }
                  style={{
                    padding: '4px 8px',
                    borderRadius: '999px',
                    border: `1px solid ${isSelected ? '#38bdf8' : 'rgba(148, 163, 184, 0.25)'}`,
                    background: isSelected ? 'rgba(56, 189, 248, 0.2)' : 'rgba(15, 23, 42, 0.7)',
                    color: isSelected ? '#e0f2fe' : '#cbd5e1',
                    fontSize: '0.72rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          {ambientLayer?.playing && ambientLayer.preset !== 'none' && (
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round((ambientLayer.volume ?? 0.4) * 100)}
              aria-label="Volumen de capa ambiental"
              className="modular-range-slider"
              style={{ accentColor: '#38bdf8' }}
              onChange={(e) =>
                onChangeAmbientLayer({
                  preset: ambientLayer.preset,
                  playing: true,
                  volume: Number(e.target.value) / 100,
                })
              }
            />
          )}
        </div>
      )}
    </section>
  );
};
