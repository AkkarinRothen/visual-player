import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ConfirmTapButton } from './ConfirmTapButton';

describe('ConfirmTapButton', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const setup = () => {
    const onConfirm = vi.fn();
    render(
      <ConfirmTapButton onConfirm={onConfirm} title="Restablecer" confirmTitle="Confirmar restablecer" data-testid="btn">
        Restablecer
      </ConfirmTapButton>
    );
    return { onConfirm, button: screen.getByTestId('btn') };
  };

  it('only acts on the second tap', () => {
    const { onConfirm, button } = setup();

    fireEvent.click(button);
    expect(onConfirm).not.toHaveBeenCalled();
    expect(button.getAttribute('aria-label')).toBe('Confirmar restablecer');

    fireEvent.click(button);
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(button.getAttribute('aria-label')).toBeNull();
  });

  it('forgets the first tap after a few seconds', () => {
    const { onConfirm, button } = setup();

    fireEvent.click(button);
    act(() => {
      vi.advanceTimersByTime(3600);
    });
    fireEvent.click(button);

    expect(onConfirm).not.toHaveBeenCalled();
  });
});
