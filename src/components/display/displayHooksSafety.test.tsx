import { describe, it, expect, afterEach } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import { CinematicDialogueLayer } from './CinematicDialogueLayer';
import { InitiativeRibbon } from './InitiativeRibbon';
import type { CinematicDialogue, CombatState } from '../../types';

afterEach(() => {
  cleanup();
});

describe('Display layers Rules-of-Hooks transition safety', () => {
  it('CinematicDialogueLayer toggles null -> visible -> hidden -> visible without hook count mismatch', () => {
    const visibleDialogue: CinematicDialogue = {
      id: 'dlg-1',
      speakerName: 'Posadero',
      text: 'Bienvenidos a la taberna del dragón dormido.',
      style: 'speech',
      visible: true,
      isCompleted: true,
    };

    const { rerender, queryByText } = render(<CinematicDialogueLayer dialogue={null} />);
    expect(queryByText(visibleDialogue.text)).toBeNull();

    rerender(<CinematicDialogueLayer dialogue={visibleDialogue} />);
    expect(queryByText(visibleDialogue.text)).not.toBeNull();

    rerender(<CinematicDialogueLayer dialogue={{ ...visibleDialogue, visible: false }} />);
    expect(queryByText(visibleDialogue.text)).toBeNull();

    rerender(<CinematicDialogueLayer dialogue={{ ...visibleDialogue, id: 'dlg-2', visible: true }} />);
    expect(queryByText(visibleDialogue.text)).not.toBeNull();
  });

  it('InitiativeRibbon toggles inactive -> active -> inactive -> active without hook count mismatch', () => {
    const inactiveCombat: CombatState = {
      isActive: false,
      round: 1,
      currentTurnIndex: 0,
      combatants: [],
      turnTimerSeconds: 60,
      showTurnTimerToPlayers: true,
    };

    const activeCombat: CombatState = {
      ...inactiveCombat,
      isActive: true,
      combatants: [
        {
          id: 'c-1',
          name: 'Lyra',
          type: 'ally',
          initiative: 18,
          currentHp: 24,
          maxHp: 24,
          conditions: [],
        },
      ],
    };

    const { rerender, queryByText } = render(<InitiativeRibbon combatState={inactiveCombat} />);
    expect(queryByText('Lyra')).toBeNull();

    rerender(<InitiativeRibbon combatState={activeCombat} />);
    expect(queryByText('Lyra')).not.toBeNull();

    rerender(<InitiativeRibbon combatState={inactiveCombat} />);
    expect(queryByText('Lyra')).toBeNull();

    rerender(<InitiativeRibbon combatState={{ ...activeCombat, round: 2 }} />);
    expect(queryByText('Lyra')).not.toBeNull();
  });
});
