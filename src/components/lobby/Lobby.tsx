import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Capacitor } from '@capacitor/core';
import { Camera as NativeCamera, CameraResultType, CameraSource } from '@capacitor/camera';
import { Browser } from '@capacitor/browser';
import { Tv, Smartphone, Sparkles, ArrowRight, Camera, RefreshCw, Trash2, Image, ShieldAlert, Compass, Eye, History, Download, X } from 'lucide-react';
import {
  checkForAppUpdate,
  dismissUpdateBuild,
  type AppUpdateCheckResult,
} from '../../services/appUpdateService';
import { APP_VERSION } from '../../version';
import { sessionRecoveryService, type RecoverySnapshot } from '../../services/sessionRecovery';
import {
  getLastRoomByRole,
  getRoomHistory,
  normalizeRoomCode,
  removeRoomFromHistory,
  type RoomHistoryEntry,
} from '../../services/roomHistoryService';
import {
  getPreferredDeviceRole,
  setPreferredDeviceRole,
} from '../../services/deviceRolePreference';
import { getLatestCheckpoints } from '../../db';
import type { Role, SessionCheckpoint } from '../../types';
import heroImage from '../../assets/hero.png';
import { VisualDialog } from '../ui/VisualDialog';

import type { Html5Qrcode, Html5QrcodeScanner } from 'html5-qrcode';

interface LobbyProps {
  onSelectRole: (role: Role, roomCode?: string, checkpointId?: string) => void;
}

