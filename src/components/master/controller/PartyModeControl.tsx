import React, { useEffect, useState } from 'react';
import { Monitor, Moon, Palette, Smartphone, Sun, X } from 'lucide-react';
import { applyUiTheme, getStoredUiTheme, UI_THEMES, type UiThemeId } from '../../../services/uiThemeService';
import {
  FloatingFocusManager,
  FloatingPortal,
  autoUpdate,
  flip,
  offset,
  shift,
  useClick,
  useDismiss,
  useFloating,
  useInteractions,
  useRole,
} from '@floating-ui/react';
import { getPlatformBridge } from '../../../platform';

export interface PartyModeControlProps {
  partyMode: boolean;
  setPartyMode: React.Dispatch<React.SetStateAction<boolean>>;
  partyMenuOpen: boolean;
  setPartyMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
  partyControlsVisible: boolean;
  setPartyControlsVisible: React.Dispatch<React.SetStateAction<boolean>>;
  partyKeepAwake: boolean;
  setPartyKeepAwake: React.Dispatch<React.SetStateAction<boolean>>;
  partyImmersive: boolean;
  setPartyImmersive: React.Dispatch<React.SetStateAction<boolean>>;
}

export const PartyModeControl: React.FC<PartyModeControlProps> = ({
  partyMode,
  setPartyMode,
  partyMenuOpen,
  setPartyMenuOpen,
  partyControlsVisible,
  setPartyControlsVisible,
  partyKeepAwake,
  setPartyKeepAwake,
  partyImmersive,
  setPartyImmersive,
}) => {
  const [activeTheme, setActiveTheme] = useState<UiThemeId>(() => getStoredUiTheme());

  useEffect(() => {
    const onThemeChange = (e: Event) => {
      const next = (e as CustomEvent<UiThemeId>).detail;
      if (next) setActiveTheme(next);
    };
    window.addEventListener('vp:theme-change', onThemeChange);
    return () => window.removeEventListener('vp:theme-change', onThemeChange);
  }, []);

  // Android tabletop mode: keep the control surface awake and optionally immersive.
  useEffect(() => {
    const bridge = getPlatformBridge();
    void bridge.screen.setKeepAwake(partyMode && partyKeepAwake);
    void bridge.screen.setImmersive(partyMode && partyImmersive);

    return () => {
      void bridge.screen.setKeepAwake(false);
      void bridge.screen.setImmersive(false);
    };
  }, [partyMode, partyKeepAwake, partyImmersive]);

  const { refs, floatingStyles, context } = useFloating({
    open: partyMenuOpen,
    onOpenChange: setPartyMenuOpen,
    placement: 'top-end',
    whileElementsMounted: autoUpdate,
    middleware: [offset(8), flip({ padding: 8 }), shift({ padding: 8 })],
  });
  const click = useClick(context);
  const dismiss = useDismiss(context);
  const role = useRole(context, { role: 'dialog' });
  const { getReferenceProps, getFloatingProps } = useInteractions([click, dismiss, role]);

  return (
    <aside className={`party-mode-control ${partyMenuOpen ? 'open' : ''}`} aria-label="Modo Partida">
      {partyMenuOpen && (
        <FloatingPortal>
          <FloatingFocusManager context={context} modal={false}>
            <div
              ref={refs.setFloating}
              style={floatingStyles}
              {...getFloatingProps({ 'aria-label': 'Opciones del Modo Partida' })}
              className="party-mode-menu"
            >
          <div className="party-mode-menu-header">
            <div>
              <span className="party-mode-eyebrow">Android / Mesa</span>
              <strong>Modo Partida</strong>
            </div>
            <button
              type="button"
              className="party-mode-close"
              onClick={() => setPartyMenuOpen(false)}
              aria-label="Cerrar menú del Modo Partida"
            >
              <X size={17} />
            </button>
          </div>
          <button
            type="button"
            className={`party-mode-option ${partyKeepAwake ? 'active' : ''}`}
            onClick={() => setPartyKeepAwake((current) => !current)}
          >
            {partyKeepAwake ? <Sun size={18} /> : <Moon size={18} />}
            <span>Pantalla activa</span>
            <small>{partyKeepAwake ? 'Activada' : 'Apagada'}</small>
          </button>
          <button
            type="button"
            className={`party-mode-option ${partyImmersive ? 'active' : ''}`}
            onClick={() => setPartyImmersive((current) => !current)}
          >
            <Monitor size={18} />
            <span>Pantalla completa</span>
            <small>{partyImmersive ? 'Activada' : 'Apagada'}</small>
          </button>
          <button
            type="button"
            className={`party-mode-option ${!partyControlsVisible ? 'active' : ''}`}
            onClick={() => setPartyControlsVisible((current) => !current)}
          >
            <Smartphone size={18} />
            <span>{partyControlsVisible ? 'Ocultar controles' : 'Mostrar controles'}</span>
            <small>{partyControlsVisible ? 'Consola visible' : 'Solo escena'}</small>
          </button>

          <div
            style={{
              borderTop: '1px solid rgba(148, 163, 184, 0.16)',
              paddingTop: '8px',
              marginTop: '2px',
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.72rem', fontWeight: 700, color: '#94a3b8', padding: '0 4px' }}>
              <Palette size={14} />
              <span>Tema de consola</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '5px' }}>
              {UI_THEMES.map((theme) => {
                const isSelected = activeTheme === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => {
                      const applied = applyUiTheme(theme.id);
                      setActiveTheme(applied);
                    }}
                    title={theme.hint}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '6px 8px',
                      borderRadius: '8px',
                      border: `1px solid ${isSelected ? theme.swatch : 'rgba(148, 163, 184, 0.22)'}`,
                      background: isSelected ? 'rgba(255, 255, 255, 0.08)' : 'rgba(15, 23, 42, 0.65)',
                      color: '#f8fafc',
                      fontSize: '0.72rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                  >
                    <span
                      aria-hidden="true"
                      style={{
                        width: '10px',
                        height: '10px',
                        borderRadius: '999px',
                        background: theme.swatch,
                        flexShrink: 0,
                        boxShadow: `0 0 8px ${theme.swatch}`,
                      }}
                    />
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {theme.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
          <button
            type="button"
            className="party-mode-exit"
            onClick={() => {
              setPartyMode(false);
              setPartyMenuOpen(false);
              setPartyControlsVisible(true);
            }}
          >
            Salir del Modo Partida
          </button>
            </div>
          </FloatingFocusManager>
        </FloatingPortal>
      )}
      <button
        type="button"
        ref={refs.setReference}
        {...getReferenceProps({
          onClick: () => {
            if (!partyMode) setPartyMode(true);
          },
        })}
        className={`party-mode-trigger ${partyMode ? 'active' : ''}`}
        aria-expanded={partyMenuOpen}
        aria-label={partyMode ? 'Abrir opciones del Modo Partida' : 'Activar Modo Partida'}
      >
        <Monitor size={17} />
        <span>{partyMode ? 'Mesa' : 'Modo mesa'}</span>
      </button>
    </aside>
  );
};
