import React, { useState, useEffect, useRef, useMemo } from 'react';
import type { DisplayState } from '../../types';
import { db } from '../../db';
import { AtmosphereCanvas } from '../canvas/AtmosphereCanvas';
import { DisplayCharactersLayer } from './DisplayCharactersLayer';
import { SceneLightsLayer } from './SceneLightsLayer';
import { ZoneEmittersLayer } from './ZoneEmittersLayer';
import { CinematicDialogueLayer } from './CinematicDialogueLayer';
import { InitiativeRibbon } from './InitiativeRibbon';
import { AoeTemplatesLayer } from './AoeTemplatesLayer';
import { computeDialogueGeometry } from '../../domain/display/dialogueGeometry';
import { toCssUrl } from '../../domain/display/cssUrl';
import { backgroundOffsetTransform } from '../../domain/display/stageCoordinates';

export interface StageViewportProps {
  state: DisplayState;
  prevBg?: string | null;
  isCrossfading?: boolean;
  aspectRatio?: number; // Target aspect ratio (width / height), default 16 / 9
  isScaledPreview?: boolean; // When true, fits inside parent container using scale transform
  isDmPreview?: boolean; // When true, renders DM-only translucent Fog of War instead of opaque fog
  showBanner?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

export const StageViewport: React.FC<StageViewportProps> = ({
  state,
  prevBg: propPrevBg,
  isCrossfading: propIsCrossfading,
  aspectRatio = 16 / 9,
  isScaledPreview = false,
  isDmPreview = false,
  showBanner = true,
  className = '',
  style = {},
}) => {
  // ── Background Crossfade State ──
  const [internalActiveBg, setInternalActiveBg] = useState(state.backgroundUrl);
  const [internalPrevBg, setInternalPrevBg] = useState<string | null>(null);
  const [internalIsCrossfading, setInternalIsCrossfading] = useState(false);

  // ── Ephemeral Live Stage Ping (auto-hides after 2.4s) ──
  const [visiblePingId, setVisiblePingId] = useState<string | null>(null);
  useEffect(() => {
    const ping = state.stagePing;
    if (!ping?.id) {
      setVisiblePingId(null);
      return;
    }
    const ageMs = Date.now() - ping.timestamp;
    if (ageMs > 2600) {
      setVisiblePingId(null);
      return;
    }
    setVisiblePingId(ping.id);
    const remaining = Math.max(300, 2400 - Math.max(0, ageMs));
    const timer = setTimeout(() => {
      setVisiblePingId((cur) => (cur === ping.id ? null : cur));
    }, remaining);
    return () => clearTimeout(timer);
  }, [state.stagePing]);

  const [dipToBlackActive, setDipToBlackActive] = useState(false);

  useEffect(() => {
    if (state.backgroundUrl && state.backgroundUrl !== internalActiveBg) {
      const style = state.sceneTransitionStyle || 'fade';
      if (style === 'cut') {
        setInternalPrevBg(null);
        setInternalActiveBg(state.backgroundUrl);
        setInternalIsCrossfading(false);
        setDipToBlackActive(false);
        return;
      }
      if (style === 'dip_black') {
        setInternalPrevBg(null);
        setInternalActiveBg(state.backgroundUrl);
        setInternalIsCrossfading(false);
        setDipToBlackActive(true);
        const timer = setTimeout(() => {
          setDipToBlackActive(false);
        }, 650);
        return () => clearTimeout(timer);
      }
      setInternalPrevBg(internalActiveBg);
      setInternalActiveBg(state.backgroundUrl);
      setInternalIsCrossfading(true);
      const timer = setTimeout(() => {
        setInternalIsCrossfading(false);
        setInternalPrevBg(null);
      }, 900);
      return () => clearTimeout(timer);
    }
  }, [state.backgroundUrl, internalActiveBg, state.sceneTransitionStyle]);

  const activeBg = state.backgroundUrl || internalActiveBg;
  const prevBg = propPrevBg !== undefined ? propPrevBg : internalPrevBg;
  const isCrossfading = propIsCrossfading !== undefined ? propIsCrossfading : internalIsCrossfading;

  // The outgoing background keeps its own adjustment while it fades out.
  const activeBgTransform = backgroundOffsetTransform(state.backgroundOffset, state.fitMode);
  // The fade-in animation also sets transform, so it reads the adjustment from this variable.
  const activeBgStyle = activeBgTransform
    ? ({ transform: activeBgTransform, '--bg-adjust': activeBgTransform } as React.CSSProperties)
    : undefined;
  const shownBgRef = useRef<{ url: string; transform?: string }>({ url: activeBg, transform: activeBgTransform });
  const [outgoingBg, setOutgoingBg] = useState<{ url: string; transform?: string } | null>(null);
  useEffect(() => {
    if (shownBgRef.current.url !== activeBg) setOutgoingBg(shownBgRef.current);
    shownBgRef.current = { url: activeBg, transform: activeBgTransform };
  }, [activeBg, activeBgTransform]);

  // ── Video Background Subsystem ──
  const isVideoBackground =
    state.backgroundType === 'video' ||
    Boolean(state.videoConfig?.videoAssetId) ||
    Boolean(state.backgroundUrl?.startsWith('data:video/')) ||
    Boolean(state.backgroundUrl && /\.(mp4|webm)($|\?)/i.test(state.backgroundUrl));

  const [resolvedVideoUrl, setResolvedVideoUrl] = useState<string | null>(null);
  const [isVideoPlaying, setIsVideoPlaying] = useState<boolean>(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    let isCancelled = false;

    if (!isVideoBackground) {
      setResolvedVideoUrl(null);
      setIsVideoPlaying(false);
      return;
    }

    if (
      state.backgroundUrl?.startsWith('data:video/') ||
      state.backgroundUrl?.startsWith('blob:') ||
      (state.backgroundUrl && /\.(mp4|webm)($|\?)/i.test(state.backgroundUrl))
    ) {
      setResolvedVideoUrl(state.backgroundUrl);
      return;
    }

    const assetId = state.videoConfig?.videoAssetId;
    if (assetId) {
      db.assets
        .get(assetId)
        .then((asset) => {
          if (!isCancelled && asset?.dataUrl) {
            setResolvedVideoUrl(asset.dataUrl);
          }
        })
        .catch((err) => {
          console.warn('[StageViewport] Could not load video asset from DB:', err);
        });
    }

    return () => {
      isCancelled = true;
    };
  }, [isVideoBackground, state.videoConfig?.videoAssetId, state.backgroundUrl]);

