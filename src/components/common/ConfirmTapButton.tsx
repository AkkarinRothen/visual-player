import React, { useEffect, useState } from 'react';
import { triggerHaptic } from '../../utils/haptics';

interface ConfirmTapButtonProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'onClick'> {
  onConfirm: () => void;
  /** Accessible name and tooltip while waiting for the second tap */
  confirmTitle: string;
}

/** Same time window as the Blackout button in the emergency dock */
const DISARM_AFTER_MS = 3500;

/** Button that only acts on a second tap; the first one arms it for a few seconds. */
export const ConfirmTapButton: React.FC<ConfirmTapButtonProps> = ({
  onConfirm,
  confirmTitle,
  className = '',
  title,
  children,
  ...rest
}) => {
  const [isArmed, setIsArmed] = useState(false);

  useEffect(() => {
    if (!isArmed) return;
    const timer = setTimeout(() => setIsArmed(false), DISARM_AFTER_MS);
    return () => clearTimeout(timer);
  }, [isArmed]);

  return (
    <button
      type="button"
      {...rest}
      className={`${className} confirm-tap-btn ${isArmed ? 'is-armed' : ''}`}
      title={isArmed ? confirmTitle : title}
      aria-label={isArmed ? confirmTitle : undefined}
      onClick={() => {
        triggerHaptic('warning');
        setIsArmed(!isArmed);
        if (isArmed) onConfirm();
      }}
    >
      {/* Both labels share one grid cell, so the button keeps its size when armed */}
      <span className="confirm-tap-label" aria-hidden={isArmed}>{children}</span>
      <span className="confirm-tap-question" aria-hidden={!isArmed}>¿Confirmar?</span>
    </button>
  );
};
