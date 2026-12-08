import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { soundEngine } from './soundEngine';
import { ModularAudioCard } from '../components/master/modularControl/ModularAudioCard';

afterEach(() => {
  cleanup();
  soundEngine.stopAmbient();
});

describe('Multilayer Audio (Procedural Ambient Soundscape + ModularAudioCard)', () => {
  it('activates, adjusts volume, and stops independent ambient layer cleanly', () => {
    soundEngine.setAmbientLayer('rain', true, 0.6);
    expect(soundEngine.getAmbientLayerState()).toEqual({
      preset: 'rain',
      playing: true,
      volume: 0.6,
    });

    soundEngine.setAmbientLayer('rain', true, 0.25);
    expect(soundEngine.getAmbientLayerState().volume).toBe(0.25);

    soundEngine.stopAmbient();
    expect(soundEngine.getAmbientLayerState()).toEqual({
      preset: 'none',
      playing: false,
      volume: 0.25,
    });
  });

  it('ModularAudioCard lets the DM toggle multilayer presets and adjust independent volume', () => {
    const onChangeAmbientLayer = vi.fn();
    const { rerender } = render(
      <ModularAudioCard
        trackTitle="Combate Épico"
        isPlaying={true}
        volume={0.7}
        onTogglePlay={vi.fn()}
        onVolumeChange={vi.fn()}
        ambientLayer={{ preset: 'none', playing: false, volume: 0.4 }}
        onChangeAmbientLayer={onChangeAmbientLayer}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Lluvia' }));
    expect(onChangeAmbientLayer).toHaveBeenCalledWith({
      preset: 'rain',
      playing: true,
      volume: 0.4,
    });

    rerender(
      <ModularAudioCard
        trackTitle="Combate Épico"
        isPlaying={true}
        volume={0.7}
        onTogglePlay={vi.fn()}
        onVolumeChange={vi.fn()}
        ambientLayer={{ preset: 'rain', playing: true, volume: 0.4 }}
        onChangeAmbientLayer={onChangeAmbientLayer}
      />
    );

    const layerSlider = screen.getByLabelText('Volumen de capa ambiental');
    fireEvent.change(layerSlider, { target: { value: '75' } });
    expect(onChangeAmbientLayer).toHaveBeenCalledWith({
      preset: 'rain',
      playing: true,
      volume: 0.75,
    });

    fireEvent.click(screen.getByRole('button', { name: 'Off' }));
    expect(onChangeAmbientLayer).toHaveBeenCalledWith({
      preset: 'none',
      playing: false,
      volume: 0.4,
    });
  });
});