  // Pause / resume on blackout
  useEffect(() => {
    if (!videoRef.current) return;
    if (state.isBlackout) {
      videoRef.current.pause();
    } else if (resolvedVideoUrl) {
      const playPromise = videoRef.current.play();
      if (playPromise !== undefined && typeof playPromise?.catch === 'function') {
        playPromise.catch(() => {});
      }
    }
  }, [state.isBlackout, resolvedVideoUrl]);

  // ── Camera Transform Calculations ──
  const cameraFocal = state.camera?.focalPoint || state.focalPoint || { x: 50, y: 50 };
  const cameraZoom = state.camera?.zoom ?? state.zoom ?? 1.0;
  const isReducedMotion =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cameraDurationMs = isReducedMotion ? 0 : state.cameraTransition?.durationMs ?? 800;

  // ── Scaled Preview Fit Calculation ──
  const containerRef = useRef<HTMLDivElement>(null);
  const [scaleFactor, setScaleFactor] = useState(1);

  // Logical 16:9 reference resolution (uniform scaling, zero distortion, zero unintentional crop)
  const LOGICAL_STAGE_WIDTH = 1920;
  const LOGICAL_STAGE_HEIGHT = 1080;

  useEffect(() => {
    if (!isScaledPreview || !containerRef.current) return;

    const updateScale = () => {
      if (!containerRef.current) return;
      const { clientWidth, clientHeight } = containerRef.current;
      if (clientWidth === 0 || clientHeight === 0) return;

      const scaleX = clientWidth / LOGICAL_STAGE_WIDTH;
      const scaleY = clientHeight / LOGICAL_STAGE_HEIGHT;
      // Fit contained inside the wrapper with neutral bands
      setScaleFactor(Math.min(scaleX, scaleY));
    };

    updateScale();
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(updateScale);
      observer.observe(containerRef.current);
      return () => observer.disconnect();
    }
  }, [isScaledPreview]);

  const isPortrait = aspectRatio < 1;

  const viewportContent = (
    <div
      className="stage-camera-viewport w-full h-full relative"
      style={{
        transformOrigin: `${cameraFocal.x}% ${cameraFocal.y}%`,
        transform: `scale(${cameraZoom})`,
        transition: cameraDurationMs > 0 ? `transform ${cameraDurationMs}ms cubic-bezier(0.25, 1, 0.5, 1)` : 'none',
        willChange: 'transform',
        overflow: 'hidden',
      }}
    >
      {/* Background Layers with crossfade and video ambient support */}
      <div className="stage-background-subsystem absolute inset-0 pointer-events-none" style={{ backgroundColor: '#020617' }}>
        {prevBg && (
          <div
            className="display-bg prev-bg"
            style={{
              backgroundImage: toCssUrl(prevBg),
              transform: outgoingBg?.url === prevBg ? outgoingBg.transform : undefined,
              backgroundSize: state.fitMode === 'contain' ? 'contain' : 'cover',
              backgroundRepeat: 'no-repeat',
              backgroundPosition: 'center',
            }}
          />
        )}
        {/* Static poster fallback layer: Always present so that players NEVER see a black frame */}
        <div
          data-transition-style={state.sceneTransitionStyle || 'fade'}
          className={`display-bg active-bg ${isCrossfading ? 'fade-in' : ''}`}
          style={{
            backgroundImage: toCssUrl(state.videoConfig?.videoPosterUrl || activeBg),
            ...activeBgStyle,
            backgroundSize: state.fitMode === 'contain' ? 'contain' : 'cover',
            backgroundRepeat: 'no-repeat',
            backgroundPosition: 'center',
            opacity: isVideoBackground && isVideoPlaying ? 0 : 1,
            transition: state.sceneTransitionStyle === 'cut' ? 'none' : 'opacity 0.4s ease-in-out',
          }}
        />
        {dipToBlackActive && (
          <div
            data-testid="stage-dip-black-veil"
            className="stage-dip-black-veil"
            aria-hidden="true"
          />
        )}

        {/* Seamless Video Loop Layer */}
        {isVideoBackground && resolvedVideoUrl && (
          <video
            ref={videoRef}
            src={resolvedVideoUrl}
            poster={state.videoConfig?.videoPosterUrl || activeBg}
            autoPlay
            loop={state.videoConfig?.videoLoop ?? true}
            muted={state.videoConfig?.videoMuted ?? true}
            playsInline
            onPlaying={() => setIsVideoPlaying(true)}
            onPause={() => {
              if (state.isBlackout) setIsVideoPlaying(false);
            }}
            className={`display-bg active-bg active-video-bg ${isCrossfading ? 'fade-in' : ''}`}
            style={{
              width: '100%',
              height: '100%',
              objectFit: state.fitMode || 'cover',
              position: 'absolute',
              inset: 0,
              ...activeBgStyle,
              opacity: isVideoPlaying ? 1 : 0,
              transition: 'opacity 0.4s ease-in-out',
            }}
          />
        )}
      </div>

      {state.tacticalGrid?.enabled && (() => {
        const columns = Math.max(2, state.tacticalGrid.columns);
        const rows = Math.max(2, Math.round(columns * 9 / 16));
        const isHex = state.tacticalGrid.type === 'hex';
        const hexRadius = 100 / columns / Math.sqrt(3);
        const hexRows = Math.ceil(100 / (hexRadius * 1.5)) + 1;
        const hexes = isHex
          ? Array.from({ length: hexRows }, (_, row) => Array.from({ length: columns + 2 }, (_, column) => {
              const centerX = column * hexRadius * Math.sqrt(3) + (row % 2 ? hexRadius * Math.sqrt(3) / 2 : 0);
              const centerY = row * hexRadius * 1.5;
              const points = Array.from({ length: 6 }, (_, point) => {
                const angle = Math.PI / 180 * (60 * point);
                return `${centerX + hexRadius * Math.cos(angle)},${centerY + hexRadius * Math.sin(angle)}`;
              }).join(' ');
              return <polygon key={`${row}-${column}`} points={points} fill="none" stroke="currentColor" strokeWidth="0.16" />;
            }))
          : [];
        return (
          <svg aria-hidden="true" className="absolute inset-0 w-full h-full pointer-events-none text-emerald-200" style={{ opacity: state.tacticalGrid.opacity }} viewBox="0 0 100 100" preserveAspectRatio="none">
            {isHex ? hexes : <>
              {Array.from({ length: columns + 1 }, (_, index) => <line key={`v-${index}`} x1={index * 100 / columns} y1="0" x2={index * 100 / columns} y2="100" stroke="currentColor" strokeWidth="0.16" />)}
              {Array.from({ length: rows + 1 }, (_, index) => <line key={`h-${index}`} x1="0" y1={index * 100 / rows} x2="100" y2={index * 100 / rows} stroke="currentColor" strokeWidth="0.16" />)}
            </>}
          </svg>
        );
      })()}

      {/* Atmosphere / Weather Particles & Lighting */}
      <AtmosphereCanvas
        weather={state.weather}
        intensity={state.weatherIntensity}
        lighting={state.lighting}
        lightningTrigger={state.lightningTrigger}
      />

      {/* Dynamic Lighting System */}
      {state.lights && state.lights.length > 0 && (
        <SceneLightsLayer
          lights={state.lights}
          characters={state.characters}
          props={state.props || []}
        />
      )}

      {/* Zone Emitters System */}
      {state.emitters && state.emitters.length > 0 && (
        <ZoneEmittersLayer
          emitters={state.emitters}
          characters={state.characters}
          props={state.props || []}
        />
      )}

      {/* Tactical AoE Templates Layer */}
      {state.aoeTemplates && state.aoeTemplates.length > 0 && (
        <AoeTemplatesLayer
          templates={state.aoeTemplates}
          tacticalGrid={state.tacticalGrid}
        />
      )}

      {/* Characters & Props Layer */}
      <DisplayCharactersLayer
        characters={state.characters}
        props={state.props || []}
        occlusionRegions={state.occlusionRegions || []}
        backgroundUrl={activeBg}
        hasActiveDialogue={!!state.dialogue?.visible}
        combatState={state.combatState}
        nameDisplayMode={state.nameDisplayMode}
        groundLineY={state.groundLineY}
        tacticalGrid={state.tacticalGrid}
        spotlightCharId={state.spotlightCharId}
      />

      {/* Map Fog of War Layer (opaque for Players, translucent for DM preview) */}
      {state.mapFog?.enabled && (
        <svg
          data-testid="stage-map-fog-layer"
          data-fog-mode={isDmPreview ? 'dm' : 'player'}
          viewBox="0 0 100 56.25"
          preserveAspectRatio="none"
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            pointerEvents: 'none',
            zIndex: 42,
          }}
        >
          <defs>
            <filter id={`vp-fog-feather-${isDmPreview ? 'dm' : 'player'}`} x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="1.35" />
            </filter>
            <mask id={`vp-map-fog-mask-${isDmPreview ? 'dm' : 'player'}`}>
              <rect x="0" y="0" width="100" height="56.25" fill="white" />
              <g filter={`url(#vp-fog-feather-${isDmPreview ? 'dm' : 'player'})`}>
                {(state.mapFog.revealedAreas || []).map((area) => (
                  <circle
                    key={area.id}
                    cx={area.x}
                    cy={56.25 - (area.y / 100) * 56.25}
                    r={area.radius}
                    fill="black"
                  />
                ))}
              </g>
            </mask>
          </defs>
          <rect
            x="0"
            y="0"
            width="100"
            height="56.25"
            fill={isDmPreview ? 'rgba(2, 6, 23, 0.56)' : 'rgba(2, 6, 23, 0.98)'}
            mask={`url(#vp-map-fog-mask-${isDmPreview ? 'dm' : 'player'})`}
          />
        </svg>
      )}

      {/* Live Laser Ping Indicator */}
      {state.stagePing && visiblePingId === state.stagePing.id && (
        <div
          key={state.stagePing.id}
          data-testid="stage-ping-indicator"
          style={{
            position: 'absolute',
            left: `${state.stagePing.x}%`,
            bottom: `${state.stagePing.y}%`,
            transform: 'translate(-50%, 50%)',
            pointerEvents: 'none',
            zIndex: 48,
            ['--ping-color' as string]: state.stagePing.color || '#fbbf24',
          }}
          className="stage-ping-beacon"
        >
          <span className="stage-ping-ring stage-ping-ring-1" />
          <span className="stage-ping-ring stage-ping-ring-2" />
          <span className="stage-ping-core" />
        </div>
      )}
    </div>
  );

  const resolvedDialogue = useMemo(() => {
    if (!state.dialogue || !state.dialogue.visible) return null;
    const speaker = state.dialogue.speakerInstanceId
      ? state.characters.find((c) => c.id === state.dialogue?.speakerInstanceId)
      : null;

    const geo = computeDialogueGeometry({
      speaker,
      camera: state.camera,
      preferredMode: state.dialogue.presentationMode ?? 'auto',
      textLength: state.dialogue.text?.length,
      previousCoordinates: state.dialogue.anchorCoordinates,
    });

    return {
      ...state.dialogue,
      presentationMode: geo.mode,
      anchorCoordinates: geo.coordinates,
    };
  }, [state.dialogue, state.characters, state.camera]);

  // Scaled rendering for GM Mini Preview or Modal (reproduces Mesa physical aspect ratio + 16:9 canvas with bands)
  if (isScaledPreview) {
    return (
      <div
        ref={containerRef}
        className={`stage-viewport-root w-full h-full relative flex items-center justify-center overflow-hidden select-none bg-black ${className}`}
        style={{ aspectRatio: `${aspectRatio}`, ...style }}
      >
        <div
          className="stage-viewport-virtual-canvas relative overflow-hidden"
          style={
            {
              width: `${LOGICAL_STAGE_WIDTH}px`,
              height: `${LOGICAL_STAGE_HEIGHT}px`,
              transform: `scale(${scaleFactor})`,
              transformOrigin: 'center center',
              flexShrink: 0,
              pointerEvents: 'none',
              '--stage-width': `${LOGICAL_STAGE_WIDTH}px`,
              '--stage-height': `${LOGICAL_STAGE_HEIGHT}px`,
              containerType: 'size',
            } as React.CSSProperties
          }
        >
          {viewportContent}

          {/* Cinematic Dialogue & Narration Projection Layer */}
          {resolvedDialogue && (
            <CinematicDialogueLayer dialogue={resolvedDialogue} />
          )}

          {/* Combat Initiative Ribbon Overlay */}
          {state.combatState?.isActive && (
            <InitiativeRibbon combatState={state.combatState} />
          )}

          {/* Centered Location / Scene Title Banner */}
          {showBanner && state.locationBanner?.visible && state.locationBanner.text && (
            <div className="cinematic-banner-container">
              <div className="cinematic-banner">
                <div className="banner-rune-left">✦</div>
                <div className="banner-content">
                  <h1 className="banner-title">{state.locationBanner.text}</h1>
                  {state.locationBanner.subtitle && (
                    <p className="banner-subtitle">{state.locationBanner.subtitle}</p>
                  )}
                </div>
                <div className="banner-rune-right">✦</div>
              </div>
            </div>
          )}

          {/* Blackout Curtain */}
          {state.isBlackout && (
            <div className="blackout-curtain active">
              <div className="blackout-rune">
                <span>Pantalla Apagada (Blackout)</span>
              </div>
            </div>
          )}
        </div>

        {/* Suggest rotation when in portrait orientation */}
        {isPortrait && (
          <div className="absolute bottom-2 inset-x-0 flex justify-center pointer-events-none z-30">
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-950/80 text-amber-300 border border-amber-500/30">
              Gira la pantalla a horizontal (16:9)
            </span>
          </div>
        )}
      </div>
    );
  }

  // Full-size rendering for Mesa PlayerDisplay (contains 16:9 canvas centered with neutral bands)
  return (
    <div
      className={`stage-viewport-root relative w-full h-full flex items-center justify-center overflow-hidden select-none bg-black ${className}`}
      style={style}
    >
      <div
        className="stage-viewport-canvas-box relative overflow-hidden"
        style={
          {
            aspectRatio: '16 / 9',
            maxWidth: '100%',
            maxHeight: '100%',
            width: 'min(100vw, calc(100vh * (16 / 9)))',
            height: 'min(100vh, calc(100vw / (16 / 9)))',
            position: 'relative',
            '--stage-width': 'min(100vw, calc(100vh * (16 / 9)))',
            '--stage-height': 'min(100vh, calc(100vw / (16 / 9)))',
            containerType: 'size',
          } as React.CSSProperties
        }
      >
        {viewportContent}

        {/* Cinematic Dialogue & Narration Projection Layer */}
        {resolvedDialogue && (
          <CinematicDialogueLayer dialogue={resolvedDialogue} />
        )}

        {/* Combat Initiative Ribbon Overlay */}
        {state.combatState?.isActive && (
          <InitiativeRibbon combatState={state.combatState} />
        )}

        {/* Centered Location / Scene Title Banner */}
        {showBanner && state.locationBanner?.visible && state.locationBanner.text && (
          <div className="cinematic-banner-container">
            <div className="cinematic-banner">
              <div className="banner-rune-left">✦</div>
              <div className="banner-content">
                <h1 className="banner-title">{state.locationBanner.text}</h1>
                {state.locationBanner.subtitle && (
                  <p className="banner-subtitle">{state.locationBanner.subtitle}</p>
                )}
              </div>
              <div className="banner-rune-right">✦</div>
            </div>
          </div>
        )}

        {/* Blackout Curtain */}
        {state.isBlackout && (
          <div className="blackout-curtain active">
            <div className="blackout-rune">
              <span>Pantalla Apagada (Blackout)</span>
            </div>
          </div>
        )}
      </div>

      {/* Suggest rotation when in portrait orientation */}
      {isPortrait && (
        <div className="absolute bottom-4 inset-x-0 flex justify-center pointer-events-none z-30">
          <span className="text-xs px-3 py-1 rounded-full bg-slate-950/90 text-amber-300 border border-amber-500/40 shadow-lg">
            ✦ Girar pantalla a horizontal para ver el escenario completo (16:9) ✦
          </span>
        </div>
      )}
    </div>
  );
};
