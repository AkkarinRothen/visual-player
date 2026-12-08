import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import {
  AOE_PRESETS,
  computeAoeGeometry,
  createAoeFromPreset,
  feetToViewBoxUnits,
} from './aoeGeometry';
import { AoeTemplatesLayer } from '../../components/display/AoeTemplatesLayer';
import { StageAoeMenu } from '../../components/master/modularControl/live/StageAoeMenu';
import type { AoeTemplate } from '../../types';

afterEach(() => {
  cleanup();
});

describe('Tactical AoE Templates (Geometry, Display Layer & Master Menu)', () => {
  it('converts feet to viewBox units accurately using 1 cell = 5 ft', () => {
    // 16 columns on 1600px width => 100px per cell (5 ft) => 20 ft = 400 units
    expect(feetToViewBoxUnits(20, 16)).toBeCloseTo(400, 3);
  });

  it('computes valid SVG paths for sphere, cone, cube, and line', () => {
    for (const preset of AOE_PRESETS) {
      const tpl = createAoeFromPreset(preset, 50, 50);
      const geo = computeAoeGeometry(tpl, 12);
      expect(geo.cx).toBe(800);
      expect(geo.cy).toBe(450);
      expect(geo.pathData.startsWith('M ')).toBe(true);
      expect(geo.pathData.endsWith('Z')).toBe(true);
    }
  });

  it('renders active AoE templates with labels in AoeTemplatesLayer', () => {
    const fireball = createAoeFromPreset(AOE_PRESETS[0], 40, 60);
    render(<AoeTemplatesLayer templates={[fireball]} />);
    expect(screen.getByTestId(`aoe-template-${fireball.id}`)).toBeTruthy();
    expect(screen.getByText('Bola de Fuego (20 ft)')).toBeTruthy();
  });

  it('StageAoeMenu adds preset, rotates active template, and clears all', () => {
    const onChange = vi.fn();
    const { rerender } = render(<StageAoeMenu templates={[]} onChangeTemplates={onChange} />);

    fireEvent.click(screen.getByRole('button', { name: 'Plantillas de área de efecto' }));
    fireEvent.click(screen.getByText('Bola de Fuego'));

    expect(onChange).toHaveBeenCalledTimes(1);
    const addedTemplates = onChange.mock.calls[0][0] as AoeTemplate[];
    expect(addedTemplates).toHaveLength(1);
    expect(addedTemplates[0].shape).toBe('sphere');

    rerender(<StageAoeMenu templates={addedTemplates} onChangeTemplates={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'Rotar AoE 45 grados' }));
    expect((onChange.mock.calls[1][0] as AoeTemplate[])[0].angleDeg).toBe(45);

    fireEvent.click(screen.getByText('Limpiar AoE (1)'));
    expect(onChange.mock.calls[2][0]).toEqual([]);
  });
});
