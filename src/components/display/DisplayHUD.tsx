import React from 'react';
import { Wifi, WifiOff, Activity, Eye, Maximize2, Minimize2, RotateCw, Lock } from 'lucide-react';
import type { ConnectionStatus } from '../../types';

interface DisplayHUDProps {
  showControls: boolean;
  connectionStatus: ConnectionStatus;
  latencyMs: number;
  roomCode: string;
  isOverlayMinimized: boolean;
  isFullscreen: boolean;
  isRotated180?: boolean;
  onOpenDiagnostic: () => void;
  onRestoreOverlay: () => void;
  onToggleFullscreen: () => void;
  onToggleRotate180?: () => void;
  onEnableTableLock?: () => void;
  onExitToLobby?: () => void;
}

export const DisplayHUD: React.FC<DisplayHUDProps> = ({
  showControls,
  connectionStatus,
  latencyMs,
  roomCode,
  isOverlayMinimized,
  isFullscreen,
  isRotated180 = false,
  onOpenDiagnostic,
  onRestoreOverlay,
  onToggleFullscreen,
  onToggleRotate180,
  onEnableTableLock,
  onExitToLobby,
}) => {
  return (
    <div className={`display-hud ${showControls ? 'visible' : 'hidden'}`}>
      <div className="hud-left" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <button
          type="button"
          onClick={onOpenDiagnostic}
          className={`connection-pill ${connectionStatus}`}
          style={{ cursor: 'pointer', textAlign: 'left' }}
          title="Abrir Diagnóstico de Conexión"
        >
          {connectionStatus === 'connected' ? (
            <>
              <Wifi size={16} className="text-emerald-400" />
              <span>Master Conectado</span>
              {latencyMs > 0 && (
                <span className="latency-badge">
                  <Activity size={12} /> {latencyMs}ms
                </span>
              )}
            </>
          ) : connectionStatus === 'connecting' ? (
            <>
              <div className="radar-dot"></div>
              <span>Sala: <strong>{roomCode}</strong></span>
            </>
          ) : (
            <>
              <WifiOff size={16} className="text-amber-400" />
              <span>Esperando Master (PIN: {roomCode})</span>
            </>
          )}
        </button>

        {/* Re-open QR Button if minimized */}
        {isOverlayMinimized && (
          <button
            onClick={onRestoreOverlay}
            className="hud-btn"
            style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px' }}
            title="Mostrar Código QR y PIN"
          >
            <Eye size={15} />
            <span>Ver QR ({roomCode})</span>
          </button>
        )}
      </div>

      <div className="hud-right">
        {onToggleRotate180 && (
          <button
            type="button"
            data-testid="display-rotate-180-btn"
            className="hud-btn icon-btn"
            onClick={onToggleRotate180}
            aria-pressed={isRotated180}
            aria-label="Rotar pantalla 180 grados"
            title={isRotated180 ? 'Restaurar orientación normal' : 'Rotar pantalla 180° (ideal si la tablet está enchufada al revés)'}
            style={{
              color: isRotated180 ? '#fbbf24' : undefined,
              borderColor: isRotated180 ? 'rgba(251, 191, 36, 0.55)' : undefined,
            }}
          >
            <RotateCw size={16} />
          </button>
        )}
        {onEnableTableLock && (
          <button
            type="button"
            data-testid="display-table-lock-btn"
            className="hud-btn"
            onClick={onEnableTableLock}
            aria-label="Bloquear Mesa contra toques accidentales"
            title="Ocultar controles y bloquear toques accidentales (triple toque para desbloquear)"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '13px' }}
          >
            <Lock size={15} />
            <span>Bloquear Mesa</span>
          </button>
        )}
        {onExitToLobby && (
          <button className="hud-btn" onClick={onExitToLobby} title="Volver al Lobby">
            Salir
          </button>
        )}
        <button className="hud-btn icon-btn" onClick={onToggleFullscreen} title="Pantalla Completa">
          {isFullscreen ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
        </button>
      </div>
    </div>
  );
};