export const Lobby: React.FC<LobbyProps> = ({ onSelectRole }) => {
  const [pinInput, setPinInput] = useState<string>('');
  const [displayPinInput, setDisplayPinInput] = useState<string>('');
  const [roomHistory, setRoomHistory] = useState<RoomHistoryEntry[]>(() => getRoomHistory());
  const [autoOpenDisplay, setAutoOpenDisplay] = useState<boolean>(
    () => getPreferredDeviceRole() === 'display'
  );
  const [updateInfo, setUpdateInfo] = useState<AppUpdateCheckResult | null>(null);
  const [isCheckingUpdate, setIsCheckingUpdate] = useState<boolean>(false);
  const [manualUpdateFeedback, setManualUpdateFeedback] = useState<string | null>(null);
  const [showScanner, setShowScanner] = useState<boolean>(false);
  const [showCameraPrompt, setShowCameraPrompt] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [pendingRecovery, setPendingRecovery] = useState<RecoverySnapshot | null>(null);
  const [recentCheckpoint, setRecentCheckpoint] = useState<SessionCheckpoint | null>(null);
  const [showCheckpointPreview, setShowCheckpointPreview] = useState<boolean>(false);
  const scannerRef = useRef<Html5QrcodeScanner | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    sessionRecoveryService.getPendingRecovery().then((recovery) => {
      if (recovery) {
        setPendingRecovery(recovery);
      }
    });

    getLatestCheckpoints(1).then((cps) => {
      if (cps.length > 0) {
        const latest = cps[0];
        const ageMs = Date.now() - latest.createdAt;
        if (ageMs < 48 * 60 * 60 * 1000) {
          setRecentCheckpoint(latest);
        }
      }
    });

    checkForAppUpdate().then((result) => {
      if (result.status === 'update_available' && !result.dismissed) {
        setUpdateInfo(result);
      }
    }).catch(() => {});
  }, []);

  const handleOpenUpdateUrl = async (url: string) => {
    if (Capacitor.isNativePlatform()) {
      try {
        await Browser.open({ url });
        return;
      } catch {
        // Fallback to window.open
      }
    }
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleManualCheckUpdate = async () => {
    setIsCheckingUpdate(true);
    setManualUpdateFeedback(null);
    const result = await checkForAppUpdate({ force: true });
    setIsCheckingUpdate(false);
    if (result.status === 'update_available') {
      setUpdateInfo({ ...result, dismissed: false });
      setManualUpdateFeedback(null);
    } else if (result.status === 'up_to_date') {
      setManualUpdateFeedback(`Tenés la última versión (v${APP_VERSION})`);
    } else {
      setManualUpdateFeedback('No se pudo comprobar ahora (revisá tu conexión)');
    }
  };

  // Check URL query parameters for auto-join
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const joinCode = params.get('join');
    if (joinCode) {
      onSelectRole('master', joinCode.toUpperCase());
    }
  }, [onSelectRole]);

  const handleScanSuccess = useCallback((decodedText: string) => {
    let code = decodedText.trim();
    try {
      if (decodedText.includes('join=')) {
        if (decodedText.startsWith('http://') || decodedText.startsWith('https://')) {
          const url = new URL(decodedText);
          code = url.searchParams.get('join') || '';
          if (!code && url.hash) {
            const hashParams = new URLSearchParams(url.hash.replace('#', ''));
            code = hashParams.get('join') || '';
          }
        } else {
          const searchParams = new URLSearchParams(decodedText.replace(/^.*\?/, '').replace(/^.*#/, ''));
          code = searchParams.get('join') || decodedText;
        }
      }
    } catch {
      // Keep plain text
    }

    if (code) {
      if (scannerRef.current) {
        scannerRef.current.clear().catch(() => {});
      }
      setShowScanner(false);
      setShowCameraPrompt(false);
      onSelectRole('master', code.toUpperCase().trim());
    }
  }, [onSelectRole]);

  // Setup HTML5 QR Scanner
  useEffect(() => {
    if (showScanner) {
      setCameraError(null);
      let cancelled = false;
      try {
        import('html5-qrcode').then(({ Html5QrcodeScanner }) => {
          if (cancelled) return;
          const scanner = new Html5QrcodeScanner(
            'qr-reader-container',
            { fps: 10, qrbox: { width: 250, height: 250 } },
            false
          );
          scannerRef.current = scanner;

          scanner.render(
            (decodedText) => {
              handleScanSuccess(decodedText);
            },
            (errorMessage) => {
              if (errorMessage && errorMessage.includes('NotAllowedError')) {
                setCameraError('Permiso de cámara denegado. Puedes ingresar el PIN o subir una foto del QR.');
              }
            }
          );
        }).catch(() => {
          setCameraError('No se pudo acceder a la cámara en este dispositivo.');
        });
      } catch {
        setCameraError('No se pudo acceder a la cámara en este dispositivo.');
      }

      return () => {
        cancelled = true;
        if (scannerRef.current) {
          scannerRef.current.clear().catch(() => {});
        }
      };
    }
  }, [handleScanSuccess, showScanner]);

  const handleImageFileScan = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const { Html5Qrcode } = await import('html5-qrcode');
      const html5QrCode: Html5Qrcode = new Html5Qrcode('qr-reader-container-hidden');
      const decodedText = await html5QrCode.scanFile(file, true);
      handleScanSuccess(decodedText);
    } catch {
      setCameraError('No se detectó un código QR válido en la imagen seleccionada.');
    }
  };

  const handleNativeCameraScan = async () => {
    if (!Capacitor.isNativePlatform()) {
      setShowScanner(true);
      return;
    }

    setShowCameraPrompt(false);
    try {
      const photo = await NativeCamera.getPhoto({
        quality: 90,
        allowEditing: false,
        resultType: CameraResultType.DataUrl,
        source: CameraSource.Camera,
      });
      if (!photo.dataUrl) throw new Error('La cámara no devolvió una imagen.');

      const imageBlob = await fetch(photo.dataUrl).then((response) => response.blob());
      const imageFile = new File([imageBlob], 'visual-player-qr.jpg', {
        type: imageBlob.type || 'image/jpeg',
      });
      const { Html5Qrcode } = await import('html5-qrcode');
      const html5QrCode: Html5Qrcode = new Html5Qrcode('qr-reader-container-hidden');
      const decodedText = await html5QrCode.scanFile(imageFile, true);
      handleScanSuccess(decodedText);
    } catch {
      setCameraError('No se detectó un código QR válido. Puedes intentar otra vez o ingresar el PIN manualmente.');
      setShowScanner(true);
    }
  };

  const handleManualPinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const code = normalizeRoomCode(pinInput);
    if (code) {
      onSelectRole('master', code);
    }
  };

  const handleDisplayReopenSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const code = normalizeRoomCode(displayPinInput);
    if (code) {
      onSelectRole('display', code);
    }
  };

  const lastDisplayRoom = getLastRoomByRole('display') || roomHistory[0] || null;

  return (
    <div className="lobby-root">
      <img src={heroImage} alt="" className="lobby-hero-art" aria-hidden="true" />
      <div className="lobby-ambient-bg"></div>

      <div className="lobby-content">
        {/* Brand Hero Header */}
        <header className="lobby-header">
          <div className="lobby-icon-badge">
            <Sparkles size={28} className="text-amber-400" />
          </div>
          <h1 className="lobby-title">Visual Player</h1>
          <p className="lobby-subtitle">
            Plataforma visual inmersiva para sesiones de rol. Conecta tu tablet como pantalla para los jugadores y tu celular como control del Master.
          </p>
        </header>

        {/* Automatic App Update Available Banner */}
        {updateInfo?.status === 'update_available' && updateInfo.remote && !updateInfo.dismissed && (
          <div
            data-testid="lobby-update-banner"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '10px',
              padding: '12px 14px',
              borderRadius: '14px',
              background: 'linear-gradient(135deg, rgba(14, 165, 233, 0.2), rgba(15, 23, 42, 0.92))',
              border: '1px solid rgba(56, 189, 248, 0.45)',
              boxShadow: '0 8px 24px rgba(0, 0, 0, 0.35)',
              marginBottom: '12px',
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', flex: 1, minWidth: '200px' }}>
              <strong style={{ color: '#e0f2fe', fontSize: '0.9rem' }}>
                Nueva actualización disponible (v{updateInfo.remote.version})
              </strong>
              {updateInfo.remote.notes && (
                <span style={{ color: '#cbd5e1', fontSize: '0.78rem' }}>
                  {updateInfo.remote.notes}
                </span>
              )}
              <span style={{ color: '#94a3b8', fontSize: '0.72rem' }}>
                Instalá el APK encima sin desinstalar para conservar tus campañas.
              </span>
            </div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
              <button
                type="button"
                data-testid="lobby-update-download-btn"
                onClick={() => {
                  void handleOpenUpdateUrl(updateInfo.remote!.downloadUrl);
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '8px 13px',
                  borderRadius: '10px',
                  border: '1px solid rgba(56, 189, 248, 0.6)',
                  background: 'rgba(14, 165, 233, 0.25)',
                  color: '#e0f2fe',
                  fontSize: '0.8rem',
                  fontWeight: 800,
                  cursor: 'pointer',
                }}
              >
                <Download size={15} />
                <span>Descargar APK</span>
              </button>
              <button
                type="button"
                data-testid="lobby-update-dismiss-btn"
                aria-label="Ocultar aviso de actualización"
                onClick={() => {
                  dismissUpdateBuild(updateInfo.remote!.buildId);
                  setUpdateInfo(null);
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  background: 'transparent',
                  border: '1px solid rgba(148, 163, 184, 0.28)',
                  borderRadius: '9px',
                  color: '#94a3b8',
                  padding: '7px',
                  cursor: 'pointer',
                }}
              >
                <X size={15} />
              </button>
            </div>
          </div>
        )}

        {/* Interrupted Session Recovery Banner */}
        {pendingRecovery && (
          <div className="recovery-banner">
            <div className="recovery-banner-info">
              <RefreshCw size={22} className="text-amber-400 spin-slow shrink-0" />
              <div>
                <strong className="recovery-banner-title">
                  Sesión previa detectada ({pendingRecovery.roomId})
                </strong>
                <span className="recovery-banner-subtitle">
                  Rol: {pendingRecovery.role === 'master' ? 'Game Master' : 'Pantalla'} • Escena: {pendingRecovery.lastSceneName || 'Aventura Activa'}
                  {pendingRecovery.combatActive ? ' • Combate en curso' : ''}
                </span>
              </div>
            </div>

            <div className="recovery-banner-actions">
              <button
                onClick={() => {
                  sessionRecoveryService.clearRecovery();
                  setPendingRecovery(null);
                }}
                className="recovery-banner-discard"
                title="Descartar sesión previa"
              >
                <Trash2 size={16} />
              </button>

              <button
                onClick={() => onSelectRole(pendingRecovery.role, pendingRecovery.roomId)}
                className="recovery-banner-resume"
              >
                <span>Reanudar</span>
                <ArrowRight size={16} />
              </button>
            </div>
          </div>
        )}

        {/* Recent Session Checkpoint Banner */}
        {!pendingRecovery && recentCheckpoint && (
          <div className="recent-checkpoint-banner">
            <div
              className="recent-checkpoint-thumb"
              style={{ backgroundImage: `url(${recentCheckpoint.state.backgroundUrl})` }}
            >
              <span className={`cp-type-badge ${recentCheckpoint.type}`}>
                {recentCheckpoint.type === 'manual' ? 'MANUAL' : 'AUTO'}
              </span>
            </div>

            <div className="recent-checkpoint-info">
              <span className="recent-checkpoint-kicker">SESIÓN GUARDADA RECIENTE</span>
              <strong className="recent-checkpoint-title">{recentCheckpoint.name}</strong>
              <div className="recent-checkpoint-details">
                <span className="cp-detail-item">
                  <Compass size={13} /> {recentCheckpoint.state.sceneName}
                </span>
                <span className="cp-detail-item">
                  👥 {recentCheckpoint.state.characters?.length || 0} personajes
                </span>
                {recentCheckpoint.state.combatState?.isActive && (
                  <span className="cp-detail-item combat-active">
                    ⚔️ Ronda {recentCheckpoint.state.combatState.round}, Turno {(recentCheckpoint.state.combatState.currentTurnIndex || 0) + 1}
                  </span>
                )}
                {recentCheckpoint.state.ambientPlaying && recentCheckpoint.state.ambientAudioUrl && (
                  <span className="cp-detail-item music-active">
                    🎵 Música
                  </span>
                )}
              </div>
            </div>

            <div className="recent-checkpoint-actions">
              <button
                type="button"
                onClick={() => setShowCheckpointPreview(true)}
                className="btn-checkpoint-preview"
                title="Previsualizar estado guardado"
              >
                <Eye size={16} />
              </button>
              <button
                type="button"
                onClick={() => setRecentCheckpoint(null)}
                className="recovery-banner-discard"
                title="Descartar aviso"
              >
                <Trash2 size={16} />
              </button>
              <button
                type="button"
                onClick={() => onSelectRole('master', undefined, recentCheckpoint.id)}
                className="recent-checkpoint-resume-btn"
              >
                <span>Retomar Sesión</span>
                <ArrowRight size={16} />
              </button>
            </div>
          </div>
        )}

        {/* Checkpoint Preview Modal in Lobby */}
        {showCheckpointPreview && recentCheckpoint && (
          <VisualDialog
            open
            title={`Previsualización: ${recentCheckpoint.name}`}
            className="preview-submodal"
            onOpenChange={(open) => {
              if (!open) setShowCheckpointPreview(false);
            }}
          >
            <div
              className="checkpoint-preview-stage"
              style={{ backgroundImage: `url(${recentCheckpoint.state.backgroundUrl})` }}
            >
              <div className="preview-stage-characters">
                {recentCheckpoint.state.characters.map((ch) => (
                  <div key={ch.id} className="preview-stage-char">
                    <img src={ch.avatarUrl} alt={ch.name} className="char-avatar" />
                    <span>{ch.name}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="preview-meta-details">
              <p>
                <strong>Escenario:</strong> {recentCheckpoint.state.sceneName}
              </p>
              <p>
                <strong>Clima / Iluminación:</strong> {recentCheckpoint.state.weather} / {recentCheckpoint.state.lighting}
              </p>
              <p>
                <strong>Combatientes:</strong> {recentCheckpoint.state.combatState?.combatants?.length || 0}
                {recentCheckpoint.state.combatState?.isActive &&
                  ` (Ronda ${recentCheckpoint.state.combatState.round}, Turno ${(recentCheckpoint.state.combatState.currentTurnIndex || 0) + 1})`}
              </p>
              <p>
                <strong>Música Ambiental:</strong>{' '}
                {recentCheckpoint.state.ambientPlaying && recentCheckpoint.state.ambientAudioUrl
                  ? '🎵 Activa (se reanudará al entrar)'
                  : 'En silencio'}
              </p>
            </div>

            <div className="preview-modal-footer">
              <button
                className="btn-primary full"
                onClick={() => {
                  setShowCheckpointPreview(false);
                  onSelectRole('master', undefined, recentCheckpoint.id);
                }}
              >
                <ArrowRight size={16} />
                <span>Retomar esta Sesión Ahora</span>
              </button>
            </div>
          </VisualDialog>
        )}

        {/* Role Cards Grid */}
        <div className="lobby-cards-grid">
          {/* Card 1: Tablet / Display */}
          <div className="role-card display-card">
            <div className="role-card-inner">
              <div className="role-icon-box">
                <Tv size={36} />
              </div>
              <div className="role-badge">Para la Mesa / Jugadores</div>
              <h2 className="role-title">Pantalla de Escena</h2>
              <p className="role-desc">
                Pon esta pantalla en la tablet frente a tus jugadores para mostrar fondos animados, NPCs, lluvia, relámpagos y música ambiental.
              </p>
              <button className="role-btn btn-display" onClick={() => onSelectRole('display')}>
                <span>Abrir nueva Pantalla</span>
                <ArrowRight size={16} />
              </button>

              {lastDisplayRoom && (
                <button
                  type="button"
                  onClick={() => onSelectRole('display', lastDisplayRoom.roomCode)}
                  data-testid="lobby-reopen-last-display-btn"
                  style={{
                    width: '100%',
                    marginTop: '8px',
                    padding: '9px 14px',
                    borderRadius: '10px',
                    border: '1px solid rgba(251, 191, 36, 0.45)',
                    background: 'rgba(245, 158, 11, 0.14)',
                    color: '#fde68a',
                    fontSize: '0.84rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '7px',
                  }}
                >
                  <RefreshCw size={15} />
                  <span>Reabrir última sala ({lastDisplayRoom.roomCode})</span>
                </button>
              )}

              <form
                onSubmit={handleDisplayReopenSubmit}
                style={{
                  display: 'flex',
                  gap: '6px',
                  width: '100%',
                  marginTop: '8px',
                }}
              >
                <input
                  type="text"
                  value={displayPinInput}
                  onChange={(e) => setDisplayPinInput(e.target.value)}
                  placeholder="Reabrir PIN (ej: VP-QWDX)"
                  aria-label="Reabrir pantalla con código de sala"
                  style={{
                    flex: 1,
                    minWidth: 0,
                    padding: '8px 10px',
                    borderRadius: '9px',
                    border: '1px solid rgba(148, 163, 184, 0.25)',
                    background: 'rgba(15, 23, 42, 0.72)',
                    color: '#f8fafc',
                    fontSize: '0.82rem',
                    fontFamily: 'monospace',
                    textTransform: 'uppercase',
                  }}
                />
                <button
                  type="submit"
                  disabled={!displayPinInput.trim()}
                  data-testid="lobby-reopen-display-submit"
                  style={{
                    padding: '8px 12px',
                    borderRadius: '9px',
                    border: '1px solid rgba(56, 189, 248, 0.4)',
                    background: 'rgba(14, 165, 233, 0.18)',
                    color: '#7dd3fc',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    cursor: displayPinInput.trim() ? 'pointer' : 'not-allowed',
                    opacity: displayPinInput.trim() ? 1 : 0.5,
                    whiteSpace: 'nowrap',
                  }}
                >
                  Reabrir
                </button>
              </form>

              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  width: '100%',
                  marginTop: '10px',
                  fontSize: '0.78rem',
                  color: '#cbd5e1',
                  cursor: 'pointer',
                  userSelect: 'none',
                }}
              >
                <input
                  type="checkbox"
                  data-testid="lobby-auto-display-toggle"
                  checked={autoOpenDisplay}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setAutoOpenDisplay(checked);
                    setPreferredDeviceRole(checked ? 'display' : 'none');
                  }}
                />
                <span>Abrir siempre como Pantalla en esta tablet</span>
              </label>
            </div>
          </div>

          {/* Card 2: Phone / Master Controller */}
          <div className="role-card master-card">
            <div className="role-card-inner">
              <div className="role-icon-box">
                <Smartphone size={36} />
              </div>
              <div className="role-badge master-badge">Para el Game Master</div>
              <h2 className="role-title">Control Remoto</h2>
              <p className="role-desc">
                Controla la sesión en tiempo real desde tu celular: cambia escenas, invoca personajes, notas secretas y disparadores FX.
              </p>

              {(getLastRoomByRole('master') || roomHistory[0]) && (() => {
                const quickRoom = getLastRoomByRole('master') || roomHistory[0];
                return (
                  <button
                    type="button"
                    data-testid="lobby-quick-reconnect-master-btn"
                    onClick={() => onSelectRole('master', quickRoom.roomCode)}
                    style={{
                      width: '100%',
                      marginBottom: '10px',
                      padding: '10px 14px',
                      borderRadius: '11px',
                      border: '1px solid rgba(245, 158, 11, 0.55)',
                      background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.24), rgba(217, 119, 6, 0.16))',
                      color: '#fef3c7',
                      fontSize: '0.86rem',
                      fontWeight: 800,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px',
                      cursor: 'pointer',
                    }}
                  >
                    <RefreshCw size={15} />
                    <span>Reconectar a mi Tablet ({quickRoom.roomCode})</span>
                  </button>
                );
              })()}

              {/* Connect Form */}
              <form onSubmit={handleManualPinSubmit} className="pin-connect-form">
                <div className="pin-input-group">
                  <input
                    type="text"
                    placeholder="Código PIN (Ej. VP-8492)"
                    value={pinInput}
                    onChange={(e) => setPinInput(e.target.value.toUpperCase())}
                    maxLength={12}
                    autoCapitalize="characters"
                    autoCorrect="off"
                    spellCheck={false}
                    className="lobby-pin-input"
                  />
                  <button type="submit" className="pin-submit-btn" title="Conectar">
                    <ArrowRight size={18} />
                  </button>
                </div>

                <div className="or-divider">
                  <span>o escanea con la cámara</span>
                </div>

                <button
                  type="button"
                  className="qr-scan-btn"
                  onClick={() => setShowCameraPrompt(true)}
                >
                  <Camera size={18} />
                  <span>Escanear Código QR</span>
                </button>
              </form>
            </div>
          </div>

          {/* Card 3: Taller de Preparación & Biblioteca */}
          <div className="role-card workshop-card" onClick={() => onSelectRole('workshop')} style={{ cursor: 'pointer' }}>
            <div className="role-card-inner">
              <div className="role-icon-box workshop-icon-box" style={{ color: '#fbbf24', background: 'rgba(245, 158, 11, 0.15)' }}>
                <Compass size={36} />
              </div>
              <div className="role-badge" style={{ color: '#fbbf24', background: 'rgba(245, 158, 11, 0.15)' }}>
                Crear sin conectar Mesa
              </div>
              <h2 className="role-title">Preparar Escenas</h2>
              <p className="role-desc">
                Crea escenarios, importa fotos locales de tu celular, organiza personajes y ten tus campañas listas sin necesidad de conectar una Mesa.
              </p>
              <button className="role-btn btn-workshop" style={{ background: 'linear-gradient(135deg, #d97706, #b45309)', color: '#fff', border: 'none' }}>
                <span>Abrir Taller de Preparación</span>
                <ArrowRight size={16} />
              </button>
            </div>
          </div>
        </div>

        {/* Persistent Room History Section */}
        {roomHistory.length > 0 && (
          <section
            aria-label="Historial de salas recientes"
            data-testid="lobby-room-history"
            style={{
              width: '100%',
              marginTop: '20px',
              padding: '14px 16px',
              borderRadius: '16px',
              background: 'var(--vp-surface-2, rgba(18, 22, 36, 0.88))',
              border: '1px solid var(--vp-border-subtle, rgba(148, 163, 184, 0.18))',
              textAlign: 'left',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontSize: '0.84rem', fontWeight: 700, color: '#fbbf24' }}>
                <History size={16} />
                <span>Historial de salas recientes ({roomHistory.length})</span>
              </div>
              <span style={{ fontSize: '0.74rem', color: '#94a3b8' }}>
                Retomá cualquier código en Pantalla o Control
              </span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '8px' }}>
              {roomHistory.map((item) => {
                const minsAgo = Math.max(0, Math.floor((Date.now() - item.lastUsedAt) / 60000));
                const timeLabel =
                  minsAgo < 1
                    ? 'Hace instantes'
                    : minsAgo < 60
                    ? `Hace ${minsAgo} min`
                    : minsAgo < 1440
                    ? `Hace ${Math.floor(minsAgo / 60)} h`
                    : `Hace ${Math.floor(minsAgo / 1440)} d`;
                return (
                  <div
                    key={item.roomCode}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '8px',
                      padding: '10px 12px',
                      borderRadius: '12px',
                      background: 'rgba(15, 23, 42, 0.72)',
                      border: '1px solid rgba(148, 163, 184, 0.18)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontFamily: 'monospace', fontSize: '0.95rem', fontWeight: 800, color: '#fde68a', letterSpacing: '0.06em' }}>
                          {item.roomCode}
                        </div>
                        <div style={{ fontSize: '0.73rem', color: '#94a3b8', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {item.lastSceneName || item.campaignTitle || (item.lastRole === 'display' ? 'Pantalla de Mesa' : 'Control Remoto')} · {timeLabel}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setRoomHistory(removeRoomFromHistory(item.roomCode))}
                        aria-label={`Quitar sala ${item.roomCode} del historial`}
                        title="Quitar del historial"
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: '#64748b',
                          cursor: 'pointer',
                          padding: '4px',
                        }}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>

                    <div style={{ display: 'flex', gap: '6px' }}>
                      <button
                        type="button"
                        onClick={() => onSelectRole('display', item.roomCode)}
                        style={{
                          flex: 1,
                          padding: '6px 8px',
                          borderRadius: '8px',
                          border: '1px solid rgba(56, 189, 248, 0.35)',
                          background: 'rgba(14, 165, 233, 0.16)',
                          color: '#7dd3fc',
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '5px',
                        }}
                      >
                        <Tv size={13} />
                        <span>Abrir Pantalla</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onSelectRole('master', item.roomCode)}
                        style={{
                          flex: 1,
                          padding: '6px 8px',
                          borderRadius: '8px',
                          border: '1px solid rgba(245, 158, 11, 0.35)',
                          background: 'rgba(245, 158, 11, 0.14)',
                          color: '#fde68a',
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '5px',
                        }}
                      >
                        <Smartphone size={13} />
                        <span>Conectar Control</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Discreet Version & Manual Update Check Footer */}
        <footer
          style={{
            marginTop: '18px',
            paddingTop: '12px',
            borderTop: '1px solid rgba(148, 163, 184, 0.14)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexWrap: 'wrap',
            gap: '10px',
            color: '#94a3b8',
            fontSize: '0.76rem',
          }}
        >
          <span>Visual Player v{APP_VERSION}</span>
          <button
            type="button"
            data-testid="lobby-check-update-btn"
            disabled={isCheckingUpdate}
            onClick={() => {
              void handleManualCheckUpdate();
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              padding: '4px 10px',
              borderRadius: '999px',
              border: '1px solid rgba(148, 163, 184, 0.25)',
              background: 'rgba(15, 23, 42, 0.65)',
              color: '#cbd5e1',
              fontSize: '0.74rem',
              fontWeight: 600,
              cursor: isCheckingUpdate ? 'wait' : 'pointer',
            }}
          >
            <RefreshCw size={12} className={isCheckingUpdate ? 'animate-spin' : ''} />
            <span>{isCheckingUpdate ? 'Buscando...' : 'Buscar actualización'}</span>
          </button>
          {manualUpdateFeedback && (
            <span style={{ color: '#6ee7b7', fontWeight: 600 }}>{manualUpdateFeedback}</span>
          )}
        </footer>
      </div>

      {/* Hidden container for image file scanning */}
      <div id="qr-reader-container-hidden" style={{ display: 'none' }}></div>
      <input
        type="file"
        ref={fileInputRef}
        accept="image/*"
        style={{ display: 'none' }}
        onChange={handleImageFileScan}
      />

      {/* 1. Camera Permission Explanation Pre-Modal */}
      {showCameraPrompt && !showScanner && (
        <VisualDialog
          open
          title="Escanear QR de la Mesa"
          className="camera-prompt-modal"
          onOpenChange={(open) => {
            if (!open) setShowCameraPrompt(false);
          }}
        >
            <div className="camera-dialog-intro">
              <div className="camera-dialog-icon">
                <Camera size={22} />
              </div>
              <span>Conexión instantánea de Director</span>
            </div>

            <p className="camera-dialog-copy">
              Se solicitará permiso para usar la cámara de tu dispositivo y leer el código QR mostrado en la pantalla de la Mesa.
            </p>

            <div className="camera-dialog-actions">
              <button
                type="button"
                onClick={handleNativeCameraScan}
                className="camera-primary-action"
              >
                <Camera size={18} />
                <span>Activar Cámara y Escanear</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="camera-secondary-action"
              >
                <Image size={16} />
                <span>Subir Foto del Código QR</span>
              </button>
            </div>
        </VisualDialog>
      )}

      {/* 2. QR Scanner Modal */}
      {showScanner && (
        <VisualDialog
          open
          title="Escanear QR de la Mesa"
          className="scanner-modal"
          onOpenChange={(open) => {
            if (!open) setShowScanner(false);
          }}
        >
            {cameraError ? (
              <div className="camera-error-panel">
                <div className="camera-error-icon">
                  <ShieldAlert size={28} />
                </div>
                <h3>Acceso a Cámara no Disponible</h3>
                <p>{cameraError}</p>
                <div className="camera-error-actions">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="camera-primary-action"
                  >
                    Subir Imagen del QR
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowScanner(false)}
                    className="camera-secondary-action"
                  >
                    Ingresar PIN Manualmente
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div id="qr-reader-container" className="qr-reader-view"></div>
                <div className="scanner-fallback-row">
                  <span>¿Problemas con la cámara?</span>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="scanner-fallback-button"
                  >
                    <Image size={14} />
                    <span>Subir foto de QR</span>
                  </button>
                </div>
              </>
            )}
        </VisualDialog>
      )}
    </div>
  );
};
