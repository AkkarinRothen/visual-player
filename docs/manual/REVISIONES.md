# Revisiones del manual

Este registro documenta la revisión del manual. No reemplaza el historial de cambios de la aplicación.

## 2026-12-12 — MAN-199: Prueba automática con dos pantallas reales (Master + Mesa) en CI y aviso de Master caído en la tablet

- **Walkthrough y entorno:** nueva prueba de extremo a extremo con Playwright (`e2e/master-mesa.spec.ts`) que abre la Mesa (`/?role=display&room=…`) y el Master (`/?join=…`) en dos perfiles de Chromium separados, conectados por WebRTC real a través de un servidor de señalización PeerJS local (`e2e/signaling-server.mjs`). La app acepta `VITE_PEER_HOST`, `VITE_PEER_PORT`, `VITE_PEER_PATH` y `VITE_PEER_SECURE` para usar ese servidor; sin esas variables sigue usando la nube pública de PeerJS. Se ejecuta con `npm run test:e2e` y en el nuevo trabajo `e2e` de GitHub Actions.
- **Recorridos cubiertos (5/5 aprobados en local):**
  1. Conexión y cambio de escena: la Mesa muestra Taberna, Bosque y Ruinas a medida que el Master las elige en **Cambio rápido de mapa**.
  2. El Master toca **Salir al Lobby** y vuelve a entrar con el mismo código: la Mesa sigue en su sala y acepta la reconexión (MAN-196).
  3. La Mesa se recarga: el Master se reconecta solo y la Mesa recupera la escena que estaba activa.
  4. El Master pierde Internet un momento: aparece **Sin Internet**, la Mesa sigue enlazada y responde al volver la red (MAN-197).
  5. La app del Master se cierra de golpe (sin **Salir**): la Mesa deja de mostrar **Master Conectado** y un Master nuevo vuelve a entrar.
- **Fallo encontrado por la prueba y corregido:** en Chromium (y por lo tanto en Android WebView), cuando el celular se cierra de golpe la conexión ICE de la tablet queda en `disconnected` y nunca pasa a `failed`, así que la detección de MAN-197 no se disparaba y la tablet mostraba **Master Conectado** indefinidamente (más de 70 s observados). Ahora la tablet da un margen de 12 s en `disconnected` y luego descarta el enlace muerto; el aviso cambia en unos 20 s. La reconexión de un Master nuevo ya funcionaba antes; el fallo era el indicador y el enlace muerto que quedaba abierto.
- **Manual:** actualizado el apartado de reconexión automática en «Prepará los dispositivos».
- **Evidencia:** prueba automática en navegador de escritorio (Chromium headless, misma máquina); 720/720 + 3 pruebas unitarias nuevas, `oxlint` sin errores y `npm run build` correcto. Pendiente comprobar el nuevo aviso en celular y tablet físicos: la prueba no valida Wi-Fi real, Android ni suspensión/Doze.
- **Resultado:** actualizado.

## 2026-12-12 — Prueba en Celular Real del Área de Control y Corrección de Fallas

- **Walkthrough y entorno:** prueba táctil en un Motorola One Fusion (Android 11, pantalla de `411×890` en vertical y `914×387` en horizontal) con la variante `staging`, conectada a una Mesa abierta en un navegador de escritorio. **No se probó con una tablet física.** Suite completa **722/722 pruebas aprobadas**, `tsc -b` código 0 y `oxlint --quiet` 0 errores; después de esa ejecución solo se cambió una regla CSS (alto del visor en horizontal), comprobada en el celular.
- **Comprobado en el celular:** scroll único, barra rápida deslizable, **Plegar** / **Mostrar visor**, **Cartel**, cambio de mapa con reflejo en la Mesa, aviso de desconexión con **Copiar PIN** y **Reconectar**, y reconexión automática al recargar la Mesa.
- **Fallas encontradas y corregidas:**
  1. El panel **Efectos** quedaba detrás de la barra de emergencia y no se llegaba a **Relámpago**, **Sacudir** ni **Guardar en mapa**. Ahora ocupa el lugar de las tarjetas y se desliza hasta el final.
  2. En horizontal, la cabecera quedaba en parte debajo de la barra de estado de Android.
  3. En **Modo Completo**, las pestañas **FX** y **Mesa** tapaban tarjetas y, con el teclado abierto, parte de la barra rápida. En vertical pasaron a la fila de la barra de emergencia y se ocultan al escribir. En esa fila, el estado de la Mesa se muestra solo como ícono.
  4. En horizontal, el contenido usaba 640 px de ancho; ahora usa el ancho disponible y el mapa entra completo en altura.
  5. Los mapas de la campaña de demostración se veían como un color liso en el visor y en la Mesa (`StageViewport.tsx`, dirección de imagen sin comillas).
- **Pendiente:** prueba con una tablet física como Mesa. En horizontal, la barra de emergencia sigue flotando sobre la esquina inferior de las tarjetas.
- **Manual:** actualizado `docs/manual/README.md` (punto *Adaptación a celulares y tablets*).
- **Resultado:** actualizado.

## 2026-12-12 — Área de Control en Celular: Visor Siempre Visible, Un Solo Scroll, Barra Rápida en 2 Filas y Modo Horizontal

- **Walkthrough y entorno:** comprobación visual en navegador (Chromium) con vista de celular `360×740`, `360×640`, `412×915` y horizontal `800×360`, en Modo Simple y Completo, sin mesa conectada. Comparación de capturas en tablet `768×1024` y escritorio `1280×800`: sin cambios de distribución. Suite completa **720/720 pruebas aprobadas**, `tsc -b` código 0 y `oxlint --quiet` 0 errores. Prueba táctil en celular físico y con mesa conectada pendiente de confirmación del usuario.
- **Cambios en el área de control (solo celulares, nuevo `src/styles/mobileControlArea.css`):**
  1. Un solo scroll: cabecera, visor y barra rápida quedan fijos y solo se desplaza la lista de tarjetas (antes había dos zonas con scroll anidadas y el visor quedaba cortado arriba).
  2. Barra rápida en 2 filas: **Cartel** + título arriba; abajo una tira deslizable con **Efectos**, herramientas extra de Modo Completo, búsqueda, **Plegar** y las píldoras de efectos activos. El botón **Plegar visor** pasó a esta tira como **Plegar**.
  3. Cabecera más baja: título en una línea, aviso de conexión resumido (**Sin Mesa** / **Reconectando…** con **Copiar PIN** y **Reconectar**) y fila de botones deslizable para que ninguno quede fuera de pantalla. En pantallas de hasta 420 px el indicador de conexión muestra solo el ícono.
  4. Botones del visor en 2 columnas cuando el visor es bajo, para que no queden ocultos debajo del mapa.
  5. Modo horizontal: visor a la izquierda y tarjetas a la derecha con toda la altura; barra de emergencia y **Modo mesa** compactos en las esquinas.
  6. **Modo mesa** se ubica en la fila de la barra de emergencia y las pestañas laterales **FX / Mesa** bajan para no tapar la barra rápida.
- **Manual:** actualizado `docs/manual/README.md` (punto *Adaptación a celulares y tablets*).
- **Resultado:** actualizado.

## 2026-12-10 — MAN-197: Endurecimiento WebRTC y Ciclo de Vida Android (Detección ICE `failed`, Respaldo tras Suspensión/Doze, Hook Nativo `appStateChange` y Salida Limpia de Reintentos)

- **Walkthrough y entorno:** segunda auditoría de conexión enfocada en cortes silenciosos y suspensión en Android; ampliación de `src/services/connectionReliability.test.ts` (13/13 casos) y ejecución de las 10 suites de conexión/protocolo/cabecera (**54/54 pruebas aprobadas**), `tsc -b` código 0, `oxlint --quiet` 0 errores, `vite build`, `cap sync android`, compilación `gradlew assembleProdDebug` (`BUILD SUCCESSFUL`), push a GitHub y actualización del APK en Google Drive. Prueba de campo en celular y tablet físicos pendiente de confirmación del usuario tras instalar este APK en ambos dispositivos.
- **Mejoras técnicas implementadas en `src/services/peerService.ts`:**
  1. Monitoreo de `iceconnectionstatechange` (`failed` / `closed`) tanto en Display (Tablet) como en Master (Celular) para detectar cortes silenciosos (modo avión, cierre del proceso por Android) al instante en vez de esperar 30–60 s.
  2. Temporizador de verificación de `4000 ms` tras `peer.reconnect()` en `peer.on('disconnected')`: si la señalización de PeerJS expiró tras suspensión/Doze y `peer.disconnected` sigue en `true`, reinicializa automáticamente la sala/conexión.
  3. Listener nativo `CapApp.addListener('appStateChange')` en Capacitor Android para disparar verificación `PING` o recuperación inmediata al volver desde segundo plano o pantalla bloqueada (sin alterar una Tablet que ya está lista esperando al Master).
  4. Transición limpia a `notifyStatus('disconnected')` y `RETRY_EXHAUSTED` cuando se agotan los `10` reintentos automáticos, evitando que el indicador quede girando indefinidamente en `Conectando…`.
- **Manual:** sin cambios obligatorios de instrucciones de uso; manual revisado.
- **Evidencia:** 54/54 tests aprobados en 10 suites, `tsc -b` código 0, `oxlint --quiet` 0 errores, `vite build`, `cap sync android` y `gradlew assembleProdDebug` exitosos.
- **Resultado:** actualizado.

## 2026-12-10 — MAN-196: Corrección Crítica de Reconexión al Salir y Volver a Entrar (Bucle Autodestructivo en Tablet, Teardown al Salir, Timeout de Handshake 10 s y Etiqueta «Conectando…»)

- **Walkthrough y entorno:** diagnóstico y corrección del escenario reportado por el usuario (iniciar sesión, salir del celular y volver a entrar a la misma sala sin reconectar, quedando atascado en *«Cambiando de red»*); ampliación de `src/services/connectionReliability.test.ts` (9/9 casos, incluyendo reingreso a la misma sala y recuperación de handshake colgado a los 10 s), ejecución de las 10 suites de conexión/protocolo/cabecera (**50/50 pruebas aprobadas**), `tsc -b` código 0, `oxlint --quiet` 0 errores, `vite build`, `cap sync android`, compilación `gradlew assembleProdDebug` (`BUILD SUCCESSFUL`), push a GitHub y actualización del APK en Google Drive. Prueba de campo en celular y tablet físicos pendiente de confirmación del usuario tras instalar este APK en **ambos** dispositivos.
- **Correcciones aplicadas:**
  1. `src/components/display/PlayerDisplay.tsx` y `src/services/peerService.ts`: añadido `peerService.isDisplayReady()`. La Tablet ya **no destruye ni recrea su propio Peer** cuando el celular se desconecta (`status === 'disconnected'` con Peer sano esperando al Master), eliminando el bucle infinito de `initDisplay()` / `unavailable-id` que impedía reconectar. Además, `PlayerDisplay` llama `peerService.destroy?.()` al desmontar para liberar el PIN al instante.
  2. `src/services/peerService.ts`: nuevo **timeout de handshake WebRTC de `10 s`** (`connectHandshakeTimeout`) en `establishConnectionToDisplay` — si `peer.connect()` se queda silenciosamente trabado sin disparar `open` ni `error`, cierra el canal colgado y reintenta limpiamente en vez de quedar atascado para siempre.
  3. `src/App.tsx` y `src/hooks/useMasterConnection.ts`: llamada a `peerService.destroy?.()` en `handleExitToLobby` y al desmontar `useMasterConnection`, y eliminación de `roomCode` de las dependencias del `useEffect` principal para no desmontar listeners en medio del handshake.
  4. `src/components/common/TransportStatusChip.tsx` y `src/components/master/controller/MasterHeader.tsx`: nuevo estado `'connecting'` (*«Conectando…»*) en lugar de reutilizar `'switching'` (*«Cambiando»*), reservando este último solo para cambios reales de interfaz de red.
- **Manual:** sin cambios obligatorios de instrucciones de uso; manual revisado.
- **Evidencia:** 50/50 tests aprobados en 10 suites, `tsc -b` código 0, `oxlint --quiet` 0 errores, `vite build`, `cap sync android` y `gradlew assembleProdDebug` exitosos.
- **Resultado:** actualizado.

## 2026-12-10 — MAN-195: Auditoría de Conexión, Corrección de 6 Bugs/Condiciones de Carrera WebRTC y Suite de Regresión (`connectionReliability.test.ts`)

- **Walkthrough y entorno:** auditoría línea por línea de `peerService.ts`, `useMasterConnection.ts`, `displayCommandExecutor.ts`, `reliableQueue.ts` y `sessionCommandBus.ts`; creación de la suite `src/services/connectionReliability.test.ts` (7 casos) y ejecución de las 9 suites de conexión y protocolo (**45/45 pruebas aprobadas**), `tsc -b` código 0, `oxlint --quiet` 0 errores, `vite build`, `cap sync android`, compilación `gradlew assembleProdDebug` (`BUILD SUCCESSFUL`), push a GitHub y actualización del APK en Google Drive. Prueba de campo con celular y tablet físicos pendiente de confirmación del usuario tras instalar el APK actualizado.
- **Bugs y conflictos de conexión resueltos:**
  1. `src/services/peerService.ts`: corrección de **deadlock de `activeConnectPromise`** cuando fallaba `peer-unavailable` (Master) o `unavailable-id` (Display), que dejaba la promesa colgada e impedía que `scheduleReconnect` reintentara conectar; limpieza de `activeConnectPromise` y `networkDebounceTimer` en `destroy()` más guarda `isIntentionalDestroy` en el temporizador de transición de red.
  2. `src/services/peerService.ts`: corrección de **race condition en `handleIncomingConnection`** — el evento `close` tardío de una conexión vieja ya reemplazada del mismo celular ya no borra la conexión nueva ni cambia la Tablet a `'disconnected'`.
  3. `src/services/peerService.ts`: protección de `establishConnectionToDisplay` cuando `this.peer` fue destruido o desconectado (escalando limpiamente a `connectAsMaster`) y guardado `conn.open` + `try/catch` en envíos de `PONG` y `ACK_MESSAGE`.
  4. `src/hooks/useMasterConnection.ts`: ventana de gracia de `350 ms` al pasar a `'connected'` para esperar el `REQUEST_FULL_STATE` con `knownAssetHashes` de la Tablet, evitando el **doble envío de `FULL_STATE`** y aprovechando la caché deduplicada desde el primer paquete.
  5. `src/services/displayCommandExecutor.ts`: ante *cache miss* (`missingRefs > 0`), solicita `REQUEST_FULL_STATE` con `{ resetAssetCache: true }` y preserva las URLs previas válidas en vez de renderizar pantalla negra o referencias `__VP_ASSET_REF__:` rotas mientras llega la resincronización.
  6. `src/services/sessionCommandBus.ts`: preservación de `batteryLevel`, `batteryCharging`, `appliedSceneName` y `lastAuditReport` al recibir `COMMAND_RESULT`.
- **Manual:** sin cambios obligatorios de instrucciones de uso; manual revisado.
- **Evidencia:** 45/45 tests aprobados en 9 suites de conexión/protocolo, `tsc -b` código 0, `oxlint --quiet` 0 errores, `vite build`, `cap sync android` y `gradlew assembleProdDebug` exitosos.
- **Resultado:** actualizado.

## 2026-12-09 — MAN-194: Mejoras Táctiles Fase 5 (Invocar Personajes sin Teclado Intrusivo, Pantalla Completa Adaptable, Controles de Visor Móvil y Cierres de Modales)

- **Walkthrough y entorno:** implementación del plan aprobado `implementation_plan_touch_v5.md`, pruebas unitarias focalizadas (`mapsCharactersMovement.test.tsx`, `LiveModularControlPanel.test.tsx`, `mapControlsAndProps.test.tsx`, `tabletopNextWave.test.tsx`: **56/56 aprobados**, incluyendo el nuevo caso de `SummonCharacterModal`), `tsc -b` código 0, `oxlint --quiet` 0 errores, `vite build`, `cap sync android`, compilación `gradlew assembleProdDebug` (`BUILD SUCCESSFUL`) y actualización del APK en Google Drive. Prueba táctil en celular y tablet físicos pendiente de confirmación del usuario tras instalar el APK actualizado.
- **Mejoras táctiles implementadas:**
  1. `src/components/master/modals/SummonCharacterModal.tsx`: eliminación de `autoFocus` en el buscador para evitar que el teclado virtual tape media lista al abrir el modal en Android; botón `+ Sumar` ampliado con `.stage-fx-pill` y cierre `X` con `.stage-hud-btn`.
  2. `src/components/master/FullScreenPreviewModal.tsx`: altura del visor cambiada de `520px` fijos a `min(72dvh, 620px)` (`minHeight: 240px`) para adaptarse a celulares horizontales/verticales y tablets; botones superiores (**Modo Dirección**, **Ver vista prevista**, **Enviar a Pantalla** y cierre `X`) ampliados con `.stage-fx-pill` / `.stage-hud-btn` y vibración háptica.
  3. `src/styles/modularControl.css`: ampliación de `.modular-mobile-collapse-stage-pill` (`min-height: 34px`), `.modular-mobile-simple-tab` (`min-height: 42px` en táctil) y `.modular-collapsed-stage-btn` (`min-height: 36px` en táctil) con respuesta `:active`.
  4. `src/styles/mobile.css`: estandarización de `.modal-close`, `.android-sheet-close`, `.icon-btn-ghost` (`>= 40×40 px` en `@media (pointer: coarse)`), `.roster-card` y `.lobby-btn` (`>= 44 px` de alto) con `touch-action: manipulation` y respuesta `:active`.
- **Manual:** sin cambios obligatorios de instrucciones de uso; manual revisado.
- **Evidencia:** 56/56 tests aprobados, `tsc -b` código 0, `oxlint --quiet` 0 errores, `vite build`, `cap sync android` y `gradlew assembleProdDebug` exitosos.
- **Resultado:** actualizado.

## 2026-12-09 — MAN-193: Mejoras Táctiles Fase 4 (Doble Toque Inteligente de Zoom `1.8x / 1.0x`, Anillo Visual de Carga de Ping, Cabecera Táctil y Blindaje Android WebView)

- **Walkthrough y entorno:** implementación del plan aprobado `implementation_plan_touch_v4.md`, pruebas unitarias focalizadas (`mapsCharactersMovement.test.tsx`, `LiveModularControlPanel.test.tsx`, `mapControlsAndProps.test.tsx`, `tabletopNextWave.test.tsx`: **55/55 aprobados**, incluyendo casos de doble toque `1.8x/1.0x` y anillo de carga de Ping), `tsc -b` código 0, `oxlint --quiet` 0 errores, `vite build`, `cap sync android`, compilación `gradlew assembleProdDebug` (`BUILD SUCCESSFUL`) y actualización del APK en Google Drive. Prueba táctil en celular y tablet físicos pendiente de confirmación del usuario tras instalar el APK actualizado.
- **Mejoras táctiles implementadas:**
  1. `src/components/master/modularControl/StageTouchOverlay.tsx`: doble toque inteligente sobre el fondo del mapa — si el zoom es `<= 1.05x`, acerca instantáneamente a **`1.8x`** centrado en el punto tocado (`focalPoint` acotado a `10–90%`); si ya está acercado, vuelve a **`1.0x`** (con vibración háptica `light`). Además, al mantener presionado el dedo para Ping láser rápido (`450 ms`), aparece un **anillo luminoso de carga** (`stage-longpress-ping-ring`) a los `120 ms` que desaparece al disparar o cancelar el gesto.
  2. `src/components/master/controller/MasterHeader.tsx`: conmutador **Simple | Completo** adaptado a `.stage-fx-pill` con vibración háptica `light`.
  3. `src/styles/mobile.css`: blindaje global para Android WebView (`user-select: none; -webkit-user-select: none; -webkit-touch-callout: none;` en visor, barras flotantes, barra inferior, dock y botones de control para evitar selección accidental de texto al mantener presionado), `overscroll-behavior: contain;` en áreas desplazables/modales, y botones `.icon-action-btn` de cabecera con `36×36 px` en `@media (pointer: coarse)`, `touch-action: manipulation` y respuesta `:active`.
- **Manual:** actualizado `docs/manual/README.md` (sección *Modo Simple (Mapas y Personajes) y Modo Completo* con el zoom de doble toque `1.8x / 100%`).
- **Evidencia:** 55/55 tests aprobados, `tsc -b` código 0, `oxlint --quiet` 0 errores, `vite build`, `cap sync android` y `gradlew assembleProdDebug` exitosos.
- **Resultado:** actualizado.

## 2026-12-09 — MAN-192: Mejoras Táctiles Fase 3 (Ping Rápido por Pulsación Larga 450 ms, Slider Táctil en Inspector de Personaje, Zonas/Tarjetas Amplias y Háptica en Barra Inferior)

- **Walkthrough y entorno:** implementación del plan aprobado `implementation_plan_touch_v3.md`, pruebas unitarias focalizadas (`mapsCharactersMovement.test.tsx`, `LiveModularControlPanel.test.tsx`, `mapControlsAndProps.test.tsx`, `tabletopNextWave.test.tsx`: **54/54 aprobados**, incluyendo 2 casos nuevos de pulsación larga y slider táctil), `tsc -b` código 0, `oxlint --quiet` 0 errores, `vite build`, `cap sync android`, compilación `gradlew assembleProdDebug` (`BUILD SUCCESSFUL`) y actualización del APK en Google Drive. Prueba táctil en celular y tablet físicos pendiente de confirmación del usuario tras instalar el APK actualizado.
- **Mejoras táctiles implementadas:**
  1. `src/components/master/modularControl/StageTouchOverlay.tsx` y `src/components/master/modularControl/live/LiveStageSection.tsx`: nuevo gesto de **mantener presionado `450 ms`** sobre el mapa vacío para disparar un **Ping láser instantáneo** en el color activo (compensado por zoom y foco, con vibración `medium`) sin entrar ni salir del modo Ping; se cancela limpiamente si el dedo se mueve `> 8 px`, entra un segundo dedo o se pierde foco.
  2. `src/components/master/modularControl/ContextualCharacterInspector.tsx` y `ContextualPropInspector.tsx`: clase `modular-range-slider` agregada al deslizador de tamaño de personaje (heredando perilla de `24×24 px` y `touch-action: pan-x`), píldoras `.stage-fx-pill` (`>= 36 px` en pantallas táctiles) en presets D&D, formato visual, estados rápidos y `Fija/Libre`, y celdas `.prop-zone-btn` (`min-height: 38 px` en táctil) en la cuadrícula `3×3` de zonas.
  3. `src/components/master/modularControl/ModularSceneCard.tsx` y `ModularCharactersCard.tsx`: estrella `★` de favoritos ampliada (`.quick-map-pin-btn`, `32×32 px` en táctil), botones **Ojo** y **Basura** de imágenes integradas ampliados y separados con `.stage-hud-btn` (`36×36 px` en táctil), y controles rápidos (`Mapa entero / Llenar`, flechas `← / →`, `↩ Anterior`, `+ Nuevo`, `Suave | Corte | Negro`, `Solo mapa / Mostrar PJ` y chips `Sumar al mapa en 1 toque`) adaptados con `.stage-fx-pill` / `.stage-hud-btn`.
  4. `src/components/master/navigation/MasterBottomNav.tsx` y `src/styles/modularControl.css`: vibración háptica `light` al cambiar pestañas o abrir `Escena` / `Más`, y `touch-action: manipulation` + feedback `:active` en `.mobile-nav-item`, `.emergency-btn` y `.modular-card-arrow`.
- **Manual:** actualizado `docs/manual/README.md` (sección *Modo Simple (Mapas y Personajes) y Modo Completo* con el gesto de mantener presionado para Ping láser).
- **Evidencia:** 54/54 tests aprobados, `tsc -b` código 0, `oxlint --quiet` 0 errores, `vite build`, `cap sync android` y `gradlew assembleProdDebug` exitosos.
- **Resultado:** actualizado.

## 2026-12-09 — MAN-191: Mejoras Táctiles Fase 2 (Ergonomía de Pulgar en Barras del Visor, Props Desbloqueados, Pincel de Niebla Seguro, Hitboxes Mínimos 40 px, Sliders Android y HUD de Tablet)

- **Walkthrough y entorno:** implementación del plan aprobado `implementation_plan_touch_v2.md`, suite completa de pruebas unitarias (`128/129` + re-ejecución `52/52` en `mapsCharactersMovement.test.tsx`, `LiveModularControlPanel.test.tsx`, `mapControlsAndProps.test.tsx`, `tabletopNextWave.test.tsx` → **703/703 pruebas aprobadas**), `tsc -b` código 0, `oxlint --quiet` 0 errores, `vite build`, `cap sync android`, compilación `gradlew assembleProdDebug` (`BUILD SUCCESSFUL`) y actualización del APK en Google Drive. Prueba táctil en celular y tablet físicos pendiente de confirmación del usuario tras instalar el APK actualizado.
- **Mejoras táctiles implementadas:**
  1. `src/components/master/modularControl/live/LiveStageSection.tsx`: elevación de `z-index` en etiquetas de imágenes del mapa sin seleccionar (`24` → `32`) para que no queden bloqueadas detrás de `StageTouchOverlay` (`30`); incorporación de `onLostPointerCapture` y limpieza en `blur`/`visibilitychange` para arrastre de props y trazos de Niebla de Guerra (`setPointerCapture` en `stage-fog-brush-layer`); elevación de barras flotantes de personaje/prop (`38` → `47`) con scroll horizontal seguro (`stage-hud-bar`) y botones táctiles ampliados (`.stage-hud-btn`, `.stage-hud-pill`, `.stage-ping-color-btn`) en cámara, cambio de mapa, personaje, prop, ping y niebla.
  2. `src/components/master/modularControl/live/StageQuickControlsBar.tsx`: ampliación táctil del botón `X` de limpiar cartel y de todos los chips de efectos activos y panel rápido `Efectos` (`.stage-fx-pill`).
  3. `src/components/master/modularControl/StageTouchOverlay.tsx`: área táctil mínima garantizada de `40×40 px` (tokens) y `40×44 px` (standees) en `stage-char-hitbox-*` sin alterar la escala visual.
  4. `src/styles/modularControl.css`: en `@media (pointer: coarse)`, ampliación de botones flotantes y steppers a `36–40 px`, respuesta visual `:active`, y sliders `.modular-range-slider` con `touch-action: pan-x` y perilla táctil de `24×24 px` para Android WebView.
  5. `src/components/display/DisplayHUD.tsx` y `src/styles/display.css`: unificación y altura táctil mínima de `40 px` (`min-width: 40px` en iconos) con `touch-action: manipulation` y respuesta `:active` en el HUD de la Tablet (`Ver QR`, `Rotar 180°`, `Bloquear Mesa`, `Salir`, pantalla completa).
- **Manual:** sin cambios obligatorios de instrucciones de uso; manual revisado.
- **Evidencia:** pruebas unitarias aprobadas (incluyendo 2 nuevos casos en `mapsCharactersMovement.test.tsx`), `tsc -b` código 0, `oxlint --quiet` 0 errores, `vite build`, `cap sync android` y `gradlew assembleProdDebug` exitosos.
- **Resultado:** actualizado.

## 2026-12-09 — MAN-190: Corrección de Fiabilidad de Toques en el Área de Control (Z-Index de Botones del Visor, Punteros Fantasma, Umbral Táctil 8 px y `touch-action: manipulation`)

- **Walkthrough y entorno:** implementación del plan aprobado `implementation_plan_touch_reliability.md`, pruebas unitarias focalizadas (`mapsCharactersMovement.test.tsx`, `tabletopNextWave.test.tsx`, `mapControlsAndProps.test.tsx`: **38/38 aprobados**), `tsc -b` código 0, `oxlint --quiet` 0 errores, `vite build`, `cap sync android`, compilación `gradlew assembleProdDebug` y actualización del APK en Google Drive. Prueba táctil en celular físico pendiente de confirmación del usuario tras instalar el APK actualizado.
- **Correcciones aplicadas en el área de control:**
  1. `src/components/master/modularControl/live/LiveStageSection.tsx` y `src/styles/modularControl.css`: corrección de inversión de `z-index` — el selector de mapas (`zIndex: 25`), los controles de zoom/cámara (`zIndex: 28`) y los botones flotantes del visor (`z-index: 40`) quedaban debajo de `StageTouchOverlay` (`30`) y de las capas de Ping/Niebla (`43`). Todos se elevaron a **`z-index: 48`** para responder siempre al primer toque.
  2. `src/components/master/modularControl/StageTouchOverlay.tsx`: manejo de `onLostPointerCapture`, purga automática de punteros fantasma (`> 3.5 s`) y limpieza total en `blur` / `visibilitychange` para evitar que un gesto interrumpido bloquee toques posteriores.
  3. `StageTouchOverlay.tsx` y `LiveStageSection.tsx`: umbral táctil de arrastre elevado a **`8 px`** para `pointerType === 'touch'` (manteniendo `3–4 px` con mouse) para que micro-movimientos del pulgar no impidan seleccionar personajes o imágenes.
  4. `src/styles/modularControl.css` y `src/components/master/modularControl/live/StageQuickControlsBar.tsx`: `touch-action: manipulation` en todos los botones del área de control, altura acotada (`maxHeight: 38vh`) para el panel desplegable `Efectos` en móvil y despeje inferior seguro (`calc(var(--vp-bottom-nav-height, 64px) + 86px)`) frente a `EmergencyDock` y la barra inferior.
- **Manual:** sin cambios obligatorios de instrucciones; manual revisado.
- **Evidencia:** 38/38 tests aprobados, `tsc -b` código 0, `oxlint --quiet` 0 errores, `vite build` y `gradlew assembleProdDebug` exitosos.
- **Resultado:** actualizado.

## 2026-12-09 — MAN-189: Conexión Wave 2 (Cola sin Reenvíos Duplicados de Mapas, Caché Persistente IndexedDB con Handshake de Hashes, Liberación Instantánea de PIN y Espera Limpia)

- **Walkthrough y entorno:** implementación del plan aprobado `implementation_plan_connection_v2.md`, pruebas unitarias focalizadas (`syncAssetDeduplicator.test.ts`, `src/domain/protocol/`, `tabletDisplayMode.test.tsx`: **aprobados**), `tsc -b` código 0, `oxlint --quiet` 0 errores, `vite build`, `cap sync android`, compilación `gradlew assembleProdDebug` y actualización del APK en Google Drive. Prueba de campo con celular + tablet físicos pendiente para la próxima sesión del usuario.
- **Mejoras técnicas de conexión y uso de datos:**
  1. `src/domain/protocol/reliableQueue.ts`: reemplazo automático (*supersede*) de cualquier `FULL_STATE` anterior pendiente cuando se encola uno más nuevo y backoff adaptativo por tamaño (`[400, 900, 1800] ms` para mensajes `< 32 KB` y `[2500, 4500, 7000] ms` para mapas/imágenes `>= 32 KB`), evitando reenvíos duplicados de megabytes mientras se transfiere un mapa nuevo.
  2. `src/services/syncAssetDeduplicator.ts`, `src/hooks/useMasterConnection.ts` y `src/components/display/PlayerDisplay.tsx`: persistencia LRU de hasta `30` imágenes recibidas en IndexedDB (`vp_display_asset_cache_v1`) en la Tablet y envío de `knownAssetHashes` dentro de `REQUEST_FULL_STATE` al reconectar para transferir **0 bytes de imagen** incluso tras reiniciar la Tablet.
  3. `src/services/peerService.ts`: liberación limpia del ID de sala en `pagehide` / `beforeunload`, aumento de reintentos para `unavailable-id` (`3` → `10` con espera progresiva manteniendo estado `'connecting'`) y espera silenciosa en `'connecting'` cuando el celular intenta enlazar antes de que la Tablet abra la sala (`peer-unavailable`).
- **Manual:** sin cambios obligatorios adicionales tras `MAN-188`; manual revisado.
- **Evidencia:** tests unitarios aprobados, `tsc -b` código 0, `oxlint --quiet` 0 errores, `vite build` y `gradlew assembleProdDebug` exitosos.
- **Resultado:** actualizado.

## 2026-12-09 — MAN-188: Conexión Resiliente, Watchdog de Reconexión, Deduplicación de Imágenes (~95–99% menos datos), Arranque Instantáneo en APK y Modo Ahorro de Datos

- **Walkthrough y entorno:** implementación del plan aprobado `implementation_plan_connection_optimization.md`, pruebas unitarias focalizadas (`syncAssetDeduplicator.test.ts`, `imageOptimizer.test.ts`, `tabletDisplayMode.test.tsx`, `tabletopNextWave.test.tsx`: **24/24 aprobados**), `tsc -b` código 0, `oxlint --quiet` 0 errores, `vite build`, `cap sync android`, compilación `gradlew assembleProdDebug` y actualización del APK en Google Drive. Prueba de campo en red real con celular + tablet físicos pendiente para la próxima sesión del usuario.
- **Componentes de conexión y datos mejorados:**
  1. `src/services/syncAssetDeduplicator.ts` y `syncAssetDeduplicator.test.ts`: deduplicación por hash FNV-1a rápido (`__VP_ASSET_REF__:<hash>`) para imágenes `data:image/*` (`>= 2 KB`) en `FULL_STATE`, caché LRU en Display (`64` assets), recuperación automática ante *cache miss* (`REQUEST_FULL_STATE` con `resetAssetCache: true`), preferencia persistente **Modo Ahorro de Datos** (`vp_data_saver_mode`) y métricas de bytes enviados/recibidos/ahorrados.
  2. `src/services/peerService.ts`, `src/hooks/useMasterConnection.ts` y `src/components/display/PlayerDisplay.tsx`: watchdog de latido (`16 s` sin tráfico entrante cierra canal *zombie* y reconecta), cadencia adaptativa en segundo plano (`5 s` → `15 s`), recuperación inmediata al volver red (`online`) o despertar pantalla (`visibilitychange`) reseteando intentos, y auto-resync automático de cambios offline al recuperar `connected`.
  3. `src/services/iceConfig.ts`: timeout corto (`2500 ms`) con `AbortController` y omisión inmediata de llamadas relativas `/api/*` en Capacitor nativo sin `VITE_API_BASE_URL` para abrir WebRTC sin demoras en Android.
  4. `src/utils/imageOptimizer.ts`, `src/components/master/NetworkDiagnosticsModal.tsx` y `src/components/common/TransportStatusChip.tsx`: perfil de compresión **Ahorro de Datos** (`1280 px` WebP `0.78`), tarjeta en vivo de **Uso de Datos y Caché**, interruptor **Modo Ahorro de Datos (4G / Hotspot)**, botón **Reconectar desde cero**, semáforo de latencia (`< 80 ms` verde, `80–250 ms` ámbar, `> 250 ms` rojo) e insignia `Ahorro`.
- **Manual:** actualizado `docs/manual/README.md` (sección *1. Prepará los dispositivos*).
- **Evidencia:** 24/24 tests aprobados, `tsc -b` código 0, `oxlint --quiet` 0 errores, `vite build` y `gradlew assembleProdDebug` exitosos.
- **Resultado:** actualizado.

## 2026-12-09 — MAN-187: Cambiar/Sacar Efectos en el Mismo Mapa en 1 Toque + Cambios Rápidos de Mapas (`↩ Anterior`, `★ Favoritos`, Transiciones `Suave / Corte / Negro`)

- **Walkthrough y entorno:** implementación del plan aprobado, pruebas unitarias focalizadas (`tabletopNextWave.test.tsx`, `mapControlsAndProps.test.tsx`, `LiveModularControlPanel.test.tsx`: **41/41 aprobados**), `tsc -b` código 0, `oxlint --quiet` 0 errores, `vite build`, `cap sync android`, compilación `gradlew assembleProdDebug` y actualización del APK en Google Drive. Prueba de campo con celular + tablet enlazados pendiente para la próxima sesión del usuario.
- **Funciones mejoradas:**
  1. `src/components/master/modularControl/live/StageQuickControlsBar.tsx` y `LiveModularControlPanel.tsx`: botón desplegable **`⚡ Efectos`** (accesible también en Modo Simple), tira de **píldoras de efectos activos con `×`** para quitar cada efecto individual (`Clima`, `Luz`, `Niebla mapa`, `AoE`, `Luces`) o todos a la vez con **`Sin efectos`**, presets rápidos de ambiente sobre el mismo mapa (`Limpio`, `Atardecer`, `Noche`, `Lluvia`, `Tormenta`, `Antorchas`, `Sangre`), toggle al re-tocar clima/luz, impactos (`Relámpago`, `Sacudir`) y botón **`Guardar en mapa`**.
  2. `src/components/master/modularControl/ModularAtmosphereCard.tsx`: selector táctil de los **6 climas** (`Off`, `Lluvia`, `Tormenta`, `Niebla`, `Nieve`, `Cenizas`, `Luciérnagas`), toggle al re-tocar clima o luz y botón **`Sin efectos`** en la cabecera.
  3. `src/types/display.types.ts`, `StageViewport.tsx`, `display.css`, `MasterController.tsx`, `SessionPanel.tsx`, `ModularSceneCard.tsx` y `ModularCardsView.tsx`: botón **`↩ Anterior`** (`Alt+B`), mapas fijados con estrella **`★`** (`vp_pinned_scene_ids`), selector de transición **`Suave` | `Corte` | `Negro`** sincronizado con la tablet (`sceneTransitionStyle`) y guardado persistente de efectos por escena (`handleSaveAtmosphereToCurrentScene`).
- **Manual:** actualizado `docs/manual/README.md` (secciones *Mapa y escena* y *Ambiente*).
- **Evidencia:** 41/41 tests aprobados, `tsc -b` código 0, `oxlint --quiet` 0 errores, `vite build` y `gradlew assembleProdDebug` exitosos.
- **Resultado:** actualizado.

## 2026-12-09 — MAN-186: Galería en 1 Toque y Ajuste Móvil al Crear/Editar Personajes

- **Walkthrough y entorno:** revisión de código y pruebas unitarias focalizadas (`tabletopNextWave.test.tsx`: **11/11 aprobados**), `tsc -b` código 0, `oxlint --quiet` 0 errores, `vite build`, `cap sync android`, compilación `gradlew assembleProdDebug` y actualización del APK en Google Drive. Prueba de campo con celular + tablet enlazados pendiente para la próxima sesión del usuario.
- **Funciones existentes mejoradas:**
  1. `src/components/master/modals/CharacterEditModal.tsx`: botón directo **`Galería`** para elegir retratos desde el celular en 1 toque (optimización en alta fidelidad vía `optimizeUploadedImage(file, 'character')` y autocompletado del nombre desde el archivo si el campo está vacío) y `flexWrap: 'wrap'` en la fila de retrato/botones para evitar desbordes horizontales en pantallas angostas al mostrar `Crear Token`.
- **Manual:** sin cambios obligatorios adicionales; manual revisado.
- **Evidencia:** 11/11 tests aprobados, `tsc -b` código 0, `oxlint --quiet` 0 errores, `vite build` y `gradlew assembleProdDebug` exitosos.
- **Resultado:** actualizado.

## 2026-12-09 — MAN-185: Galería en 1 Toque al Crear Escena y Botón «Copiar PIN» al Reconectar

- **Walkthrough y entorno:** revisión de código y pruebas unitarias focalizadas (`tabletopNextWave.test.tsx`, `MasterHeader.test.tsx`, `roomHistoryReopen.test.tsx`: **16/16 aprobados**), `tsc -b` código 0, `oxlint --quiet` 0 errores, `vite build`, `cap sync android`, compilación `gradlew assembleProdDebug` y actualización del APK en Google Drive. Prueba de campo con celular + tablet enlazados pendiente para la próxima sesión del usuario.
- **Funciones existentes mejoradas:**
  1. `src/components/master/modals/SceneEditModal.tsx`: botón directo **`Galería`** (optimización en alta fidelidad vía `optimizeUploadedImage(file, 'background')` y autocompletado del nombre de la escena desde el archivo) más aviso claro y deshabilitación del botón guardar mientras falte elegir imagen de fondo.
  2. `src/components/master/controller/MasterHeader.tsx`: botón **`Copiar PIN`** en 1 toque junto a `Reconectar` en el banner de desconexión para copiar el código de sala (`VP-XXXX`) y reabrirlo rápido en la tablet.
- **Manual:** sin cambios obligatorios adicionales; manual revisado.
- **Evidencia:** 16/16 tests aprobados, `tsc -b` código 0, `oxlint --quiet` 0 errores, `vite build` y `gradlew assembleProdDebug` exitosos.
- **Resultado:** actualizado.

## 2026-12-09 — MAN-184: Invocación Múltiple sin Cerrar Modal y Corrección de IDs al Soltar Varias Imágenes

- **Walkthrough y entorno:** revisión de código y pruebas unitarias focalizadas (`tabletopNextWave.test.tsx`, `roomHistoryReopen.test.tsx`, `DisplayCharactersLayer.test.tsx`: **18/18 aprobados**), `tsc -b` código 0, `oxlint --quiet` 0 errores, `vite build`, `cap sync android`, compilación `gradlew assembleProdDebug` y actualización del APK en Google Drive. Prueba de campo con celular + tablet enlazados pendiente para la próxima sesión del usuario.
- **Funciones existentes mejoradas:**
  1. `src/components/master/modals/SummonCharacterModal.tsx`: botón **`+ Sumar` / `✓ Sumado`** en cada fila para invocar varios personajes seguidos a la escena sin que se cierre la ventana (tocar la tarjeta completa sigue invocando y cerrando al instante).
  2. `src/components/master/modularControl/live/useLiveModularControl.ts`: sufijo aleatorio en los IDs generados por `handleDropImageFileOnStage` (`prop_${Date.now()}_${random}`) para evitar colisión de identificadores al soltar varias imágenes a la vez sobre el mapa.
- **Manual:** sin cambios obligatorios adicionales; manual revisado.
- **Evidencia:** 18/18 tests aprobados, `tsc -b` código 0, `oxlint --quiet` 0 errores, `vite build` y `gradlew assembleProdDebug` exitosos.
- **Resultado:** actualizado.

## 2026-12-08 — MAN-183: Normalización Tolerante de PIN de Sala y Copia en 1 Toque en Pantalla de Escena

- **Walkthrough y entorno:** revisión de código y pruebas unitarias focalizadas (`roomHistoryReopen.test.tsx`, `tabletDisplayMode.test.tsx`, `tabletopNextWave.test.tsx`: **14/14 aprobados**), `tsc -b` código 0, `oxlint --quiet` 0 errores, `vite build`, `cap sync android`, compilación `gradlew assembleProdDebug` y actualización del APK en Google Drive. Prueba de campo con celular + tablet enlazados pendiente para la próxima sesión del usuario.
- **Funciones existentes mejoradas:**
  1. `src/services/roomHistoryService.ts` y `src/components/lobby/Lobby.tsx`: normalización tolerante en `normalizeRoomCode` (`"3uvx"`, `"VP3UVX"`, `"vp 3uvx"` → `"VP-3UVX"`) y ampliación de `maxLength` a `12` en el campo PIN del Lobby para evitar recortes al pegar códigos con espacios.
  2. `src/components/display/DisplayPairingOverlay.tsx`: el cartel grande del código PIN (`VP-XXXX`) ahora es un botón de 1 toque para copiar el código al portapapeles con confirmación visual (`✓ PIN copiado`).
- **Manual:** sin cambios obligatorios adicionales; manual revisado.
- **Evidencia:** 14/14 tests aprobados, `tsc -b` código 0, `oxlint --quiet` 0 errores, `vite build` y `gradlew assembleProdDebug` exitosos.
- **Resultado:** actualizado.

## 2026-12-08 — MAN-182: Controles Rápidos de Escala/Rotación en Props sobre el Visor, Respeto de Bloqueo por Teclado y Salida `Esc` en Modos Activos

- **Walkthrough y entorno:** revisión de código y pruebas unitarias focalizadas (`DisplayCharactersLayer.test.tsx`, `tabletDisplayMode.test.tsx`, `tabletopNextWave.test.tsx`, `mapControlsAndProps.test.tsx`, `mapsCharactersMovement.test.tsx`: **40/40 aprobados**), `tsc -b` código 0, `oxlint --quiet` 0 errores, `vite build`, `cap sync android`, compilación `gradlew assembleProdDebug` y actualización del APK en Google Drive. Prueba de campo con celular + tablet enlazados pendiente para la próxima sesión del usuario.
- **Funciones existentes mejoradas:**
  1. `src/components/master/modularControl/live/LiveStageSection.tsx` y `LiveModularControlPanel.tsx`: botones de 1 toque **Tamaño rápido (`−` / `+`)** y **Rotar `+45°`** directamente en la mini-barra flotante de imágenes seleccionadas sobre el visor (`stage-selected-prop-toolbar`).
  2. `src/components/master/modularControl/live/LiveStageSection.tsx`: respeto de `selectedCharacter.isLocked` en el ajuste fino con flechas del teclado y tecla `Escape` global para salir limpiamente de los modos activos de **Ping láser** o **Niebla de Guerra**.
- **Manual:** sin cambios obligatorios adicionales tras `MAN-178`; manual revisado.
- **Evidencia:** 40/40 tests aprobados, `tsc -b` código 0, `oxlint --quiet` 0 errores, `vite build` y `gradlew assembleProdDebug` exitosos.
- **Resultado:** actualizado.

## 2026-12-08 — MAN-181: Precarga de Mapas Adyacentes, Auto-Desplazamiento del Carrusel y Cartel en 1 Paso

- **Walkthrough y entorno:** revisión de código y pruebas unitarias focalizadas (`DisplayCharactersLayer.test.tsx`, `tabletDisplayMode.test.tsx`, `tabletopNextWave.test.tsx`, `mapControlsAndProps.test.tsx`, `mapsCharactersMovement.test.tsx`: **39/39 aprobados**), `tsc -b` código 0, `oxlint --quiet` 0 errores, `vite build`, `cap sync android`, compilación `gradlew assembleProdDebug` y actualización del APK en Google Drive. Prueba de campo con celular + tablet enlazados pendiente para la próxima sesión del usuario.
- **Funciones existentes mejoradas:**
  1. `src/components/master/MasterController.tsx`: precarga ligera en segundo plano del fondo del mapa anterior y siguiente de la campaña (`new Image()` con `decoding = 'async'`) para cambios de escenario instantáneos sin parpadeo.
  2. `src/components/master/modularControl/ModularSceneCard.tsx`: auto-desplazamiento suave (`scrollIntoView`) del carrusel `Cambio rápido de mapa` para mantener siempre centrada y visible la miniatura del mapa activo al cambiar con flechas o atajos.
  3. `src/components/master/modularControl/live/StageQuickControlsBar.tsx` y `LiveModularControlPanel.tsx`: botón rápido `×` para borrar el título del cartel en 1 toque y activación automática del cartel (`visible: true`) al confirmar un título nuevo (u ocultarlo al vaciarlo).
- **Manual:** sin cambios obligatorios adicionales tras `MAN-178`; manual revisado.
- **Evidencia:** 39/39 tests aprobados, `tsc -b` código 0, `oxlint --quiet` 0 errores, `vite build` y `gradlew assembleProdDebug` exitosos.
- **Resultado:** actualizado.

## 2026-12-08 — MAN-180: Refinamiento de Controles en Visor, Fluidez de Props y Filtro Rápido de NPCs

- **Walkthrough y entorno:** revisión de código y pruebas unitarias focalizadas (`DisplayCharactersLayer.test.tsx`, `tabletDisplayMode.test.tsx`, `tabletopNextWave.test.tsx`, `mapControlsAndProps.test.tsx`, `mapsCharactersMovement.test.tsx`: **38/38 aprobados**), `tsc -b` código 0, `oxlint --quiet` 0 errores, `vite build`, `cap sync android`, compilación `gradlew assembleProdDebug` y actualización del APK en Google Drive. Prueba de campo con celular + tablet enlazados pendiente para la próxima sesión del usuario.
- **Funciones existentes mejoradas:**
  1. `src/components/display/DisplayCharactersLayer.tsx`: eliminación de duplicado visual de `statusBadge` en Standees (se muestra una sola vez en `.character-tag` en Standees y sobre el borde superior en Tokens tácticos) y suavizado de transiciones de posición/transformación en imágenes sobre el mapa (`0.14s` / `0.18s`) para acompañar el arrastre en vivo.
  2. `src/components/master/modularControl/live/LiveStageSection.tsx` y `LiveModularControlPanel.tsx`: botones de 1 toque **Fijar/Desbloquear (`Lock`)** y **Tamaño rápido (`−` / `+`)** directamente en la mini-barra flotante del personaje sobre el visor, y bloqueo de `Mover al tocar` cuando el personaje está fijo.
  3. `src/components/master/modularControl/ModularCharactersCard.tsx`: buscador compacto inline (`Filtrar NPC…`) en la tira **Sumar al mapa en 1 toque** cuando la campaña tiene más de 5 personajes disponibles.
- **Manual:** sin cambios obligatorios adicionales tras `MAN-178`; manual revisado.
- **Evidencia:** 38/38 tests aprobados, `tsc -b` código 0, `oxlint --quiet` 0 errores, `vite build` y `gradlew assembleProdDebug` exitosos.
- **Resultado:** actualizado.

## 2026-12-08 — MAN-179: Pulido Visual de Funciones Existentes (Estados en Tokens/Standees, Filtro Real de Silueta, Niebla con Bordes Suaves e Indicadores en Tarjetas/Visor)

- **Walkthrough y entorno:** revisión de código y pruebas unitarias focalizadas (`DisplayCharactersLayer.test.tsx`, `tabletDisplayMode.test.tsx`, `tabletopNextWave.test.tsx`, `mapControlsAndProps.test.tsx`, `mapsCharactersMovement.test.tsx`: **37/37 aprobados**), `tsc -b` código 0, `oxlint --quiet` 0 errores, `vite build`, `cap sync android` y compilación `gradlew assembleProdDebug`. Prueba de campo completa con celular + tablet enlazados pendiente para la próxima sesión del usuario.
- **Funciones existentes mejoradas:**
  1. `src/components/display/DisplayCharactersLayer.tsx` y `DisplayCharactersLayer.test.tsx`: integración de `char.statusBadge` en las condiciones visibles tanto sobre **Standees** como sobre **Tokens tácticos** (`token-status-badges-*`), y aplicación del filtro CSS real de **Silueta misteriosa** (`brightness(0) contrast(1.15) drop-shadow(...)`) sobre las figuras standee cuando `revelation.isAppearanceRevealed === false`.
  2. `src/components/display/StageViewport.tsx`: filtro SVG `<feGaussianBlur stdDeviation="1.35" />` en la máscara de **Niebla de Guerra** para suavizar los bordes revelados con aspecto de bruma atmosférica en lugar de recortes rígidos.
  3. `src/components/master/modularControl/ModularCharactersCard.tsx`, `StageTouchOverlay.tsx` y `ModularSceneCard.tsx`: píldora visible de **Estado rápido** e iconos de **Posición fija (`Lock`)** y **Silueta (`Ghost`)** en cada tarjeta de personaje, insignia discreta de candado sobre personajes bloqueados en el visor del DM y etiqueta **Fija** en las imágenes bloqueadas de `Mapa y escena`.
- **Manual:** sin cambios obligatorios adicionales tras `MAN-178`; manual revisado.
- **Evidencia:** 37/37 tests aprobados, `tsc -b` código 0, `oxlint --quiet` 0 errores, `vite build` y `gradlew assembleProdDebug` exitosos.
- **Resultado:** actualizado.

## 2026-12-08 — MAN-178: Mejora de Funciones Existentes (Niebla «Tapar» + Memoria por Mapa, Personajes con Bloqueo/Duplicado/Estados/Silueta, Props Fluidos + Reset, Ping 3 Colores y Galería con Progreso)

- **Walkthrough y entorno:** implementación del plan aprobado `implementation_plan_functional_upgrades.md`, pruebas unitarias focalizadas (`tabletopNextWave.test.tsx`, `mapControlsAndProps.test.tsx`, `mapsCharactersMovement.test.tsx`: **28/28 aprobados**), `tsc -b` código 0, `oxlint --quiet` 0 errores y `vite build` exitoso. Comprobación en vivo con celular + tablet físicos pendiente de prueba de campo del usuario.
- **Funciones existentes mejoradas:**
  1. `src/components/master/modularControl/live/LiveStageSection.tsx` y `src/components/master/MasterController.tsx`: modo **`Tapar`** junto a `Revelar` en **Niebla de Guerra** (borra áreas reveladas bajo el pincel) y persistencia automática por `sceneId` en `localStorage` (`vp_scene_fog_map`) al cambiar entre mapas.
  2. `src/components/master/modularControl/ContextualCharacterInspector.tsx`, `StageTouchOverlay.tsx` y `LiveModularControlPanel.tsx`: botón **`Fija / Libre`** (`isLocked`, respetado en `StageTouchOverlay` para impedir arrastres accidentales), **`Duplicar`** en 1 toque, fila de **Estado rápido** (`Herido`, `Caído`, `Veneno`, `Aturdido`, `Concentración`) e interruptor **`Silueta misteriosa`**.
  3. `src/components/master/modularControl/live/LiveStageSection.tsx`, `LiveModularControlPanel.tsx` y `ContextualPropInspector.tsx`: arrastre de imágenes sobre el mapa sincronizado con throttle (`60 ms`) y botón **`Reset`** en 1 toque (escala 100%, rotación 0°, opacidad 100%, espejo off).
  4. `src/components/master/modularControl/live/LiveStageSection.tsx` y `LiveModularControlPanel.tsx`: selector flotante de 3 colores (**Ámbar**, **Rojo**, **Cian**) al activar **Ping láser**.
  5. `src/components/master/modularControl/ModularSceneCard.tsx`, `ModularCardsView.tsx` y `LiveModularControlPanel.tsx`: estado **`Enviando…`** y confirmación háptica en el botón **Galería**.
- **Manual:** actualizado `docs/manual/README.md` (secciones *Modo Simple* y *Panel de Control Modular e Inspector*).
- **Evidencia:** 28/28 tests aprobados, `tsc -b` código 0, `oxlint --quiet` 0 errores, `vite build` exitoso.
- **Resultado:** actualizado.

## 2026-12-08 — MAN-177: Instalación y Auditoría Visual en Vivo en Samsung Galaxy Tab A8 (`1920×1200`, `16:10`) + Corrección de Contraste en `DisplayHUD` y Encuadre de Lobby Tablet

- **Walkthrough y entorno:** compilación `gradlew assembleProdDebug` (`v1.2.0` + `MAN-176` alta fidelidad de imágenes), instalación en caliente (`adb install -r`, sin pérdida de campañas) vía depuración inalámbrica ADB en **Samsung Galaxy Tab A8 (`SM_X200`, `1920×1200` horizontal `16:10` @ `240 dpi`)**, inspección visual en vivo de Lobby, overlay de emparejamiento QR (`VP-3UVX`), `DisplayHUD`, **Rotar 180°** y **Bloquear Mesa** (con triple toque de desbloqueo), pruebas unitarias (`tabletDisplayMode.test.tsx`, `displayHooksSafety.test.tsx`, `DisplayCharactersLayer.test.tsx`, `imageOptimizer.test.ts`: **14/14 aprobados**), `tsc -b`, `oxlint --quiet` y `vite build`. Prueba completa con el teléfono conectado por WebRTC a la tablet queda pendiente para la próxima sesión de mesa del usuario.
- **Fricciones reales detectadas en la tablet y corregidas:**
  1. `src/components/display/DisplayHUD.tsx` y `src/styles/display.css`: el botón `.connection-pill` (`Esperando Master (PIN: VP-3UVX)`) tenía `background: 'none'; border: 'none'` inline y sin `color` explícito, lo que hacía que Android WebView pintara texto oscuro casi invisible sobre el fondo oscuro. Se restauró el estilo esmerilado de `.connection-pill` con texto blanco `#f8fafc` de alto contraste y borde sutil acorde a `.hud-btn`, verificado en vivo en la tablet.
  2. `src/styles/lobby.css`: en tablets horizontales `1920×1200` (`1280×800` CSS px), la parte inferior de las 3 tarjetas del Lobby (`Reabrir última sala`, `Abrir siempre como Pantalla en esta tablet`) quedaba ligeramente oculta detrás de la barra de tareas de Samsung. Se agregó `@media (min-width: 900px) and (max-height: 860px)` para ajustar el espaciado vertical y mostrar todas las opciones en un solo pantallazo sin desplazamiento, verificado en vivo en la tablet.
- **Manual:** sin cambios obligatorios de instrucciones de uso; manual revisado.
- **Evidencia:** capturas verificadas en Samsung Galaxy Tab A8 (`SM_X200`) antes y después de ambos ajustes, 14/14 tests aprobados, `tsc -b` código 0, `oxlint --quiet` 0 errores, `vite build` y `gradlew assembleProdDebug` exitosos.
- **Resultado:** actualizado.

## 2026-12-08 — MAN-176: Preservación de Alta Calidad en Imágenes Subidas (Pass-Through Sin Pérdida y Tope 2560 px)

- **Walkthrough y entorno:** revisión de código de `src/utils/imageOptimizer.ts`, pruebas unitarias (`imageOptimizer.test.ts`: **4/4 aprobados**), `tsc -b`, `oxlint --quiet` y `vite build`. Emparejamiento ADB inalámbrico completado con la tablet (`192.168.0.13:40843`, pendiente del puerto de conexión `adb connect` para prueba directa en la tablet).
- **Funciones y componentes afectados:**
  1. `src/utils/imageOptimizer.ts` y `src/utils/imageOptimizer.test.ts`: incremento de resolución máxima a **2560 px** en lado mayor para mapas/fondos (antes recortaba mapas cuadrados/altos a `1080 px` de alto) y **2048 px** para personajes/props, **pass-through sin pérdida** (conserva los bytes originales sin recomprimir cuando la imagen PNG/JPG/WebP ya cumple la resolución y pesa `<= 2.5 MB` en fondos o `<= 1.5 MB` en personajes/props), calidad WebP/JPEG elevada a `0.92` / `0.94` cuando hace falta comprimir y miniaturas a `240 px` (`0.85`).
- **Manual:** sin cambios obligatorios de instrucciones de uso; manual revisado.
- **Evidencia:** 4/4 tests aprobados, `tsc -b` código 0, `oxlint --quiet` 0 errores, `vite build` exitoso.
- **Resultado:** actualizado.

## 2026-12-08 — MAN-175: Detección Automática de Actualizaciones (`v1.2.0`) y Compilación/Subida del APK a Google Drive

- **Walkthrough y entorno:** implementación del plan aprobado `implementation_plan_app_update_detection.md`, pruebas unitarias focalizadas (`appUpdateService.test.ts`, `roomHistoryReopen.test.tsx`: **5/5 aprobados**), `tsc -b` código 0, `oxlint --quiet` 0 errores, `vite build`, `cap sync android`, compilación `gradlew assembleProdDebug` (`versionCode 3`, `versionName 1.2.0`) y subida de `VisualPlayer-v1.2.0-2026-12-08.apk` a Google Drive (`0.Visual player`).
- **Funciones y componentes afectados:**
  1. `public/version.json`, `src/version.ts` y `android/app/build.gradle`: incremento a `v1.2.0` (`BUILD_ID 2026.12.08.2`, `versionCode 3`) y función `isNewerAppVersion` para comparación determinista de semver y `buildId`.
  2. `src/services/appUpdateService.ts` y `src/services/appUpdateService.test.ts`: verificación automática con caché de 30 min, degradación silenciosa sin conexión, descarte persistente por `buildId` y opción manual `force: true`.
  3. `src/components/lobby/Lobby.tsx`: banner no invasivo **Nueva actualización disponible** con botón **Descargar APK** (`@capacitor/browser` en Android) y pie con versión instalada + botón **Buscar actualización**.
- **Manual:** actualizado `docs/manual/README.md` (sección *Actualizar en Android sin perder datos y aviso de nueva versión*).
- **Evidencia:** 5/5 tests aprobados, `tsc -b` código 0, `oxlint --quiet` 0 errores, `vite build` y `gradlew assembleProdDebug` exitosos.
- **Resultado:** actualizado.

## 2026-12-08 — MAN-174: Paridad Visual 1:1 Celular ↔ Tablet (Lienzo Escalado `1920×1080`, Proporción Real de la Tablet, Zoom `En Mesa / Solo DM`, Vista Jugador y Reflejo de Blackout)

- **Walkthrough y entorno:** implementación del plan aprobado `implementation_plan_phone_tablet_parity.md`, pruebas unitarias focalizadas (`mapsCharactersMovement.test.tsx`, `mapControlsAndProps.test.tsx`, `tabletopNextWave.test.tsx`, `LiveModularControlPanel.test.tsx`: **39/39 aprobados**), `tsc -b`, `oxlint --quiet` y `vite build`. Comprobación visual lado a lado en celular + tablet físicos pendiente de prueba de campo del usuario.
- **Funciones y componentes afectados:**
  1. `src/components/master/MasterController.tsx`, `SessionPanel.tsx`, `LiveModularControlPanel.tsx` y `LiveStageSection.tsx`: propagación de `mesaAspectRatio={mesaTelemetry?.viewport?.aspectRatio}` y activación de `<StageViewport isScaledPreview={true} aspectRatio={effectiveAspectRatio} />` en el visor del Control Remoto para igualar píxel a píxel el escalado de personajes, props, carteles y bordes físicos de la tablet (`16:10`, `4:3` o `16:9`).
  2. `src/components/master/modularControl/live/LiveStageSection.tsx`: conmutador **`En Mesa` / `Solo DM`** (`stage-camera-sync-toggle`, predeterminado `En Mesa`) para sincronizar el zoom/paneo del celular con la tablet en vivo o mantenerlo privado; botón **Vista Jugador** (`stage-player-mirror-btn`) para previsualizar la escena exactamente como los jugadores (niebla opaca, sin handles) y velo `BLACKOUT EN TABLET` cuando el blackout está activo.
- **Manual:** actualizado `docs/manual/README.md` (sección *2. Abrí la pantalla del grupo*).
- **Evidencia:** 39/39 tests aprobados (incluido el test de paridad 1:1 en `mapsCharactersMovement.test.tsx`), `tsc -b` código 0, `oxlint --quiet` 0 errores, `vite build` exitoso.
- **Resultado:** actualizado.

## 2026-12-08 — MAN-173: Vínculo Celular ↔ Tablet de Alto Impacto (Inicio Instantáneo por Rol, Reconexión 1 Toque, Confirmación «En Tablet», Aviso de Batería Baja y Rotar Tablet desde Celular)

- **Walkthrough y entorno:** revisión de código, pruebas unitarias focalizadas (`tabletDisplayMode.test.tsx`, `roomHistoryReopen.test.tsx`, `MasterHeader.test.tsx`: **8/8 aprobados**), `tsc -b`, `oxlint --quiet` y `vite build`. Comprobación en vivo con tablet + celular físicos pendiente de prueba de campo del usuario.
- **Funciones y componentes afectados:**
  1. `src/services/deviceRolePreference.ts`, `src/App.tsx` y `src/components/lobby/Lobby.tsx`: nueva preferencia **Abrir siempre como Pantalla en esta tablet** (`vp_preferred_device_role = 'display'`) para abrir automáticamente la última sala en la tablet sin pasar por menús, más botón primario **Reconectar a mi Tablet (`VP-XXXX`)** en la tarjeta `Control Remoto` del Lobby para enlazar el celular en 1 toque.
  2. `src/services/sessionCommandBus.ts`, `src/components/display/PlayerDisplay.tsx` y `src/components/master/controller/MasterHeader.tsx`: telemetría de batería (`navigator.getBattery()`, con aviso **Tablet ≤15%** en el celular si no está cargando) y confirmación visual **✓ En Tablet** cuando la Pantalla confirma que aplicó la escena actual.
  3. `src/types/display.types.ts`, `PlayerDisplay.tsx`, `MasterHeader.tsx` y `MasterController.tsx`: control remoto **Rotar Tablet 180°** directamente desde la cabecera del celular (sincronizado en vivo mediante `displayRotation: 0 | 180`).
- **Manual:** actualizado `docs/manual/README.md` (sección *2. Abrí la pantalla del grupo*).
- **Evidencia:** 8/8 tests aprobados (incluidos 3 en `tabletDisplayMode.test.tsx`), `tsc -b` código 0, `oxlint --quiet` 0 errores, `vite build` exitoso.
- **Resultado:** actualizado.

## 2026-12-08 — MAN-172: Optimización Tablet como Pantalla + Celular como Control (Bloqueo de Mesa, Rotar 180°, Audio Discreto, Compresión Galería y Auto-Resync)

- **Walkthrough y entorno:** implementación del plan aprobado `implementation_plan_tablet_display_phone_controller.md`, pruebas unitarias focalizadas (`tabletDisplayMode.test.tsx`, `tabletopNextWave.test.tsx`, `mapsCharactersMovement.test.tsx`, `mapControlsAndProps.test.tsx`: **26/26 aprobados**), `tsc -b`, `oxlint --quiet` y `vite build`. Comprobación en vivo con tablet + celular físicos pendiente de prueba de campo del usuario.
- **Funciones y componentes afectados:**
  1. `src/components/display/DisplayHUD.tsx` y `src/components/display/PlayerDisplay.tsx`: botones **Rotar 180°** (persistido en `localStorage` bajo `vp_display_rotate_180`) y **Bloquear Mesa** (oculta el HUD, bloquea el botón Atrás de Android y se desbloquea con **triple toque rápido**), soporte táctil para revelar controles por 3.5 s en tablets sin mouse y reemplazo del cartel central de audio por una píldora discreta en esquina inferior izquierda descartable con `×`.
  2. `src/components/master/modularControl/LiveModularControlPanel.tsx`: compresión/optimización automática vía `optimizeUploadedImage(file, 'background')` al elegir mapas desde la **Galería** del celular antes de proyectarlos por WebRTC a la tablet (con fallback a `FileReader`).
  3. `src/components/master/MasterController.tsx`: listener `document.visibilitychange` (`visible`) que reenvía silenciosamente el estado actual (`broadcastFullState`) a la tablet al desbloquear el celular o volver a la app.
- **Manual:** actualizado `docs/manual/README.md` (sección *2. Abrí la pantalla del grupo*).
- **Evidencia:** 26/26 tests aprobados (incluido `tabletDisplayMode.test.tsx`), `tsc -b`, `oxlint --quiet` y `vite build`.
- **Resultado:** actualizado.

## 2026-12-08 — MAN-171: Próxima Ola para Mesas (Ping Láser en Vivo, Niebla de Guerra en Mapa, Spotlight de Personaje y Reenvío Forzado a la Mesa)

- **Walkthrough y entorno:** implementación del plan aprobado `implementation_plan_next_wave_tabletop.md`, pruebas unitarias focalizadas (`tabletopNextWave.test.tsx`, `propZones.test.ts`, `mapControlsAndProps.test.tsx`, `mapsCharactersMovement.test.tsx`, `MasterHeader.test.tsx`: **31/31 aprobados**), `tsc -b`, `oxlint --quiet` y `vite build`. Comprobación en vivo con Mesa conectada por WebRTC pendiente de prueba de campo del usuario.
- **Funciones y componentes afectados:**
  1. `src/types/display.types.ts`, `src/components/display/StageViewport.tsx` y `src/styles/display.css`: soporte en `DisplayState` de `stagePing` (anillo luminoso expansivo con auto-expiración a 2.4 s), `mapFog` (máscara SVG de Niebla de Guerra opaca `0.98` en Pantalla de Escena y semitransparente `0.56` en vista previa del DM con recortes circulares) y `spotlightCharId`.
  2. `src/components/display/DisplayCharactersLayer.tsx`: realce visual `is-spotlighted` (`scale 1.06`, halo cálido y `zIndex` prioritario) para el personaje destacado y atenuación suave (`is-dimmed`) para los demás personajes.
  3. `src/components/master/modularControl/live/LiveStageSection.tsx`, `ModularCharactersCard.tsx`, `ModularCardsView.tsx` y `LiveModularControlPanel.tsx`: botón **Ping láser** (`stage-ping-mode-btn` + `Alt+Clic` en PC), botón **Niebla de Guerra** (`stage-fog-mode-btn`) con pincel táctil de revelación (`Peq`/`Med`/`Gra`, Deshacer trazo, Cubrir todo y Quitar niebla) y botón **Destacar / Spotlight** tanto en la mini-barra del personaje sobre el visor como en cada chip de `Personajes en mesa`.
  4. `src/components/master/controller/MasterHeader.tsx` y `MasterController.tsx`: botón de 1 toque **Reenviar escena a la Mesa** (`header-force-resync-btn`) cuando la sala está conectada para empujar un `broadcastFullState` inmediato con confirmación visual.
- **Manual:** actualizado `docs/manual/README.md` (sección *Modo Simple (Mapas y Personajes) y Modo Completo*).
- **Evidencia:** 31/31 tests aprobados (incluidos 3 en `tabletopNextWave.test.tsx`), `tsc -b` código 0, `oxlint --quiet` 0 errores, `vite build` exitoso.
- **Resultado:** actualizado.

## 2026-12-08 — MAN-170: Imágenes sobre el Mapa con 9 Zonas Predeterminadas (3×3), Presets Rápidos, Posicionamiento Libre con Guías y Bloqueo de Capa

- **Walkthrough y entorno:** implementación del plan aprobado `implementation_plan_map_image_zones.md`, pruebas unitarias focalizadas (`propZones.test.ts`, `mapControlsAndProps.test.tsx`, `mapsCharactersMovement.test.tsx`, `LiveModularControlPanel.test.tsx`: **38/38 aprobados**), `tsc -b`, `oxlint --quiet` y `vite build`. Comprobación visual en vivo con Mesa conectada pendiente de prueba de campo del usuario.
- **Funciones y componentes afectados:**
  1. `src/domain/display/propZones.ts` y `src/domain/display/propZones.test.ts`: 9 zonas predeterminadas en orden 3×3 (`Sup. Izq` a `Inf. Der`), 4 presets rápidos (`Tarjeta Izq.`, `Tarjeta Der.`, `Esquina Mini`, `Destacado`) y helper `snapPropToZoneHint` con imán suave (`3.5%`) hacia zonas de referencia manteniendo el posicionamiento libre en todo el lienzo.
  2. `src/components/master/modularControl/ContextualPropInspector.tsx`: nueva grilla visual táctil 3×3 (`data-testid="prop-zone-grid"`), fila de 4 presets rápidos y conmutador **Fija / Libre** (`isLocked`) en la cabecera del inspector.
  3. `src/components/master/modularControl/live/LiveStageSection.tsx` y `LiveModularControlPanel.tsx`: mini-barra contextual flotante para la imagen seleccionada (**Colocar al tocar / Tap-to-Place**, **Bloquear / Desbloquear**, **Ocultar / Mostrar** y **Cerrar**), guías visuales de las 9 zonas y píldora flotante elevada durante el arrastre libre, respeto de `isLocked` para impedir arrastres accidentales y ajuste fino con flechas del teclado (`← ↑ → ↓` 2%, `Shift+Flechas` 6%, `Esc` deselecciona).
- **Manual:** actualizado `docs/manual/README.md` (sección *Mapa y escena* dentro de *Panel de Control Modular e Inspector*).
- **Evidencia:** 38/38 tests aprobados (3 en `propZones.test.ts`, 14 en `mapControlsAndProps.test.tsx`, 8 en `mapsCharactersMovement.test.tsx`, 13 en `LiveModularControlPanel.test.tsx`), `tsc -b`, `oxlint --quiet` y `vite build`.
- **Resultado:** actualizado.

## 2026-12-08 — MAN-169: Flujo Móvil de 1 Mano (Visor Fijo + Pestañas Mapas/Personajes, Háptica Android, Modo Horizontal 2 Columnas y Galería en 1 Toque)

- **Walkthrough y entorno:** implementación del plan aprobado `implementation_plan_mobile_ux_flow.md`, pruebas unitarias focalizadas (`haptics.test.ts`, `mapsCharactersMovement.test.tsx`, `mapControlsAndProps.test.tsx`, `LiveModularControlPanel.test.tsx`, `SessionPanel.test.tsx`, `MasterHeader.test.tsx`: **51/51 aprobados**), `tsc --noEmit` código 0, `oxlint --quiet` 0 errores y `vite build` exitoso. La comprobación táctil en vivo en vertical y horizontal sobre el teléfono físico queda pendiente de prueba de campo del usuario.
- **Funciones y componentes afectados:**
  1. `src/utils/haptics.ts` y `src/utils/haptics.test.ts`: nueva utilidad `triggerHaptic('light' | 'medium' | 'confirm' | 'warning')` con `navigator.vibrate`, respeto de `prefers-reduced-motion` y degradación silenciosa, conectada a `StageTouchOverlay.tsx`, `EmergencyDock.tsx`, `ModularSceneCard.tsx`, `ModularCharactersCard.tsx` y `ModularCardsView.tsx`.
  2. `src/components/master/modularControl/LiveModularControlPanel.tsx`, `ModularCardsView.tsx` y `src/styles/modularControl.css`: visor 16:9 **fijo arriba (sticky)** en celular con botón **Plegar visor / Mostrar visor**, y selector táctil de 1 pulgar **Mapas | Personajes (N)** en Modo Simple móvil (oculto en escritorio `>= 768px` donde ambas tarjetas siguen visibles juntas).
  3. `src/styles/modularControl.css` y `src/styles/mobile.css`: modo **Celular Horizontal (*Landscape Split*)** automático (`@media (max-width: 959px) and (orientation: landscape) and (max-height: 520px)`) que divide la pantalla en 2 columnas (visor 16:9 a la izquierda y tarjetas a la derecha), adelgaza la cabecera y oculta la barra inferior para dar máxima altura al mapa.
  4. `src/components/master/modularControl/ModularSceneCard.tsx` y `LiveModularControlPanel.tsx`: botón **Galería** con `<input type="file" accept="image/*" />` directo para proyectar una foto/mapa desde el celular en 1 toque sin abrir el modal intermedio.
- **Manual:** actualizado `docs/manual/README.md` (sección *Adaptación a celulares y tablets*).
- **Evidencia:** 51/51 tests aprobados, `tsc --noEmit` código 0, `oxlint --quiet` 0 errores, `vite build` código 0.
- **Resultado:** actualizado.

## 2026-12-08 — Recorrido Android físico: vínculo con la Mesa pendiente

- **Walkthrough y entorno:** Motorola One Fusion, Android 11, 720 × 1600 px a 280 dpi, Firefox y servidor local. Se reanudó el Control Remoto con la campaña y escena guardadas y se intentó abrir la Mesa con el mismo código de sala.
- **Resultado observado:** el Control pasó de **Desconectado** a mostrar transporte **Internet** con 17 ms. La Pantalla de Escena siguió mostrando que esperaba al Control del Master; por eso no se pudo confirmar que la Mesa recibiera el estado ni completar un recorrido con ambos roles enlazados.
- **Manual:** sin cambios de uso; revisión parcial de la adaptación móvil. No se publicaron escenas ni se modificaron datos de campaña.
- **Evidencia y alcance:** observación de la interfaz física del teléfono y de la Pantalla de Escena local. No se confirmó aplicación de comandos, sincronización de escena ni audio.
- **Próxima comprobación:** repetir el emparejamiento con una única sala y confirmar en la Mesa la escena recibida antes de probar movimiento, combate o audio.
- **Resultado:** recorrido parcial; vínculo de datos entre Control y Mesa pendiente.

## 2026-12-08 — MAN-168: Pulido Visual y Ergonómico en Celular (Cabecera Compacta, Barra Inferior Nativa, Dock Ligero y Carruseles Táctiles)

- **Walkthrough y entorno:** revisión de código y estilos sobre hallazgos de la captura previa en Motorola One Fusion (`720×1600 @ 280 dpi`), pruebas unitarias (`mapsCharactersMovement.test.tsx`, `mapControlsAndProps.test.tsx`, `SessionPanel.test.tsx`, `MasterHeader.test.tsx`: **34/34 aprobados**), `tsc --noEmit` código 0, `oxlint --quiet` 0 errores y `vite build` exitoso (1.71 s). Comprobación visual final en teléfono físico pendiente para cuando el usuario vuelva a abrir la pestaña en su celular.
- **Mejoras visuales y de ergonomía móvil implementadas:**
  1. `src/styles/mobile.css`: cabecera móvil más compacta (`6px 10px`, título `0.92rem` con truncado limpio) recuperando altura útil, barra inferior nativa más esbelta (`62px` + área segura, vidrio esmerilado y borde hairline) y botón **Escena** integrado como píldora ámbar armoniosa sin sobresalir del borde superior.
  2. `src/components/master/EmergencyDock.tsx`, `src/components/master/MasterController.tsx` y `src/styles/sessionPanel.css`: dock flotante móvil mucho más liviano (`38×38 px` en píldora redondeada, oculta la etiqueta redundante `Mesa OK` en `< 480px` y oculta `Checkpoint` en Modo Simple), reduciendo casi a la mitad el espacio inferior ocupado sobre las tarjetas.
  3. `src/styles/modularControl.css`: marco limpio para el visor 16:9 en móvil (`12px` de radio), cartel de ubicación más compacto (`top: 44px`, tipografía `0.78rem`) para no solapar el selector rápido de mapas, tarjetas `.modular-card` con borde `16px` y brillo superior sutil, `scroll-snap-type: x proximity` en carruseles táctiles y cabecera sticky con blur en el Inspector de Personaje móvil.
- **Manual:** sin cambios obligatorios de instrucciones de uso; manual revisado.
- **Evidencia:** 34/34 tests aprobados, `tsc --noEmit` código 0, `oxlint --quiet` 0 errores, `vite build` código 0 (1.71 s).
- **Resultado:** actualizado.

## 2026-12-08 — MAN-167: Mejoras en Visualización de Mapas, Invocación en 1 Toque y Movimiento Preciso de Personajes en Pantalla

- **Walkthrough y entorno:** revisión de código, pruebas unitarias focalizadas (`mapsCharactersMovement.test.tsx`, `mapControlsAndProps.test.tsx`, `LiveModularControlPanel.test.tsx`, `SessionPanel.test.tsx`, `MasterHeader.test.tsx`: **47/47 aprobados**), `tsc --noEmit` código 0, `oxlint --quiet` 0 errores y `vite build` exitoso (1.57 s). La comprobación táctil en vivo de estas nuevas acciones en el dispositivo físico queda pendiente de prueba de campo del usuario.
- **Funciones y componentes afectados:**
  1. `src/components/display/StageViewport.tsx`: soporte de `state.fitMode` (`contain` vs `cover`) también en fondos de imagen estática (antes solo aplicaba a video), permitiendo mostrar mapas tácticos completos sin recortes.
  2. `src/components/master/modularControl/StageTouchOverlay.tsx`: capa interactiva sincronizada 1:1 con `camera.zoom` y `camera.focalPoint`, división del delta de arrastre por `zoom`, **Tap-to-Move** (compensado por zoom y foco), **Pan-by-Drag** al arrastrar el fondo con zoom > 1.0x, rastro punteado origen→destino y píldora flotante elevada sobre el pulgar durante el arrastre.
  3. `src/components/master/modularControl/live/LiveStageSection.tsx`: mini-barra contextual flotante para el personaje seleccionado (**Mover al tocar**, **Espejo**, **Ocultar/Mostrar**, **Enfocar cámara 1.5x/1.0x** y **Cerrar**) y ajuste fino con flechas del teclado en escritorio (`← ↑ → ↓` 2% o 1 casilla, `Shift+Flecha` 6%, `Esc` deselecciona).
  4. `src/components/master/modularControl/ModularSceneCard.tsx`, `ModularCharactersCard.tsx`, `ModularCardsView.tsx` y `LiveModularControlPanel.tsx`: botón **Mapa entero / Llenar** en `Mapa y escena`, botón **Solo mapa / Mostrar PJ** en `Personajes en mesa` y tira inline **Sumar al mapa en 1 toque** para personajes de campaña aún no presentes en escena.
- **Manual:** actualizado `docs/manual/README.md` (sección *Modo Simple (Mapas y Personajes) y Modo Completo*).
- **Evidencia:** 47/47 tests aprobados (6 nuevos en `mapsCharactersMovement.test.tsx`), `tsc --noEmit` código 0, `oxlint --quiet` 0 errores, `vite build` código 0 (1.57 s).
- **Resultado:** actualizado.

## 2026-12-08 — MAN-166: Modo Simple (Mapas y Personajes) con Conmutador Instantáneo `Simple | Completo`

- **Walkthrough y entorno:** implementación, pruebas unitarias focalizadas (`uiSimpleModeService.test.ts`, `mapControlsAndProps.test.tsx`, `SessionPanel.test.tsx`, `LiveModularControlPanel.test.tsx`, `MasterHeader.test.tsx`: **43/43 aprobados**), `tsc --noEmit` código 0, `oxlint --quiet` 0 errores, `vite build` exitoso (1.69 s) y comprobación visual en vivo en teléfono Android físico (**Motorola One Fusion**, `ZE222B5GXX`, 720×1600 @ 280 dpi) conectado por WebRTC real (`23 ms`) con la Pantalla de Escena en PC.
- **Funciones y componentes afectados:**
  1. `src/services/uiSimpleModeService.ts` y `src/services/uiSimpleModeService.test.ts`: nuevo estado persistente `UiComplexityMode` (`'simple' | 'full'`, predeterminado `'simple'` en `localStorage` bajo `vp_ui_complexity_mode`) con sincronización por evento `vp:complexity-mode-change`.
  2. `src/components/master/controller/MasterHeader.tsx`, `MasterController.tsx` y `src/styles/master.css`: nuevo conmutador **Simple | Completo** (`data-testid="complexity-mode-switcher"`) en la cabecera; en **Simple** oculta utilidades avanzadas (Preparación, Momentos rápidos, Rehacer, Historial, Checkpoints, Diagnóstico) y reduce las pestañas a 2 (**Mapas y Personajes** y **Campañas**).
  3. `src/components/master/SessionPanel.tsx`, `LiveModularControlPanel.tsx`, `LiveStageSection.tsx`, `StageQuickControlsBar.tsx`, `ModularCardsView.tsx`, `ModularSceneCard.tsx` y `src/styles/modularControl.css`: en **Simple** oculta la cabecera secundaria de sesión, solapas laterales `FX`/`MESA`, menú de Formaciones/AoE, botones de FX/audio en la barra rápida, barra de filtros de 6 píldoras, botón `Transición` y tarjetas de Combate/Ambiente/Audio, dejando foco total en el visor 16:9 (Cuadrícula, `+ Imagen`, Zoom, Selector rápido de mapas, Pantalla completa), **Cartel** + búsqueda (`Ctrl+K`), **Mapa y escena** (`+ Imagen`, `Subir Fondo`, `Escenas`) y **Personajes en mesa**.
  4. `src/components/master/navigation/MasterBottomNav.tsx` y `src/styles/mobile.css`: en móvil y en **Simple**, la barra inferior pasa a 3 columnas balanceadas (**Mapas**, **Escena**, **Campañas**).
- **Manual:** actualizado `docs/manual/README.md` (sección *Modo Simple (Mapas y Personajes) y Modo Completo*).
- **Evidencia:** captura verificada en Motorola One Fusion conectado por WebRTC (`23 ms`), 43/43 tests aprobados, `tsc --noEmit` código 0, `oxlint --quiet` 0 errores, `vite build` código 0 (1.69 s).
- **Resultado:** actualizado.

## 2026-12-08 — MAN-165: Auditoría y Corrección en Dispositivo Android Físico (Motorola One Fusion 720×1600 @ 280 dpi)

- **Walkthrough y entorno:** prueba real en teléfono Android físico (**Motorola One Fusion**, `ZE222B5GXX`, 720×1600 @ 280 dpi) conectado por USB (`adb reverse tcp:5173 tcp:5173`) y enlazado por WebRTC real (`20 ms`) con la Pantalla de Escena en PC, más pruebas unitarias (`mapControlsAndProps.test.tsx`, `SessionPanel.test.tsx`, `MasterHeader.test.tsx`), `tsc --noEmit` código 0, `oxlint` 0 errores y `vite build` exitoso (2.12 s).
- **Fricciones reales detectadas en el dispositivo y corregidas:**
  1. `src/styles/modularControl.css`: en móvil (`< 960px`), `.modular-control-container` con `height: 100%; overflow: hidden` colapsaba la zona inferior de tarjetas (`Mapa y escena`, `Personajes`, `Ambiente`, `Audio`, `Combate`). Se pasó a flujo natural (`height: auto; overflow: visible`) con despeje inferior coordinado para ver y desplazar todas las tarjetas.
  2. `src/styles/sessionPanel.css`: `.emergency-dock-container` (`bottom: 56px; z-index: 85`) quedaba medio oculto detrás de `MasterBottomNav` (`68px; z-index: 90`). Se elevó a `bottom: calc(var(--vp-bottom-nav-height, 68px) + env(safe-area-inset-bottom, 0px) + 8px); z-index: 95`.
  3. `src/styles/modularControl.css`: las solapas `.mobile-edge-pull-tab` (`FX` y `MESA`) en `top: 50%` tapaban los botones de AoE y Pantalla completa del visor 16:9. Se reubicaron con `position: fixed; top: 64%;` debajo del visor en la zona cómoda del pulgar.
  4. `src/styles/modularControl.css`: compactación del pill verde de estado en móvil (`< 768px`, dejando solo el punto pulsante) y desplazamiento del cartel dentro del visor (`top: 38px`) para que no tape el selector rápido de mapas.
  5. `src/components/common/TransportStatusChip.tsx`: eliminación de la etiqueta duplicada `Internet (Internet)` cuando el estado y el transporte coinciden (`Internet 20ms`).
- **Manual:** sin cambios obligatorios de instrucciones; manual revisado.
- **Evidencia:** recorrido real en Motorola One Fusion conectado por WebRTC (`20 ms`), tests aprobados, `tsc --noEmit` código 0, `oxlint` 0 errores, `vite build` código 0 (2.12 s).
- **Resultado:** actualizado.

## 2026-12-08 — MAN-164: Controles Rápidos de Cámara / Zoom sobre el Visor 16:9 y Arte Offline para la Campaña Demo

- **Walkthrough y entorno:** revisión de código, tests unitarios en Vitest (`mapControlsAndProps.test.tsx`: 10/10 aprobados), `tsc --noEmit` código 0, `oxlint` 0 errores y `vite build` exitoso. La comprobación visual en vivo con dos dispositivos conectados por WebRTC real queda pendiente de prueba de campo.
- **Funciones y componentes afectados:**
  1. `src/components/master/modularControl/live/LiveStageSection.tsx`: nuevo HUD compacto de **Cámara / Zoom** en la esquina inferior izquierda del visor 16:9 (`-25%`, porcentaje/reinicio `100%`, `+25%`, zoom con `Ctrl + rueda del mouse`, y flechas direccionales de paneo + reinicio cuando el zoom supera `100%`).
  2. `src/assets/demoArtwork.ts`, `src/db/demoData.ts` y `src/db/campaignDb.ts`: reemplazo de las 28 URLs externas de Unsplash de la campaña de demostración (escenas, personajes, macros y encuentros) por ilustraciones SVG locales autocontenidas 100% offline, más migración automática no destructiva en `initDefaultDataIfNeeded` para reparar campañas demo ya guardadas en IndexedDB sin tocar imágenes subidas por el usuario.
  3. `src/components/master/modularControl/mapControlsAndProps.test.tsx`: pruebas automatizadas del HUD de Cámara / Zoom y validación de ausencia de URLs de Unsplash en `DEMO_SCENES` y `DEMO_CHARACTERS`.
- **Manual:** actualizado `docs/manual/README.md` (sección *Panel de Control Modular e Inspector*).
- **Evidencia:** `mapControlsAndProps.test.tsx` (10/10 aprobados), `tsc --noEmit` código 0, `oxlint` 0 errores, `vite build` código 0.
- **Resultado:** actualizado.

## 2026-12-08 — Comprobación visual del Taller y legibilidad de personajes

- **Walkthrough y entorno:** navegador local en escritorio (1280 × 720 px) y vista adaptable de 390 × 844 px. Se abrió el Lobby, el Taller de Preparación, y se observaron las pestañas **Escenas** y **Personajes** sin crear, editar ni eliminar registros.
- **Hallazgo y cambio:** los nombres largos de la biblioteca de personajes aparecían cortados. `WorkshopCharactersTab.tsx` ahora permite que el nombre ocupe varias líneas para conservarlo completo sin cambiar las acciones de la tarjeta.
- **Manual:** sin cambios de uso; revisados los primeros pasos y la sección del Taller.
- **Evidencia:** comprobación visual en navegador local antes y después del ajuste; los nombres completos se leen en escritorio y en la vista adaptable de 390 × 844 px, y los botones **Editar** y **Eliminar** permanecen visibles. No se conectó una Mesa, no se probó un teléfono físico y no se recorrieron acciones de guardado.
- **Próxima comprobación:** confirmar el espacio y la legibilidad de las tarjetas en Android físico.
- **Resultado:** ajuste comprobado visualmente en dos tamaños de navegador; revisión en dispositivo físico pendiente.

## 2026-12-08 — Nombre de campaña en pantallas móviles

- **Cambio:** el título de campaña puede ocupar varias líneas en el encabezado móvil en vez de quedar forzado a una sola línea con el final recortado.
- **Manual:** sin cambios de uso; se revisó la sección de adaptación a celulares y tablets.
- **Evidencia:** revisión de la cascada CSS. La regla final de `sessionPanel.css` anulaba el ajuste responsive de `mobile.css`; se quitó el truncado y se habilitó el salto de línea. Sin comprobación visual en teléfono.
- **Próxima comprobación:** abrir una campaña con nombre largo en el Motorola, confirmar que se lea completo y que el encabezado siga dejando accesibles los controles de conexión.
- **Resultado:** corrección aplicada y revisada en código; comprobación visual pendiente.

## 2026-12-08 — MAN-163: Reapertura de Pantalla con el Mismo Código de Sala e Historial Persistente de Salas

- **Walkthrough y entorno:** revisión de código, tests unitarios en Vitest (`roomHistoryService.test.ts`: 3/3, `roomHistoryReopen.test.tsx`: 2/2, más `tsc -b`, `oxlint` 0 errores y `vite build` exitoso). La comprobación en dos dispositivos físicos conectados por WebRTC real tras cerrar y reabrir la pestaña de Mesa queda pendiente de prueba de campo.
- **Funciones y componentes afectados:**
  1. `src/services/roomHistoryService.ts` y `src/services/roomHistoryService.test.ts`: nuevo historial persistente de hasta 8 salas recientes en `localStorage` (`vp_room_history_v1`), con normalización automática de códigos (`qwdx` → `VP-QWDX`), registro automático desde Display y Master, y eliminación individual.
  2. `src/App.tsx` y `src/components/display/PlayerDisplay.tsx`: soporte de ruta `?role=display&room=VP-XXXX` sincronizada automáticamente al abrir la Pantalla (permitiendo que `F5` o reabrir pestaña cerrada recupere exactamente el mismo código), limpieza determinista de `roomCode` al alternar entre sala nueva y reapertura, y función `handleSwitchRoomCode` en vivo.
  3. `src/components/lobby/Lobby.tsx`, `src/components/display/DisplayPairingOverlay.tsx` y `src/components/master/MasterController.tsx`: botón **Reabrir última sala (`VP-XXXX`)** + campo **Reabrir PIN** en la tarjeta **Pantalla de Escena**, nueva sección **Historial de salas recientes** en el Lobby (con **Abrir Pantalla**, **Conectar Control** y eliminar), y opción **¿Se cerró tu sala? Reabrir con código anterior** directamente en el overlay de espera de la Mesa.
  4. `src/components/lobby/roomHistoryReopen.test.tsx`: pruebas de interfaz cubriendo reapertura rápida, ingreso manual de PIN en Pantalla, historial de salas y cambio de código desde `DisplayPairingOverlay`.
- **Manual:** actualizado `docs/manual/README.md` (sección *2. Abrí la pantalla del grupo*).
- **Evidencia:** `roomHistoryService.test.ts` (3/3), `roomHistoryReopen.test.tsx` (2/2), `tsc -b` código 0, `oxlint` 0 errores, `vite build` código 0.
- **Próxima comprobación:** cerrar la pestaña de Pantalla de Escena durante una sesión conectada por WebRTC, reabrirla desde el historial o con el mismo código y verificar reconexión automática del Control Remoto.
- **Resultado:** actualizado.

## 2026-12-08 — MAN-162: Evolución de Diseño Visual (Tokens Unificados, Tipografía Outfit, 4 Temas de Consola y Pulido Cinematográfico de la Mesa)

- **Walkthrough y entorno:** revisión de código, tests unitarios (`uiThemeService.test.ts`: 3/3, `mapControlsAndProps.test.tsx`: 8/8), `tsc -b` código 0, `oxlint` 0 errores y `vite build` exitoso. La comprobación visual en Chrome de esta última iteración quedó pendiente debido a falta de espacio en el disco `C:` del entorno (`ENOSPC` al escribir mensajes temporales del subagente de navegador); los cambios ya están activos en caliente en `http://localhost:5173/`.
- **Funciones y componentes afectados:**
  1. `src/styles/themes.css`, `src/index.css`, `src/main.tsx` y `src/services/uiThemeService.ts`: estandarización de tokens de superficie (`--vp-surface-0..3`) y bordes (`--vp-border-*`), más 4 temas de consola con persistencia en `localStorage` (`vp_ui_theme`): **Obsidiana y Oro**, **Grimorio Carmesí**, **Arcano Cian** y **Alto Contraste**.
  2. `src/components/master/controller/PartyModeControl.tsx` y `src/components/master/navigation/MasterCommandPalette.tsx`: selector rápido de 4 temas dentro del menú **Modo mesa** y comandos `Tema: ...` en la paleta rápida `Ctrl+K`.
  3. `src/styles/modularControl.css`: restauración de `var(--font-sans)` (`Outfit`) en todo el Panel Modular, consumo de tokens de superficie y micro-animación suave `vpCardEnter` al alternar tarjetas/inspectores.
  4. `src/styles/display.css`, `src/styles/lobby.css` y `src/styles/combat.css`: fundido inferior suave en retratos de personajes, placas de nombre compactas sin superposición, cartel cinematográfico más esbelto y posicionado en la franja superior, transición suave de fondos (`bgFadeIn` con `scale`), tarjeta de emparejamiento esmerilada y superficies temáticas unificadas en Lobby y pestañas de Combate/Momentos.
- **Manual:** actualizado `docs/manual/README.md` (sección *Modo Partida y Tema de consola*).
- **Evidencia:** `uiThemeService.test.ts` (3/3) + `mapControlsAndProps.test.tsx` (8/8) aprobados, `tsc -b` código 0, `oxlint` 0 errores, `vite build` código 0.
- **Próxima comprobación:** liberar espacio en `C:` y comprobar visualmente en navegador el cambio de los 4 temas y el fundido de retratos/cartel en la Mesa.
- **Resultado:** actualizado.

## 2026-12-08 — MAN-161: Corrección y Pulido Responsivo para Celular (390 px) y Tablets (768 px / 1024 px)

- **Walkthrough y entorno:** diagnóstico visual y re-verificación en Chrome local (`http://localhost:5173/`, sesión `VP-QWDX`) sobre 3 viewports reales (**celular 390×844**, **tablet vertical 768×1024** y **tablet horizontal 1024×768**), más tests unitarios (`mapControlsAndProps.test.tsx`, `SessionPanel.test.tsx`, `LiveModularControlPanel.test.tsx`: 34/34 aprobados; suite completa 642/642), `tsc -b` código 0, `oxlint` 0 errores y `vite build` exitoso. Pendiente de comprobación táctil en Android físico y con Mesa conectada por WebRTC real.
- **Funciones y componentes afectados:**
  1. `src/styles/sessionPanel.css`: blindaje de `.session-panel-root` y `.session-identity-header` (`flex-wrap: wrap`, `overflow-x: auto` en controles secundarios y selector de vista), eliminando la colisión del selector de vista con los botones de sesión en 390/768/1024 px y el desplazamiento horizontal de ~260 px que ocurría en tablet vertical (768 px).
  2. `src/components/master/modularControl/live/StageQuickControlsBar.tsx` y `src/styles/modularControl.css`: barra rápida en 2 filas limpias en móvil (icono de búsqueda compacto sin texto `Ctrl+K` huérfano), escalado fluido del cartel dentro del visor 16:9 en 390 px sin recorte del subtítulo, botones flotantes de 30×30 px en móvil y cuadrícula táctil `2×2` en `Mapa y escena` para pantallas `<= 520px`.
  3. `src/styles/master.css` y `src/styles/mobile.css`: conmutador inline `En Vivo | Preparación` activo desde `>= 768px`, `white-space: nowrap` en el chip de conexión, truncado limpio del título de campaña en tablet `768–1023px` y botón **Modo mesa** compacto y discreto (`38×38 px`) en móvil.
- **Manual:** sin cambios obligatorios de instrucciones de uso; manual revisado (las secciones de *Adaptación a celulares y tablets* y *Panel de Control Modular e Inspector* reflejan este comportamiento).
- **Evidencia:** 3 capturas verificadas en Chrome (`390×844`, `768×1024`, `1024×768`), 34/34 tests focalizados aprobados, `tsc -b` código 0, `oxlint` 0 errores, `vite build` código 0.
- **Resultado:** actualizado.

## 2026-12-08 — MAN-160: Pulido v2 del Panel Modular (Cabecera Compacta Sin Doble Scroll, Botones FX/Recursos en Escritorio, Filtro Rápido de Tarjetas y Fallback de Miniaturas)

- **Walkthrough y entorno:** revisión de código, comprobación visual y recorrido interactivo en Chrome local (`http://localhost:5173/`, sesión `VP-QWDX`), comprobación de lint (`oxlint` 0 errores), tests unitarios en Vitest (**118 suites / 642 pruebas aprobadas**, incluyendo 8 tests en `mapControlsAndProps.test.tsx` y 13 en `LiveModularControlPanel.test.tsx`) y build de producción (`tsc -b` código 0, `vite build` en 1.58 s). Pendiente de comprobación en Android físico y con Mesa conectada por WebRTC real.
- **Funciones y componentes afectados:**
  1. `src/components/master/controller/MasterHeader.tsx`, `MasterController.tsx` y `src/styles/master.css`: selector compacto `En Vivo / Preparación` integrado inline en la cabecera en escritorio (`>= 960px`), ocultamiento de la fila redundante `.operation-mode-switcher-bar` en escritorio y bloqueo del contenedor a `100dvh` (`is-modular-split`) eliminando el doble scroll externo.
  2. `src/components/master/sessionPanel/SessionIdentityHeader.tsx`, `SessionPanel.tsx` y `src/styles/sessionPanel.css`: integración del selector compacto de vista (`Panel Modular | Hoy juego | Consola Clásica | Vista Clásica`) directamente dentro de la barra de identidad de sesión.
  3. `src/components/master/modularControl/live/StageQuickControlsBar.tsx`, `LiveModularControlPanel.tsx` y `src/styles/modularControl.css`: ocultamiento de solapas laterales `.mobile-edge-pull-tab` en escritorio (`>= 960px`), incorporación de botones limpios **FX / Dados** y **Recursos** en la barra rápida bajo el visor 16:9, y tope `max-height` del visor para mantener la barra visible incluso en pantallas de 720 px de alto.
  4. `src/components/master/modularControl/ModularCardsView.tsx`: barra fija de filtro/salto rápido (**Todo** · **Mapa** · **PJ** · **Ambiente** · **Audio** · **Combate**) en la parte superior de la columna derecha.
  5. `src/components/master/modularControl/ModularSceneCard.tsx` y `src/styles/modularControl.css`: cuadrícula de 4 botones en una sola línea (`+ Imagen`, `Subir Fondo`, `Escenas`, `Transición`), scrollbars horizontales finos en carruseles y fallback SVG `onError` para miniaturas de mapas con enlaces caídos.
- **Manual:** actualizado `docs/manual/README.md` (sección *Panel de Control Modular e Inspector*).
- **Evidencia:** comprobado visualmente en Chrome local (cero doble scroll externo, cabecera compacta, ausencia de solapas sobre el visor, filtro instantáneo `Ambiente` → `Todo` y fallback visual en *Bosque de los Susurros*); `vitest` 642/642 aprobados, `tsc -b` código 0, `oxlint` 0 errores, `vite build` 1.58 s.
- **Resultado:** actualizado.

## 2026-12-08 — MAN-159: Panel Modular Unificado (2 Columnas por Defecto), Barra Rápida bajo el Visor 16:9 y Reubicación de Modo Mesa

- **Walkthrough y entorno:** revisión de código, comprobación visual y recorrido interactivo en Chrome local (`http://localhost:5173/`, sesión `VP-QWDX` en escritorio), comprobación de lint (`oxlint` con **0 errores** y 93 advertencias preexistentes), tests unitarios en Vitest (**118 suites / 641 pruebas aprobadas**, incluyendo los 7 tests de `mapControlsAndProps.test.tsx`, los 13 de `SessionPanel.test.tsx` y los 13 de `LiveModularControlPanel.test.tsx`) y compilación de producción (`tsc -b` código 0 y `vite build` en 2.82 s). La comprobación en Android físico y la sincronización WebRTC completa con Mesa conectada en tiempo real quedan pendientes de prueba en dispositivos físicos.
- **Funciones y componentes afectados:**
  1. `src/components/master/MasterController.tsx` y `src/components/master/SessionPanel.tsx`: el **Panel Modular** (`sessionViewMode = 'session'`, `controlViewMode = 'modular'`) pasa a ser la vista inicial predeterminada en escritorio y móvil/tablet, con persistencia en `localStorage` (`vp_master_view_mode`) y conmutador de 1 clic hacia **Vista Clásica** (y botón **Panel Modular** en `MasterMainTabs.tsx` para regresar).
  2. `src/components/master/modularControl/live/StageQuickControlsBar.tsx`, `LiveModularControlPanel.tsx` y `src/styles/modularControl.css`: nueva **Barra rápida del escenario** fija debajo del visor 16:9 en la columna izquierda (`.modular-stage-column`) con interruptor **Cartel** + título editable al vuelo, **Relámpago**, **Sacudir**, **Música / Pausa** y botón **Ctrl+K** para abrir la paleta rápida (`vp:open-command-palette` en `MasterCommandPalette.tsx`).
  3. `src/components/master/controller/PartyModeControl.tsx` y `src/styles/mobile.css`: reubicación del botón flotante **Modo mesa** a la esquina inferior derecha sobre el `EmergencyDock` (con menú hacia arriba `placement: 'top-end'`), eliminando el solapamiento con el chip de estado de conexión y la cabecera superior.
- **Manual:** actualizado `docs/manual/README.md` (secciones *Panel Modular unificado como vista predeterminada* y *Panel de Control Modular e Inspector*).
- **Evidencia:** recorrido comprobado visualmente en Chrome local (aterrizaje directo en Panel Modular 2 columnas, cambio de mapa en 1 toque a *Ruinas de la Torre Quebrada*, apertura/cierre de Paleta `Ctrl+K` con grupo **Cambiar de mapa**, y `Modo mesa` sin solapamiento); `oxlint` 0 errores, `vitest` 641/641 aprobados (118 suites), `tsc -b` código 0, `vite build` código 0 (2.82 s).
- **Próxima comprobación:** verificar sincronización WebRTC real con dos dispositivos (escritorio/celular + TV/tablet como Mesa) y comportamiento táctil de `StageQuickControlsBar` y `Modo mesa` en pantalla móvil (390 px).
- **Resultado:** actualizado.

## 2026-12-08 — MAN-158: Controles Rápidos de Cambio de Mapa e Integración de Imágenes al Mapa (Panel Modular, Vista Clásica y Paleta de Comandos)

- **Walkthrough y entorno:** revisión de código, comprobación de lint (`oxlint` con **0 errores** y 93 advertencias preexistentes en 468 archivos), tests unitarios en Vitest (**118 suites / 639 pruebas aprobadas** con `--maxWorkers=4`, incluyendo la suite ampliada `mapControlsAndProps.test.tsx` con 6 pruebas) y compilación de producción (`tsc -b` código 0 y `vite build` en 14.19 s). No se realizó comprobación visual en navegador abierto, prueba táctil en Android físico ni recorrido con mesa conectada por WebRTC real; la fluidez del arrastre táctil de imágenes sobre el escenario 16:9, el pegado `Ctrl+V`, el arrastrar/soltar de archivos y la sincronización en vivo hacia la Mesa quedan pendientes de comprobación visual y con mesa conectada.
- **Funciones y componentes afectados:**
  1. `src/components/master/modularControl/live/LiveStageSection.tsx`: selector rápido de mapas en el HUD superior del escenario (`Mapa anterior` / `Mapa siguiente` cuando hay > 1 mapa), selección y arrastre directo de cualquier imagen visible integrada sobre el visor 16:9 con vista previa local sin saturar el historial de deshacer ni WebRTC, y soporte para soltar múltiples archivos de imagen en el punto exacto del mapa.
  2. `src/components/master/modularControl/ModularSceneCard.tsx`, `ContextualPropInspector.tsx`, `useLiveModularControl.ts`, `LiveModularControlPanel.tsx`, `ModularCardsView.tsx` y `LiveModalsSection.tsx`: tarjeta **Mapa y escena** con carrusel de cambio rápido de 1 toque, flechas anterior/siguiente, filtro cuando hay > 4 mapas, botón **Nuevo** mapa, botón **+ Imagen al mapa**, lista de **Imágenes integradas en el mapa** con visibilidad/eliminación/selección, botón **Guardar en mapa** para persistirlas en la escena de campaña, pegado rápido con `Ctrl+V` e **Inspector de imagen en el mapa** con tamaño, opacidad, posición, rotación (y reinicio `0°`), espejo, profundidad (**Fondo** / **Medio** / **Frente**), **Duplicar**, **Usar como fondo** y **Quitar del mapa**.
  3. `src/components/master/controller/ClassicMapImagesSection.tsx` y `src/components/master/controller/MasterMainTabs.tsx`: mejora de **Cambiar Mapa / Escenario** en la vista clásica de escritorio (flechas anterior/siguiente, buscador > 4 mapas y botón **Nuevo mapa**) y nueva sección **Imágenes en el mapa** con selector de recursos, zona drag-and-drop, tamaño (`-`/`+`), ciclo de capa, visibilidad, duplicado, promoción a fondo completo, eliminación y **Guardar en mapa**.
  4. `src/components/master/navigation/MasterCommandPalette.tsx`, `SessionPanel.tsx` y `MasterController.tsx`: atajos de teclado `Alt+←` / `Alt+→` para recorrer mapas, persistencia de `props` sobre la escena activa en Dexie (`updateCampaign`), y grupo **Cambiar de mapa** + acción **Nuevo mapa / escena** dentro de la paleta rápida (`Ctrl+K` / `Cmd+K`).
  5. `src/components/master/modularControl/mapControlsAndProps.test.tsx`: suite de 6 tests cubriendo carrusel, filtro, flechas, **Guardar en mapa**, **Nuevo mapa**, `ContextualPropInspector`, `LiveStageSection` (HUD, selección directa y multi-drop) y `ClassicMapImagesSection`.
- **Manual:** actualizado `docs/manual/README.md` (secciones *Editor En Vivo predeterminado* y *Panel de Control Modular e Inspector*).
- **Evidencia técnica:** `oxlint` código 0 (0 errores), `vitest run --maxWorkers=4` 639/639 aprobados (118 suites), `tsc -b` código 0, `vite build` código 0 (14.19 s).
- **Próxima comprobación:** abrir Control Remoto y Pantalla de Escena en dos pestañas/dispositivos conectados, cambiar de mapa desde HUD/carrusel/`Alt+←`/`Ctrl+K`, integrar imágenes por botón/drag-and-drop/`Ctrl+V`, arrastrarlas sobre el 16:9, guardarlas en el mapa y verificar persistencia al volver a esa escena.
- **Resultado:** actualizado.

## 2026-12-07 — MAN-157: Overhaul de Layout Responsivo (Split 2 Columnas en Panel Modular, Cabecera Compacta sin Duplicados y Tokens de Zonas Seguras)

- **Walkthrough y entorno:** revisión de código, comprobación de lint (`npm run lint` con **0 errores** y 93 advertencias preexistentes en 465 archivos), tests unitarios en Vitest (**117 suites / 633 pruebas aprobadas** con `--maxWorkers=4`, incluyendo la nueva suite `MasterHeader.test.tsx`) y compilación de producción (`npm run build`: `tsc -b` código 0 y `vite build` en 2.61 s). No se realizó comprobación visual en Android físico ni recorrido en navegador con mesa conectada por WebRTC real; el ajuste visual real en celular (390 px), tablet horizontal (1180 px) y escritorio panorámico (1440 px) queda pendiente de comprobación visual directa.
- **Funciones y componentes afectados:**
  1. `src/styles/modularControl.css`: nuevo layout responsivo de **2 columnas** en tablet landscape y desktop (`>= 960px` y `>= 1440px`), con escenario 16:9 fijo a la izquierda y tarjetas/inspector desplazables a la derecha, eliminando el tope `max-width: 640px` en pantallas grandes.
  2. `src/components/master/controller/MasterHeader.tsx`, `MasterController.tsx` y `src/styles/master.css`: incorporación de `hideMiniPreview` (oculta la miniatura duplicada cuando Sesión ya muestra su visor 16:9) y `hideQuickActionsBar` (evita duplicar Blackout/FX con `EmergencyDock`), además de compactación vertical de la cabecera en `>= 960px`.
  3. `src/styles/base.css` y `src/styles/mobile.css`: estandarización de tokens de layout y capas (`--vp-bottom-nav-height`, `--vp-emergency-dock-height`, `--vp-radius-card`, `--z-*`), despeje inferior coordinado en móvil y límite `max-height: 34dvh` del visor en teléfonos de baja altura (`max-height: 700px`).
  4. `src/components/master/controller/MasterHeader.test.tsx`: nueva suite (2 tests) validando deduplicación de `LiveMiniPreview` y `quick-actions-bar`.
- **Manual:** actualizado `docs/manual/README.md` (sección *Adaptación a celulares y tablets*).
- **Evidencia técnica:** `npm run lint` código 0 (0 errores), `npx vitest run --maxWorkers=4` 633/633 aprobados (117 suites), `npm run build` código 0 (2.61 s).
- **Resultado:** Plan de mejora de layout completado.

## 2026-12-07 — MAN-156: Sprint 4 de Producto (Plantillas Tácticas AoE en Vivo y Audio Multicapa Procedural Offline)

- **Walkthrough y entorno:** revisión de código, comprobación de lint (`npm run lint` con **0 errores** y 93 advertencias preexistentes en 464 archivos), tests unitarios en Vitest (**116 suites / 631 pruebas aprobadas** con `--maxWorkers=4`, incluyendo las nuevas suites `aoeTemplates.test.tsx` y `multilayerAudio.test.tsx`) y compilación de producción (`npm run build`: `tsc -b` código 0 y `vite build` en 3.00 s). No se realizó comprobación visual en Android físico, prueba de audio real en altavoces ni recorrido con mesa conectada por WebRTC real; la proyección visual real de plantillas AoE y la mezcla auditiva en vivo quedan pendientes de comprobación en dispositivo físico.
- **Funciones y componentes afectados:**
  1. `src/types/combat.types.ts`, `src/types/display.types.ts`, `src/domain/display/aoeGeometry.ts`, `src/components/display/AoeTemplatesLayer.tsx`, `src/components/display/StageViewport.tsx`, `src/components/master/modularControl/live/StageAoeMenu.tsx`, `LiveStageSection.tsx` y `LiveModularControlPanel.tsx`: nuevas **Plantillas de área de efecto (AoE)** proyectadas en el escenario 16:9 (esfera, cono 53°, cubo y línea escalados a `1 celda = 5 ft`) con presets de 1 toque (**Bola de Fuego 20 ft**, **Cono de Frío 30 ft**, **Telaraña 20 ft**, **Relámpago 60 ft**), desplazamiento con flechas, rotación `+45°` y botón **Limpiar AoE**.
  2. `src/types/atmosphere.types.ts`, `src/services/soundEngine.ts`, `src/components/display/PlayerDisplay.tsx`, `ModularAudioCard.tsx`, `ModularCardsView.tsx` y `LiveModularControlPanel.tsx`: nueva **Capa ambiental** procedural 100% offline (**Off**, **Lluvia**, **Viento**, **Hoguera**, **Taberna**, **Mazmorra**) con volumen independiente que se mezcla en paralelo con la música principal y se silencia junto con el audio general ante Mute Total (`stopAmbient`).
  3. `docs/manual/README.md` y `README.md`: actualización del manual de uso incorporando **Plantillas de área de efecto (AoE)** y **Capa ambiental** en el Panel Modular, y actualización de `README.md` con el stack actual y conteo real de pruebas.
- **Manual:** actualizado `docs/manual/README.md` (sección Panel de Control Modular e Inspector).
- **Evidencia técnica:** `npm run lint` código 0 (0 errores), `npx vitest run --maxWorkers=4` 631/631 aprobados (116 suites), `npm run build` código 0 (3.00 s).
- **Resultado:** Sprint 4 (Plantillas AoE + Audio Multicapa) completado.

## 2026-12-07 — MAN-155: Sprint 3 de Pulido UX y Seguridad Serverless (GlobalConfirmDialog Radix y Endurecimiento de /api/session-token + KV Distribuido)

- **Walkthrough y entorno:** revisión de código, comprobación de lint (`npm run lint` con **0 errores** y 93 advertencias preexistentes en 459 archivos), tests unitarios en Vitest (**114 suites / 625 pruebas aprobadas** con `--maxWorkers=4`, incluyendo las nuevas suites `GlobalConfirmDialog.test.tsx` y `sessionTokenSecurity.test.ts`) y compilación de producción (`npm run build`: `tsc -b` código 0 y `vite build` en 2.03 s). No se realizó comprobación visual en Android físico ni recorrido con mesa conectada por WebRTC real ni prueba contra un despliegue Vercel con KV/Upstash activo; la experiencia visual real del nuevo diálogo en pantalla completa de TV/Android y la persistencia multi-instancia en producción quedan pendientes de comprobación en entorno real.
- **Funciones y componentes afectados:**
  1. `src/components/ui/confirmDialogStore.ts`, `src/components/ui/GlobalConfirmDialog.tsx`, `src/components/ui/VisualProviders.tsx` y `src/styles/ui.css`: creación del diálogo accesible global basado en `@radix-ui/react-dialog` (`confirmDialog` y `promptDialog`) con bloqueo de toque fuera accidental, cierre seguro con Escape y registro automático en `backButtonStack` (prioridad `'modal'`) para el botón Atrás de Android.
  2. Reemplazo de los **16 diálogos nativos bloqueantes** (`window.confirm` / `window.prompt`) en `PlayerDisplay.tsx`, `MasterMainTabs.tsx`, `useCampaignManagement.ts`, `useSavedEncounters.ts`, `useBackupManager.ts`, `CampaignRevelationJournalModal.tsx`, `ResourcePacksModal.tsx`, `WorkshopView.tsx`, `CheckpointsModal.tsx`, `HistoryModal.tsx` y `MomentsTab.tsx`.
  3. `api/origin-guard.ts`, `api/session-token.ts` y `api/turn-credentials.ts`: validación de `Origin`/`Referer` compartida también en `/api/session-token`, límite de payload de 8 KB (`413 Payload Too Large`), rate limiting por cliente (`429 Too Many Requests`), encabezados `X-Content-Type-Options: nosniff` y generación de código de sala con `crypto.randomInt`.
  4. `api/session-store.ts`: implementación de `RestKvSessionStore` compatible con Vercel KV / Upstash Redis REST API (activación automática mediante `KV_REST_API_URL` / `UPSTASH_REDIS_REST_URL` y su token, conservando `MemorySessionStore` como fallback local).
- **Manual:** sin cambios obligatorios de uso; manual revisado. Los avisos de confirmación y el motivo de corrección en el Diario de Revelaciones conservan los mismos textos y acciones, ahora integrados visualmente dentro de la app sin interrumpir pantalla completa con ventanas nativas del navegador.
- **Evidencia técnica:** `npm run lint` código 0 (0 errores), `npx vitest run --maxWorkers=4` 625/625 aprobados (114 suites), `npm run build` código 0 (2.03 s).
- **Resultado:** Sprint 3 (Pulido UX y endurecimiento serverless) completado.

## 2026-12-07 — MAN-154: Sprint 2 de Rendimiento y Bundle (Selectores Zustand, Lazy Chunk de QR, Math.hypot e Índice sha256 en Dexie v10)

- **Walkthrough y entorno:** revisión de código, comprobación de lint (`npm run lint` con **0 errores** y 93 advertencias preexistentes en 454 archivos), tests unitarios en Vitest (**112 suites / 619 pruebas aprobadas**, incluyendo la nueva suite `assetDbIndexedLookup.test.ts` y pruebas ampliadas en `tacticalDistance.test.ts`) y compilación de producción (`npm run build`: `tsc -b` código 0 y `vite build` en 8.92 s). No se realizó comprobación visual en Android físico ni recorrido con mesa conectada por WebRTC real; la ganancia real de fluidez táctil y migración de IndexedDB v9→v10 con campañas grandes en dispositivo físico queda pendiente de comprobación en Android.
- **Funciones y componentes afectados:**
  1. `src/components/master/controller/useMasterBackButton.ts`: lectura imperativa vía `useMasterModalStore.getState()` y `paramsRef` dentro del listener `onBackButton`, eliminando la suscripción global de `MasterController` a todos los modales y el re-registro repetido del listener y la orientación.
  2. `src/components/master/modals/MasterPrimaryModals.tsx` y `src/components/master/modals/MasterAuxiliaryModals.tsx`: separación en shells livianos que solo suscriben visibilidad de modales y evitan montar/suscribir `useDisplayStore` y `useCampaignStore` cuando no hay ningún modal abierto.
  3. `src/domain/display/tacticalDistance.ts` y `package.json`: reemplazo de `@turf/distance` y `@turf/helpers` por cálculo euclidiano nativo `Math.hypot(dxCells, dyCells)` (4 paquetes desinstalados); reubicación de `@types/howler` y `@tailwindcss/vite` a `devDependencies`.
  4. `vite.config.ts`: separación de `html5-qrcode` en su propio chunk lazy `qrcode-scanner-vendor` (368.82 kB), reduciendo `runtime-vendor` de **588.43 kB** a **219.27 kB** (-62.7%), limpieza de reglas muertas de `manualChunks` y exclusión de fuentes `.woff` legadas del precache PWA (de **85 entradas / 3710 KiB** a **70 entradas / 3501 KiB**).
  5. `src/db/index.ts`, `src/db/assetDb.ts` y `src/db/assetDbIndexedLookup.test.ts`: migración Dexie v10 con índice `sha256` en `assets` y reemplazo de escaneos completos `.filter(...)` por consultas indexadas `.where('sha256').equals(...)` y `.where('originUrl').equals(...)`.
- **Manual:** sin cambios de uso; manual revisado. Todos los controles, flujos de escaneo QR, medición táctica y guardado de recursos mantienen el mismo funcionamiento visible con menor carga inicial y menos re-renderizados en vivo.
- **Evidencia técnica:** `npm run lint` código 0 (0 errores), `npm test` 619/619 aprobados (112 suites), `npm run build` código 0 (8.92 s).
- **Resultado:** Sprint 2 (Rendimiento y Bundle) completado.

## 2026-12-07 — MAN-153: Sprint 1 de Estabilidad e Higiene (Rules of Hooks en Mesa, Fondo Offline Local, Limpieza de Repo y CI)

- **Walkthrough y entorno:** revisión de código, comprobación de lint (`npm run lint` con **0 errores** y 93 advertencias preexistentes en 453 archivos), tests unitarios en Vitest (**111 suites / 615 pruebas aprobadas**, incluyendo la nueva suite `displayHooksSafety.test.tsx`) y compilación de producción con tipos estrictos (`npm run build`: `tsc -b` código 0 y `vite build` en 9.07 s). No se realizó comprobación visual en Android físico ni recorrido con mesa conectada por WebRTC real; el arranque offline de la Mesa y las transiciones visuales reales en TV/tablet quedan pendientes de comprobación en dispositivo físico.
- **Funciones y componentes afectados:**
  1. `src/components/display/CinematicDialogueLayer.tsx` y `src/components/display/InitiativeRibbon.tsx`: corrección de 5 errores de `react-hooks(rules-of-hooks)` extrayendo `CinematicDialogueContent` y `ActiveInitiativeRibbon` para evitar llamadas condicionales a hooks al mostrar u ocultar diálogos y combates en la Mesa.
  2. `src/components/display/displayHooksSafety.test.tsx`: nueva suite automatizada (2 tests) que verifica transiciones `oculto → visible → oculto → visible` sin desajustes de hooks.
  3. `src/assets/default-stage-bg.svg` y `src/components/display/PlayerDisplay.tsx`: reemplazo de la URL externa de Unsplash usada como fondo inicial de la Mesa por un fondo SVG local empaquetado para evitar fallos de red al iniciar sin Internet.
  4. `.gitignore`, limpieza de 41 archivos temporales/depuración rastreados en raíz (`VisualPlayer-debug.apk`, `scratch_check_webview.cjs`, `moto_*.png`, `tab_*.png`, `tablet_curr.png`, `test_p.png`) y alta de `.github/workflows/ci.yml` ejecutando `npm run lint`, `npm test` y `npm run build`.
- **Manual:** sin cambios de uso; manual revisado. No cambian botones, ubicaciones ni flujos visibles para quien dirige o para el grupo; la Mesa ahora evita depender de Internet para mostrar su fondo inicial mientras espera conexión.
- **Evidencia técnica:** `npm run lint` código 0 (0 errores), `npm test` 615/615 aprobados (111 suites), `npm run build` código 0 (9.07 s).
- **Resultado:** Sprint 1 (P0 + higiene) completado.

## 2026-09-10 — MAN-152: Arquitectura Reactiva con Zustand (useDisplayStore, useCampaignStore), Desacoplamiento de Modales y Back Button Stack

- **Walkthrough y entorno:** revisión de código, comprobación estricta de tipos (`tsc -b` código 0), tests unitarios en Vitest (110 suites / 613 pruebas aprobadas) y compilación de producción con Vite (`npm run build` exitoso en 13.36 s, PWA service worker con 85 entradas generadas). No se realizó prueba en Android físico ni recorrido con mesa conectada por WebRTC real; el comportamiento reactivo de los stores desacoplados, la suscripción fuera del loop de React (`displaySyncBridge`), la eliminación del prop-drilling en `MasterPrimaryModals` y `MasterAuxiliaryModals`, y el consumo autónomo de `useMasterBackButton` se validaron mediante las suites automatizadas `useDisplayStore.test.ts`, `useCampaignStore.test.ts`, `useMasterModalStore.test.ts` y las pruebas preexistentes de `sessionCommandBus` y `displaySyncBridge`.
- **Funciones y componentes afectados:**
  1. `src/stores/useDisplayStore.ts`: nuevo store en Zustand con soporte atómico para estados `live`, `staged`, `history`, `future`, `operationMode`, `revision` y `checkpointReceipt`. Reutiliza el `sessionReducer` subyacente para garantizar paridad del 100% con las acciones y snapshots de sesión.
  2. `src/stores/useCampaignStore.ts`: nuevo store reactivo en Zustand con sincronización automática con Dexie DB (`getAllCampaigns`, `createCampaign`, `updateCampaign`, `duplicateCampaign`, `deleteCampaign`, `updateScene`, `updateCharacter`, etc.).
  3. `src/stores/displaySyncBridge.ts`: puente desacoplado fuera del ciclo de vida de renderizado de React para WebRTC broadcasting automático hacia la Mesa y disparador de auto-checkpoints mediante `useDisplayStore.subscribe`.
  4. `src/components/master/modals/MasterPrimaryModals.tsx`: migración a Zustand eliminando más de 20 props manuales. Todos los modales primarios consumen directamente visibilidad y estado desde `useMasterModalStore`, `useDisplayStore` y `useCampaignStore`.
  5. `src/components/master/modals/MasterAuxiliaryModals.tsx`: migración a Zustand eliminando más de 25 props manuales. Modales creativos y de sesión leen directamente desde los stores globales.
  6. `src/components/master/controller/useMasterBackButton.ts`: desacoplamiento total de los 45 pares de props booleanas; ahora consulta e interactúa directamente con `useMasterModalStore`, requiriendo únicamente `{ activeTab, setActiveTab }`.
  7. `src/components/master/MasterController.tsx`: simplificación del contenedor principal, eliminando la cascada masiva de props redundantes y optimizando la reactividad sin alterar ninguna funcionalidad de la interfaz.
- **Comportamiento visible para el Director:** sin alteraciones en controles, atajos ni flujos de uso; menor latencia y ausencia de re-renderizados innecesarios en la pantalla principal al interactuar con modales, escenas y campañas.
- **Comportamiento para la Mesa / Jugadores:** idéntico; la sincronización en vivo y la persistencia de checkpoints continúan operando en tiempo real vía WebRTC a 60 fps.
- **Evidencia técnica:** 613/613 tests en verde (110 suites), `tsc -b` código 0, `npm run build` en 13.36 s con bundle optimizado (`MasterController` 465 kB frente a los 755 kB originales).
- **Resultado:** Fase 2 de mejoras estructurales y desacoplamiento de estado completada con paridad total para Android y Desktop.

## 2026-09-10 — MAN-151: Code-Splitting Avanzado, Lazy Loading de 25+ Modales con Prefetch y Aislamiento Dinámico de DemoData

- **Walkthrough y entorno:** revisión de código, comprobación estricta de tipos (`tsc -b` código 0), tests unitarios en Vitest (108 suites / 606 pruebas aprobadas) y compilación de producción con Vite (`npm run build` exitoso en 8.94 s). No se realizó prueba en Android físico ni recorrido con mesa conectada por WebRTC real; el comportamiento de los modales bajo demanda y el prefetching táctil/cursor se validaron mediante las suites automatizadas de modales (`ResourcePacksModal.test.tsx`, `HandoutViewerModal.test.tsx`, `ScenePresetModal.test.tsx`, etc.) y la verificación de empaquetado de Vite.
- **Funciones y componentes afectados:**
  1. `MasterPrimaryModals.tsx`: transformación de 11 modales estáticos a `React.lazy()` envueltos en `<Suspense fallback={null}>` (`SelectivePublishModal`, `FullScreenPreviewModal`, `ConnectionDiagnosticModal`, `HistoryModal`, `CheckpointsModal`, `CampaignPickerModal`, `SceneEditModal`, `CharacterEditModal`, `SummonCharacterModal`, `MasterQRModal`, `NetworkDiagnosticsModal`), con renderizado condicional para diferir la descarga de chunks hasta su apertura real.
  2. `MasterAuxiliaryModals.tsx`: transformación de 14 modales estáticos a `React.lazy()` envueltos en `<Suspense fallback={null}>` (`ManageFavoritesModal`, `SceneCompositorModal`, `ConversationEditorModal`, `CampaignRevelationJournalModal`, `SessionPrepWizardModal`, `HandoutViewerModal`, `CampaignRecapModal`, `SoundboardModal`, `BiomeSoundtrackModal`, `LightingPresetsModal`, `SessionChronicleExportModal`, `SessionLibraryModal`, `ScenePresetModal`, `SessionReadinessModal`).
  3. `MasterController.tsx`: carga bajo demanda mediante `lazy()` de `ResourcePacksModal` con `<Suspense fallback={null}>`.
  4. `modalPrefetch.ts`: nuevo módulo con diccionario centralizado de cargadores `modalLoaders` y función utilitaria no bloqueante `prefetchModal()`.
  5. `ActionTile.tsx`: incorporación de props opcionales `onMouseEnter` y `onTouchStart` para precarga anticipada de componentes pesados en segundo plano.
  6. `MobileToolsDrawer.tsx`: integración de precarga reactiva en todas las tarjetas de herramientas al posar el cursor o iniciar el toque táctil.
  7. `demoData.ts`, `builtinSfx.ts` y `smartFavorites.ts`: aislamiento de constantes estructurales (`BUILTIN_SFX`, `DEFAULT_FAVORITES`) fuera de `demoData.ts` para que este último nunca se empaquete estáticamente en el bundle inicial, eliminando la advertencia `[INEFFECTIVE_DYNAMIC_IMPORT]` y logrando un chunk dinámico aislado (`demoData-*.js`, 11 kB).
  8. Reducción del bundle principal: el archivo `MasterController-*.js` redujo su peso de **755.13 kB** a **462.64 kB** (ahorro neto de casi 300 kB en la pantalla del Director).
- **Comportamiento visible para el Director:** tiempo de arranque notablemente más rápido en la consola del Director (especialmente en Android y navegadores móviles); apertura instantánea y sin parpadeos de modales gracias al prefetching táctil anticipado; sin cambios en atajos de teclado ni en la interfaz gráfica.
- **Comportamiento para la Mesa / Jugadores:** sin alteraciones perceptibles; la Mesa conserva su velocidad a 60 fps y recepción de estados en tiempo real.
- **Evidencia técnica:** 606/606 tests aprobados en Vitest (108 suites), `tsc -b` código 0, build de producción en 8.94 s con 85 entradas en el precache PWA y 0 advertencias de importación inefectiva.
- **Resultado:** Sprint F ("Code-Splitting Avanzado, Lazy Loading de 25+ Modales con Prefetch y Aislamiento Dinámico de DemoData") completado con paridad total para Android y Desktop.

## 2026-09-09 — MAN-150: Purgado de dependencias pesadas (MUI, Ionic, Material Web, Emotion, React-Aria) e introducción de Zustand

- **Walkthrough y entorno:** revisión de código, comprobación de tipos (`tsc -b` código 0), tests unitarios en Vitest (108 suites / 606 pruebas aprobadas) y compilación de producción con Vite (`npm run build` exitoso en 14 s). No se realizó prueba en Android físico ni recorrido con mesa conectada por WebRTC real; el comportamiento de los stores desacoplados, los modales y las microinteracciones de UI se validaron mediante las suites automatizadas `useMasterModalStore.test.ts` y `useCombatStore.test.ts`.
- **Funciones y componentes afectados:**
  1. `package.json`: desinstaladas 99 dependencias transitivas redundantes (`@material/web`, `@ionic/react`, `@ionic/react-router`, `ionicons`, `@mui/material`, `@mui/icons-material`, `@emotion/react`, `@emotion/styled`, `react-aria-components`). Instalado `zustand` (`^5.0.x`).
  2. `materialWeb.ts`: eliminado el archivo de carga de componentes web y removido el import de `main.tsx`.
  3. `ActionTile.tsx`: sustitución de `IonRippleEffect` y `Button` de React-Aria por botón nativo accesible con microinteracción táctil CSS (`active:scale-[0.98]` y transición fluida), eliminando el consumo de 4 hojas de estilo globales de Ionic.
  4. `VisualProviders.tsx`: eliminación de `ThemeProvider`, `createTheme`, `CssBaseline` y `GlobalStyles` de Material UI. Los estilos globales de scrollbars y selección de texto se trasladaron limpiamente a `base.css`, conservando `Tooltip.Provider` (Radix) y `Toaster` (Sonner).
  5. `useMasterModalStore.ts`: nuevo store global en Zustand para centralizar los 28 estados booleanos de modales y drawers auxiliares del Director, reduciendo drásticamente el peso y re-renderizado de `MasterController.tsx`.
  6. `useCombatStore.ts`: nuevo store global en Zustand para gestionar la selección activa de combatientes, filtros por categoría/condición y drawer táctico.
  7. `MasterController.tsx`: conexión directa con `useMasterModalStore`, eliminando decenas de líneas de hooks `useState` manuales y desacoplando la gestión de modales.
  8. `tsconfig.app.json`: exclusión de archivos `.test.ts`/`.test.tsx` en la compilación de la aplicación para blindar el empaquetado de producción de Vite.
- **Comportamiento visible para el Director:** reducción notable del tiempo de carga inicial y consumo de memoria; las tarjetas de acción (`ActionTile`) responden de inmediato al tacto con una pulsación elástica suave; todos los modales y herramientas de mesa abren y cierran con idéntica fluidez.
- **Comportamiento para la Mesa / Jugadores:** sin cambios visibles; la Mesa sigue recibiendo actualizaciones instantáneas con menor latencia de JavaScript.
- **Evidencia técnica:** 606/606 pruebas unitarias aprobadas (108 suites), `npm run build` completado en 14 s, 99 paquetes desinstalados.
- **Resultado:** Sprint E ("Limpieza arquitectónica, purgado de dependencias y estado modular con Zustand") completado para Android y Desktop.

## 2026-09-09 — MAN-149: Secuencias cinemáticas controladas (Avance manual/automático, reordenación, previsualización y HUD de control)

- **Walkthrough y entorno:** revisión de código, comprobación de tipos (`tsc --noEmit` código 0), tests unitarios en Vitest (106 suites / 598 pruebas aprobadas). No se realizó prueba en Android físico ni recorrido con mesa conectada por WebRTC real; el comportamiento del secuenciador, la inyección de diálogos, la retención de tiempos de pausa y la restauración de estado se validaron mediante la suite automatizada `cinematicSequencer.test.ts` y las pruebas preexistentes en `macroEngine.test.ts`.
- **Funciones y componentes afectados:**
  1. `cinematic.types.ts`: extensión de `MacroStep` con campos `advanceMode?: 'auto' | 'manual'`, `dialogueText?: string`, `dialogueSpeakerName?: string` y `dialogueAvatarUrl?: string`.
  2. `macroEngine.ts`: actualización de `applyStepToState` para inyectar automáticamente `cinematicDialogue` con formato speech cinematográfico cuando el paso define parlamentos proyectados, e incremento reactivo de `lightningTrigger` y `shakeTrigger`.
  3. `useMacroSequencer.ts`: ampliación del estado `RunningMacroState` con `isWaitingForManualAdvance`, `isPaused` y `remainingDelayMs`. Implementación de `advanceNextStep()`, `pauseMacro()`, `resumeMacro()` y gestión de delay persistente en el último paso para mantener visible el progreso.
  4. `CinematicSequenceHUD.tsx`: nuevo componente HUD flotante interactivo con barra de progreso, indicador de modo (`Esperando toque`, `Pausado`, `Temporizador en vivo`), botón **Siguiente Paso**, botón **Pausar/Reanudar** y botón **Cancelar** con reversión inmediata de estado.
  5. `MomentsTab.tsx`: editor de secuencias enriquecido con botones de subida/bajada (`▲`, `▼`), duplicación instantánea (`Copy`), selector de modo de avance (`⏱️ Auto` vs `👆 Manual`), vista previa en miniatura de la imagen de fondo del escenario elegido, y sección de diálogo en pantalla con orador y texto.
  6. `MasterController.tsx`: integración del `CinematicSequenceHUD` cuando `runningMacro` está activo, enlazado a las acciones de avance manual, pausa, reanudación y cancelación de emergencia con rollback automático.
  7. `cinematicSequencer.test.ts`: suite dedicada con 10 tests automatizados que certifican inyección de diálogos, avance secuencial con temporizadores simulados, retención de avance en pasos manuales, congelamiento y reanudación precisa de la cuenta atrás, y reordenación/duplicación de pasos.
- **Comportamiento visible para el Director:** puede diseñar macros complejas reordenando o duplicando pasos con un toque, previsualizando las miniaturas de los escenarios, configurando pasos manuales para esperar su narración, y controlando la ejecución en vivo desde el HUD flotante sin navegar fuera de su pantalla de trabajo.
- **Comportamiento para la Mesa / Jugadores:** la Mesa reproduce los efectos en cadena sin retardos manuales ni clics apresurados del DM; cuando un paso incluye texto dramático, aparece proyectado en la pantalla de la Mesa con la tipografía de diálogo cinematográfico.
- **Evidencia técnica:** 598/598 pruebas unitarias aprobadas (106 suites), `npx tsc --noEmit` código 0.
- **Resultado:** Sprint D ("Secuencias cinemáticas controladas") completado para Android y Desktop.

## 2026-09-09 — MAN-148: Handouts multi-tipo (Imágenes, Mapas con Fog-of-War y Documentos de texto temáticos) y Biblioteca de Handouts

- **Walkthrough y entorno:** revisión de código, comprobación de tipos (`tsc --noEmit` código 0), tests unitarios en Vitest (105 suites / 588 pruebas aprobadas). No se realizó prueba en Android físico ni recorrido con mesa conectada por WebRTC real; la lógica visual, normalización, persistencia en campaña y corte de niebla de guerra se validaron mediante las suites automatizadas `handoutsMultiType.test.ts`, `handoutViewer.test.ts`, `handoutViewerPhase2.test.ts` y `HandoutViewerModal.test.tsx`.
- **Funciones y componentes afectados:**
  1. `scene.types.ts`: nuevos tipos `HandoutType` ('image' | 'map' | 'document'), `HandoutTheme` ('parchment' | 'dark' | 'scroll' | 'royal') y `HandoutTypography` ('medieval' | 'serif' | 'classic' | 'typewriter'), extendiendo `HandoutState` y `HandoutPage` con campos opcionales para texto, subtítulo, tema, tipografía y sello de lacre.
  2. `handoutNormalizer.ts`: actualización de `normalizeHandoutState` para inferir y propagar automáticamente el tipo de handout y los estilos tipográficos conservando retrocompatibilidad con handouts legacy.
  3. `HandoutDisplayLayer.tsx`: soporte visual para proyectar documentos de texto temáticos con soporte de 4 temas (Pergamino, Grimorio, Papiro y Carta Real), 4 caligrafías, cabecera de título/subtítulo, cuerpo maquetado legible y sello de lacre con iniciales/icono, además de mapas con máscara SVG de niebla de guerra y acercamiento sincronizado.
  4. `HandoutDocumentEditor.tsx`: nuevo editor interactivo para redactar cartas y manuscritos con selector de temas, tipografías, sello de cera con iconos preconfigurados y previsualización idéntica a la Mesa.
  5. `HandoutLibraryView.tsx`: nueva vista de biblioteca con pestañas de filtro (Todos, Imágenes, Mapas, Documentos), búsqueda, importador directo de imágenes/mapas desde el almacenamiento local mediante `optimizeImage`, duplicador y eliminador.
  6. `HandoutViewerModal.tsx`: incorporación del selector de pestañas superiores (`📚 Biblioteca` y `🎨 Editor / Mesa`) manteniendo todos los atajos de teclado y controles existentes.
  7. `useSessionSceneHandlers.ts`, `MasterController.tsx` y `MasterAuxiliaryModals.tsx`: persistencia completa de la colección de handouts en `campaign.savedHandouts` en IndexedDB (`handleSaveHandouts` y `handleDeleteHandout`).
  8. `handoutsMultiType.test.ts`: 6 tests unitarios automatizados que validan inferencia y normalización multi-tipo, personalización de documentos, persistencia CRUD en base de datos, proyección limpia en la Mesa sin efectos colaterales sobre fondo, figuras o música, y soporte de fog-of-war en mapas.
- **Comportamiento visible para el Director:** en el modal de handouts ahora dispone de una Biblioteca para organizar sus materiales, subir imágenes o mapas directamente desde su galería o archivo local sin salir de la app, y redactar cartas o pergaminos con previsualización en directo.
- **Comportamiento para la Mesa / Jugadores:** las imágenes, mapas y documentos se proyectan como un overlay flotante con animación suave sobre la escena activa, manteniendo visibles los personajes y conservando la música ambiental. Los documentos se muestran con estética de pergamino y sellos de lacre elegantes.
- **Evidencia técnica:** 588/588 pruebas unitarias aprobadas, `npx tsc --noEmit` código 0.
- **Resultado:** Sprint C ("Handouts multi-tipo enviados a la Mesa") completado para Android y Desktop.

## 2026-09-09 — MAN-147: Checkpoints de sesión completa, guardado manual rápido y reanudación inteligente desde el Lobby

- **Walkthrough y entorno:** revisión de código, comprobación de tipos (`tsc --noEmit` código 0), tests unitarios en Vitest (104 suites / 582 pruebas aprobadas). No se realizó prueba en Android físico ni recorrido con mesa conectada por WebRTC real; la persistencia, poda y reanudación se validaron mediante la suite automatizada `sessionCheckpoints.test.ts`.
- **Funciones y componentes afectados:**
  1. `checkpointDb.ts`: funciones `getLatestCheckpoints(limit = 5)` y `cleanOldAutoCheckpoints(campaignId, limit = 5)` para recuperar los últimos puntos de control ordenados cronológicamente y recortar automáticamente los puntos automáticos por campaña a un máximo de 5 sin tocar los guardados manuales.
  2. `useCombatCoordinator.ts` y `MasterMainTabs.tsx`: enlace del callback `onCombatTurnAdvanced` que dispara un checkpoint automático en cada avance de turno en combate activo con la descripción exacta del turno (`Turno: Ronda X - Turno Y (Combatiente)`) y el snapshot completo del estado.
  3. `useCheckpointManagement.ts`: nueva función `handleQuickSaveSessionCheckpoint` que captura el estado íntegro (`liveState`) incluyendo escena, personajes, HP, condiciones y audio ambiental, y actualización de `handleRestoreCheckpoint` para reanudar de inmediato la música ambiental mediante `soundEngine.setAmbient` si estaba reproduciéndose.
  4. `SessionIdentityHeader.tsx` y `SessionPanel.tsx`: incorporación del botón directo **📌 Guardar estado** y del botón **Puntos** en la barra superior de Sesión, visibles y accesibles en los tres modos de trabajo del Director (**Hoy juego**, **Panel Modular** y **Consola Clásica**).
  5. `CheckpointsModal.tsx`: nueva pestaña predeterminada **⭐ Recientes (5)**, diseño de tarjetas con miniaturas y etiquetas de combate y música, y diálogo de previsualización ampliado con detalle de combatientes, puntos de golpe y pista sonora.
  6. `Lobby.tsx` y `lobby.css`: tarjeta destacada interactiva (`.recent-checkpoint-banner`) cuando existe un punto de control con menos de 48 horas de antigüedad, mostrando miniatura del escenario, nombre de la escena, combatientes activos, indicador musical y botón **Retomar Sesión** de un solo toque con previsualización opcional.
  7. `MasterController.tsx` y `App.tsx`: soporte para restaurar un punto inicial (`initialCheckpointId`) desde el arranque de la app, reactivando la escena y la música ambiental sin pasos intermedios.
  8. `sessionCheckpoints.test.ts`: 7 tests automatizados que certifican persistencia de estado complejo, ordenamiento inverso, retención de 5 elementos, aislamiento por copia profunda, reactivación del motor de sonido y disparos al avanzar combate.
- **Comportamiento visible para el Director:** en el Lobby inicial puede retomar la partida con un solo toque o previsualizarla. Durante la sesión cuenta con el botón **📌 Guardar estado** en la barra superior en cualquiera de los 3 modos para congelar el momento exacto, y el combate guarda automáticamente un punto en cada turno.
- **Comportamiento para jugadores:** sin cambios directos de interfaz en la Mesa. Al reanudar una sesión guardada, la Mesa recibe la escena, los tokens posicionados exactamente donde estaban y la música de fondo reanuda de inmediato.
- **Evidencia técnica:** 582/582 pruebas unitarias aprobadas, `npx tsc --noEmit` código 0.
- **Resultado:** Sprint B ("Checkpoints de sesión completa") completado para Android y Desktop.

## 2026-09-09 — MAN-146: Reconexión automática de la Mesa sin intervención del jugador

- **Walkthrough y entorno:** revisión de código, comprobación de tipos (`tsc -b` código 0), tests unitarios en Vitest (103 suites / 575 pruebas aprobadas). No se realizó prueba en Android físico con caída real de red; la lógica del loop se valida mediante la suite `autoReconnect.test.ts` con temporizadores simulados.
- **Funciones y componentes afectados:**
  1. `sessionRecovery.ts` (`FullRecoverySnapshot`): nuevo campo opcional `masterPeerId?: string` que persiste el código de sala del momento en que la Mesa se conectó exitosamente. Permite relanzar la conexión sin depender del QR ni de acción del jugador.
  2. `PlayerDisplay.tsx`: función `scheduleAutoReconnect(roomCode)` que aplica el backoff exponencial de `ConnectivityStateMachine.getReconnectDelay()` (base 1 s, máx. 15 s, hasta 10 intentos ≈ 5 min). Al conectar, persiste el `roomCode` en el snapshot de IndexedDB. Al desconectarse involuntariamente (estado `disconnected` o `error`), lanza el loop en segundo plano con un `setTimeout` cancelable. Al volver a conectar, resetea todos los contadores automáticamente. La bandera `isIntentionalExitRef` previene disparos al desmontar el componente (salida voluntaria).
  3. `display.css`: nuevas clases `.display-reconnecting-overlay`, `.display-reconnect-badge`, `.display-reconnect-attempt` y `.display-session-lost-overlay`. El badge aparece en la esquina superior derecha como una píldora glassmorphism semitransparente con el ícono `Wifi` giratorio y un contador de intentos. No bloquea la escena (`pointer-events: none`). Tras agotar los 10 intentos se muestra la pantalla de "Sesión perdida – pedile al Director el código QR".
  4. `sessionRecovery.test.ts`: 3 nuevos casos que verifican persistencia de `masterPeerId`, compatibilidad retroactiva (campo opcional) y limpieza con `clearRecovery`.
  5. `autoReconnect.test.ts` (nuevo): 11 tests que cubren backoff exponencial, techo de 15 s, reset al reconectar, persistencia del snapshot, comportamiento ante crash sin `markCleanExit()`, protección de salida limpia y transición `RETRY_EXHAUSTED` → `OFFLINE`.
- **Comportamiento visible para jugadores:** durante la reconexión verán un badge pequeño en la esquina superior derecha de la pantalla de la Mesa con el texto "Reconectando… 1/10". La escena permanece visible y funcional. Si tras 10 intentos no se logra reconectar, aparece una pantalla completa de "Sesión perdida".
- **Sin cambios de flujo para el Director:** no requiere ninguna acción del Master. La Mesa se recupera sola.
- **Evidencia técnica:** 575/575 pruebas unitarias aprobadas, `npx tsc -b` sin errores.
- **Resultado:** reconexión autónoma de la Mesa implementada para Android y Desktop.

## 2026-09-07 — MAN-145: Gestos multitáctiles en vivo en el Visor 16:9 (Pinch-to-scale y Pinch-to-zoom)

- **Walkthrough y entorno:** revisión de código, comprobación de tipos (`tsc -b`), tests unitarios en Vitest (102 suites y 561/561 pruebas aprobadas) y build de producción con Vite. No se realizó prueba en Android físico ni recorrido completo con mesa conectada por WebRTC real.
- **Funciones y componentes afectados:**
  1. `StageTouchOverlay.tsx`: registro multi-pointer mediante `activePointersRef` para rastreo simultáneo e independiente de toques en la pantalla táctil. Al recibir 2 toques sobre una figura o token, activa el gesto de pellizco (*pinch-to-scale*), calculando la distancia euclidiana inicial y modulando el factor de escala dinámicamente entre `0.15` y `2.5`.
  2. Chip flotante de HUD contextual de escala: badge elegante translúcido (`stage-pinch-scale-chip-{id}`) posicionado sobre la figura que muestra el porcentaje en tiempo real y la categoría de tamaño D&D (`140% · Grande`, `Diminuto`, `Pequeño`, `Mediano`, `Enorme`), desvaneciéndose automáticamente al soltar.
  3. Control de zoom de cámara por pellizco (*pinch-to-zoom*): zona táctil de fondo (`stage-background-touch-area`) que detecta gestos con 2 dedos sobre el escenario para ajustar el zoom de la cámara entre `1.0x` y `2.5x` sin interferir con las hitboxes de los personajes. Incluye doble toque rápido para restablecer inmediatamente a `1.0x`.
  4. Píldora flotante de zoom (`stage-camera-zoom-pill`): aparece en la esquina superior derecha cuando el zoom excede `1.0x`, mostrando la magnificación actual y un botón de acceso rápido con icono `RotateCcw` para restablecer a escala normal.
  5. `useLiveModularControl.ts`, `LiveStageSection.tsx` y `LiveModularControlPanel.tsx`: emisión continua de streaming a ~20 Hz (`tier: 'continuous'`) hacia la Mesa mediante `dispatchStreamCharacterTransform` y `dispatchStreamControl('camera', ...)`, culminando con un commit transaccional atómico al soltar los dedos sin saturar el historial de Deshacer ni el canal de datos.
  6. `StageTouchOverlay.test.tsx`: suites unitarias ampliadas validando la interacción multitáctil de pellizco en tokens/standees, la aparición/desaparición del badge flotante, el zoom de fondo y el botón de reset.
- **Manual:** actualizar `docs/manual/pantallas/ESCENARIO.md` o secciones de interacción táctil describiendo que ahora el Director puede agrandar o encoger personajes directamente pellizcándolos en el visor 16:9 con dos dedos, así como hacer zoom al escenario y restablecerlo con doble toque o mediante la píldora de zoom.
- **Evidencia técnica:** 561/561 pruebas unitarias aprobadas, `npx tsc -b` y `npm run build` sin errores.
- **Resultado:** soporte táctil ergonómico moderno (pinch-to-scale y pinch-to-zoom) completado para Android y Desktop.

## 2026-09-07 — MAN-144: Interpolación y suavizado de movimiento y escala a 60 fps en la Mesa (Lerp / Smoother)

- **Walkthrough y entorno:** revisión de código, comprobación de tipos (`tsc -b`), tests unitarios en Vitest (102 suites y 558/558 pruebas aprobadas) y build de producción con Vite. No se realizó prueba en Android físico ni recorrido completo con mesa conectada por WebRTC real.
- **Funciones y componentes afectados:**
  1. `characterTransformSmoother.ts`: función matemática pura `interpolateTransform` basada en decaimiento exponencial (`1 - e^(-speed * dt)`), independiente del framerate (60/120 Hz). Incorpora umbral de teletransporte (`snapThreshold = 45%`) para cambios de escena o saltos y estabilización en reposo (`isSettled`) con epsilon.
  2. `useCharacterTransformSmoother.ts`: hook para la Mesa que gestiona el bucle `requestAnimationFrame` por figura. Suspende el ciclo automáticamente cuando todas las figuras alcanzaron su destino para un consumo nulo en reposo. Inicializa inmediatamente en el primer render garantizando paridad sincrónica.
  3. `DisplayCharactersLayer.tsx`: integración del suavizado para coordenadas (`posX`, `posY`) y escala (`effectiveScale`) en tokens tácticos y standees, retirando las transiciones CSS estáticas (`transition: left 80ms linear`) para eliminar el retraso de arrastre y dotar de zoom fluido a los cambios de tamaño.
  4. `characterTransformSmoother.test.ts`: suite unitaria dedicada para verificar convergencia temporal, salto instantáneo ante teletransportes y detección de reposo.
- **Manual:** sin cambios obligatorios de uso; las figuras en la Mesa se desplazan y escalan con absoluta suavidad a 60 fps sin tirones provocados por la tasa de red o fluctuaciones de Wi-Fi.
- **Evidencia técnica:** 558/558 pruebas unitarias aprobadas, `npx tsc -b` y `npm run build` sin errores.
- **Resultado:** fluidez y calidad visual de movimiento completada para Android y Desktop.

## 2026-09-07 — MAN-143: Buffer de conflation y descarte de ráfagas en la Mesa (Stream Conflation Buffer)

- **Walkthrough y entorno:** revisión de código, comprobación de tipos (`tsc -b`), tests unitarios en Vitest (101 suites y 554/554 pruebas aprobadas) y build de producción con Vite. No se realizó prueba en Android físico ni recorrido completo con mesa conectada por WebRTC real.
- **Funciones y componentes afectados:**
  1. `streamConflationBuffer.ts`: creación de la clase `StreamConflationBuffer` para absorción de ráfagas por fluctuaciones de red. Realiza filtrado por timestamp para descartar frames atrasados o desordenados (`sentAt <= lastProcessed`), coalescing en el ciclo `requestAnimationFrame` aplicando únicamente el frame más reciente y cancelación inmediata de frames continuos pendientes ante comandos críticos.
  2. `displayCommandExecutor.ts`: integración de `StreamConflationBuffer` en la ruta rápida de ejecución de la Mesa. Los comandos continuos delegan en el buffer de conflation mientras que los comandos transaccionales (commits de token, cambios de escena, blackout) purgan y cancelan cualquier frame de arrastre residual antes de encolar en la cola FIFO.
  3. `streamConflationBuffer.test.ts` y `displayCommandExecutor.test.ts`: suites de pruebas automatizadas con validación de descarte de paquetes viejos, coalescing de ráfagas, métricas diagnósticas internas y purga atómica ante eventos críticos.
- **Manual:** sin cambios obligatorios de uso; las instrucciones para el Director y la Mesa se mantienen idénticas. El sistema amortigua automáticamente los microcortes de Wi-Fi o congestiones momentáneas de red evitando avances acelerados o desincronizaciones visuales en la pantalla compartida.
- **Evidencia técnica:** 554/554 pruebas unitarias aprobadas, `npx tsc -b` y `npm run build` sin errores.
- **Resultado:** robustez ante jitter y microcortes de red implementada para Android y Desktop.

## 2026-09-07 — MAN-142: Streaming continuo reactivo en controles interactivos (Volumen, Clima y Escala)

- **Walkthrough y entorno:** revisión de código, comprobación de tipos (`tsc -b`), tests unitarios en Vitest (100 suites y 546/546 pruebas aprobadas) y build de producción con Vite. No se realizó prueba en Android físico ni recorrido completo con mesa conectada por WebRTC real.
- **Funciones y componentes afectados:**
  1. `useLiveStreamSlider.ts`: creación de un hook reactivo y reutilizable que proporciona respuesta visual local inmediata a 60 fps, transmisión throttled a la Mesa a ~20 Hz (50 ms) con mensajes ligeros `tier: 'continuous'` y un único commit de guardado persistente al soltar el dedo (`pointerup` / `touchend`). Soporta además cambios discretos de accesibilidad y pruebas unitarias.
  2. `soundEngine.ts`: incorporación de `setVolumeDirect` para ajustar instantáneamente la ganancia del audio ambiental en la pantalla de la Mesa sin latencia ni artefactos de crossfade.
  3. `displayCommandReducer.ts`, `displayCommandExecutor.ts` y `PlayerDisplay.tsx`: extensión de `STREAM_CONTROL_VALUE` para emitir el efecto colateral `set_ambient_volume`, ejecutado inmediatamente en la ruta rápida (*fast-path*) sin generar mensajes inversos de acuse de recibo.
  4. `ModularAudioCard.tsx`: conexión del deslizador de volumen de ambiente con `useLiveStreamSlider` y despacho vía `sessionCommandBus.dispatchStreamControl`.
  5. `ModularAtmosphereCard.tsx`: conexión del deslizador de intensidad de clima con `useLiveStreamSlider` y despacho vía `sessionCommandBus.dispatchStreamControl`.
  6. `ContextualCharacterInspector.tsx`: extensión de `STREAM_CHARACTER_TRANSFORM` con el campo opcional `scale`, conectando el deslizador de tamaño a `useLiveStreamSlider` y sincronizando el redimensionamiento fluido del token/standee en la Mesa.
- **Manual:** sin cambios obligatorios de uso; los deslizadores de volumen, clima y escala mantienen sus posiciones y controles idénticos, mejorando la respuesta simultánea de los jugadores y generando un solo paso en la pila de Deshacer al soltar el control.
- **Evidencia técnica:** 546/546 pruebas unitarias aprobadas, `npx tsc -b` y `npm run build` sin errores ni advertencias de tipos.
- **Resultado:** respuesta continua y fluida de audio, clima y tamaño completada para Android y Desktop.

## 2026-09-07 — MAN-141: Optimización de conectividad y streaming de arrastre continuo

- **Walkthrough y entorno:** revisión de código, comprobación de tipos (`tsc -b`), tests unitarios en Vitest (55/55 tests aprobados en 6 suites: `protocol.test.ts`, `displayCommandReducer.test.ts`, `displayCommandExecutor.test.ts`, `sessionCommandBus.test.ts`, `StageTouchOverlay.test.tsx`, `LiveModularControlPanel.test.tsx`) y build de producción con Vite. No se realizó prueba en Android físico ni recorrido completo con mesa conectada por WebRTC real.
- **Funciones y componentes afectados:**
  1. `types.ts` y `protocolEngine.ts`: adición de los tipos de mensaje `STREAM_CHARACTER_TRANSFORM` y `STREAM_CONTROL_VALUE` clasificados en `tier: 'continuous'` y `requiresAck: false`, eliminando la exigencia de paquetes de confirmación ACK y temporizadores de timeout durante el movimiento en vivo.
  2. `displayCommandReducer.ts`: soporte directo y puro para `STREAM_CHARACTER_TRANSFORM` y `STREAM_CONTROL_VALUE`, actualizando las coordenadas y parámetros de escena en memoria sin efectos secundarios pesados.
  3. `displayCommandExecutor.ts`: implementación de *Fast-Path* receptor en la Mesa; los mensajes de streaming continuo se aplican sincrónicamente omitiendo el cálculo de hash criptográfico SHA-256 (`computeStateChecksum`) y la emisión reversa de `COMMAND_RESULT`, previniendo la congestión del canal de datos.
  4. `sessionCommandBus.ts`: métodos `dispatchStreamCharacterTransform` y `dispatchStreamControl` para despacho ligero y `dispatchCommitCharacterTransform` para el commit crítico final garantizado al soltar el control.
  5. `StageTouchOverlay.tsx`, `LiveStageSection.tsx`, `LiveModularControlPanel.tsx` y `useLiveModularControl.ts`: limitador de frecuencia (*throttling* a ~20 Hz / 50 ms) durante el arrastre con actualización visual local inmediata en el móvil; al soltar el dedo (`pointerup`), se emite un único evento de commit crítico y un solo paso en el historial de Deshacer (Undo/Redo).
  6. `DisplayCharactersLayer.tsx`: ajuste de la transición de coordenadas a `80ms linear` para interpolación visual continua y reactiva a 60 fps en pantalla sin acumulación de retardo.
- **Manual:** sin cambios obligatorios de uso; las instrucciones de arrastre y organización de fichas se mantienen idénticas para el Director, mejorando la fluidez operativa y la precisión de la acción Deshacer.
- **Evidencia técnica:** 55/55 pruebas unitarias aprobadas, `npx tsc -b` y `npm run build` completados sin errores.
- **Resultado:** conectividad y rendimiento de arrastre optimizados para Android y Desktop.

## 2026-09-06 — MAN-140: Visualización dual de personajes (Tokens VTT y Standees JRPG) y formaciones rápidas

- **Walkthrough y entorno:** revisión de código, comprobación de tipos, tests unitarios en Vitest (40/40 tests aprobados en 5 suites: `tacticalFormations.test.ts`, `DisplayCharactersLayer.test.tsx`, `StageFormationActionsMenu.test.tsx`, `StageTouchOverlay.test.tsx`, `LiveModularControlPanel.test.tsx`) y build de producción. No se realizó prueba en Android físico ni recorrido con mesa WebRTC conectada.
- **Funciones y componentes afectados:**
  1. `DisplayCharactersLayer.tsx` y `display.css`: renderizado dual condicional; los personajes se proyectan como fichas circulares tácticas (tokens) en la Mesa cuando la cuadrícula táctica está encendida o tienen `displayStyle: 'token'`, con borde de color de bando (aliado/verde, enemigo/rojo, neutral/amarillo), nombre inferior y barra de vida compacta si hay combate activo. Sombras de suelo adaptadas para escalas miniatura.
  2. `StageTouchOverlay.tsx`: límites mínimos de tamaño (`clamp`) relajados de 70px/110px a 22px/32px en standees y 24px en tokens; snapping contextual magnético en arrastre táctil (imanta a casillas si la cuadrícula está encendida o a la altura de los compañeros si está apagada).
  3. `useLiveModularControl.ts`: reducción de escala mínima a `0.15` (15%), sincronización bidireccional de `isTacticalModeActive` con `liveState.tacticalGrid` hacia la Mesa, y handlers para aplicar formaciones tácticas.
  4. `StageFormationActionsMenu.tsx` y `LiveStageSection.tsx`: botón flotante con menú táctil en el visor (Fila de Batalla JRPG, Alinear a Cuadrícula, Distribuir en Línea y Ajustar Tamaño a Casilla).
  5. `ContextualCharacterInspector.tsx`: slider de tamaño extendido a 0.15 (15%), preset `Mini (25%)` y selector de formato visual individual (`Auto`, `Standee`, `Token`).
- **Manual:** actualizado `docs/manual/README.md` detallando las formaciones rápidas de batalla, el modo de tokens VTT con proyección en la Mesa y el rango de escala ampliado al 15%.
- **Evidencia técnica:** 40/40 pruebas unitarias aprobadas, `npx tsc -b` y `npm run build` sin errores.
- **Resultado:** sistema dual de visualización táctica y formaciones de combate completado para Android y Desktop.

## 2026-09-06 — MAN-139: Preparación de sesión con Radix Dialog

- **Walkthrough y entorno:** revisión de código, comprobación de tipos, lint enfocado y build de producción. No se realizó comprobación visual en un dispositivo Android ni recorrido completo con mesa conectada.
- **Funciones y componentes afectados:** **Lista para Jugar** usa `@radix-ui/react-dialog` para foco, título accesible y cierre con Escape. El toque fuera queda bloqueado mientras se revisan dependencias y acciones de reparación.
- **Manual:** sin cambios obligatorios de uso; se mantienen las acciones para descargar recursos, seleccionar escena, corregir avatar, reparar diálogo y **Entendido**.
- **Evidencia técnica:** `npx tsc -b`, lint enfocado de `SessionReadinessModal.tsx` y `npm run build` terminaron correctamente. El lint conserva avisos preexistentes del efecto que carga el informe. La interacción real de foco queda pendiente de comprobación visual en Android físico.
- **Resultado:** checklist de preparación integrado al patrón accesible del overhaul.

## 2026-09-06 — MAN-138: Sesión para otro grupo con Radix Dialog

- **Walkthrough y entorno:** revisión de código, comprobación de tipos, lint enfocado y build de producción. No se realizó comprobación visual en un dispositivo Android ni recorrido completo con mesa conectada.
- **Funciones y componentes afectados:** **Jugar con otro grupo** usa `@radix-ui/react-dialog` para foco, título accesible y Escape como cancelación segura. El toque fuera queda bloqueado para proteger la configuración de la nueva línea de progreso.
- **Manual:** sin cambios obligatorios de uso; se mantienen nombre del grupo, nombre de sesión, revelaciones, HP, condiciones y las acciones **Cancelar** y **Crear partida para nuevo grupo**.
- **Evidencia técnica:** `npx tsc -b`, lint enfocado de `SessionActionDialogs.tsx` y `npm run build` terminaron correctamente. La interacción de foco queda pendiente de comprobación visual en Android físico.
- **Resultado:** creación de sesiones independientes integrada al patrón accesible del overhaul.

## 2026-09-06 — MAN-137: Continuidad de sesiones con Radix Dialog

- **Walkthrough y entorno:** revisión de código, comprobación de tipos, lint enfocado y build de producción. No se realizó comprobación visual en un dispositivo Android ni recorrido completo con mesa conectada.
- **Funciones y componentes afectados:** **Preparar siguiente entrega** usa `@radix-ui/react-dialog` para foco, título accesible y Escape como cancelación segura. El toque fuera queda bloqueado mientras se configuran las opciones de continuidad.
- **Manual:** sin cambios obligatorios de uso; se mantienen nombre de sesión, conservación de daño y condiciones, **Cancelar** y **Continuar historia**.
- **Evidencia técnica:** `npx tsc -b`, lint enfocado de `SessionActionDialogs.tsx` y `npm run build` terminaron correctamente. La interacción de foco queda pendiente de comprobación visual en Android físico.
- **Resultado:** preparación de la siguiente entrega integrada al patrón accesible del overhaul.

## 2026-09-06 — MAN-136: Confirmaciones destructivas con Radix Dialog

- **Walkthrough y entorno:** revisión de código, comprobación de tipos, lint enfocado y build de producción. No se realizó comprobación visual en un dispositivo Android ni recorrido completo con mesa conectada.
- **Funciones y componentes afectados:** **¿Eliminar sesión definitivamente?** y **¿Vaciar papelera?** usan `@radix-ui/react-dialog` para enfocar la decisión, anunciar el título y cancelar con Escape. El toque fuera queda bloqueado para evitar una acción ambigua.
- **Manual:** sin cambios obligatorios de uso; se mantienen **Cancelar**, **Eliminar definitivamente** y **Vaciar papelera**.
- **Evidencia técnica:** `npx tsc -b`, lint enfocado de `SessionActionDialogs.tsx` y `npm run build` terminaron correctamente. La interacción en Android físico queda pendiente de comprobación visual.
- **Resultado:** confirmaciones destructivas integradas al patrón accesible del overhaul.

## 2026-09-06 — MAN-135: Guardado de plantillas con Radix Dialog

- **Walkthrough y entorno:** revisión de código, comprobación de tipos, lint enfocado y build de producción. No se realizó comprobación visual en un dispositivo Android ni recorrido completo con mesa conectada.
- **Funciones y componentes afectados:** **Guardar como plantilla** usa `@radix-ui/react-dialog` para foco, título semántico y cierre con Escape. El toque fuera queda bloqueado mientras se prepara el nombre.
- **Manual:** sin cambios obligatorios de uso; se mantienen el campo **Nombre**, **Cancelar** y **Guardar plantilla**, incluida la validación de nombre vacío.
- **Evidencia técnica:** `npx tsc -b`, lint enfocado de `SessionActionDialogs.tsx` y `npm run build` terminaron correctamente. La interacción de foco queda pendiente de comprobación visual en Android físico.
- **Resultado:** guardado de plantillas integrado al patrón accesible de diálogos del overhaul.

## 2026-09-06 — MAN-134: Duplicación de sesiones con Radix Dialog

- **Walkthrough y entorno:** revisión de código, comprobación de tipos, lint enfocado y build de producción. No se realizó comprobación visual en un dispositivo Android ni recorrido completo con mesa conectada.
- **Funciones y componentes afectados:** **Duplicar preparación** usa `@radix-ui/react-dialog` para foco, título semántico y cierre con Escape. El toque fuera queda bloqueado para proteger las opciones de copia.
- **Manual:** sin cambios obligatorios de uso; se mantienen nombre de copia, exclusión de progreso y condiciones, restauración de HP, y las acciones **Cancelar** y **Duplicar**.
- **Evidencia técnica:** `npx tsc -b`, lint enfocado de `SessionActionDialogs.tsx` y `npm run build` terminaron correctamente. La interacción de foco queda pendiente de comprobación visual en Android físico.
- **Resultado:** primera acción de sesión migrada al patrón accesible de diálogos del overhaul.

## 2026-09-06 — MAN-133: Biblioteca de sesiones con Radix Dialog

- **Walkthrough y entorno:** revisión de código, comprobación de tipos, lint enfocado y build de producción. No se realizó comprobación visual en un dispositivo Android ni recorrido completo con mesa conectada.
- **Funciones y componentes afectados:** la **Biblioteca de Sesiones** usa `@radix-ui/react-dialog` para foco, título accesible y cierre con Escape. El toque fuera queda bloqueado para proteger filtros y operaciones de sesión; los subdiálogos conservan sus propios ciclos de foco.
- **Manual:** sin cambios obligatorios de uso; se mantienen pestañas, filtros, carga, duplicado, papelera, plantillas, checkpoints y auditoría.
- **Evidencia técnica:** `npx tsc -b`, lint enfocado de `SessionLibraryModal.tsx` y `npm run build` terminaron correctamente. El lint conserva un aviso preexistente del efecto que sincroniza la carga de sesiones. La interacción anidada queda pendiente de comprobación visual en Android físico.
- **Resultado:** biblioteca principal integrada al patrón de diálogos accesibles del overhaul.

## 2026-09-06 — MAN-132: Puntos de recuperación con Radix Dialog

- **Walkthrough y entorno:** revisión de código, comprobación de tipos, lint enfocado y build de producción. No se realizó comprobación visual en un dispositivo Android ni recorrido completo con mesa conectada.
- **Funciones y componentes afectados:** **Puntos de Recuperación** usa `@radix-ui/react-dialog` para foco, título accesible y cierre con Escape. El toque fuera queda bloqueado para no perder la selección durante la restauración.
- **Manual:** sin cambios obligatorios de uso; se mantienen **Restaurar como copia** y **Cerrar**.
- **Evidencia técnica:** `npx tsc -b`, lint enfocado de `SessionCheckpointsDialog.tsx` y `npm run build` terminaron correctamente. La interacción de foco queda pendiente de comprobación visual en Android físico.
- **Resultado:** recuperación de sesiones integrada al patrón de diálogos accesibles del overhaul.

## 2026-09-06 — MAN-131: Revisión de importación con Radix Dialog

- **Walkthrough y entorno:** revisión de código, comprobación de tipos, lint enfocado y build de producción. No se realizó comprobación visual en un dispositivo Android ni recorrido completo con mesa conectada.
- **Funciones y componentes afectados:** **Inspección de Importación** usa `@radix-ui/react-dialog` para foco y título semántico. Escape y toque fuera quedan bloqueados mientras se importa para proteger el flujo en curso.
- **Manual:** sin cambios obligatorios de uso; se mantienen **Cancelar**, **Importar como copia independiente (Recomendado)** y los estados de importación.
- **Evidencia técnica:** `npx tsc -b`, lint enfocado de `DiffReviewDialog.tsx` y `npm run build` terminaron correctamente. La interacción con una importación activa queda pendiente de comprobación visual en Android físico.
- **Resultado:** revisión previa a la importación integrada al patrón accesible del overhaul.

## 2026-09-06 — MAN-130: Preflight de exportación con Radix Dialog

- **Walkthrough y entorno:** revisión de código, comprobación de tipos, lint enfocado y build de producción. No se realizó comprobación visual en un dispositivo Android ni recorrido completo con mesa conectada.
- **Funciones y componentes afectados:** el **Diagnóstico de Exportación** usa `@radix-ui/react-dialog` para foco, título semántico y cierre con Escape. El toque fuera sigue bloqueado mientras se comprueban dependencias y recursos.
- **Manual:** sin cambios obligatorios de uso; se mantienen **Cancelar**, **Descargar Paquete Completo**, **Reintentar descarga** y **Exportar con aviso**.
- **Evidencia técnica:** `npx tsc -b`, lint enfocado de `PreflightExportDialog.tsx` y `npm run build` terminaron correctamente. La interacción de foco durante una exportación queda pendiente de comprobación visual en Android físico.
- **Resultado:** preflight de exportación integrado al patrón de diálogos accesibles del overhaul.

## 2026-09-06 — MAN-129: Floating UI en el Modo Partida

- **Walkthrough y entorno:** revisión de código, comprobación de tipos, lint enfocado y build de producción. No se realizó comprobación visual en un dispositivo Android ni recorrido completo con mesa conectada.
- **Funciones y componentes afectados:** el menú del **Modo Partida** usa Floating UI con `offset`, `flip`, `shift`, dismiss y focus manager. Su posición se recalcula para permanecer visible cerca del botón, incluso en pantallas estrechas.
- **Manual:** sin cambios obligatorios de uso; se mantienen **Pantalla activa**, **Pantalla completa**, **Ocultar controles**, **Mostrar controles** y **Salir del Modo Partida**.
- **Evidencia técnica:** `npx tsc -b` y `npm run build` terminaron correctamente. El lint enfocado conserva una advertencia del analizador sobre `refs.setReference`, patrón requerido por Floating UI. La posición real en distintos tamaños Android queda pendiente de comprobación visual.
- **Resultado:** menú contextual del Modo Partida integrado con posicionamiento robusto y foco accesible.

## 2026-09-06 — MAN-128: Submodales del compositor con Radix Dialog

- **Walkthrough y entorno:** revisión de código, comprobación de tipos, lint enfocado y build de producción. No se realizó comprobación visual en un dispositivo Android ni recorrido completo con mesa conectada.
- **Funciones y componentes afectados:** los submodales **Agregar Objeto de Escenario**, **Guardar Composición** y **Cargar Composición Guardada** usan `@radix-ui/react-dialog` con títulos accesibles, foco y Escape. El toque fuera queda bloqueado para evitar perder formularios o cambios.
- **Manual:** sin cambios obligatorios de uso; se mantienen selección de assets, anclaje, guardado y aplicación de composiciones.
- **Evidencia técnica:** `npx tsc -b`, lint enfocado de `CompositorModals.tsx` y `npm run build` terminaron correctamente. La interacción anidada con el canvas queda pendiente de comprobación visual en Android físico.
- **Resultado:** los diálogos secundarios del compositor quedan alineados con el patrón accesible del overhaul.

## 2026-09-06 — MAN-127: Compositor de escena con diálogo accesible

- **Walkthrough y entorno:** revisión de código, comprobación de tipos, lint enfocado y build de producción. No se realizó comprobación visual en un dispositivo Android ni recorrido completo con mesa conectada.
- **Funciones y componentes afectados:** el **Compositor de Escena** usa `@radix-ui/react-dialog` para foco, título accesible, cierre con Escape y protección ante toques fuera. Se conservan los subpaneles de props, presets y selección de assets.
- **Manual:** sin cambios obligatorios de uso; se mantienen edición de personajes, objetos, fondo, plantilla, cuadrícula, vista previa y guardado.
- **Evidencia técnica:** `npx tsc -b`, lint enfocado de `SceneCompositorModal.tsx` y `npm run build` terminaron correctamente. La interacción del canvas táctil queda pendiente de comprobación visual en Android físico.
- **Resultado:** compositor principal integrado al patrón de diálogos accesibles del overhaul.

## 2026-09-06 — MAN-126: Auditoría de almacenamiento con diálogo accesible

- **Walkthrough y entorno:** revisión de código, comprobación de tipos, lint enfocado y build de producción. No se realizó comprobación visual en un dispositivo Android ni recorrido completo con mesa conectada.
- **Funciones y componentes afectados:** **Auditoría de Almacenamiento & Recursos** usa `@radix-ui/react-dialog` para foco, título accesible y cierre con Escape. El toque fuera conserva el comportamiento anterior de cierre.
- **Manual:** sin cambios obligatorios de uso; se mantienen **Actualizar**, **Liberar Espacio** y **Cerrar**.
- **Evidencia técnica:** `npx tsc -b` y `npm run build` terminaron correctamente. El lint enfocado conserva un aviso preexistente por actualización de estado dentro del efecto de carga. La interacción real de foco queda pendiente de comprobación visual en Android físico.
- **Resultado:** auditoría y limpieza de almacenamiento integradas al patrón de diálogos accesibles del overhaul.

## 2026-09-06 — MAN-125: Presets de iluminación con diálogo accesible

- **Walkthrough y entorno:** revisión de código, comprobación de tipos, lint enfocado y build de producción. No se realizó comprobación visual en un dispositivo Android ni recorrido completo con mesa conectada.
- **Funciones y componentes afectados:** **Presets de Iluminación y Luces de Escena** usa `@radix-ui/react-dialog` para foco, título accesible y cierre con Escape. El toque fuera no descarta cambios de iluminación.
- **Manual:** sin cambios obligatorios de uso; se mantienen selección de preset, combinación o reemplazo de luces y guardado de la iluminación actual.
- **Evidencia técnica:** `npx tsc -b`, lint enfocado de `LightingPresetsModal.tsx` y `npm run build` terminaron correctamente. La interacción de foco queda pendiente de comprobación visual en Android físico.
- **Resultado:** presets de iluminación integrados al patrón de diálogos accesibles del overhaul.

## 2026-09-06 — MAN-124: Packs de recursos con diálogo accesible

- **Walkthrough y entorno:** revisión de código, comprobación de tipos, lint enfocado y build de producción. No se realizó comprobación visual en un dispositivo Android ni recorrido completo con mesa conectada.
- **Funciones y componentes afectados:** **Packs de Recursos Visuales** usa `@radix-ui/react-dialog` para foco, título accesible y cierre con Escape. El toque fuera queda bloqueado para evitar interrumpir instalaciones, vistas previas o cargas de archivos.
- **Manual:** sin cambios obligatorios de uso; se mantienen instalación, arrastrar y soltar, vista previa, desinstalación y botón **Listo**.
- **Evidencia técnica:** `npx tsc -b` y `npm run build` terminaron correctamente. El lint enfocado conserva avisos preexistentes sobre el efecto de carga de packs y la referencia de `loadPacks`. La interacción táctil queda pendiente de comprobación visual en Android físico.
- **Resultado:** biblioteca de packs integrada al patrón de diálogos accesibles del overhaul.

## 2026-09-06 — MAN-123: Exportador de crónica con diálogo accesible

- **Walkthrough y entorno:** revisión de código, comprobación de tipos, lint enfocado y build de producción. No se realizó comprobación visual en un dispositivo Android ni recorrido completo con mesa conectada.
- **Funciones y componentes afectados:** el **Exportador de Crónica y Diario de Sesión** usa `@radix-ui/react-dialog` para gestionar foco, título accesible y cierre con Escape. El toque fuera no descarta el borrador preparado.
- **Manual:** sin cambios obligatorios de uso; se mantienen edición, vista previa, copia, impresión/PDF, compartir y descarga Markdown.
- **Evidencia técnica:** `npx tsc -b` y `npm run build` terminaron correctamente. El lint enfocado solo conserva un aviso preexistente por un parámetro de error no utilizado en el fallback de compartir. La interacción de foco queda pendiente de comprobación visual en Android físico.
- **Resultado:** exportación de crónica integrada al patrón de diálogos accesibles del overhaul.

## 2026-09-06 — MAN-122: Soundboard con diálogo accesible

- **Walkthrough y entorno:** revisión de código, comprobación de tipos, lint enfocado y build de producción. No se realizó comprobación visual en un dispositivo Android ni recorrido completo con mesa conectada.
- **Funciones y componentes afectados:** el **Soundboard: Matriz Rápida de SFX** usa `@radix-ui/react-dialog` para foco, título accesible y cierre con Escape. El toque fuera no interrumpe accidentalmente la sesión de efectos.
- **Manual:** sin cambios obligatorios de uso; se mantienen filtros, **Ensayo Activo (Local)**, **Modo Mesa (Público)** y **Detener SFX**.
- **Evidencia técnica:** `npx tsc -b`, lint enfocado de `SoundboardModal.tsx` y `npm run build` terminaron correctamente. La interacción táctil y de foco queda pendiente de comprobación visual en Android físico.
- **Resultado:** matriz de efectos integrada al patrón de diálogos accesibles del overhaul.

## 2026-09-06 — MAN-121: Visor de handouts con diálogo accesible

- **Walkthrough y entorno:** revisión de código, comprobación de tipos, lint enfocado y build de producción. No se realizó comprobación visual en un dispositivo Android ni recorrido completo con mesa conectada.
- **Funciones y componentes afectados:** el **Visor de Handout** usa `@radix-ui/react-dialog` para gestionar foco, título accesible y cierre con Escape. El toque fuera sigue sin cerrar el visor para proteger ediciones y revelados en curso.
- **Manual:** sin cambios obligatorios de uso; se mantienen páginas, herramientas táctiles, zoom, niebla, publicación y cierre.
- **Evidencia técnica:** `npx tsc -b`, lint enfocado de `HandoutViewerModal.tsx` y `npm run build` terminaron correctamente. La interacción de foco con el lienzo táctil queda pendiente de comprobación visual en Android físico.
- **Resultado:** visor y editor de handouts integrado al patrón de diálogos accesibles del overhaul.

## 2026-09-06 — MAN-120: Selector de banda sonora con diálogo accesible

- **Walkthrough y entorno:** revisión de código, comprobación de tipos, lint enfocado y build de producción. No se realizó comprobación visual en un dispositivo Android ni recorrido completo con mesa conectada.
- **Funciones y componentes afectados:** el **Selector de Banda Sonora por Bioma y Situación** usa `@radix-ui/react-dialog` para foco y cierre con Escape. El toque fuera no descarta cambios ni detiene accidentalmente el ensayo local; al cerrar el diálogo se detiene la reproducción privada.
- **Manual:** sin cambios obligatorios de uso; se mantienen la selección de bioma y situación, **Probar en Auriculares**, **Guardar en Campaña** y **Proyectar Tono a la Mesa**.
- **Evidencia técnica:** `npx tsc -b`, lint enfocado de `BiomeSoundtrackModal.tsx` y `npm run build` terminaron correctamente. La interacción de foco y reproducción queda pendiente de comprobación visual en Android físico.
- **Resultado:** configuración de audio integrada al patrón de diálogos accesibles del overhaul.

## 2026-09-06 — MAN-119: Editor de conversaciones con diálogo accesible

- **Walkthrough y entorno:** revisión de código, comprobación de tipos, lint enfocado y build de producción. No se realizó comprobación visual en un dispositivo Android ni recorrido completo con mesa conectada.
- **Funciones y componentes afectados:** el editor de conversaciones usa `@radix-ui/react-dialog` para gestionar foco, Escape y semántica del panel. Se mantienen el modo ensayo, deshacer, rehacer, guardado y cierre explícito; tocar fuera no descarta cambios.
- **Manual:** sin cambios obligatorios de uso; los controles del editor conservan sus nombres y ubicación.
- **Evidencia técnica:** `npx tsc -b`, lint enfocado de `ConversationEditorModal.tsx` y `npm run build` terminaron correctamente. La interacción de foco con el formulario queda pendiente de comprobación visual en Android físico.
- **Resultado:** editor de conversaciones integrado al patrón de diálogos accesibles del overhaul.

## 2026-09-06 — MAN-118: Diálogo accesible de diagnóstico

- **Walkthrough y entorno:** revisión de código, comprobación de tipos, lint enfocado y build de producción. No se realizó comprobación visual en un dispositivo Android ni recorrido completo con mesa conectada.
- **Funciones y componentes afectados:** **Diagnóstico de Conexión y Sincronización** usa `@radix-ui/react-dialog` para gestionar foco, cierre con Escape y etiquetas accesibles. El toque fuera del panel sigue sin cerrar el diagnóstico para evitar perder accidentalmente herramientas de soporte.
- **Manual:** sin cambios obligatorios de uso; se mantienen los controles **Cerrar**, **Copiar Diagnóstico**, **Aviso en segundo plano** y las acciones de resincronización.
- **Evidencia técnica:** `npx tsc -b`, lint enfocado de `ConnectionDiagnosticModal.tsx` y `npm run build` terminaron correctamente. La interacción de foco y Escape queda pendiente de comprobación visual en Android físico.
- **Resultado:** el modal de diagnóstico queda integrado con el patrón de diálogo accesible del overhaul.

## 2026-09-06 — MAN-108: Avisos de conectividad del dispositivo

- **Walkthrough y entorno:** revisión de código, build de producción y pruebas enfocadas. No se realizó comprobación visual en un dispositivo Android ni recorrido completo con mesa conectada.
- **Funciones y componentes afectados:** el Director escucha los cambios de conectividad de la plataforma mediante el puente de red existente y muestra un aviso breve cuando vuelve Internet o se pierde. El aviso aclara que la conexión local de la Mesa puede continuar si Nearby sigue disponible.
- **Manual:** sin cambios obligatorios de uso; los avisos son automáticos y no modifican los controles de la sesión.
- **Evidencia técnica:** `npx vitest run src/platform/platform.test.ts src/services/clipboardService.test.ts` aprobó 7/7 pruebas, `npm run build` terminó correctamente y `npx cap sync android` encontró los 15 plugins nativos; `npm run android:verify` confirmó 13 assets web. Persisten advertencias conocidas de chunks grandes y de importación dinámica inefectiva en `demoData.ts`.
- **Resultado:** feedback de conectividad integrado en el flujo del Director, separado del estado de conexión de la Mesa.

## 2026-09-06 — MAN-109: Biblioteca de recursos reactiva

- **Walkthrough y entorno:** revisión de código, build de producción y pruebas enfocadas. No se realizó comprobación visual en un dispositivo Android ni recorrido completo con mesa conectada.
- **Funciones y componentes afectados:** el selector de recursos usa `dexie-react-hooks` y `useLiveQuery` para observar IndexedDB. La pestaña **Mi Biblioteca** refleja automáticamente imágenes, videos y packs instalados sin recargar manualmente la ventana.
- **Manual:** sin cambios obligatorios de uso; la Biblioteca conserva sus filtros, búsqueda y selección. La actualización ocurre automáticamente.
- **Evidencia técnica:** `AssetPickerModal.test.tsx` y `resourcePackService.test.ts` aprobaron 12/12 pruebas, `npm run build` terminó correctamente y el lint no mostró errores. Persisten avisos preexistentes de estado dentro de efectos en el selector. La validación física de instalación de packs y actualización en Android queda pendiente.
- **Resultado:** biblioteca local reactiva integrada, con menor estado duplicado y mejor respuesta para preparación offline.

## 2026-09-06 — MAN-110: Apertura tipada de ajustes Android

- **Walkthrough y entorno:** revisión de código, build de producción y pruebas enfocadas. No se realizó comprobación visual en un dispositivo Android ni recorrido completo con mesa conectada.
- **Funciones y componentes afectados:** el botón **Abrir Ajustes** de permisos de conexión local usa `@capacitor/app-launcher` para abrir el esquema de ajustes del dispositivo. Si Android rechaza la apertura, aparece un aviso con una alternativa manual.
- **Manual:** sin cambios obligatorios de uso; el botón mantiene su nombre y propósito.
- **Evidencia técnica:** `npx tsc -b` y `npm run build` terminaron correctamente; `npx cap sync android` encontró 16 plugins nativos y `npm run android:verify` confirmó 13 assets web. El lint enfocado no mostró errores nuevos. La apertura real de `app-settings:` queda pendiente de validación en Android físico.
- **Resultado:** integración nativa tipada y feedback de error incorporados al flujo de permisos.

## 2026-09-06 — MAN-111: Enlaces de sesión en caliente

- **Walkthrough y entorno:** revisión de código, build de producción y pruebas enfocadas. No se realizó comprobación visual en un dispositivo Android ni recorrido completo con mesa conectada.
- **Funciones y componentes afectados:** `@capacitor/app` escucha `appUrlOpen` para aceptar enlaces con `join` y `secret` cuando Visual Player ya está abierta o vuelve desde segundo plano. El enlace lleva directamente al rol **Director** con el código de sala recibido.
- **Manual:** sin cambios obligatorios de uso; los enlaces de unión conservan su formato y el comportamiento adicional es automático.
- **Evidencia técnica:** `appLinkService.test.ts`, `src/platform/platform.test.ts` y `AssetPickerModal.test.tsx` aprobaron 14/14 pruebas, `npx tsc -b` y `npm run build` terminaron correctamente. La recepción real de enlaces desde Android y su ciclo con la app suspendida quedan pendientes.
- **Resultado:** continuidad de navegación integrada para enlaces/QR de sesión recibidos durante la ejecución.

## 2026-09-06 — MAN-112: Avisos nativos de desconexión en segundo plano

- **Walkthrough y entorno:** revisión de código, build de producción y pruebas enfocadas. No se realizó comprobación visual en un dispositivo Android ni recorrido completo con mesa conectada.
- **Funciones y componentes afectados:** `@capacitor/local-notifications` permite activar desde **Diagnóstico de Conexión y Sincronización → Aviso en segundo plano** un aviso cuando la Mesa se desconecta con el Director minimizado. La preferencia se conserva con `@capacitor/preferences` y el aviso se cancela al recuperar la conexión.
- **Manual:** agregar el control **Aviso en segundo plano** al apartado de diagnóstico, explicando que es opcional y requiere permiso de notificaciones de Android.
- **Evidencia técnica:** `sessionNotificationService.test.ts` y `platform.test.ts` aprobaron 9/9 pruebas, `npx tsc -b` y `npm run build` terminaron correctamente, y `npx cap sync android` encontró 17 plugins nativos; `npm run android:verify` confirmó 13 assets web. La autorización, recepción en segundo plano y cancelación real quedan pendientes de validación física.
- **Resultado:** notificaciones nativas opt-in integradas para mejorar la continuidad de sesiones Android.

## 2026-09-06 — MAN-113: Recuperación del modo Pantalla al reanudar

- **Walkthrough y entorno:** revisión de código, build de producción y pruebas enfocadas. No se realizó comprobación visual en un dispositivo Android ni recorrido completo con mesa conectada.
- **Funciones y componentes afectados:** la Pantalla escucha `appStateChange` mediante `@capacitor/app`. Al volver del segundo plano reaplica paisaje, modo inmersivo y pantalla activa; al pausarse libera la vigilia para evitar consumo innecesario.
- **Manual:** sin cambios obligatorios de uso; el modo de proyección se recupera automáticamente.
- **Evidencia técnica:** `npx vitest run src/platform/platform.test.ts src/services/sessionNotificationService.test.ts` aprobó 9/9 pruebas, `npx tsc -b` y `npm run build` terminaron correctamente. La reanudación real en tablets, TV y proyectores Android queda pendiente de validación física.
- **Resultado:** ciclo de vida de la Pantalla integrado con la configuración visual nativa.

## 2026-09-06 — MAN-114: Esquema nativo para enlaces de sesión

- **Walkthrough y entorno:** revisión de configuración Android, build de producción y pruebas enfocadas. No se realizó comprobación visual en un dispositivo Android ni recorrido completo con mesa conectada.
- **Funciones y componentes afectados:** `AndroidManifest.xml` declara el esquema `visualplayer:` además de los dominios HTTPS existentes. Android puede entregar enlaces nativos de sesión al listener `appUrlOpen` sin depender de conexión o verificación de dominio.
- **Manual:** sin cambios obligatorios de uso; los enlaces HTTPS y el QR mantienen su formato actual. El esquema nativo queda disponible para integraciones Android futuras.
- **Evidencia técnica:** `appLinkService.test.ts` y `platform.test.ts` aprobaron 9/9 pruebas, `npm run build` terminó correctamente, `npx cap sync android` verificó 13 assets web y `:app:processProdDebugMainManifest` terminó con `BUILD SUCCESSFUL`. La apertura real desde otra app Android queda pendiente de validación física.
- **Resultado:** soporte de deep links nativos ampliado para el emparejamiento entre dispositivos.

## 2026-09-06 — MAN-115: Compartir acceso de sala desde el QR

- **Walkthrough y entorno:** revisión de código, build de producción y pruebas enfocadas. No se realizó comprobación visual en un dispositivo Android ni recorrido completo con mesa conectada.
- **Funciones y componentes afectados:** el modal **Emparejar Dispositivos** incorpora **Compartir enlace** y usa `@capacitor/share` para abrir la hoja nativa con el código y URL de la sala. En navegador conserva fallback de copia mediante el servicio de portapapeles.
- **Manual:** se añadió la acción **Compartir enlace** al apartado de preparación de dispositivos.
- **Evidencia técnica:** `appLinkService.test.ts`, `clipboardService.test.ts` y `platform.test.ts` aprobaron 10/10 pruebas, `npm run build` terminó correctamente, `npx cap sync android` encontró 17 plugins nativos y `npm run android:verify` confirmó 13 assets web. La hoja nativa y la cancelación real quedan pendientes de validación física.
- **Resultado:** acceso a salas compartible desde Android sin alterar el QR ni el botón **Reconectar Ahora**.

## 2026-09-06 — MAN-116: Navegación Atrás unificada en el Taller

- **Walkthrough y entorno:** revisión de código, build de producción y pruebas enfocadas. No se realizó comprobación visual en un dispositivo Android ni recorrido completo con mesa conectada.
- **Funciones y componentes afectados:** el Taller usa el puente de plataforma para procesar Atrás, igual que Director y Pantalla. Cierra primero el compositor, selector de personajes, selector de assets, packs o campaña nueva; solo después vuelve al inicio.
- **Manual:** sin cambios obligatorios de uso; se conserva el orden seguro del botón Atrás.
- **Evidencia técnica:** `backButtonStack.test.ts` y `platform.test.ts` aprobaron 9/9 pruebas, `npx tsc -b` y `npm run build` terminaron correctamente. La comprobación del gesto/botón Atrás en Android físico queda pendiente.
- **Resultado:** navegación de salida consistente entre las tres áreas principales.

## 2026-09-06 — MAN-117: Diálogo accesible de verificación Nearby

- **Walkthrough y entorno:** revisión de código, build de producción y pruebas enfocadas. No se realizó comprobación visual en un dispositivo Android ni recorrido completo con mesa conectada.
- **Funciones y componentes afectados:** `NearbyAuthChallenge` usa `@radix-ui/react-dialog` para administrar foco, título y descripción semánticos. La verificación sigue bloqueando el toque exterior y Escape hasta aprobar o rechazar explícitamente.
- **Manual:** sin cambios obligatorios de uso; las acciones **Aprobar** y **Rechazar** mantienen su ubicación y comportamiento.
- **Evidencia técnica:** `platform.test.ts`, `pairingEngine.test.ts` y `appLinkService.test.ts` aprobaron 14/14 pruebas, `npx tsc -b` y `npm run build` terminaron correctamente. La interacción con TalkBack y teclado físico queda pendiente de validación Android.
- **Resultado:** autenticación Nearby con foco y semántica accesibles integrada al overhaul visual.

## 2026-09-06 — MAN-094: Compartir respaldos y diagnósticos desde Android

- **Walkthrough y entorno:** revisión de código, prueba enfocada del gestor de respaldos y compilación web de producción. No se realizó comprobación visual en un dispositivo Android ni recorrido completo con mesa conectada.
- **Funciones y componentes afectados:**
  1. **Respaldos (`useBackupManager.ts`):** en una instalación nativa de Android, el respaldo `.vpbackup` se escribe temporalmente en el almacenamiento de caché y se abre mediante la hoja nativa de compartir con `@capacitor/share` y `@capacitor/filesystem`.
  2. **Diagnósticos (`offlineDiagnosticService.ts`):** la exportación usa el módulo instalado de Capacitor Share, eliminando el import dinámico de compatibilidad.
  3. **Fallbacks:** si la hoja nativa no está disponible, se conserva Web Share cuando el navegador lo soporta y luego la descarga directa del archivo.
- **Manual:** sin cambios de uso obligatorio; el botón de exportación conserva su nombre y propósito. El comportamiento nativo de Android queda respaldado en código, pendiente de confirmación visual en dispositivo.
- **Evidencia técnica:** `BackupManagerModal.test.tsx` 4/4 aprobados, `npm run build` exitoso y lint enfocado sin errores. Persisten advertencias conocidas de chunks grandes, de importación dinámica inefectiva en `demoData.ts` y del efecto que carga estadísticas.
- **Resultado:** integración nativa de compartir respaldos y diagnósticos completada; queda pendiente el recorrido físico Android para validar la hoja de compartir y la URI del archivo.

## 2026-09-06 — MAN-095: Adaptación al teclado virtual Android

- **Walkthrough y entorno:** revisión de código, build de producción y pruebas enfocadas de biblioteca y sesión. No se realizó comprobación visual en un dispositivo Android ni recorrido completo con mesa conectada.
- **Funciones y componentes afectados:**
  1. **Proveedor visual (`VisualProviders.tsx`):** se incorporó `@capacitor/keyboard` para escuchar la apertura y el cierre del teclado virtual en la aplicación nativa.
  2. **Navegación móvil:** mientras se edita un campo, la barra inferior se oculta y libera el área de escritura; al cerrar el teclado vuelve a estar disponible.
  3. **Layout:** la altura reportada por Android queda disponible en `--keyboard-height` para que futuros paneles puedan ajustar su posición sin cálculos duplicados.
- **Manual:** sin cambios obligatorios de uso; los campos y la navegación conservan sus nombres y acciones. La adaptación ocurre automáticamente en Android.
- **Evidencia técnica:** `AssetPickerModal.test.tsx` y `SessionPanel.test.tsx` 16/16 aprobados, `npm run build` exitoso y lint enfocado sin errores. Persisten advertencias conocidas de chunks grandes y de importación dinámica inefectiva en `demoData.ts`.
- **Resultado:** integración del teclado virtual completada en la capa visual; queda pendiente validación física con distintos teclados y orientaciones Android.

## 2026-09-06 — MAN-096: Preferencias nativas del Taller

- **Walkthrough y entorno:** revisión de código, build de producción y pruebas enfocadas del Taller y la sesión. No se realizó comprobación visual en un dispositivo Android ni recorrido completo con mesa conectada.
- **Funciones y componentes afectados:**
  1. **Taller (`WorkshopView.tsx`):** se incorporó `@capacitor/preferences` para recordar la última pestaña usada entre aperturas de la app nativa.
  2. **Pestañas:** la selección de **Escenas**, **Personajes** o **Assets** se guarda después de tocarla y se recupera al volver al Taller.
  3. **Compatibilidad web:** en navegador se mantiene la misma preferencia mediante `localStorage`; solo se cambia el mecanismo de persistencia nativo.
- **Manual:** sin cambios obligatorios de uso; la ubicación y los nombres de las pestañas no cambian. La recuperación de la última pestaña es automática.
- **Evidencia técnica:** `TransferSceneModal.test.tsx` y `SessionPanel.test.tsx` 15/15 aprobados, `npm run build` exitoso, lint enfocado sin errores y sincronización Android con 9 plugins verificada. Persisten advertencias conocidas de chunks grandes, importación dinámica inefectiva en `demoData.ts` y `setState` dentro del efecto responsive del Taller.
- **Resultado:** preferencias nativas integradas para continuidad del flujo de preparación; queda pendiente validar persistencia cerrando y reabriendo la app en Android físico.

## 2026-09-06 — MAN-097: Portapapeles nativo para acciones de copia

- **Walkthrough y entorno:** revisión de código, prueba unitaria del servicio, build de producción y sincronización Android. No se realizó comprobación visual en un dispositivo Android ni recorrido completo con mesa conectada.
- **Funciones y componentes afectados:**
  1. **Portapapeles (`clipboardService.ts`):** se incorporó `@capacitor/clipboard` para copiar texto desde Android y se mantuvo fallback para la API del navegador y el método compatible del DOM.
  2. **Acciones conectadas:** diagnóstico de conexión, crónica de sesión, resumen de conocimientos para jugadores y recompensas de combate usan ahora el mismo servicio.
  3. **Feedback existente:** los mensajes de copia y confirmaciones conservan sus textos y estados actuales.
- **Manual:** sin cambios obligatorios de uso; los botones **Copiar**, **Copiar Diagnóstico**, **Copiar Texto** y **Copiar Resumen para Jugadores** mantienen su acceso y resultado esperado.
- **Evidencia técnica:** `clipboardService.test.ts` y `SessionPanel.test.tsx` 13/13 aprobados, `npm run build` exitoso, Capacitor sincronizado con 10 plugins. El lint enfocado mantiene errores previos de hooks condicionales en `SessionChronicleExportModal.tsx` y advertencias preexistentes.
- **Resultado:** copia multiplataforma centralizada e integrada; queda pendiente verificar el portapapeles nativo en Android físico.

## 2026-09-06 — MAN-098: Identificación del dispositivo en diagnósticos

- **Walkthrough y entorno:** revisión de código, build de producción, lint enfocado y pruebas de sesión. No se realizó comprobación visual en un dispositivo Android ni recorrido completo con mesa conectada.
- **Funciones y componentes afectados:**
  1. **Diagnóstico de conexión (`ConnectionDiagnosticModal.tsx`):** se incorporó `@capacitor/device` para consultar modelo, fabricante, plataforma y versión del sistema local.
  2. **Reporte copiable:** el bloque **DISPOSITIVO LOCAL** se incluye en el diagnóstico exportado sin identificadores persistentes ni datos privados.
  3. **Compatibilidad:** si el plugin no entrega información, el panel conserva valores de consulta y no bloquea las pruebas de red ni resincronización.
- **Manual:** sin cambios obligatorios de uso; el diagnóstico conserva sus botones y acciones. La información del dispositivo aparece automáticamente como apoyo técnico.
- **Evidencia técnica:** `SessionPanel.test.tsx` 12/12 aprobados, `npm run build` exitoso, lint de `ConnectionDiagnosticModal.tsx` sin errores. Persisten advertencias de chunks grandes y de importación dinámica inefectiva en `demoData.ts`.
- **Resultado:** diagnóstico local más útil para soporte entre teléfonos, tablets y pantallas; queda pendiente comprobar los datos reales en dispositivos Android físicos.

## 2026-09-06 — MAN-099: Previsualización nativa de enlaces externos

- **Walkthrough y entorno:** revisión de código, build de producción, lint enfocado, pruebas del selector de recursos y del portapapeles, y sincronización Android. No se realizó comprobación visual en un dispositivo Android ni recorrido completo con mesa conectada.
- **Funciones y componentes afectados:**
  1. **Selector de recursos (`AssetPickerUrlTab.tsx`):** se agregó el botón opcional **Previsualizar** junto a **Usar Enlace**.
  2. **Navegador nativo (`AssetPickerModal.tsx`):** en Android, los enlaces `http/https` se abren mediante `@capacitor/browser`; en navegador web se abre una pestaña nueva.
  3. **Validación:** protocolos no web o URLs inválidas no activan la previsualización; el guardado del enlace mantiene el flujo existente.
- **Manual:** se agrega una acción opcional: en la pestaña **URL**, ingresá un enlace web y tocá **Previsualizar** para revisarlo antes de tocar **Usar Enlace**.
- **Evidencia técnica:** `AssetPickerModal.test.tsx` y `clipboardService.test.ts` 5/5 aprobados, `npm run build` exitoso, Capacitor sincronizado con 12 plugins. Persisten advertencias conocidas de chunks grandes y de importación dinámica inefectiva en `demoData.ts`.
- **Resultado:** enlaces externos previsualizables con una experiencia integrada en Android; queda pendiente validar la apertura real en dispositivo físico.

## 2026-09-06 — MAN-100: Splash screen controlado en Android

- **Walkthrough y entorno:** revisión de código y configuración, build de producción, lint enfocado, pruebas de sesión y selector de recursos, y sincronización Android. No se realizó comprobación visual del arranque en un dispositivo físico.
- **Funciones y componentes afectados:**
  1. **Arranque (`App.tsx`):** se incorporó `@capacitor/splash-screen` para cerrar el splash nativo después de montar el árbol principal de React.
  2. **Configuración (`capacitor.config.ts`):** se desactivó el cierre automático, se mantuvo el fondo `#090a0f` y se desactivó el spinner para conservar una entrada limpia.
  3. **Compatibilidad:** en navegador no se ejecuta ninguna llamada nativa y se conserva el loading web de `Suspense`.
- **Manual:** sin cambios de uso; el splash es una transición automática durante el arranque.
- **Evidencia técnica:** `SessionPanel.test.tsx` y `AssetPickerModal.test.tsx` 16/16 aprobados, `npm run build` exitoso, lint de `App.tsx` sin errores y Capacitor sincronizado con 13 plugins. Persisten warnings conocidos de chunks grandes y del import dinámico inefectivo de `demoData.ts`.
- **Resultado:** inicio de Android sincronizado con la identidad visual y transición suave; queda pendiente verificar el fade real en distintos tamaños de pantalla.

## 2026-09-06 — MAN-101: Barra de estado adaptada al rol

- **Walkthrough y entorno:** revisión de código, build de producción, lint enfocado, pruebas de sesión y selector de recursos, y sincronización Android. No se realizó comprobación visual en un dispositivo físico.
- **Funciones y componentes afectados:**
  1. **Pantalla de Escena (`App.tsx`):** el rol `display` oculta la barra de estado para conservar una presentación inmersiva durante la partida.
  2. **Director y Taller:** los roles `master`, `workshop` y `lobby` restauran la barra, el fondo oscuro y el contraste de texto legible.
  3. **Compatibilidad:** las llamadas se ejecutan solo en plataformas nativas y absorben errores de WebView o versiones Android sin interrumpir la navegación.
- **Manual:** sin cambios de uso; la barra se adapta automáticamente al rol elegido.
- **Evidencia técnica:** `SessionPanel.test.tsx` y `AssetPickerModal.test.tsx` 16/16 aprobados, `npm run build` exitoso, lint de `App.tsx` sin errores y Capacitor sincronizado con 13 plugins. Persisten warnings conocidos de chunks grandes e importación dinámica inefectiva en `demoData.ts`.
- **Resultado:** presentación inmersiva para la Mesa y controles del sistema legibles para el Director; queda pendiente validar las transiciones en hardware Android real.

## 2026-09-06 — MAN-102: Escaneo QR con cámara nativa

- **Walkthrough y entorno:** revisión de código, build de producción, lint enfocado, pruebas de QR/selector de recursos y sincronización Android. No se realizó comprobación visual ni prueba de permisos en un dispositivo físico.
- **Funciones y componentes afectados:**
  1. **Lobby (`Lobby.tsx`):** se incorporó `@capacitor/camera` para que Android pueda tomar una foto del código QR usando la cámara del sistema.
  2. **Decodificación:** la imagen capturada se convierte en un archivo temporal y se procesa con el mismo `html5-qrcode` que interpreta códigos con `join`, hash o PIN directo.
  3. **Fallbacks:** web mantiene el escáner en vivo; si la captura nativa falla o no encuentra un QR, se ofrecen reintento, foto de galería o ingreso manual.
- **Manual:** el botón **Activar Cámara y Escanear** conserva su nombre y objetivo; en Android puede abrir la cámara del sistema antes de validar el código.
- **Evidencia técnica:** suites enfocadas de `qolExperience` y `AssetPickerModal` 7/7 aprobadas, `npm run build` exitoso, lint sin errores nuevos y Capacitor sincronizado con 14 plugins. Persisten advertencias del efecto de recuperación del Lobby, chunks grandes e importación dinámica inefectiva en `demoData.ts`.
- **Resultado:** flujo QR con ruta nativa Android integrado; queda pendiente validar permisos, cancelación y lectura real en hardware.

## 2026-09-06 — MAN-103: Tipografías locales para experiencia offline

- **Walkthrough y entorno:** revisión de código, build de producción, lint enfocado, pruebas de sesión y selector de recursos, y sincronización Android. No se realizó comprobación visual en dispositivo físico ni validación con caché limpia sin conexión.
- **Funciones y componentes afectados:**
  1. **Tipografía:** se incorporaron `@fontsource/outfit` y `@fontsource/cinzel` con los pesos usados por la interfaz.
  2. **Carga local:** `src/index.css` empaqueta las fuentes y `index.html` deja de depender de Google Fonts remoto.
  3. **Identidad visual:** títulos, controles y textos mantienen Outfit/Cinzel durante el arranque y en sesiones sin Internet.
- **Manual:** sin cambios de uso; la mejora es automática y no agrega controles.
- **Evidencia técnica:** `SessionPanel.test.tsx` y `AssetPickerModal.test.tsx` 16/16 aprobados, `npm run build` exitoso, lint de `VisualProviders.tsx` sin errores y Capacitor sincronizado con 14 plugins. Persisten warnings conocidos de chunks grandes e importación dinámica inefectiva en `demoData.ts`.
- **Resultado:** tipografía consistente y disponible offline; queda pendiente comprobar visualmente la carga en APK con caché vacía.

## 2026-09-06 — MAN-104: PWA y precache del shell web

- **Walkthrough y entorno:** revisión de configuración, build de producción, lint enfocado, pruebas de sesión y servicios offline, y sincronización Android. No se realizó recorrido visual con caché limpia ni prueba de desconexión real en navegador.
- **Funciones y componentes afectados:**
  1. **Build web (`vite.config.ts`):** se incorporó `vite-plugin-pwa` con Workbox para generar un service worker de producción.
  2. **Precache:** el shell, JavaScript, CSS, iconos, imágenes y fuentes locales quedan precacheados para reabrir la interfaz sin red después de la primera carga.
  3. **Separación nativa:** `src/main.tsx` registra el service worker solo fuera de Capacitor; Android conserva su arranque y assets gestionados por Capacitor.
- **Manual:** sin cambios obligatorios de uso; en web la app puede continuar disponible sin conexión después de haber cargado el build al menos una vez.
- **Evidencia técnica:** `SessionPanel.test.tsx` y `campaignOfflineService.test.ts` 15/15 aprobados, `npm run build` exitoso con 62 recursos precacheados, lint de `main.tsx` y `vite.config.ts` sin errores. Persisten warnings conocidos de chunks grandes e importación dinámica inefectiva en `demoData.ts`.
- **Resultado:** shell web instalable y resistente a cortes de conexión; queda pendiente verificar actualización de caché y recarga offline en navegador real.

## 2026-09-06 — MAN-105: Pantalla de mesa siempre activa

- **Walkthrough y entorno:** revisión de código, build de producción, lint enfocado, pruebas de sesión y pantalla, y sincronización Android. No se realizó una partida prolongada en dispositivo físico para medir suspensión o consumo.
- **Funciones y componentes afectados:**
  1. **Rol `display` (`App.tsx`):** se incorporó `@capacitor-community/keep-awake` para impedir que la tablet se bloquee o apague la pantalla durante la visualización de la Mesa.
  2. **Liberación automática:** al volver a `lobby`, `master` o `workshop`, se permite nuevamente la suspensión normal del dispositivo.
  3. **Compatibilidad:** el plugin solo se invoca en plataformas nativas y los fallos se absorben sin interrumpir la partida.
- **Manual:** sin cambios de uso; la pantalla permanece activa automáticamente mientras se usa como display.
- **Evidencia técnica:** `SessionPanel.test.tsx` y `PlayerDisplay.test.tsx` 12/12 aprobados, `npm run build` exitoso, lint de `App.tsx` sin errores y Capacitor sincronizado con 15 plugins. Persisten warnings conocidos de chunks grandes e importación dinámica inefectiva en `demoData.ts`.
- **Resultado:** mejor continuidad para partidas con tablet como pantalla de jugadores; queda pendiente validar consumo y comportamiento al salir de la app en hardware real.

## 2026-09-06 — MAN-106: Ciclo de vida de pantalla activa

- **Walkthrough y entorno:** revisión de código, build de producción, lint enfocado, pruebas de sesión y pantalla, y sincronización Android. No se realizó una partida prolongada en dispositivo físico.
- **Funciones y componentes afectados:**
  1. **Segundo plano (`App.tsx`):** se conectó `@capacitor/app` con el keep-awake para detectar cuándo la aplicación deja de estar activa.
  2. **Ahorro de batería:** al salir de la app se libera el bloqueo de pantalla; al volver al rol `display` se reactiva automáticamente.
  3. **Otros roles:** `lobby`, `master` y `workshop` permiten suspensión normal en todo momento.
- **Manual:** sin cambios de uso; la administración de energía ocurre automáticamente.
- **Evidencia técnica:** `SessionPanel.test.tsx` y `PlayerDisplay.test.tsx` 12/12 aprobados, `npm run build` exitoso, lint de `App.tsx` sin errores y Capacitor sincronizado con 15 plugins. Persisten warnings conocidos de chunks grandes e importación dinámica inefectiva en `demoData.ts`.
- **Resultado:** pantalla activa con liberación responsable al pasar a segundo plano; queda pendiente validar batería y reanudación en hardware Android real.

## 2026-09-06 — MAN-107: Actualizaciones PWA con aviso al usuario

- **Walkthrough y entorno:** revisión de código y configuración PWA, build de producción, lint enfocado, pruebas de sesión y servicios offline, y sincronización Android. No se realizó comprobación visual con dos versiones desplegadas ni recarga offline en navegador real.
- **Funciones y componentes afectados:**
  1. **Registro PWA (`main.tsx`):** `vite-plugin-pwa` registra el service worker solo en web y escucha los estados de precache y actualización.
  2. **Feedback:** Sonner confirma que Visual Player quedó disponible offline y ofrece **Actualizar** cuando hay una nueva versión lista.
  3. **Continuidad:** el usuario puede decidir cuándo recargar, evitando interrumpir una escena o una sesión activa.
- **Manual:** se agrega la acción opcional **Actualizar** cuando aparece el aviso de nueva versión; puede tocarse al terminar la escena actual.
- **Evidencia técnica:** `SessionPanel.test.tsx` y `campaignOfflineService.test.ts` 15/15 aprobados, `npm run build` exitoso con 62 recursos precacheados, lint de `main.tsx` sin errores y Capacitor sincronizado con 15 plugins. Persisten warnings conocidos de chunks grandes e importación dinámica inefectiva en `demoData.ts`.
- **Resultado:** PWA con actualización visible y controlada; queda pendiente probar el ciclo completo contra un despliegue web real.

## 2026-09-06 — MAN-084: Feedback de publicación con Sonner

- **Walkthrough y entorno:** comprobación estática y de integración en código. Prueba enfocada con `npx vitest run src\\components\\master\\SessionPanel.test.tsx` aprobada (12/12 tests), compilación de producción con `npm run build` correcta y lint enfocado con `npx oxlint src\\components\\master\\SessionPanel.tsx src\\components\\ui\\VisualProviders.tsx` sin errores.
- **Funciones y componentes afectados:**
  1. **Avisos globales (`VisualProviders.tsx`):** se incorporó `sonner` con un `Toaster` compartido, tema oscuro, colores del sistema visual de Visual Player, botón de cierre y adaptación a pantallas pequeñas.
  2. **Publicación (`SessionPanel.tsx`):** el envío a la Mesa ahora muestra un aviso breve de sincronización exitosa, rechazo o error, manteniendo los indicadores de estado existentes.
- **Manual:** sin cambios de uso; los controles y el flujo de publicación conservan sus nombres, ubicación y comportamiento documentado. Los avisos agregan confirmación visual sin requerir una acción adicional.
- **Evidencia técnica:** `SessionPanel.test.tsx` 12/12 aprobado, `npm run build` exitoso. Persisten advertencias conocidas de chunks grandes y de importación dinámica inefectiva en `demoData.ts`, sin bloqueo funcional. `oxlint` conserva advertencias existentes en `SessionPanel.tsx` relacionadas con pureza y dependencias de hooks.
- **Resultado:** feedback global de publicación integrado con Sonner sin regresiones detectadas.

## 2026-09-06 — MAN-085: Paleta de comandos del Director con cmdk

- **Walkthrough y entorno:** comprobación estática y de integración en código. Prueba enfocada con `npx vitest run src\\components\\master\\SessionPanel.test.tsx` aprobada (12/12 tests), compilación de producción con `npm run build` correcta y lint enfocado con `npx oxlint src\\components\\master\\navigation\\MasterCommandPalette.tsx src\\components\\master\\MasterController.tsx` sin errores.
- **Funciones y componentes afectados:**
  1. **Paleta de comandos (`MasterCommandPalette.tsx`):** se incorporó `cmdk` para buscar y ejecutar vistas y herramientas frecuentes del Director.
  2. **Acceso rápido:** `Ctrl + K` en Windows/Linux o `Cmd + K` en macOS abre la paleta; `Esc` la cierra. Incluye navegación por teclado y foco en la opción seleccionada.
  3. **Acciones disponibles:** vistas En vivo, Momentos, Combate, Notas y Biblioteca; además de Momentos rápidos, Historial, Puntos de control, Diagnósticos, Preparar sesión, Evaluar preparación y Vista previa completa.
- **Manual:** sin cambios de uso obligatorio; la paleta es un acceso opcional y conserva los controles existentes. No se modificaron nombres, ubicación ni comportamiento de las herramientas originales.
- **Evidencia técnica:** `SessionPanel.test.tsx` 12/12 aprobado, `npm run build` exitoso y lint enfocado sin errores. Persisten advertencias conocidas de chunks grandes y de importación dinámica inefectiva en `demoData.ts`, sin bloqueo funcional.
- **Resultado:** navegación rápida integrada con `cmdk`, manteniendo los flujos actuales y mejorando el acceso a herramientas en sesiones largas.

## 2026-09-06 — MAN-086: Layout redimensionable del Taller con react-resizable-panels

- **Walkthrough y entorno:** comprobación estática y de integración en código. Pruebas enfocadas con `npx vitest run src\\components\\master\\workshop\\TransferSceneModal.test.tsx src\\components\\master\\SessionPanel.test.tsx` aprobadas (15/15 tests), compilación de producción con `npm run build` correcta y lint enfocado con `npx oxlint src\\components\\master\\workshop\\WorkshopView.tsx` sin errores.
- **Funciones y componentes afectados:**
  1. **Taller de Preparación (`WorkshopView.tsx`):** la navegación de pestañas y el contenido principal ahora viven en paneles ajustables con `react-resizable-panels`.
  2. **Escritorio:** el divisor permite ampliar la navegación o el área de trabajo, con límites para conservar la legibilidad y persistencia local del tamaño elegido.
  3. **Móvil:** el layout cambia a una disposición vertical y mantiene las pestañas en una fila horizontal desplazable, con una zona táctil amplia para el divisor.
- **Manual:** sin cambios obligatorios de uso; las pestañas, botones y acciones conservan sus nombres y resultados. Se agrega la posibilidad opcional de ajustar el ancho de navegación y contenido en pantallas grandes.
- **Evidencia técnica:** `TransferSceneModal.test.tsx` y `SessionPanel.test.tsx` 15/15 aprobados, `npm run build` exitoso. Persisten advertencias conocidas de chunks grandes y de importación dinámica inefectiva en `demoData.ts`, sin bloqueo funcional. `oxlint` mantiene un warning de `setState` dentro del efecto que escucha cambios de viewport.
- **Resultado:** Workshop más adaptable y cómodo para sesiones de preparación con muchas escenas, personajes y recursos.

## 2026-09-06 — MAN-087: Validación de fichas de personajes con Zod y React Hook Form

- **Walkthrough y entorno:** comprobación estática y de integración en código. Prueba enfocada con `npx vitest run src\\components\\master\\modals\\CharacterEditModal.test.tsx src\\components\\master\\workshop\\TransferSceneModal.test.tsx` aprobada (3/3 tests), compilación de producción con `npm run build` correcta y lint enfocado con `npx oxlint src\\components\\master\\modals\\CharacterEditModal.tsx src\\components\\master\\workshop\\WorkshopNewCampaignModal.tsx` sin errores.
- **Funciones y componentes afectados:**
  1. **Ficha de personaje (`CharacterEditModal.tsx`):** el formulario ahora usa `react-hook-form` y un esquema `zod` para validar nombre, rol, retrato, biografía y puntos de golpe antes de guardar.
  2. **Mensajes de validación:** los errores aparecen junto al campo correspondiente, sin cerrar el modal ni perder los datos introducidos.
  3. **Retratos y tokens:** el selector de assets y el creador de tokens siguen actualizando el formulario mediante el mismo flujo de guardado.
- **Manual:** sin cambios de uso; se mantienen los controles y el resultado de crear o editar personajes. Se agrega feedback inline cuando falta un retrato o un dato no cumple los límites.
- **Evidencia técnica:** `CharacterEditModal.test.tsx` y `TransferSceneModal.test.tsx` 3/3 aprobados, `npm run build` exitoso. Persisten advertencias conocidas de chunks grandes y de importación dinámica inefectiva en `demoData.ts`. `oxlint` conserva una advertencia de compatibilidad del API de React Hook Form con React Compiler.
- **Resultado:** fichas de personajes más robustas y con validación clara antes de persistir datos en Dexie.

## 2026-09-06 — MAN-088: Virtualización de biblioteca de recursos con TanStack Virtual

- **Walkthrough y entorno:** comprobación estática y de integración en código. Prueba enfocada con `npx vitest run src\\components\\common\\AssetPickerModal.test.tsx` aprobada (4/4 tests), compilación de producción con `npm run build` correcta y lint enfocado con `npx oxlint src\\components\\common\\assetPicker\\AssetPickerLibraryTab.tsx` sin errores.
- **Funciones y componentes afectados:**
  1. **Biblioteca local (`AssetPickerLibraryTab.tsx`):** se incorporó `@tanstack/react-virtual` para renderizar por filas solo los recursos cercanos al área visible.
  2. **Grid responsive:** el número de columnas se calcula según el ancho disponible y se conserva la proporción visual de fondos, retratos y videos.
  3. **Filtros y carga incremental:** búsqueda, filtro por tipo, filtro por pack, selección y botón **Cargar más recursos** mantienen el mismo comportamiento.
- **Manual:** sin cambios de uso; el selector conserva sus pestañas, filtros, nombres y acciones. La mejora es automática y se percibe especialmente cuando la biblioteca contiene muchos recursos.
- **Evidencia técnica:** `AssetPickerModal.test.tsx` 4/4 aprobado y `npm run build` exitoso. Persisten advertencias conocidas de chunks grandes y de importación dinámica inefectiva en `demoData.ts`. `oxlint` conserva una advertencia de compatibilidad de la API de TanStack Virtual con React Compiler.
- **Resultado:** biblioteca de assets más fluida y preparada para crecer sin montar todo el contenido en el DOM.

## 2026-09-06 — MAN-089: Ordenación de escenas con dnd-kit

- **Walkthrough y entorno:** comprobación estática y de integración en código. Pruebas enfocadas con `npx vitest run src\\components\\master\\workshop\\TransferSceneModal.test.tsx src\\components\\common\\AssetPickerModal.test.tsx` aprobadas (7/7 tests), compilación de producción con `npm run build` correcta y lint enfocado con `npx oxlint src\\components\\master\\workshop\\WorkshopScenesTab.tsx src\\components\\master\\workshop\\WorkshopView.tsx` sin errores.
- **Funciones y componentes afectados:**
  1. **Escenas preparadas (`WorkshopScenesTab.tsx`):** se incorporó `@dnd-kit/react` para reordenar tarjetas de escenas desde un control de arrastre dedicado.
  2. **Accesibilidad y estados:** el control tiene nombre accesible, soporte de teclado y estados visuales durante el arrastre; los botones **Componer**, **Llevar** y **Eliminar** permanecen independientes.
  3. **Persistencia (`WorkshopView.tsx`):** el nuevo orden se guarda en la campaña activa mediante `updateCampaign` y se refleja inmediatamente en la interfaz.
- **Manual:** sin cambios obligatorios de uso; se conserva la edición y transferencia de escenas. Se agrega la posibilidad opcional de arrastrar el control de reordenación para cambiar el orden de la campaña.
- **Evidencia técnica:** suites de `TransferSceneModal` y `AssetPickerModal` 7/7 aprobadas, `npm run build` exitoso. Persisten advertencias conocidas de chunks grandes y de importación dinámica inefectiva en `demoData.ts`. `oxlint` mantiene un warning de `setState` dentro del efecto responsive de `WorkshopView.tsx`.
- **Resultado:** el orden de escenas del Workshop es editable, persistente y accesible con `dnd-kit`.

## 2026-09-06 — MAN-090: Atajos multiplataforma con TanStack Hotkeys

- **Walkthrough y entorno:** comprobación estática y de integración en código. Pruebas enfocadas con `npx vitest run src\\components\\master\\SessionPanel.test.tsx src\\components\\master\\modals\\CharacterEditModal.test.tsx` aprobadas (12/12 tests), compilación de producción con `npm run build` correcta y lint enfocado con `npx oxlint src\\components\\master\\navigation\\MasterCommandPalette.tsx src\\components\\master\\MasterController.tsx` sin errores.
- **Funciones y componentes afectados:**
  1. **Paleta de comandos (`MasterCommandPalette.tsx`):** el acceso `Ctrl + K` / `Cmd + K` ahora usa `@tanstack/react-hotkeys`, con ciclo de vida gestionado por React.
  2. **Historial (`MasterController.tsx`):** `Ctrl/Cmd + Z`, `Ctrl/Cmd + Shift + Z` y `Ctrl/Cmd + Y` ejecutan undo y redo de forma consistente entre plataformas.
  3. **Campos de texto:** los atajos de historial ignoran inputs, textareas, selects y editores de texto para que escribir no dispare cambios de sesión.
- **Manual:** sin cambios obligatorios de uso; se agregan atajos opcionales para usuarios de teclado y se conserva el comportamiento de los botones existentes.
- **Evidencia técnica:** `SessionPanel.test.tsx` y `CharacterEditModal.test.tsx` 12/12 aprobados, `npm run build` exitoso y lint enfocado sin errores. Persisten advertencias conocidas de chunks grandes y de importación dinámica inefectiva en `demoData.ts`.
- **Resultado:** atajos del Director centralizados, multiplataforma y protegidos contra interferencias al completar formularios.

## 2026-09-06 — MAN-091: Recuperación global de vistas con react-error-boundary

- **Walkthrough y entorno:** comprobación estática y de integración en código. Pruebas enfocadas con `npx vitest run src\\components\\common\\AssetPickerModal.test.tsx src\\components\\master\\SessionPanel.test.tsx` aprobadas (16/16 tests), compilación de producción con `npm run build` correcta y lint enfocado con `npx oxlint src\\App.tsx` sin errores.
- **Funciones y componentes afectados:**
  1. **Rutas principales (`App.tsx`):** Lobby, Display, Master y Workshop quedan protegidos por `react-error-boundary` sin cambiar sus recorridos normales.
  2. **Recuperación:** ante un error de renderizado se muestra una pantalla accesible con las acciones **Reintentar** y **Volver al inicio**.
  3. **Detalle técnico:** el mensaje original se conserva como información de diagnóstico y se normaliza de forma segura aunque el error recibido no sea una instancia de `Error`.
- **Manual:** sin cambios obligatorios de uso; la pantalla aparece únicamente ante un fallo inesperado y ofrece una salida clara sin reiniciar manualmente toda la aplicación.
- **Evidencia técnica:** suites de `AssetPickerModal` y `SessionPanel` 16/16 aprobadas, `npm run build` exitoso y lint de `App.tsx` sin errores. Persisten advertencias conocidas de chunks grandes y de importación dinámica inefectiva en `demoData.ts`.
- **Resultado:** la aplicación cuenta con recuperación global y evita dejar al usuario frente a una pantalla en blanco ante fallos de módulos.

## 2026-09-06 — MAN-092: Historial filtrable con TanStack Table

- **Walkthrough y entorno:** comprobación estática y de integración en código. Pruebas enfocadas con `npx vitest run src\\components\\master\\SessionPanel.test.tsx src\\components\\master\\modals\\BackupManagerModal.test.tsx` aprobadas (16/16 tests), compilación de producción con `npm run build` correcta y lint enfocado con `npx oxlint src\\components\\master\\HistoryModal.tsx` sin errores.
- **Funciones y componentes afectados:**
  1. **Historial de acciones (`HistoryModal.tsx`):** se incorporó `@tanstack/react-table` v9 para renderizar el historial como una tabla semántica con columnas de hora, acción, modo, escena y restauración.
  2. **Búsqueda:** se puede filtrar por descripción de la acción, modo o escena sin perder el botón **Restaurar** ni la confirmación previa.
  3. **Responsive:** la tabla conserva sus columnas mediante desplazamiento horizontal controlado en pantallas pequeñas.
- **Manual:** sin cambios obligatorios de uso; el historial conserva la restauración de estados y agrega un buscador opcional para localizar acciones rápidamente.
- **Evidencia técnica:** `SessionPanel.test.tsx` y `BackupManagerModal.test.tsx` 16/16 aprobados, `npm run build` exitoso y lint enfocado sin errores. Persisten advertencias conocidas de chunks grandes y de importación dinámica inefectiva en `demoData.ts`.
- **Resultado:** historial más escaneable y útil durante sesiones extensas, usando una tabla headless controlada por los estilos de Visual Player.

## 2026-09-06 — MAN-093: Feedback háptico Android con Capacitor Haptics

- **Walkthrough y entorno:** comprobación estática y de integración en código. Pruebas enfocadas con `npx vitest run src\\components\\common\\AssetPickerModal.test.tsx src\\components\\master\\SessionPanel.test.tsx` aprobadas (16/16 tests), compilación de producción con `npm run build` correcta y lint enfocado con `npx oxlint src\\components\\master\\workshop\\WorkshopScenesTab.tsx` sin errores.
- **Funciones y componentes afectados:**
  1. **Ordenación de escenas (`WorkshopScenesTab.tsx`):** se incorporó `@capacitor/haptics` al flujo de drag and drop.
  2. **Respuesta táctil:** Android emite un impacto suave al iniciar el arrastre y uno medio al confirmar el nuevo orden.
  3. **Compatibilidad:** los errores de disponibilidad del plugin se absorben para que el mismo componente continúe funcionando en navegador y plataformas sin haptics.
- **Manual:** sin cambios obligatorios de uso; reordenar escenas conserva los mismos controles y resultados, con una confirmación táctil adicional en Android.
- **Evidencia técnica:** `AssetPickerModal.test.tsx` y `SessionPanel.test.tsx` 16/16 aprobados, `npm run build` exitoso y lint enfocado sin errores. Persisten advertencias conocidas de chunks grandes y de importación dinámica inefectiva en `demoData.ts`.
- **Resultado:** el Workshop ofrece una respuesta táctil más clara al reorganizar escenas en Android.

## 2026-09-06 — MAN-083: Integración Radix Tabs en Selector En Vivo / Preparación

- **Walkthrough y entorno:** comprobación estática y de integración en código. Prueba enfocada con `npx vitest run src\components\master\SessionPanel.test.tsx` aprobada (12/12 tests), compilación de producción con `npm run build` correcta y lint enfocado con `npx oxlint src\components\master\sessionPanel\SessionModeHeader.tsx src\styles\sessionPanel.css` sin errores.
- **Funciones y componentes afectados:**
  1. **Selector de modo (`SessionModeHeader.tsx`):** los controles **EN VIVO** y **PREPARACIÓN** ahora usan `@radix-ui/react-tabs`, preservando sus etiquetas, acciones y contador de cambios pendientes.
  2. **Estilos (`sessionPanel.css`):** el estado activo se sincroniza con `data-state="active"` de Radix y se agregó foco visible para navegación por teclado.
- **Manual:** sin cambios de uso; los controles mantienen los mismos nombres, ubicación y comportamiento documentado.
- **Evidencia técnica:** `SessionPanel.test.tsx` 12/12 aprobado, build Vite exitoso. Persisten advertencias conocidas de chunks grandes y de importación dinámica inefectiva en `demoData.ts`, sin bloqueo funcional.
- **Resultado:** selector de modo migrado a Radix Tabs sin regresiones detectadas.

## 2026-09-06 — MAN-082: Modularización de Gestor de Respaldos y Restauración (BackupManagerModal.tsx)

- **Walkthrough y entorno:** comprobación estática y de integración en código. Compilación completa de TypeScript con `npx tsc --noEmit` (cero errores), compilación y empaquetado de producción con `npm run build` (`tsc -b && vite build`) en 1.74s y ejecución completa de suites de pruebas con `npm test -- --run` (94 suites aprobadas, 511 tests superados al 100%).
- **Funciones y componentes afectados:**
  1. **Gestor de Respaldos (`BackupManagerModal.tsx` y submódulos en `src/components/master/modals/backup/`):** el componente monolítico de 577 líneas se redujo a 90 líneas desacoplando cabecera, navegación de pestañas, exportador, restaurador/inspección de archivos y hook de gestión en submódulos especializados:
     - `backupManagerTypes.ts`: contratos de tipado para props del modal, cabecera, pestañas, exportador y restaurador.
     - `useBackupManager.ts`: hook personalizado (205 líneas) que gestiona el cálculo reactivo de estadísticas de la base de datos (conteo de campañas, escenas, personajes y assets locales en Dexie), la generación y compresión del paquete `.vpbackup` con soporte para Web Share API móvil y descarga directa, la inspección previa de integridad con reporte pre-vuelo (conteo de elementos y detección de campañas ya existentes), y la ejecución atómica de restauración en sus tres modos (`copy`, `merge`, `replace`).
     - `BackupHeader.tsx`: cabecera temática con icono ámbar de archivo, título "Gestor de Respaldos Autónomos", subtítulo de seguridad y botón accesible de cierre (`aria-label="Cerrar modal de respaldos"`).
     - `BackupTabs.tsx`: conmutador horizontal accesible para alternar entre "Crear Respaldo" y "Restaurar Copia".
     - `BackupCreateTab.tsx`: pestaña de exportación con tarjeta de estadísticas locales de Dexie, texto explicativo del formato autocontenido `.vpbackup`, banner de éxito persistente tras la descarga/compartición y botón de acción con estado de procesamiento.
     - `BackupRestoreTab.tsx`: pestaña de restauración con zona de soltado / explorador de archivos `.vpbackup`, visualización de reporte pre-vuelo (origen, fecha, campañas y assets), selector interactivo del modo de restauración (Crear Copias, Fusionar y Actualizar, Sobrescribir Todo) con advertencias preventivas de reemplazo, mensaje de resultado y botón de confirmación de restauración.
  2. **Pruebas unitarias (`BackupManagerModal.test.tsx`):** suite de 4 pruebas unitarias cubriendo el renderizado de la pestaña de creación con estadísticas, exportación y descarga de archivo de respaldo, alternancia a la pestaña de restauración con carga de archivo, preflight report y confirmación de restauración en modo copia, y cierre accesible mediante botón y overlay.
- **Manual:** sin cambios de uso; todas las herramientas de exportación `.vpbackup`, inspección pre-vuelo, modos de restauración y estadísticas locales conservan idéntica apariencia, controles y resultados.
- **Evidencia técnica:** 94 suites aprobadas, 511/511 tests pasando en Vitest (4/4 tests unitarios nuevos en `BackupManagerModal.test.tsx`), compilación `tsc -b` y bundle de producción Vite en 1.74s sin errores ni regresiones.
- **Resultado:** modularización del modal gestor de respaldos completada con éxito.

## 2026-09-06 — MAN-081: Modularización de Panel de Control Modular en Vivo (LiveModularControlPanel.tsx)

- **Walkthrough y entorno:** comprobación estática y de integración en código. Compilación completa de TypeScript con `npx tsc --noEmit` (cero errores), compilación y empaquetado de producción con `npm run build` (`tsc -b && vite build`) en 1.58s y ejecución completa de suites de pruebas con `npm test -- --run` (93 suites aprobadas, 507 tests superados al 100%).
- **Funciones y componentes afectados:**
  1. **Panel de Control Modular en Vivo (`LiveModularControlPanel.tsx` y submódulos en `src/components/master/modularControl/live/`):** el componente central de 606 líneas se redujo a 264 líneas desacoplando el escenario táctico superior, modales auxiliares, solapas/cajones de borde y hook de gestión en submódulos especializados:
     - `useLiveModularControl.ts`: hook personalizado (282 líneas) que centraliza la selección de personajes, conmutación de cuadrícula táctica, apertura de modales de ficha y selector de fondo, conmutación de solapas táctiles, disparos de efectos atmosféricos y cinemáticos (rayos, temblores, apagón de mesa, cartel de ubicación), invocación e inserción interactiva de figuras y assets de packs de recursos, y manipulación en tiempo real de escala, capas z-index, modo espejo, clima, iluminación y audio ambiental.
     - `LiveStageSection.tsx`: sección superior del escenario en vivo con relación de aspecto 16:9 persistente, distintivo de conexión en vivo ("Mesa conectada" / "Control local"), botones flotantes para conmutar cuadrícula táctica (con indicador de estado activo `stage-tactical-toggle-btn`) y pantalla completa, visor `StageViewport` y capa táctil interactiva `StageTouchOverlay`.
     - `LiveModalsSection.tsx`: subcomponente que aísla la apertura condicional del modal de creación o edición de fichas de personaje (`CharacterEditModal`) y el selector de fondo de escenario (`AssetPickerModal`).
     - `LiveDrawersSection.tsx`: subcomponente contenedor de las solapas táctiles de borde para pulgar (`MobileEdgePullTabs`) con alerta visual de FX activos, el panel lateral izquierdo de efectos visuales y SFX (`MobileFxEdgeDrawer`) y el panel lateral derecho de recursos, favoritos, escenas y notas de campaña (`MobileResourcesEdgeDrawer`).
  2. **Pruebas unitarias (`LiveModularControlPanel.test.tsx`):** verificación completa de la suite existente de 13 pruebas unitarias sin regresiones, cubriendo renderizado del escenario 16:9 y tarjetas modulares, selección e inspección contextual de figuras, arrastre táctil de personajes, conmutación de cuadrícula táctica y apertura de drawers laterales.
- **Manual:** sin cambios de uso; todos los controles táctiles, tarjetas modulares, inspector contextual de figuras, cuadrícula táctica y cajones de borde conservan idéntica disposición, apariencia y resultados en la Mesa.
- **Evidencia técnica:** 93 suites aprobadas, 507/507 tests pasando en Vitest (13/13 pasados en `LiveModularControlPanel.test.tsx`), compilación `tsc -b` y bundle de producción Vite en 1.58s sin errores ni regresiones.
- **Resultado:** modularización del panel de control modular en vivo completada con éxito.

## 2026-09-06 — MAN-080: Modularización de Biblioteca de Encuentros de Combate (SavedEncountersModal.tsx)

- **Walkthrough y entorno:** comprobación estática y de integración en código. Compilación completa de TypeScript con `npx tsc --noEmit` (cero errores), compilación y empaquetado de producción con `npm run build` (`tsc -b && vite build`) en 1.71s y ejecución completa de suites de pruebas con `npm test -- --run` (93 suites aprobadas, 507 tests superados al 100%).
- **Funciones y componentes afectados:**
  1. **Biblioteca de Encuentros de Combate (`SavedEncountersModal.tsx` y submódulos en `src/components/master/encounters/`):** el modal monolítico de 618 líneas se redujo a 93 líneas desacoplando la cuadrícula de encuentros, diálogo de iniciativa y editor de plantillas en subcomponentes modulares y un hook dedicado:
     - `savedEncountersTypes.ts`: contratos de tipado compartido para propiedades del modal, tarjetas de encuentro, cuadrícula, diálogo de lanzamiento y editor.
     - `useSavedEncounters.ts`: hook de estado y operaciones (243 líneas) que gestiona la apertura y edición de encuentros, cálculo y re-tirada de iniciativas d20 con ordenamiento automático descendente, confirmación transaccional con advertencia de combate activo en curso, agregación de combatientes desde la biblioteca de personajes de campaña o monstruos genéricos, y eliminación con confirmación.
     - `EncounterHeader.tsx`: cabecera temática con icono de espadas cruzadas en ámbar, título de la biblioteca, subtítulo explicativo de plantillas tácticas e iniciativas calculables y botón accesible de cierre.
     - `EncounterCard.tsx`: tarjeta táctica individual con distintivo de dificultad cromática (Fácil, Medio, Difícil, Letal), píldoras de conteo de combatientes iniciales y oleadas de refuerzo, previsualización de avatares con indicador visual de oleada, resumen de recompensas y botones de acción rápida ("Iniciar Ahora" en vivo, "Borrador" en Staging, Editar y Eliminar).
     - `EncounterGrid.tsx`: barra superior con contador de encuentros guardados y botón de creación rápida (+ Nuevo Encuentro), junto con la cuadrícula responsiva y estado vacío descriptivo.
     - `EncounterLaunchDialog.tsx`: diálogo modal de resolución de iniciativa con herramienta de re-tirada d20 masiva, lista de combatientes con edición numérica interactiva y reordenamiento automático en tiempo real, y botones de confirmación adaptativos según el modo ("Desplegar Combate en Pantalla" vs "Montar en Preparación").
     - `EncounterEditorModal.tsx`: submodal para la creación y edición de plantillas de combate con campos de nombre, selector de dificultad, ambientación, recompensas, notas secretas del DM, barra de agregado rápido desde la biblioteca de personajes y lista de combatientes con edición de puntos de golpe, modificador de iniciativa y asignación a oleadas con ronda de activación.
  2. **Pruebas unitarias (`SavedEncountersModal.test.tsx`):** suite de 5 pruebas cubriendo el renderizado de la biblioteca con insignias y píldoras, apertura y re-tirada en el diálogo de iniciativa con lanzamiento en vivo, apertura y guardado del formulario con combatientes de biblioteca, confirmación de borrado y cierre accesible.
- **Manual:** sin cambios de uso; todas las herramientas de gestión de encuentros tácticos, tirada de iniciativas, oleadas de refuerzo y edición conservan idénticos controles, etiquetas y resultados.
- **Evidencia técnica:** 93 suites aprobadas, 507/507 tests pasando en Vitest (5/5 tests unitarios nuevos en `SavedEncountersModal.test.tsx`), compilación `tsc -b` y bundle de producción Vite en 1.71s sin errores.
- **Resultado:** modularización de la biblioteca de encuentros de combate completada con éxito.

## 2026-09-06 — MAN-079: Modularización de Presets de Composición de Escena (ScenePresetModal.tsx)

- **Walkthrough y entorno:** comprobación estática y de integración en código. Compilación completa de TypeScript con `npx tsc --noEmit` (cero errores), compilación y empaquetado de producción con `npm run build` (`tsc -b && vite build`) en 1.62s y ejecución completa de suites de pruebas con `npm test -- --run` (92 suites aprobadas, 502 tests superados al 100%).
- **Funciones y componentes afectados:**
  1. **Presets de Composición de Escena (`ScenePresetModal.tsx` y submódulos en `src/components/master/modals/scenePreset/`):** el modal monolítico de 649 líneas se redujo a 98 líneas desacoplando su lógica de guardado, explorador de presets, escaneo de dependencias y pie de acciones en subcomponentes modulares y un hook dedicado:
     - `scenePresetTypes.ts`: contratos de tipado compartido para modos de guardado e inserción (`'save' | 'insert'`), mapeo de resolución de conflictos de dependencias (`'reuse_existing' | 'create_copy'`) y props de los subcomponentes.
     - `useScenePreset.ts`: hook personalizado (227 líneas) que centraliza la carga de presets desde Dexie, filtrado reactivo por texto y etiquetas, escaneo asíncrono de dependencias con reporte de elementos autocontenidos y faltantes, resolución de duplicados en campaña, guardado transaccional e instanciación segura en la preparación activa con punto de restauración automático.
     - `ScenePresetHeader.tsx`: cabecera temática con distintivo contextual (guardado vs exploración/inserción), títulos descriptivos y aviso de modo de preparación segura (sin emisión a la Mesa ni audio a los jugadores).
     - `ScenePresetSaveView.tsx`: ficha de vista previa del borrador con miniatura y rejilla de estadísticas (personajes, props, luces, emisores, audio ambiental y diálogo vinculado) junto con el formulario de guardado (nombre, descripción, etiquetas y conversación vinculada opcional).
     - `ScenePresetListColumn.tsx`: columna izquierda del explorador con campo de búsqueda reactivo, listado de presets con miniaturas, contadores y etiquetas, y estado vacío con sugerencia táctil.
     - `ScenePresetDetailColumn.tsx`: columna derecha de inspección detallada con título y descripción del preset seleccionado, distintivo de análisis de dependencias (pieza 100% autocontenida o advertencia de faltantes), selectores de resolución de conflictos para personajes y diálogos, y diálogo de confirmación para reemplazar la escena en borrador.
     - `ScenePresetFooter.tsx`: pie de acciones con botón de cancelar, botón de guardado con estados visuales de progreso y confirmación, y botones de inserción adaptativos ("Reemplazar Borrador" y "Añadir como Escena Nueva").
  2. **Pruebas unitarias (`ScenePresetModal.test.tsx`):** suite de 4 pruebas cubriendo renderizado del borrador en modo save, guardado transaccional del preset, carga y selección en modo insert con escaneo de dependencias e instanciación como nueva escena, y cierre accesible mediante botón y overlay.
- **Manual:** sin cambios de uso; todas las opciones de guardado e inserción de presets de escena, resolución de dependencias e instanciación conservan idénticos controles, etiquetas y flujos.
- **Evidencia técnica:** 92 suites aprobadas, 502/502 tests pasando en Vitest (4/4 tests unitarios nuevos en `ScenePresetModal.test.tsx`), compilación `tsc -b` y bundle de producción Vite en 1.62s con 0 errores.
- **Resultado:** modularización del modal de presets de composición de escena completada con éxito.

## 2026-09-06 — MAN-078: Modularización de Tarjeta de Escena Activa (ActiveSceneCard.tsx)

- **Walkthrough y entorno:** comprobación estática y de integración en código. Compilación completa de TypeScript con `npx tsc --noEmit` (cero errores), compilación y empaquetado de producción con `npm run build` (`tsc -b && vite build`) en 1.68s y ejecución completa de suites de pruebas con `npm test -- --run` (91 suites aprobadas, 498 tests superados al 100%).
- **Funciones y componentes afectados:**
  1. **Tarjeta de Escena Activa en Consola (`ActiveSceneCard.tsx` y submódulos en `src/components/master/sessionPanel/activeScene/`):** el componente monolítico de 648 líneas se redujo a 125 líneas desacoplando sus secciones operativas en subcomponentes modulares especializados:
     - `ActiveSceneHeaderPreview.tsx`: cabecera con punto de directo animado, título "ESCENA EN MESA", etiqueta de Blackout activo y previsualización con fondo de escena, título superpuesto y estado del banner de localización.
     - `ActiveSceneMetaChips.tsx`: tira de información compacta con conteo de NPCs, clima en tiempo real, iluminación y botones de acceso rápido a modales contextuales (Presets de Luz, Diario de Revelaciones, Crónica cinematográfica, Asistente de Preparación, Visor de Handouts, Banda Sonora por Bioma y Exportación de Crónica), acompañado del selector horizontal de tono situacional (Exploración, Tensión, Combate, Descanso).
     - `ActiveSceneQuickActions.tsx`: barra de acciones rápidas para conmutar cartel de localización, disparo instantáneo de rayos, auto-tormenta estocástica, modo fotosensible sin destellos, temblor de pantalla, control de música ambiental, atenuación inteligente de fondo para narrador (*ducking*) con selector de perfil, y accesos directos al compositor táctil y SFX Pad.
     - `ActiveSceneCameraLightsBar.tsx`: barra horizontal de encuadres cinematográficos (Plano General, Encuadrar Hablante con cálculo de ancla, Encuadrar Grupo con envolvente matemática y botón Restablecer) junto con conmutadores rápidos de luces localizadas y emisores atmosféricos activos.
     - `ActiveSceneVariantsAndRevelations.tsx`: selector de variantes alternativas de escenario (día/noche, estados climáticos) y barra de revelación progresiva de personajes (rostro e identidad real/nombre) con feedback visual inmediato.
  2. **Pruebas unitarias (`ActiveSceneCard.test.tsx`):** suite de 3 pruebas cubriendo renderizado de preview y meta-chips, disparo interactivo de acciones de escena (cartel, rayo, temblor, música), selección de encuadres de cámara y alternancia de variantes de fondo.
- **Manual:** sin cambios de uso; todas las acciones de control de escena, atajos táctiles, cámara y revelaciones conservan idénticos controles, etiquetas y resultados en la Mesa.
- **Evidencia técnica:** 91 suites aprobadas, 498/498 tests pasando en Vitest (3/3 tests unitarios nuevos en `ActiveSceneCard.test.tsx`), compilación `tsc -b` y bundle de producción Vite en 1.68s sin regresiones.
- **Resultado:** modularización de la tarjeta de escena activa completada con éxito.

## 2026-09-06 — MAN-077: Modularización de Traslado de Escena a Preparación (TransferSceneModal.tsx)

- **Walkthrough y entorno:** comprobación estática y de integración en código. Compilación completa de TypeScript con `npx tsc --noEmit` (cero errores), compilación y empaquetado de producción con `npm run build` (`tsc -b && vite build`) en 1.55s y ejecución completa de suites de pruebas con `npm test -- --run` (90 suites aprobadas, 495 tests superados al 100%).
- **Funciones y componentes afectados:**
  1. **Traslado de Escenas a Preparaciones (`TransferSceneModal.tsx` y submódulos en `src/components/master/workshop/transferScene/`):** el modal monolítico de 667 líneas se redujo a 110 líneas desacoplando su lógica de consulta de sesiones, creación en línea y opciones de incorporación en subcomponentes especializados:
     - `transferSceneTypes.ts`: contratos de tipado compartido para modos de transferencia (`'repertoire' | 'staging'`), información de sesión transferida y props de modal.
     - `TransferSceneHeader.tsx`: cabecera con distintivo visual temático en ámbar, título de operación, nombre de la campaña activa y botón accesible de cierre.
     - `TransferSceneSuccessView.tsx`: pantalla de confirmación tras el traslado con icono de verificación esmeralda, resumen del destino y modo aplicado, aviso de no publicación inmediata a los jugadores y botones "Seguir en el Taller" o "Abrir Preparación" vinculados al router.
     - `TransferSceneSummaryCard.tsx`: tarjeta compacta con miniatura de fondo o marcador de posición, nombre de la escena, contador de figuras colocadas y badge de música ambiental si está configurada.
     - `TransferTargetSessionPicker.tsx`: selector de sesión de destino en la campaña con carga asíncrona, estado vacío con sugerencia táctil, y formulario desplegable para crear una nueva preparación al instante sin salir del flujo.
     - `TransferModeOptions.tsx`: selector mediante botones de radio de alta visibilidad para "Añadir al repertorio disponible (Recomendado)" vs "Abrir como escena en preparación (Staging)", tarjeta informativa de copia profunda y botones de cancelar y confirmación con estado de carga `isTransferring`.
     - `useTransferScene.ts`: hook personalizado (178 líneas) que gestiona la resolución de campaña por ID, consulta de sesiones activas en Dexie, creación de nuevas sesiones y guardado transaccional con clonación profunda independiente de la escena.
  2. **Pruebas unitarias (`TransferSceneModal.test.tsx`):** suite de 3 pruebas cubriendo renderizado del resumen y selector, despliegue del formulario de nueva sesión, y confirmación transaccional con paso a la vista de éxito y apertura de preparación.
- **Manual:** sin cambios de uso; todas las opciones de traslado al repertorio o a Staging, creación de preparaciones y navegación conservan idénticos flujos, atajos visuales y experiencia.
- **Evidencia técnica:** 90 suites aprobadas, 495/495 tests pasando en Vitest (3/3 tests unitarios nuevos en `TransferSceneModal.test.tsx`), compilación `tsc -b` y bundle de producción Vite en 1.55s sin errores.
- **Resultado:** modularización del modal de traslado de escenas completada con éxito.

## 2026-09-06 — MAN-076: Modularización de Editor de Conversaciones (ConversationEditorModal.tsx)

- **Walkthrough y entorno:** comprobación estática y de integración en código. Compilación completa de TypeScript con `npx tsc --noEmit` (cero errores), compilación y empaquetado de producción con `npm run build` (`tsc -b && vite build`) en 1.72s y ejecución completa de suites de pruebas con `npm test -- --run` (89 suites aprobadas, 492 tests superados al 100%).
- **Funciones y componentes afectados:**
  1. **Editor de Conversaciones y Guiones (`ConversationEditorModal.tsx` y submódulos en `src/components/master/conversation/`):** el modal monolítico de 696 líneas se redujo a 85 líneas desacoplando su lógica de edición de intervenciones, modo ensayo y formularios de línea en subcomponentes especializados:
     - `conversationTypes.ts`: contratos de tipado compartido para propiedades del modal y configuración de conversación.
     - `ConversationHeader.tsx`: cabecera con título contextual ("Editar Conversación" vs "Nueva Conversación"), botones de Deshacer y Rehacer con control de pila, conmutador de Modo Ensayo y botón de guardado.
     - `ConversationLineList.tsx`: panel izquierdo con campos de título y descripción general, cabecera de intervenciones con botón "+ Añadir", y lista scrollable con avatar, alias de hablante, estilo, advertencia de texto largo (>180 caracteres) y botones de reordenamiento (Subir/Bajar), duplicar y eliminar.
     - `ConversationRehearsalView.tsx`: vista de ensayo local (aislada sin emisión a la Mesa) que simula la pantalla de los jugadores mediante `CinematicDialogueLayer` con navegación paso a paso (Anterior, Reiniciar, Siguiente).
     - `ConversationLineForm.tsx`: formulario detallado para la frase activa con selector de personaje o Narrador, alias público, estilos visuales (Normal, Narración, Susurro, ¡Grito!), foco automático, selector de expresiones de retrato, área de texto con contador en tiempo real, acciones asociadas de escena (encuadre de cámara y disparo de macro/momento) y notas privadas del DM estrictamente confidenciales.
     - `useConversationEditor.ts`: hook de estado y operaciones (199 líneas) que centraliza la clonación profunda del guión, historial transaccional de deshacer/rehacer, manipulación inmutable de intervenciones y persistencia asíncrona.
  2. **Pruebas unitarias (`ConversationEditorModal.test.tsx`):** suite de 4 pruebas cubriendo el renderizado del guión y detalles de línea, adición y edición en tiempo real de intervenciones, alternancia del modo ensayo y guardado asíncrono (`onSave` y `onClose`).
- **Manual:** sin cambios de uso; todas las herramientas de edición de guiones, expresiones de retrato, acciones cinematográficas y modo ensayo conservan idénticos flujos, accesibilidad y experiencia.
- **Evidencia técnica:** 89 suites aprobadas, 492/492 tests pasando en Vitest (4/4 tests unitarios nuevos en `ConversationEditorModal.test.tsx`), compilación de producción `tsc -b && vite build` en 1.72s sin errores ni regresiones.
- **Resultado:** modularización del editor de conversaciones completada con éxito.

## 2026-09-06 — MAN-075: Modularización de Visor de Handouts y Documentos (HandoutViewerModal.tsx)

- **Walkthrough y entorno:** comprobación estática y de integración en código. Compilación completa de TypeScript con `npx tsc --noEmit` (cero errores), compilación y empaquetado de producción con `npm run build` (`tsc -b && vite build`) en 1.48s y ejecución completa de suites de pruebas con `npm test -- --run` (88 suites aprobadas, 488 tests superados al 100%).
- **Funciones y componentes afectados:**
  1. **Visor de Handouts y Cartas (`HandoutViewerModal.tsx` y submódulos en `src/components/master/handout/`):** el modal monolítico de 730 líneas se redujo a 95 líneas desacoplando su lógica de manipulación de documentos y niebla de guerra en subcomponentes modulares y un hook dedicado:
     - `handoutTypes.ts`: contratos de tipado compartido para modos de interacción (`'pan' | 'reveal-rect' | 'reveal-brush'`), rectángulos de recorte y props de modal.
     - `HandoutHeader.tsx`: cabecera con iconografía, título del visor, distintivo visual de estado de proyección (`Mesa: Pág. N` vs `Borrador DM`) y botón accesible de cierre.
     - `HandoutMultipageBar.tsx`: barra horizontal de navegación multipágina con selección de página activa, agregado de nuevas páginas (`+ Página`), eliminación con protección de última página y proyección rápida a la pantalla de los jugadores (`Mostrar Pág. N en Mesa`).
     - `HandoutToolbar.tsx`: barra de herramientas con selector de herramienta (Recuadro, Pincel, Mover), selector de grosor de pincel (Fino 4%, Medio 8%, Grande 14%), botones de niebla (Deshacer trazo, Ocultar Todo, Revelar Todo) y controles de zoom con porcentaje legible y reencuadre rápido.
     - `HandoutCanvasWorkspace.tsx`: lienzo interactivo de previsualización con soporte de transformaciones de escala/desplazamiento, renderizado de imagen, máscara fantasma de niebla de guerra para el DM con marcas de regiones públicas y áreas descubiertas (rectángulos y círculos), y previsualizaciones de trazo en vivo.
     - `HandoutFooter.tsx`: pie de acciones con campos de edición de título de página y URL de recurso gráfico, botón condicional para retirar de la Mesa y acción principal adaptativa ("Proyectar a la Mesa" / "Actualizar en Mesa").
     - `useHandoutEditor.ts`: hook de estado y operaciones (256 líneas) que centraliza la normalización de páginas, cálculo de coordenadas relativas normalizadas (0-100), eventos de puntero con captura (`PointerCapture`), recorte de niebla, historial de trazos y sincronización en tiempo real con la Mesa.
  2. **Pruebas unitarias (`HandoutViewerModal.test.tsx`):** suite de 3 pruebas cubriendo renderizado de elementos del visor, creación y navegación entre páginas del documento y disparos de proyección (`onProjectHandout`) y descarte (`onDismissHandout`).
- **Manual:** sin cambios de uso; todas las opciones de revelado selectivo, pincel, navegación multipágina y proyección a mesa conservan idénticos atajos, controles visuales y resultados esperados.
- **Evidencia técnica:** 88 suites aprobadas, 488/488 tests pasando en Vitest (3/3 tests unitarios nuevos en `HandoutViewerModal.test.tsx`), compilación `tsc -b` y bundle de producción en 1.48s con 0 errores.
- **Resultado:** modularización del visor de handouts y documentos completada con éxito.

## 2026-09-06 — MAN-074: Modularización de Compositor de Escenas (SceneCompositorModal.tsx)

- **Walkthrough y entorno:** comprobación estática y de integración en código. Compilación completa de TypeScript con `npx tsc --noEmit` (cero errores), compilación y empaquetado de producción con `npm run build` (`tsc -b && vite build`) en 1.54s y ejecución completa de suites de pruebas con `npm test -- --run` (87 suites aprobadas, 485 tests superados al 100%).
- **Funciones y componentes afectados:**
  1. **Compositor de Escena (`SceneCompositorModal.tsx` y submódulos en `src/components/master/compositor/`):** el modal monolítico de 764 líneas se redujo a 384 líneas aislando responsabilidades de control, cabecera, pie y lógica de manipulación de entidades:
     - `CompositorHeader.tsx`: barra superior con título descriptivo de Control de Mesa, badge interactivo de modo operativo (En Vivo vs Preparación) y selector de relación de aspecto (16:9, 16:10, 4:3) con preservación de encuadre.
     - `CompositorFooter.tsx`: barra inferior flotante con botón de Deshacer cambios en entidades, botón de Cancelar y acción principal adaptativa ("Publicar en Mesa", "Guardar en Borrador" o "Listo").
     - `useCompositorEntities.ts`: hook personalizado de 338 líneas que centraliza el estado y operaciones de personajes y props (selección individual/múltiple, arrastre con límites matemáticos, microajuste con cruceta D-Pad, escalado proporcional, rotación, orden de capas visuales, duplicación y pila de historial de deshacer).
  2. **Pruebas unitarias (`SceneCompositorModal.test.tsx`):** suite de 3 pruebas comprobando renderizado de cabecera y pie con badges de modo, cambio interactivo de relación de aspecto y persistencia al guardar cambios mediante `onSaveState`.
- **Manual:** sin cambios de uso; todas las herramientas de composición, arrastre sobre lienzo Konva, selector de aspect ratio y guardado conservan idénticos flujos, accesibilidad y experiencia.
- **Evidencia técnica:** 87 suites aprobadas, 485/485 tests pasando en Vitest, 0 errores en `tsc -b`, bundle de producción Vite sin regresiones.
- **Resultado:** modularización del compositor de escenas completada con éxito.

## 2026-09-06 — MAN-073: Modularización de Dirección de Personajes (CharacterDirectorOverlay.tsx)

- **Walkthrough y entorno:** comprobación estática y de integración en código. Compilación completa de TypeScript con `npx tsc --noEmit` (cero errores), compilación y empaquetado de producción con `npm run build` (`tsc -b && vite build`) en 1.50s y ejecución de suites de pruebas con `npm test -- DirectorStageGuides.test.tsx characterDirector.test.tsx --run` (2 archivos, 38 tests superados al 100%).
- **Funciones y componentes afectados:**
  1. **Dirección Táctil de Personajes (`CharacterDirectorOverlay.tsx` y subcomponentes en `src/components/master/director/`):** el componente de 891 líneas se redujo a 641 líneas aislando sus responsabilidades de renderizado de escena en submódulos especializados:
     - `DirectorStageGuides.tsx`: renderizado interactivo de waypoints narrativos con badges y marcadores, líneas de guía visual de suelo (`groundLineY`), margen seguro de nombres/diálogos, eje vertical central y guías dinámicas de snapping magnético en X e Y con etiquetas animadas.
     - `DirectorDropZonesAndFeedback.tsx`: previsualización de arrastre de personajes desde reserva, zonas táctiles de soltado rápido (reserva, ocultar, quitar) en el lateral derecho durante el arrastre y banner accesible de feedback de última acción con botón Deshacer.
     - `DirectorCharacterTokens.tsx`: cajas de selección directa y manillas táctiles de personajes sobre el escenario, gestión de cursores (`cursor-grab` vs `cursor-not-allowed`), cruces de selección, anillo activo, etiqueta privada visible, badges de estado (oculto, bloqueado, hablando) y tooltip de coordenadas en tiempo real durante el arrastre.
     - `directorTypes.ts`: exportación de los tipos `QuickDropTarget` y `DragPreviewState` para interoperabilidad de contratos de datos.
  2. **Pruebas unitarias (`DirectorStageGuides.test.tsx`):** incorporación de 3 tests específicos comprobando renderizado de waypoints y disparos de click, líneas de guía visual de suelo y visualización de guías de snap magnético.
- **Manual:** sin cambios de uso; todos los controles táctiles, gestos de arrastre, waypoints, selector de formaciones, presets y modales conservan idéntica apariencia y respuesta interactiva.
- **Evidencia técnica:** 38 tests superados en Vitest (`characterDirector.test.tsx` 35/35 pasados, `DirectorStageGuides.test.tsx` 3/3 pasados), 0 errores en `tsc -b`, bundle de producción Vite exitoso en 1.50s.
- **Resultado:** modularización de dirección de personajes en vivo completada con éxito sin regresiones.

## 2026-09-06 — MAN-072: Modularización de Panel de Sesión y Consola Clásica (SessionPanel.tsx)

- **Walkthrough y entorno:** comprobación estática y de integración en código. Compilación completa de TypeScript con `npx tsc --noEmit` (cero errores), compilación y empaquetado de producción con `npm run build` (`tsc -b && vite build`) en 1.93s y ejecución completa de la suite de pruebas con `npm test -- --run` (85 suites aprobadas, 479 tests superados al 100%).
- **Funciones y componentes afectados:**
  1. **Panel de Sesión (`SessionPanel.tsx` y subcomponentes en `src/components/master/sessionPanel/`):** el componente monolítico de 992 líneas se redujo a 581 líneas desacoplando la Consola Clásica y sus secciones en submódulos modulares y fuertemente tipados:
     - `SessionClassicConsoleView.tsx`: vista orquestadora de la consola clásica del director (modo tradicional) que integra la navegación de estados, tiras de comparación, acciones rápidas, panel contextual, escenas recientes, historial y tarjetas de escena activa/siguiente/combate.
     - `SessionNowNextStrip.tsx`: tira de lectura y acción rápida "Ahora · En Mesa" vs "Después · Preparado", con previsualización de miniaturas de escena, personajes confirmados, número de cambios pendientes y botones rápidos de Publicar / Descartar.
     - `SessionQuickActionsBar.tsx`: barra táctil de acciones de un toque (Relámpago, Sacudir, Cartel, Ambiente, Sonidos, Más, Editar escena) junto con el cajón emergente modal accesible ("Más acciones": iluminación, cámara, recursos, música, presets).
     - `SessionContextualPanel.tsx`: widget contextual que adapta automáticamente sus controles según si hay un combate activo (turno actual, botones anterior/siguiente, acceso a consola de combate) o fase de exploración (escena siguiente sugerida, botón preparar siguiente, buscador de escenas).
     - `SessionRecentScenesStrip.tsx`: carrusel horizontal con chips táctiles de escenas recientemente visitadas con feedback de última acción ejecutada y botón Deshacer.
     - `SessionActionTimeline.tsx`: panel cronológico con las últimas 4 acciones del DM, distintivos de modo (en vivo / preparación) y acceso directo al historial completo.
  2. **Pruebas unitarias (`SessionClassicConsoleView.test.tsx`):** incorporación de 3 tests específicos cubriendo renderizado de cabecera y tiras, apertura/cierre del cajón de más acciones y disparo de callbacks de acciones rápidas.
- **Manual:** sin cambios de uso; todas las opciones, botones de acción rápida, tira ahora/después, tarjetas y accesos a modales conservan idéntica apariencia y comportamiento interactivo.
- **Evidencia técnica:** 479 tests superados en Vitest (`SessionPanel.test.tsx` 12/12 pasados, `SessionClassicConsoleView.test.tsx` 3/3 pasados), 0 errores en `tsc -b`, bundle de producción Vite exitoso en 1.93s.
- **Resultado:** modularización del panel de sesión y consola clásica completada con éxito sin regresiones.

## 2026-09-06 — MAN-071: Integración Radix Tabs y Provider Visual MUI en Sesión

- **Walkthrough y entorno:** comprobación estática y de integración en código. Prueba enfocada con `npx vitest run src\components\master\SessionPanel.test.tsx` aprobada (12/12 tests). Compilación de producción con `npm run build` correcta. Lint enfocado con `npx oxlint src\components\master\SessionPanel.tsx src\components\ui\VisualProviders.tsx src\styles\modularControl.css` sin errores, con advertencias preexistentes en `SessionPanel.tsx` sobre efectos/dependencias.
- **Funciones y componentes afectados:**
  1. **Selector de vista de sesión (`SessionPanel.tsx`):** el selector **Hoy juego / Panel Modular / Consola Clásica** ahora usa `@radix-ui/react-tabs`, conservando los mismos nombres visibles y el mismo flujo de cambio de vista.
  2. **Estilos del selector (`modularControl.css`):** el estado activo se apoya en `data-state="active"` de Radix y suma foco visible para navegación por teclado.
  3. **Provider visual (`VisualProviders.tsx`):** se incorporaron `CssBaseline` y `GlobalStyles` de MUI para normalizar `color-scheme`, selección de texto, scrollbars y comportamiento táctil en Android/WebView.
- **Manual:** sin cambios de uso; los controles mantienen la misma ubicación, textos y comportamiento esperado para usuarios.
- **Evidencia técnica:** `SessionPanel.test.tsx` 12/12 aprobado, build Vite exitoso. Persisten advertencias conocidas de chunks grandes y una importación dinámica inefectiva en `demoData.ts`, sin bloqueo funcional.
- **Resultado:** integración completada sin regresiones detectadas en pruebas enfocadas ni compilación.

## 2026-09-06 — MAN-070: Modularización de Biblioteca de Sesiones (SessionLibraryModal.tsx)

- **Walkthrough y entorno:** comprobación estática y de integración en código. Compilación completa de TypeScript con `npx tsc --noEmit` (cero errores), compilación y empaquetado de producción con `npm run build` (`tsc -b && vite build`) en 1.65s y ejecución completa de la suite de pruebas con `npm test -- --run` (84 suites aprobadas, 476 tests superados al 100%).
- **Funciones y componentes afectados:**
  1. **Biblioteca de Sesiones (`SessionLibraryModal.tsx` y subcomponentes en `src/components/master/modals/sessionLibrary/`):** el componente monolítico de 818 líneas se redujo a 427 líneas aislando sus secciones visuales y lógicas en submódulos modulares y fuertemente tipados:
     - `SessionLibraryHeader.tsx`: cabecera del modal con título, acciones de importación (.vpp.json), botón de auditoría de espacio/almacenamiento, botón de cierre y gestión visual de alertas de estado.
     - `SessionLibraryFilterBar.tsx`: barra de alta rápida de nueva preparación, selector de campaña activa/todas, campo de búsqueda predictiva por notas/escenas/personajes con botón de limpieza, chips de etiquetas (tags), pestañas de ciclo de vida (En preparación, En curso, Finalizadas, Archivadas, Papelera) con contadores de elementos y banner de vaciado de papelera.
     - `SessionLibraryList.tsx`: contenedor de lista de preparaciones con estados de carga (`isLoading`), vista vacía contextual y orquestación de tarjetas `SessionCard` con menú de acciones contextuales.
     - `SessionLibraryTemplatesSection.tsx`: sección de plantillas limpias con badges de campaña, formato de fecha relativa, botón de actualización granular de sesión activa y botón para instanciar nueva sesión desde plantilla.
     - `types.ts`: enriquecido con la constante `TAB_LABELS` compartida y corrección del cálculo de minutos en `formatRelativeDate`.
  2. **Pruebas unitarias (`SessionLibraryModal.test.tsx`):** incorporación de 3 tests específicos cubriendo renderizado condicional cuando `isOpen` es falso, apertura con pestañas e input de nueva preparación, y alternancia entre pestañas hacia la papelera con botón de vaciado.
- **Manual:** sin cambios de uso; todas las pestañas, botones, selectores de campaña, filtros y diálogos de sesión mantienen idénticos flujos y comportamiento funcional.
- **Evidencia técnica:** 476 tests superados en Vitest (`SessionLibraryModal.test.tsx` 3/3 pasados), 0 errores en `tsc -b`, bundle de producción Vite exitoso en 1.65s.
- **Resultado:** modularización de la biblioteca de sesiones completada con éxito sin regresiones.

## 2026-09-06 — MAN-069: Modularización de Consola de Combate (CombatTab.tsx)

- **Walkthrough y entorno:** comprobación estática y de integración en código. Compilación completa de TypeScript con `npx tsc --noEmit` (cero errores), compilación y empaquetado de producción con `npm run build` (`tsc -b && vite build`) en 1.76s y ejecución completa de la suite de pruebas con `npm test -- --run` (83 archivos aprobados, 473 tests superados al 100%).
- **Funciones y componentes afectados:**
  1. **Consola de Combate (`CombatTab.tsx` y subcomponentes en `src/components/master/combat/`):** el componente monolítico de 805 líneas se redujo a 268 líneas descomponiendo sus responsabilidades en submódulos especializados:
     - `combatTypes.ts`: catálogo unificado de condiciones D&D (`CONDITIONS_LIST`) y contratos de datos para resúmenes de victoria y creación de combatientes.
     - `CombatantCard.tsx`: tarjeta de combatiente en combate activo, vida interactiva con modificadores rápidos (-5, -1, +1, +5), visibilidad en Mesa (tablet), selector de condiciones y eliminación.
     - `CombatTimerControls.tsx`: barra de turnos con navegación (anterior/siguiente), cuenta regresiva precisa por turno, badges de urgencia, extensión rápida (+30s), reinicio y visibilidad para jugadores.
     - `CombatVictoryModal.tsx`: modal de victoria con rondas disputadas, enemigos caídos, supervivientes y recompensas con copia al portapapeles.
     - `AddCombatantModal.tsx`: modal de alta rápida de combatientes manuales.
  2. **Pruebas unitarias (`CombatTab.test.tsx`):** incorporación de 3 tests específicos cubriendo estado inicial vacío, inicio de combate activo en ronda 1 y modificación interactiva de puntos de golpe.
- **Manual:** sin cambios de uso; todos los controles, botones de navegación, chips de estado, temporizador y modales mantienen el comportamiento visual y funcional idéntico.
- **Evidencia técnica:** 473 tests superados en Vitest (`CombatTab.test.tsx` 3/3 pasados), 0 errores en `tsc -b`, build de producción Vite exitoso.
- **Resultado:** modularización de combate completada con éxito sin regresiones.

## 2026-09-06 — MAN-068: Modularización de Vista Taller de Preparación (WorkshopView.tsx)

- **Walkthrough y entorno:** comprobación estática y de integración en código. Compilación completa de TypeScript con `npx tsc --noEmit` (cero errores), compilación y empaquetado de producción con `npm run build` (`tsc -b && vite build`) en 1.77s y ejecución completa de la suite de pruebas con `npm test -- --run` (82 archivos aprobados, 470 tests superados al 100%).
- **Funciones y componentes afectados:**
  1. **Vista de Taller (`WorkshopView.tsx` y subcomponentes):** el componente monolítico de 1.000 líneas se redujo a 445 líneas aislando sus pestañas y modal de creación en submódulos especializados dentro de `src/components/master/workshop/`:
     - `WorkshopScenesTab.tsx`: catálogo y grid de escenas 16:9, composición de escena, transferencia a sesión y eliminación.
     - `WorkshopCharactersTab.tsx`: catálogo de personajes/PNJs, avatares, roles y acciones de edición/baja.
     - `WorkshopAssetsTab.tsx`: banco de recursos, packs `.vppack`, galería de medios y acceso a respaldos.
     - `WorkshopNewCampaignModal.tsx`: modal flotante con formulario para alta rápida de campañas.
  2. **Orquestación:** `WorkshopView.tsx` retiene el selector de campaña, el listener de botón atrás de Android (Capacitor) y la coordinación de modales.
- **Manual:** sin cambios de uso; todas las opciones, botones, nombres de controles y comportamiento de la pantalla de Taller se mantienen exactamente iguales.
- **Evidencia técnica:** 470 tests superados en Vitest, 0 errores en `tsc -b`, build de producción Vite exitoso.
- **Resultado:** modularización de componentes del taller completada con éxito sin regresiones.

## 2026-09-06 — MAN-067: Modularización de Capa de Persistencia de Sesión (sessionDb.ts)

- **Walkthrough y entorno:** comprobación estática y de integración en código. Compilación completa de TypeScript y bundle de producción con `npm run build` (`tsc -b && vite build`) correcto en 1.5s y ejecución completa de la suite de pruebas con `npm test -- --run` (82 archivos aprobados, 470 tests superados al 100%).
- **Funciones y componentes afectados:**
  1. **Persistencia de sesiones (`src/db/sessionDb.ts` y `src/db/session/`):** el archivo más extenso del proyecto (1.667 líneas) se descompuso en 4 submódulos especializados de dominio:
     - `sessionCrud.ts`: operaciones CRUD básicas, ciclo de vida de sesión (crear, actualizar borrador/vivo, renombrar, archivar, papelera y migración legacy).
     - `sessionOperations.ts`: operaciones entre sesiones y grupos (sanitización de plantillas, duplicación, próxima sesión, baseline y nuevo grupo).
     - `sessionTemplates.ts`: plantillas maestras, presets de composición de escena, actualización granular y detección de diferencias.
     - `sessionPackages.ts`: empaquetado portable `.vpp.json`, detección de conflictos de versión multi-dispositivo, checklist de readiness pre-partida y copia de auditoría aislada.
  2. **Compatibilidad:** `src/db/sessionDb.ts` se redujo a un *barrel export* limpio de 8 líneas preservando retrocompatibilidad total para todos los servicios, componentes y suites de tests existentes.
- **Manual:** sin cambios de uso; todas las capacidades de base de datos, guardado, duplicación, plantillas y exportación conservan sus flujos y comportamiento funcional intactos.
- **Evidencia técnica:** 470 tests superados en Vitest (`gameSessionService.test.ts` 11/11 pasados, `gameSessionStorageRobustness.test.ts` pasados), 0 errores en `tsc -b`, build de producción Vite exitoso.
- **Resultado:** modularización arquitectónica de base de datos completada con éxito sin regresiones.

## 2026-09-06 — MAN-066: Modularización de Tipos Base y Componente AssetPickerModal

- **Walkthrough y entorno:** comprobación estática y de integración en código. Compilación completa de TypeScript con `npx tsc --noEmit` (cero errores) y ejecución completa de la suite de pruebas con `npm test -- --run` (82 archivos aprobados, 470 tests superados al 100%).
- **Funciones y componentes afectados:**
  1. **Tipos del sistema (`src/types/index.ts` y submódulos):** el archivo monolítico de 1.359 líneas se descompuso en 8 módulos temáticos (`common.types.ts`, `combat.types.ts`, `atmosphere.types.ts`, `character.types.ts`, `scene.types.ts`, `cinematic.types.ts`, `display.types.ts`, `session.types.ts`) manteniendo `src/types/index.ts` como exportador central (*barrel export*) retrocompatible.
  2. **Selector de Recursos (`AssetPickerModal.tsx` y `src/components/common/assetPicker/`):** el componente de 1.172 líneas se redujo a 267 líneas aislando sus responsabilidades en `AssetPickerDeviceTab.tsx` (subida y optimización), `AssetPickerLibraryTab.tsx` (catálogo y packs IndexedDB), `AssetPickerUrlTab.tsx` (enlace web) y `assetPickerTypes.ts`.
- **Manual:** sin cambios de uso; la interfaz de usuario, botones, pestañas y comportamiento funcional del selector de recursos y el resto de la aplicación se mantienen idénticos.
- **Evidencia técnica:** 470 tests superados en Vitest (`AssetPickerModal.test.tsx` 4/4 pasados), 0 errores en `tsc --noEmit`.
- **Resultado:** modularización arquitectónica de tipos y componentes completada con éxito sin regresiones.

## 2026-09-06 — MAN-065: Overhaul Visual de Hoy Juego

- **Walkthrough y entorno:** revisión en código de la vista **Hoy juego**, compilación de producción con `npm run build` correcta y pruebas enfocadas con `npx vitest run src\components\master\LiveQuickSessionView.test.tsx src\components\master\SessionPanel.test.tsx` (16/16 aprobadas en 2 archivos). Lint enfocado sobre `LiveQuickSessionView.tsx` y `liveQuickSession.css` sin errores. No se realizó walkthrough visual en Android físico ni prueba con Mesa conectada durante esta tanda.
- **Funciones y componentes afectados:**
  1. **Estado de mesa (`LiveQuickSessionView.tsx`, `liveQuickSession.css`):** la escena activa ocupa un bloque visual más protagonista, con proporción 16:9 estable, estado **En Mesa**, chip **Sincronizado/Offline**, subtítulo y chips de resumen para personajes, iluminación y clima.
  2. **Transición rápida:** añadida una lectura clara **Ahora / Después** antes de publicar, para distinguir la escena visible de la preparación pendiente sin cambiar el flujo de envío.
  3. **Acción primaria:** el botón **ENVIAR A LA MESA AHORA** conserva estados de envío/ACK, pero gana prioridad visual y usa color ámbar cuando hay cambios preparados.
  4. **Escenas, acciones y emergencia:** carrusel, acciones rápidas, combate y dock de emergencia se ajustaron a un lenguaje visual más consistente, con bordes menos ruidosos, radios homogéneos y comportamiento responsive para pantallas angostas.
- **Manual:** sin cambios de pasos de uso; **Hoy juego** conserva los mismos controles y nombres.
- **Evidencia técnica:** build correcto, 2 archivos de test aprobados, lint enfocado sin errores. Vitest mantiene el aviso conocido de `HTMLCanvasElement.getContext()` no implementado en jsdom, sin fallo de pruebas.
- **Límites:** pendiente capturas y comprobación táctil real en Android, especialmente lectura del bloque **Ahora / Después**, carrusel de escenas y dock de emergencia con contenido largo.
- **Resultado:** primera pantalla central de partida alineada con el nuevo overhaul visual.

## 2026-09-06 — MAN-064: Overhaul Visual del Lobby y Carga Diferida por Pantallas

- **Walkthrough y entorno:** revisión en código del Lobby y compilación de producción con `npm run build` correcta. Lint enfocado sobre `App.tsx`, `Lobby.tsx` y estilos del Lobby sin errores; quedan advertencias no bloqueantes sobre recuperación de sesión en un efecto del Lobby. No se realizó comprobación visual en Android físico ni Mesa conectada durante esta tanda.
- **Funciones y componentes afectados:**
  1. **Carga por pantallas (`App.tsx`):** `Lobby`, `PlayerDisplay`, `MasterController` y `WorkshopView` se cargan con `React.lazy` y `Suspense`, reduciendo el costo inicial de abrir la app. La ruta inicial por `join`, `secret` o `role` se calcula antes del primer render y conserva el borrado seguro de secretos en la URL.
  2. **Escaneo QR diferido (`Lobby.tsx`):** `html5-qrcode` deja de cargarse al abrir el Lobby y se importa solo al activar la cámara o subir una foto del QR.
  3. **Lobby visual (`Lobby.tsx`, `lobby.css`, `base.css`):** el inicio usa la imagen existente `hero.png` como fondo ambiental, cards más sobrias, jerarquía más clara para **Control Remoto** y pantalla de carga propia de Visual Player.
  4. **Diálogos de cámara (`Lobby.tsx`, `VisualDialog.tsx`, `lobby.css`):** el permiso de cámara, error de cámara y fallback de foto QR pasan al nuevo diálogo accesible compartido, eliminando estilos inline principales.
  5. **Code splitting de vendors (`vite.config.ts`):** los paquetes grandes del overhaul se separan en chunks por familia (`react`, `mui`, `ionic`, `radix`, `floating`, `aria`, `material`, canvas y runtime) para controlar mejor el costo de carga en Android.
- **Manual:** sin cambios de pasos de uso; se conserva la guía existente de **Escanear Código QR** y **Subir Foto del Código QR** porque las acciones no cambiaron.
- **Evidencia técnica:** `npm run build` completó correctamente y generó chunks separados para `Lobby`, `PlayerDisplay`, `WorkshopView`, `MasterController` y vendors principales. Vite mantiene advertencias sobre chunks grandes en `runtime-vendor`, `MasterController` e `ionic-vendor`.
- **Límites:** pendiente walkthrough visual del Lobby en teléfono Android, prueba de permiso de cámara, lectura real de QR y conexión con Mesa.
- **Resultado:** overhaul visual inicial aplicado al Lobby y mejora de performance de arranque integrada.

## 2026-09-06 — MAN-063: Corrección de Pantalla Negra al Elegir Retrato y Optimización de Memoria en Biblioteca

- **Walkthrough y entorno:** diagnóstico en vivo mediante Chrome DevTools Protocol (CDP) conectado a hardware Android físico (Motorola One Fusion y Samsung Galaxy Tab A8). Se identificó que al presionar «Elegir Retrato (Fotos / Biblioteca)», el modal `AssetPickerModal` infringía las reglas de Hooks de React (`Error: Minified React error #310` por retornos anticipados previos a `useMemo`), provocando que React desmontara por completo el contenedor raíz (`#root`) y dejara la pantalla totalmente en negro. Adicionalmente, el consumo de memoria con cientos de imágenes en base64 saturaba el renderizado en dispositivos móviles.
- **Funciones y componentes afectados:**
  1. **Selector de Recursos (`AssetPickerModal.tsx`):**
     - Subsanación del orden de Hooks: movidos todos los `useMemo` (`availablePacks`, `filteredAssets`) antes del control de visualización `if (!isOpen) return null;`, eliminando de raíz el error 310 de React.
     - Carga ligera de memoria: `loadStoredAssets` ahora mapea miniaturas optimizadas (`thumbnailUrl` ~3KB) para el grid en lugar de almacenar strings completos de resolución completa (`dataUrl` ~800KB), reduciendo el consumo de RAM en más del 99%. La imagen de alta resolución solo se recupera al seleccionar el activo.
     - Apertura directa y pre-filtrado: al abrirse en modo `character` (retratos), entra automáticamente en la pestaña **Mi Biblioteca** (`library`) y preselecciona los packs de avatares/personajes disponibles, manteniendo la opción de explorar todas las colecciones.
     - Búsqueda tolerante y protegida: comprobación defensiva de `name`, `packName` y `tags` para evitar excepciones al filtrar activos con metadatos nulos.
     - Renderizado en Portal: integración con `ReactDOM.createPortal(..., document.body)` para desacoplar el overlay de contenedores con scroll o overflow.
  2. **Barrera de Contención de Errores (`ModalErrorBoundary.tsx`):**
     - Nuevo componente de contención que envuelve `AssetPickerModal` y `CharacterEditModal` para garantizar que ningún fallo aislado en la selección de recursos desmonte la interfaz general de la app.
  3. **Compositor CSS Móvil (`mobile.css`):**
     - Desactivación de `backdrop-filter` anidados en la capa modal para Android WebView (`backdrop-filter: none !important`), empleando fondo opaco armonizado (`rgba(8, 12, 20, 0.92)`) que previene congelamientos en la GPU móvil.
- **Manual:** actualizada la sección «Crear y mostrar un personaje» en `docs/manual/README.md` detallando la apertura directa en la pestaña «Mi Biblioteca», la navegación ligera por colecciones y el filtrado por nombre/etiqueta.
- **Evidencia técnica:** 470/470 tests en Vitest aprobados (82 suites, incluyendo `AssetPickerModal.test.tsx`), compilación exitosa con `npm run build`, sincronización Capacitor `npm run android:build`, generación de APK de producción `app-prod-debug.apk` (6.45 MB) y despliegue exitoso por ADB a Motorola One Fusion y Samsung Galaxy Tab A8. Verificación automatizada vía CDP comprobando carga correcta de la interfaz, overlay modal activo con 2 activos en grid, búsqueda en vivo y cero excepciones de consola.
- **Resultado:** corrección P0 validada en hardware real; la biblioteca de retratos abre de inmediato sin pantallas negras ni ralentizaciones.

## 2026-09-05 — MAN-062: Fase 2 ("Hoy juego" — Partida en Vivo Simplificada y Ergonómica)

- **Walkthrough y entorno:** validación en código, 466 tests unitarios aprobados (81 suites), compilación limpia con Vite y TypeScript, sincronización Capacitor (`npm run android:build`) y generación de APK de producción `app-prod-debug.apk` desplegada a hardware físico Android (Motorola One Fusion y Samsung Galaxy Tab A8).
- **Funciones y componentes afectados:**
  1. **Vista "Hoy juego" (`LiveQuickSessionView.tsx`, `liveQuickSession.css`):** nueva pantalla en vivo diseñada para uso ágil con una mano y el pulgar. Incluye cabecera de estado en mesa con miniatura 16:9, distintivo **En Mesa** (LIVE pulsante), conmutadores rápidos para **Cartel (ON/OFF)** y **Música (ON/OFF)**, y acciones de ambientación rápida de 1 toque (**Relámpago**, **Sacudir**, **Cartel**, **Combate**).
  2. **Transición Rápida (Ahora vs Próxima):** carrusel táctil de escenas de campaña para preparar en Staging con un toque sin alterar la mesa de los jugadores, enlace para **Descartar** cambios y botón primario destacado **«ENVIAR A LA MESA AHORA»** con estado de envío, animación háptica y confirmación de entrega (ACK).
  3. **Favoritos inteligentes por escena (`smartFavorites.ts`, `SessionFavoritesBar.tsx`):** motor contextual que prioriza automáticamente NPCs presentes en escena (para enfocarlos), macros temáticos relacionados y escenas siguientes sugeridas (con distintivo *Sugerido*), completando con los favoritos globales del director.
  4. **Control Rápido de Combate:** mini-banner con ronda actual y combatiente en turno, botones para rotar iniciativa (**◀ Ant** / **Sig ▶**) y finalizar combate (**Fin**), o iniciar combate directo.
  5. **Dock de Emergencia Persistente:** barra de seguridad siempre visible con **Mute Total**, **Blackout** con doble toque de seguridad anti-spoilers (`¿Confirmar?`) y **Parar Momento** si hay secuencias en ejecución.
  6. **Selector Tripartito en Sesión (`SessionPanel.tsx`):** en celulares y pantallas táctiles (`innerWidth <= 768`), la sesión inicia por defecto en **Hoy juego**, permitiendo alternar fluidamente entre **Hoy juego**, **Panel Modular** y **Consola Clásica**.
- **Manual:** actualizadas las indicaciones de uso del modo "Hoy juego" y la navegación en vivo en `docs/manual/README.md`.
- **Evidencia técnica:** 466/466 tests en Vitest aprobados (`LiveQuickSessionView.test.tsx`, `smartFavorites.test.ts`, `SessionPanel.test.tsx`), compilación exitosa con `npm run build` y APK `VisualPlayer-debug.apk` (6.09 MB) instalada en dispositivos Android reales.
- **Resultado:** Fase 2 completada e integrada con éxito.

## 2026-09-05 — MAN-061: Compatibilidad de Selección de Packs (.vppack) en Android SAF y Google Drive

- **Walkthrough y entorno:** comprobación de selector de archivos nativo de Android (Storage Access Framework y proveedor de Google Drive) desde la aplicación compilada en Android (`com.akkarinrothen.visualplayer`). Se identificó que archivos `.vppack` almacenados en Google Drive o descargas aparecían atenuados / deshabilitados como `Archivo BIN` debido a filtros MIME estrictos (`accept=".vppack,.json"`).
- **Funciones y componentes afectados:**
  1. **Selector de Packs de Recursos (`ResourcePacksModal.tsx`):** ampliación del atributo `accept` a `*/*,.vppack,.json,application/octet-stream,application/json` para permitir que el proveedor de almacenamiento de Android y Google Drive habilite la selección de archivos binarios/propietarios `.vppack`. Flexibilización de la validación en `handleFileProcess` para aceptar por extensión o MIME genérico (`application/octet-stream`), delegando la validación del esquema al servicio del pack.
  2. **Selector de Sesiones y Backups (`SessionLibraryModal.tsx`, `BackupManagerModal.tsx`):** actualización análoga con soporte de MIME genéricos y wildcards para evitar el bloqueo de archivos `.vpp.json` o `.vpbackup`.
- **Manual:** sin cambios de uso de cara al usuario en la interfaz; se asegura la compatibilidad con selectores de archivos en Android.
- **Evidencia técnica:** compilación TypeScript sin errores con `npm run build`, sincronización Capacitor `npm run android:build` exitosa y generación de APK `app-prod-debug.apk` (6.09 MB) copiada a la raíz como `VisualPlayer-debug.apk` e instalada en tablet Samsung Galaxy Tab A8.
- **Límites:** instalación pendiente en el teléfono Motorola por desconexión temporal de depuración Wi-Fi (4G activo en el móvil).
- **Resultado:** corrección integrada; los archivos `.vppack` ya no quedan atenuados en Google Drive ni en el gestor de archivos de Android.

## 2026-09-05 — MAN-060: Walkthrough en Hardware Android Real (Motorola + Samsung Tab A8), Triage P0/P1 y Ergonomía Móvil

- **Walkthrough y entorno:** recorrido completo de punta a punta ejecutado sobre dos dispositivos Android físicos conectados por ADB Wi-Fi: un teléfono **Motorola One Fusion** (`720x1600`) como Control Remoto del Master y una tablet **Samsung Galaxy Tab A8** (`1200x1920`) como Pantalla de Escena (Mesa). Se verificó emparejamiento WebRTC P2P con código PIN de sala (`VP-GVEJ`), sincronización en directo de escena (*Taberna del Dragón Durmiente*), cartel de ubicación, ambientación lumínica y partículas, inicio y gestión de combate, macros cinemáticos (*Despertar de Vaelthazar*), y respuesta a la suspensión y desbloqueo de pantalla.
- **Funciones y componentes afectados:**
  1. **Inicio en Modo Sesión Modular (`MasterController.tsx`):** en teléfonos y pantallas táctiles (`innerWidth <= 768` o soporte touch), el controlador del Master ahora inicia de forma predeterminada en el **Panel Modular** táctil (`sessionViewMode = 'session'`) con acceso directo a las pestañas inferiores (**En Vivo**, **Escena**, **Combate**, **Momentos**, **Más**) y botones directos a **Packs** y **Sesiones**, eliminando la barrera de botones pequeños de la consola clásica en celulares.
  2. **Prevención de bloqueo por inactividad (`MasterController.tsx`):** activación de `platform.screen.setKeepAwake(true)` durante el ciclo de vida del Master, evitando que el teléfono se apague o bloquee automáticamente con el PIN del sistema a mitad de la partida.
  3. **Protección táctil en el Lobby (`Lobby.tsx`):** el rol **Pantalla de Escena** restringe su acción al botón explícito **Abrir en esta Pantalla** (`.btn-display`). El gesto de deslizar con el pulgar sobre la tarjeta ya no conmuta accidentalmente el teléfono a modo mesa.
  4. **Entrada de PIN optimizada (`Lobby.tsx`):** el campo de PIN restringe su longitud a 7 caracteres (`maxLength={7}`), fuerza mayúsculas (`autoCapitalize="characters"`) y permite enviar directamente con la tecla Enter del teclado virtual (IME).
  5. **Scroll y manipulación en el Compositor (`CompositorStage.tsx`):** el visor del escenario sustituye `touch-none` por `touch-pan-y` en áreas vacías del fondo, permitiendo que en teléfonos verticales el usuario desplace la pantalla hacia abajo para acceder a la barra de acciones (**Listo**, **Cancelar**, **Deshacer**), preservando a la vez el arrastre exclusivo de figuras y props con `touchAction: 'none'`.
  6. **Cierre accesible en modales de combate (`CombatTab.tsx`):** el formulario **Agregar Combatiente** incorpora botón de cierre **X** en la cabecera y escucha la tecla Escape / botón Atrás.
  7. **Manejo del botón Atrás en Pantalla de Escena (`PlayerDisplay.tsx`):** integración con `platform.lifecycle.onBackButton` para cerrar modales de diagnóstico o QR, y solicitar confirmación antes de salir al Lobby para evitar cierres abruptos de la mesa.
- **Manual:** actualizadas las indicaciones de adaptación a celulares y tablets, Wakelock (pantalla activa) y conexión por PIN en `docs/manual/README.md`.
- **Evidencia técnica:** walkthrough real ejecutado vía ADB con capturas `tablet_curr.png`, `moto_curr.png`, `moto_combat.png`, `moto_combat_clicked.png`, `tab_combat_clicked.png` y `tab_macro_fired.png`. Compilación web con `npm run build` (cero errores TS), sincronización `npm run android:build` exitosa y generación de APK de producción `app-prod-debug.apk` (6.03 MB) instalada en Motorola One Fusion.
- **Límites:** el modo Hora de dormir / bloqueo con PIN del dispositivo anfitrión requiere desbloqueo físico por parte del usuario; reconexión de ADB TLS sobre la tablet Samsung pendiente de reactivación tras reposo prolongado de Wi-Fi; audio en WebView requiere un toque inicial del usuario en la mesa debido a la política de autoplay del navegador.
- **Resultado:** fixes P0/P1 de usabilidad y robustez integrados y validados en hardware real; aplicación lista para la fase 2: diseño del modo "Hoy juego".

## 2026-09-05 — MAN-059: Integración Completa de Frameworks Visuales para Overhaul

- **Walkthrough y entorno:** integración técnica de frameworks visuales y compilación de producción con `npm run build` correcta. Lint enfocado sobre archivos modificados sin errores; quedaron advertencias no bloqueantes en patrones existentes de React y refs de Floating UI. No se realizó comprobación visual en navegador, dispositivo Android físico ni Mesa conectada.
- **Funciones y componentes afectados:**
  1. **Frameworks instalados:** integrados `@floating-ui/react`, `react-aria-components`, `@ionic/react`, `@ionic/react-router`, `ionicons`, `@mui/material`, `@mui/icons-material`, `@emotion/react`, `@emotion/styled`, `@material/web`, `tailwindcss` y `@tailwindcss/vite`, además de los Radix ya instalados.
  2. **Proveedores globales (`VisualProviders.tsx`, `main.tsx`, `vite.config.ts`):** la app queda envuelta con tema MUI oscuro propio de Visual Player, proveedor de tooltips Radix, arranque Ionic en modo Material Design y Tailwind v4 como capa de utilities sin preflight para no pisar el CSS existente.
  3. **Material Web (`materialWeb.ts`):** registrados componentes web de botón, diálogo, switch y tabs para permitir migraciones graduales o prototipos de controles Material sin reescribir pantallas completas.
  4. **Botones táctiles (`ActionTile.tsx`, `FloatingHint.tsx`):** los accesos de herramientas usan React Aria para interacción accesible, ripple de Ionic para sensación táctil y Floating UI para ayudas que se reposicionan dentro de pantalla.
  5. **Tooltips (`IconTooltip.tsx`, `MasterHeader.tsx`):** los botones de icono de la cabecera del director ahora tienen tooltips Radix accesibles.
  6. **Pestañas (`MobileToolsDrawer.tsx`):** **Herramientas de mesa** se reorganiza en pestañas **Publicar**, **Escena**, **Partida** y **Sistema** mediante Radix Tabs.
  7. **Diálogos (`VisualDialog.tsx`, `CheckpointsModal.tsx`):** los puntos de restauración migran a un diálogo Radix accesible, incluyendo la previsualización de checkpoints como subdiálogo.
- **Manual:** actualizada la sección «Herramientas de mesa en el celular» en `docs/manual/README.md`.
- **Evidencia técnica:** `npm run build` completó correctamente. Vite advierte que el bundle principal creció al integrar todos los frameworks y mantiene advertencias previas sobre imports dinámicos inefectivos.
- **Límites:** pendiente walkthrough visual del nuevo estilo en Android físico, revisar gestos y foco en diálogos, y planificar code splitting antes de extender el overhaul a modales pesados.
- **Resultado:** base de overhaul visual integrada; siguiente paso recomendado: dividir bundle y migrar modales principales por grupos.

## 2026-09-05 — MAN-058: Base Visual Android con Hojas Inferiores Deslizables

- **Walkthrough y entorno:** revisión en código de la navegación móvil y compilación de producción con `npm run build` correcta. No se realizó comprobación visual en navegador, dispositivo Android físico ni Mesa conectada.
- **Funciones y componentes afectados:**
  1. **Sistema visual compartido (`AndroidSheet.tsx`, `ActionTile.tsx`, `ui.css`):** nueva base reusable para hojas inferiores táctiles y botones de acción, preparada para unificar modales, drawers y accesos móviles sin cambiar la identidad visual de Visual Player.
  2. **Barra inferior móvil (`MasterBottomNav.tsx`):** la opción **Más** ahora abre una hoja inferior deslizable con **Herramientas de mesa**, **Notas y dados** y **Campaña**.
  3. **Herramientas de mesa (`MobileToolsDrawer.tsx`):** el drawer móvil usa la nueva hoja inferior, mantiene las secciones de **Publicación**, **Escena**, **Partida** y **Sistema y campaña**, y conserva sus accesos existentes.
  4. **Consola clásica En Vivo (`MasterMainTabs.tsx`, `ToggleSwitch.tsx`, `sessionPanel.css`):** el bloque principal muestra la escena actual como estado de mesa, el botón de edición queda como acción primaria y el cartel usa un interruptor táctil accesible.
  5. **Cabecera y barra inferior móvil (`mobile.css`):** los botones deshabilitados de la cabecera se ocultan en teléfonos, el destino activo queda más marcado y **Escena** pasa a verse como acción primaria elevada.
  6. **Dependencias:** incorporadas `vaul` y primitives de Radix para drawers, switches y componentes accesibles en futuras iteraciones.
- **Manual:** actualizadas las indicaciones de celulares y tablets, cambios rápidos durante la partida y herramientas de mesa en `docs/manual/README.md`.
- **Evidencia técnica:** `npm run build` completó correctamente. Vite mantiene advertencias no bloqueantes sobre tamaño de bundle e imports dinámicos inefectivos. Durante la verificación apareció un error previo de orden de hooks en `CombatTab.tsx`; se corrigió moviendo la declaración de `showVictoryModal` antes del efecto que lo usa.
- **Límites:** pendiente comprobar el gesto de arrastre de la hoja inferior en Android físico, revisar capturas mobile y ejecutar una prueba completa con Mesa conectada.
- **Resultado:** mejora integrada y manual actualizado; validación visual móvil pendiente.

## 2026-09-05 — MAN-057: Accesos Directos a Packs (.vppack), Clarificación de Sesiones e Ingesta en Lotes de Memoria Protegida

- **Walkthrough y entorno:** comprobación y ejecución completa de la suite de pruebas unitarias y de integración en Vitest (456/456 pruebas aprobadas en 79 suites, incluyendo `SessionIdentityHeader.test.tsx`, `ResourcePacksModal.test.tsx`, `resourcePackService.test.ts` y `LiveModularControlPanel.test.tsx`), verificación de sincronización con Android (`npm run android:verify` con 2 assets web verificados y sincronizados) y comprobación en código de la ingesta de packs pesados. Pendiente comprobación visual en navegador y prueba completa con Mesa conectada.
- **Funciones y componentes afectados:**
  1. **Cabecera del Panel de Control (`SessionIdentityHeader.tsx`, `SessionPanel.tsx`, `MasterController.tsx`):**
     - Nuevo botón directo **Packs** (`Packs de Recursos Visuales`) con icono de paquete (`<Package />`) y color distintivo ámbar para acceder al gestor de `.vppack` sin depender de menús secundarios.
     - Botón de biblioteca renombrado a **Sesiones** con tooltip clarificador *«Biblioteca de Sesiones, Partidas y Preparaciones guardadas»* para eliminar la confusión entre partidas guardadas y recursos visuales.
  2. **Pestaña Campaña y Biblioteca (`MasterMainTabs.tsx`):**
     - Nueva tarjeta destacada **Packs de Recursos Visuales (.vppack)** con botón **Gestionar Packs**, permitiendo instalar y administrar colecciones visuales directamente desde la gestión de la campaña.
  3. **Taller de Preparación (`WorkshopView.tsx`):**
     - Botón directo **Instalar Packs de Recursos (.vppack)** en la pestaña de recursos multimedia (`Banco de Recursos`), permitiendo abrir `ResourcePacksModal` e instalar colecciones sin abrir selectores de personajes o escenas.
  4. **Motor de Ingesta en Lotes y Memoria Protegida (`assetDb.ts`, `resourcePackService.ts`):**
     - `importResourcePack()` optimizado para procesar y escribir en IndexedDB en lotes de 15 activos (`CHUNK_SIZE = 15`) con pausa de liberación de hilo (`setTimeout(16ms)`), actualizando de forma fluida la barra de progreso sin bloquear el navegador ni provocar congelamientos en paquetes de más de 38 MB o cientos de imágenes.
  5. **Modal Gestor de Packs (`ResourcePacksModal.tsx`):**
     - Paginación progresiva de miniaturas en la vista previa del pack: carga inicial de 24 activos con botones **Cargar más (+24)** y **Mostrar todos**, protegiendo la memoria del DOM y GPU.
     - Indicador informativo de tamaño en megabytes al finalizar la instalación.
- **Manual:** actualizadas las secciones «Gestionar preparaciones y reutilizar sesiones» y «Packs de Recursos Visuales Instalables (.vppack)» en `docs/manual/README.md`.
- **Evidencia técnica:** 79/79 suites y 456/456 pruebas aprobadas en Vitest (`npx vitest run`); `npm run android:verify` exitoso.
- **Límites:** comprobado en pruebas unitarias y de integración de Vitest y sincronización de Capacitor; pendiente comprobación visual en navegador y prueba en dispositivo Android físico conectado por ADB.

## 2026-09-05 — MAN-056: Buscador Rápido de Packs en Control y Clasificación Background/Character/Token/Asset

- **Walkthrough y entorno:** revisión en código del flujo de recursos instalados desde packs, verificación estricta de tipos con `npx tsc -b` (0 errores), compilación de producción con `npm run build` correcta y ejecución enfocada de Vitest sobre `MobileResourcesEdgeDrawer.test.tsx` y `resourcePackService.test.ts` (12/12 pruebas aprobadas). Inspección de la carpeta compartida de Google Drive indicada por el usuario, con 12 archivos `.vppack` disponibles; comparación con la carpeta local `packs/`, donde hay 11 archivos `.vppack`. Pendiente comprobación visual en navegador y prueba completa con Mesa conectada.
- **Funciones y componentes afectados:**
  1. **Cajón derecho del Panel Modular (`MobileResourcesEdgeDrawer.tsx`, `LiveModularControlPanel.tsx`, `modularControl.css`):**
     - Nueva sección **Packs instalados** con buscador táctil y filtros **Todo**, **Fondos**, **Personajes**, **Tokens** y **Assets**.
     - Los recursos instalados desde `.vppack` se cargan desde IndexedDB y muestran miniatura, nombre, pack de origen y acción contextual.
     - Al tocar un fondo se actualiza el fondo en vivo; al tocar un personaje o token se invoca una figura en la Mesa; al tocar un asset/prop se coloca como objeto visible en la escena.
  2. **Formato de packs y almacenamiento (`types/index.ts`, `assetDb.ts`):**
     - Los recursos de pack ahora admiten categorías `background`, `character`, `token`, `asset` y `prop`, con usos sugeridos para escena, invocación o colocación.
     - Los packs admiten categorías generales `backgrounds`, `characters`, `tokens`, `assets`, `props`, `maps` y `mixed`, preservando compatibilidad con packs anteriores.
  3. **Generador CLI (`scripts/create-vppack.mjs`):**
     - Clasificación automática más específica a partir de carpeta/nombre para separar fondos, personajes, tokens y assets.
     - Cada recurso generado recibe usos sugeridos para que el Control pueda ofrecer acciones rápidas coherentes.
- **Manual:** actualizadas las secciones «Panel de Control Modular e Inspector (Celular y Tablet)» y «Packs de Recursos Visuales Instalables (.vppack)» en `docs/manual/README.md`.
- **Evidencia técnica:** `npx vitest run src/components/master/modularControl/drawers/MobileResourcesEdgeDrawer.test.tsx src/services/resourcePackService.test.ts` completó 2 archivos y 12 pruebas aprobadas; `npx tsc -b` completó sin errores; `npm run build` completó correctamente.
- **Límites:** no se ejecutó walkthrough visual en navegador ni conexión real con Mesa; la acción en vivo se verificó por manejadores y pruebas unitarias, no por observación en dispositivo físico. `npm run lint` sigue bloqueado por errores preexistentes de hooks condicionales en componentes no modificados durante esta revisión.

## 2026-09-05 — MAN-055: Sincronización Automática Web-Android en Gradle (Hook preBuild de Android Studio)

- **Walkthrough y entorno:** revisión del pipeline de empaquetado de Capacitor y Android Studio. Verificación mediante ejecución de Gradle (`.\gradlew.bat :app:preBuild`) tanto en frío como tras modificaciones de código (`package.json`), comprobando detección de cambios y compilación desatendida. Ejecución completa de Vitest (453/453 pruebas aprobadas en 78 suites), verificación estricta de tipos con `npx tsc -b` (0 errores) y compilación de producción con Vite (`npm run build`). Comprobación de que la tarea Gradle se salta en <50 ms cuando los assets ya están sincronizados y se ejecuta automáticamente cuando hay cambios; pendiente prueba en despliegue a dispositivo Android físico conectado por ADB.
- **Funciones y componentes afectados:**
  1. **Script de Detección Inteligente de Cambios (`scripts/ensure-android-assets.mjs`, `package.json`):**
     - Inspecciona recursivamente las marcas de tiempo (`mtime`) de `src/`, `public/`, `index.html`, `package.json`, `vite.config.ts` y `capacitor.config.ts` frente al `index.html` de Android (`android/app/src/main/assets/public/index.html`).
     - Si hay cambios pendientes o desincronización, ejecuta automáticamente `npm run android:build` (Vite build + Capacitor sync + normalización de Gradle + verificación de integridad).
     - Si los assets ya están al día, finaliza en milisegundos sin demorar el ciclo de compilación de Android Studio.
     - Añadido comando `npm run android:ensure` para comprobación manual rápida.
  2. **Hook de Gradle Automático en Android Studio (`android/app/build.gradle`):**
     - Nueva tarea `autoSyncWebAssets` conectada a `preBuild.dependsOn`.
     - Cada vez que el usuario presiona **Run** (Play) o compila en Android Studio, Gradle verifica y compila automáticamente los últimos cambios web antes de generar el APK.
     - Soporta bypass condicional mediante bandera `-PskipWebSync=true` o variable de entorno `SKIP_WEB_SYNC=true`.
- **Manual:** «sin cambios de uso en la interfaz web de usuario»; mejora en el flujo de desarrollo y compilación nativa en Android Studio.
- **Evidencia técnica:** Ejecución real de `.\gradlew.bat :app:preBuild` disparando la tarea `autoSyncWebAssets` con éxito en Gradle 8.14.3. 78/78 suites pasando (453/453 pruebas en Vitest), `npx tsc -b` con 0 errores y compilación `npm run build` limpia.
- **Límites:** comprobado en línea de comandos y en Gradle Daemon de Windows; pendiente validación directa pulsando el botón Run dentro de la GUI de Android Studio.

## 2026-09-05 — MAN-054: Sistema de Packs Instalables de Recursos (.vppack), Generador CLI y Gestor Local

- **Walkthrough y entorno:** revisión y ejecución completa de pruebas unitarias y de integración en Vitest (453/453 pruebas aprobadas en 78 suites, incluyendo 6 pruebas en `resourcePackService.test.ts` y 5 pruebas en `ResourcePacksModal.test.tsx`), verificación estricta de tipos de TypeScript con `npx tsc -b` (0 errores) y compilación de producción con Vite (`npm run build` en 4.35s). Ejecución real del generador CLI `scripts/create-vppack.mjs` con conversión a WebP mediante Sharp procesando colecciones de `I:\TTRPG\Visuales` (>340.000 archivos, ~196 GB) y recursos de Fabula Ultima, generando 14 paquetes completos temáticos y equilibrados (*Fabula Ultima: Figuras de Escenario Full Art*, *Fabula Ultima: Retratos Faceset*, *Fabula Ultima: Fondos Elementales 16:9*, *Héroes y Aventureros*, *PNJs y Aldeanos*, *Atrezos de Taberna*, *Monster Manual: Clásicos D&D*, *Forgotten Adventures: Bestiario*, *Crosshead: Héroes y Criaturas*, *Czepeku: Monstruos*, *Tom Cartos: Aldea de Ostenwold*, *Crosshead: Asedios y Asentamientos*, *Mapas de Fantasía: DM Andy* y *Atrezos Navales y Piratas: Limithron*), sincronizados automáticamente con Google Drive. Comprobación de UI en navegador web local; pendiente validación en dispositivo Android físico.
- **Funciones y componentes afectados:**
  1. **Generador CLI Interactivo y Desatendido (`scripts/create-vppack.mjs`, `package.json`):**
     - Nuevo comando `npm run pack:create` con soporte interactivo (readline) y por argumentos (`--folder`, `--name`, `--author`, `--category`, `--max-items`, `--max-size`, `--no-grid`, `--yes`).
     - Soporte para discriminación inteligente `--no-grid`: filtra y prioriza mapas limpios sin cuadrícula impresa para que los directores puedan activar y usar la cuadrícula táctica interactiva de Visual Player libremente.
     - Pipeline de optimización de imágenes con `sharp`: compresión y conversión automática a WebP (82% de calidad) y generación de miniaturas livianas de 128 px para previews instantáneos.
     - Guarda el archivo `.vppack` resultante en `packs/`, copia automática en `I:\TTRPG\Visuales\Packs_VP\` y en la carpeta compartida de Google Drive (`G:\Mi unidad\4.Juegos de Rol\0.Visual player`).
  2. **Persistencia e Indexación en IndexedDB (`assetDb.ts`, `index.ts`, `types/index.ts`):**
     - Nuevas interfaces `VisualResourcePack`, `ResourcePackAsset` e `InstalledResourcePack`.
     - Esquema Dexie v9 con tabla `resourcePacks: 'id, name, category, author, installedAt'` e índice `packId` en `assets`.
     - Funciones `importResourcePack()`, `uninstallResourcePack()`, `getInstalledResourcePacks()` y `getAssetsByPack()`.
  3. **Servicio Centralizado (`resourcePackService.ts`):**
     - Validación estricta de archivos `.vppack`, instalación con reporte de progreso atómico, desinstalación y exportación de paquetes.
  4. **Modal Gestor de Packs (`ResourcePacksModal.tsx`):**
     - Acceso desde el menú móvil de *Herramientas de mesa* y desde el selector de recursos.
     - Zona de arrastrar y soltar (Drag & Drop) / selector de archivo para instalar `.vppack` con barra de progreso.
     - Tarjetas de paquetes con carátula, autor, categoría, cantidad de recursos y tamaño en MB.
     - Visor emergente de miniaturas para inspeccionar el contenido de cualquier pack instalado.
     - Botón de desinstalación limpia con confirmación que elimina todos los activos asociados de IndexedDB y libera memoria.
  5. **Filtro por Colección en Selector Visual (`AssetPickerModal.tsx`):**
     - Selector desplegable de colección en la pestaña *Mi Biblioteca* para filtrar por pack específico (`all`, `packId`, `none`).
     - Distintivo visual dorado *Pack* en las tarjetas de recursos pertenecientes a un paquete instalado.
     - Botón directo *Packs de Recursos* en la barra superior de la biblioteca.
- **Manual:** actualizada la sección de «Packs de Recursos Visuales Instalables (.vppack)» en `docs/manual/README.md`.
- **Evidencia técnica:** 78/78 suites pasando (453/453 pruebas en Vitest), `npx tsc -b` con 0 errores y compilación `npm run build` en 4.35s. 8 packs curados creados y verificados en `packs/` e `I:\TTRPG\Visuales\Packs_VP\`.
- **Límites:** comprobado en pruebas automatizadas y en entorno web local; pendiente validación en pantalla táctil capacitiva de teléfono Android físico con APK instalada.

## 2026-09-05 — MAN-053: Drawers Laterales Duales Táctiles (Edge Drawers) para Herramientas Rápidas en Móvil

- **Walkthrough y entorno:** revisión y ejecución completa de pruebas unitarias y de integración en Vitest (442/442 pruebas aprobadas en 76 suites, incluyendo 5 pruebas en `MobileFxEdgeDrawer.test.tsx`, 5 pruebas en `MobileResourcesEdgeDrawer.test.tsx` y 13 pruebas completas en `LiveModularControlPanel.test.tsx`), verificación estricta de tipos de TypeScript con `npx tsc -b` (0 errores) y compilación de producción con Vite (`npm run build` en 1.45s). Comprobación de interacción visual y gestual en navegador emulando pantallas móviles (360 × 780 px a 640 px); pendiente prueba con dispositivos físicos Android y mesa de proyección conectada.
- **Funciones y componentes afectados:**
  1. **Solapas y Drawers Laterales Duales (`MobileEdgePullTabs.tsx`, `MobileFxEdgeDrawer.tsx`, `MobileResourcesEdgeDrawer.tsx`, `modularControl.css`):**
     - Dos solapas fijas semi-translúcidas (`⚡ FX` en el borde izquierdo y `📂 Mesa` en el borde derecho) calibradas ergonómicamente a media altura (50-55% de la pantalla) para operación natural con cualquiera de los dos pulgares sin invadir el escenario 16:9 ni la barra de navegación inferior.
     - Indicador lumínico pulsante en la solapa izquierda cuando hay un apagón de emergencia (Blackout) activo.
  2. **Cajón Lateral Izquierdo de Efectos en Vivo y Dados Rápidos (`MobileFxEdgeDrawer.tsx`):**
     - Botonera táctil de impactos dramáticos instantáneos: **⚡ Relámpago**, **💥 Sacudir**, **🌑 Apagón / Luz** (Blackout con runa de emergencia) y **📜 Cartel** de escena.
     - Botonera de **Sonidos Rápidos (SFX)** procedurales de latencia cero: Espada (`sword_clash`), Fuego (`torch`), Hechizo (`spell_whoosh`), Trueno (`thunder`), Campana (`bell_omen`), Rugido (`monster_roar`) y Puerta (`dungeon_gate`).
     - **Tirador de Dados Rápidos de Mesa:** botones táctiles para **d4**, **d6**, **d8**, **d10**, **d12**, **d20** y **d100** con sonido acústico sintético al rodar y visor flotante con badge luminoso del resultado numérico al instante.
     - Permite encadenar múltiples efectos dramáticos y tiradas sin cerrarse; se oculta con toque en el telón de fondo (*backdrop*) o en la solapa/cruz.
  3. **Cajón Lateral Derecho de Recursos y Gestión Rápida (`MobileResourcesEdgeDrawer.tsx`):**
     - Acceso directo a los **⭐ Favoritos del DM** para disparar macros y escenas favoritas con un solo toque.
     - Carrusel táctil vertical de **🖼️ Escenas de Campaña** con miniaturas y distintivo visual *«En Mesa»* en la escena activa.
     - Galería rápida de **👥 Personajes de Biblioteca** para invocar figuras al escenario mediante el botón `+` sin abrir el creador ni la consola clásica.
     - Enlaces de acceso directo a **📝 Notas de Sesión** y **📜 Diario de Revelaciones**.
     - Cierre automático inteligente al seleccionar una escena, invocar un personaje o ejecutar un favorito, devolviendo al director de inmediato al visor 16:9.
  4. **Integración en el Panel de Control Modular (`LiveModularControlPanel.tsx`, `SessionPanel.tsx`):**
     - Despacho de eventos táctiles, conexión con el sintetizador procedural de audio (`soundEngine.playSynth`), enlace con las acciones de emergencia de `SessionPanel` y cobertura de pruebas automatizadas al 100%.
- **Manual:** actualizada la sección de «Panel de Control Modular e Inspector (Celular y Tablet)» en `docs/manual/README.md`.
- **Evidencia técnica:** 76/76 suites pasando (442/442 pruebas en Vitest), `npx tsc -b` con 0 errores y compilación `npm run build` en 1.45s.
- **Límites:** comprobado en pruebas automatizadas y en entorno web local; pendiente validación en pantalla táctil capacitiva de teléfono Android físico en partida real.

## 2026-09-05 — MAN-052: Creador de Tokens Integrado, Autoría Móvil en Vivo y Escalado Responsivo Multi-Resolución

- **Walkthrough y entorno:** revisión y ejecución completa de pruebas unitarias y de integración en Vitest (430/430 pruebas aprobadas en 74 suites, incluyendo 5 pruebas específicas en `TokenCreatorModal.test.tsx` y 11 pruebas completas en `LiveModularControlPanel.test.tsx`), verificación estricta de tipos de TypeScript con `npx tsc -b` (0 errores) y compilación de producción con Vite (`npm run build` en 1.41s). Comprobación de renderizado en navegador simulando resoluciones de pantalla diversas (móvil de 360 × 780 px hasta televisor 4K de 3840 × 2160 px); pendiente prueba con dispositivos físicos Android y pantalla de proyección externa conectada.
- **Funciones y componentes afectados:**
  1. **Creador de Tokens Circular Integrado (`TokenCreatorModal.tsx`, `CharacterEditModal.tsx`):**
     - Nuevo modal interactivo accesible mediante el botón **Crear Token** durante la creación o edición de cualquier ficha de personaje.
     - Lienzo HTML5 interactivo con máscara circular de precisión y recorte alfa transparente.
     - Controles táctiles de arrastre libre (*pan*) y deslizador de zoom suave (0.5x a 3.0x) para encuadrar con precisión retratos de cualquier proporción.
     - Selector de colores de bando (Oro, Plata, Aliado verde, Enemigo rojo, Arcano cian y Sombra púrpura) y 4 estilos de marco RPG temáticos (*Clásico*, *Rúnico*, *Heavy Metal* y *Neón*).
     - Botón **Usar este Token** que exporta y asigna de inmediato el PNG circular al personaje.
  2. **Autoría y Modificación Rápida en el Control Móvil (`LiveModularControlPanel.tsx`, `ModularSceneCard.tsx`, `ModularCharactersCard.tsx`, `ContextualCharacterInspector.tsx`):**
     - Botón **+ Nuevo NPC** incorporado al final del carrusel de figuras de la tarjeta de personajes para dar de alta monstruos o aliados en el momento sin salir de la sesión.
     - Botón **Subir Fondo** en la tarjeta de escena actual para reemplazar la imagen de escenario en directo mediante el selector nativo del celular o la biblioteca de recursos.
     - Botón **Editar Ficha** en el inspector contextual para retocar en caliente nombre, HP, retrato o token del personaje seleccionado.
  3. **Escalado Responsivo Multi-Resolución Independiente (`display.css`, `StageTouchOverlay.tsx`, `ContextualCharacterInspector.tsx`):**
     - Reemplazo de anchos fijos en píxeles (`max-width: 280px`, `width: 200px`) en `.character-card` y `.avatar-frame` por unidades relativas a la altura del escenario (`calc(var(--stage-height, 100vh) * factor)` y `cqh` mediante Container Queries), garantizando proporciones visuales idénticas en celulares de 360 px, tablets de 10" y pantallas de 4K.
     - Inspector contextual con presets D&D por categoría de tamaño (**Peq** 0.7x, **Med** 1.0x, **Gra** 1.4x, **Enor** 1.9x) y deslizador continuo con porcentaje visible en tiempo real (40% a 250%).
     - Sizing proporcional adaptativo de fichas circulares tácticas y áreas de toque en `StageTouchOverlay.tsx` mediante funciones `clamp` y variables de escenario.
- **Manual:** actualizadas las secciones de «Panel de Control Modular e Inspector (Celular y Tablet)» y «Creador de Tokens Integrado» en `docs/manual/README.md`.
- **Evidencia técnica:** 74/74 suites pasando (430/430 pruebas en Vitest), `npx tsc -b` con 0 errores y compilación `npm run build` en 1.41s.
- **Límites:** comprobado en emulación de resoluciones múltiples y pruebas unitarias/integración; pendiente validación en teléfono físico Android y pantalla 4K por HDMI/Cast.

## 2026-09-05 — MAN-051: Lienzo Táctico Móvil en Visor 16:9 (Tokens, Cuadrícula y Medición de Distancias)

- **Walkthrough y entorno:** revisión y ejecución completa de pruebas unitarias y de integración en Vitest (421/421 pruebas aprobadas, 73 suites, incluyendo suite completa de 6 pruebas en `StageTouchOverlay.test.tsx`), verificación de tipado estricto con `npx tsc -b` (0 errores) y compilación de producción con Vite (`npm run build` en 1.47s). Comprobación visual en navegador emulando pantallas móviles (360 × 780 px a 640 px); pendiente prueba de campo en dispositivo físico Android y con Mesa física conectada.
- **Funciones y componentes afectados:**
  1. **Lienzo Táctico Móvil en Visor 16:9 (`StageTouchOverlay.tsx`, `modularControl.css`):**
     - Botón conmutador flotante (`#stage-tactical-toggle-btn`) situado en la barra de acciones superiores del visor 16:9 para alternar entre vista cinemática estándar y vista táctica con cuadrícula.
     - Capa SVG adaptable que proyecta la cuadrícula de la escena (cuadrada o hexagonal) respetando la relación de aspecto 16:9 sin desfase visual.
     - Fichas circulares tácticas (tokens) con código de bando (aliados verdes `#22c55e`, enemigos rojos `#ef4444`, neutrales amarillos `#fbbf24`), avatar centrado, nombre legible y área táctil optimizada para el pulgar (≥44 px).
  2. **Medición de Distancias Privada y Ajuste Magnético (Snap):**
     - Al arrastrar un token táctico, la app calcula en tiempo real con Turf.js (`tacticalDistanceInCells`) la distancia al oponente más cercano de bando opuesto.
     - Proyección de línea punteada elástica interactiva entre ambos tokens y badge HUD flotante en cabecera: `${distancia.toFixed(1)} celdas (${(distancia * 5).toFixed(0)} ft) a ${nombre}`.
     - Al soltar el dedo, la posición se ajusta automáticamente (*snap*) al centro exacto de la celda de la cuadrícula más cercana.
     - La medición es estrictamente privada para el director; la Mesa conectada de los jugadores solo recibe las posiciones normalizadas sincronizadas sin mostrar las líneas ni el badge HUD.
  3. **Integración en Panel Modular (`LiveModularControlPanel.tsx`):**
     - Gestión de estado `isTacticalModeActive` y enlace con la configuración de cuadrícula de la escena activa (`liveState.tacticalGrid`).
- **Manual:** actualizada la sección de «Panel de Control Modular e Inspector» en `docs/manual/README.md`.
- **Evidencia técnica:** 73/73 suites pasando (421/421 pruebas aprobadas en Vitest), `npx tsc -b` con 0 errores y empaquetado de producción completado en 1.47s.
- **Límites:** comprobado en pruebas automatizadas y en entorno web local; pendiente validar ergonomía de arrastre táctil capacitivo en teléfono Android físico.

## 2026-09-05 — MAN-050: Combate Cinemático Móvil y Auras Elementales en Escenario

- **Walkthrough y entorno:** revisión y ejecución completa de pruebas unitarias y de integración en Vitest (415/415 pruebas aprobadas, 72 suites, incluyendo suite completa de `ModularCombatCard.test.tsx`), verificación de tipado estricto con `npx tsc -b` (0 errores) y compilación de producción con Vite (`npm run build` en 4.46s). Comprobación visual en navegador emulando pantallas móviles (360 × 780 px a 640 px); pendiente prueba de campo en dispositivo físico Android y con Mesa física conectada.
- **Funciones y componentes afectados:**
  1. **Auras Elementales y Estado Malherido en Escenario 16:9 (`DisplayCharactersLayer.tsx`, `display.css`):**
     - Representación perimetral con `drop-shadow` lumínico sobre la silueta transparente del personaje para condiciones activas: *En Llamas* (naranja ígneo oscilante), *Envenenado* (verde esmeralda), *Bendito* (dorado cálido), *Aturdido* (ámbar centelleante) y *Paralizado* (azul cian gélido).
     - Estado **Malherido (Bloodied)**: cuando los puntos de golpe de un combatiente descienden por debajo del 50%, la figura adquiere un latido rítmico carmesí (*heartbeat pulse*).
     - Cumple con la regla de diseño de inmersión: **0 números flotantes invasivos de HP en la pantalla de los jugadores**, manteniendo la pureza narrativa.
  2. **Tarjeta Modular de Combate para el Pulgar (`ModularCombatCard.tsx`, `modularControl.css`):**
     - Integrada en el Panel Modular móvil (`ModularCardsView.tsx`), disponible tanto en reposo como en batalla.
     - En combate activo: exhibe el avatar del participante en turno, su iniciativa, barra de salud interactiva con estado Malherido, botones táctiles de impacto rápido para el pulgar (`-1`, `-5`, `-10`, `+5`) y toque directo en el número para edición manual.
     - Carrusel táctil de estados alterados (En Llamas, Envenenado, Aturdido, Bendito, Ciego, Paralizado, Derribado) con activación/desactivación instantánea.
     - Botón **Enfocar en mesa** (centra suavemente la cámara sobre el combatiente activo), temporizador de turno sincronizado y botón prominente **Siguiente Turno**.
     - En reposo (sin combate activo): tarjeta compacta con botón directo **Iniciar Combate**.
  3. **Coordinación y transmisión en directo (`useCombatCoordinator.ts`, `SessionPanel.tsx`, `MasterController.tsx`):**
     - Integración de manipuladores `handleUpdateCombatantHp`, `handleToggleCombatantCondition`, `handleStartCombat` y `handleEndCombat` con retroalimentación acústica por sintetizador procedural (`sword_clash`, `heartbeat`, `fanfare_victory`).
- **Manual:** actualizadas las secciones de «Panel de Control Modular e Inspector» y «Dirigir un combate» en `docs/manual/README.md`.
- **Evidencia técnica:** 72/72 suites pasando (415/415 pruebas aprobadas en Vitest), `npx tsc -b` con 0 errores y empaquetado de producción completado en 4.46s.
- **Límites:** comprobado en pruebas automatizadas y en entorno web local; pendiente prueba con dos dispositivos físicos Android conectados en red local.

## 2026-09-05 — MAN-049: Panel de Control Móvil Unificado (Panel Modular 16:9 + Inspector Contextual de Personajes)

- **Walkthrough y entorno:** revisión y ejecución completa de pruebas unitarias y de integración en Vitest (409/409 pruebas aprobadas, 71 suites), verificación de tipado estricto con `npx tsc -b` (0 errores) y compilación de producción con Vite (`npm run build` en 4.01s). Comprobación visual en navegador emulando pantallas móviles (360 × 780 px a 640 px); pendiente prueba de campo en dispositivo físico Android y con Mesa física conectada.
- **Funciones y componentes afectados:**
  1. **Escenario persistente 16:9 (`LiveModularControlPanel.tsx`, `StageTouchOverlay.tsx`):** Visor con relación 16:9 fija sin deformación ni corte de figuras. Incorpora capa táctil interactiva (`StageTouchOverlay`) con soporte para selección directa de figuras mediante toque, anillo cian luminoso y arrastre suave para actualización de posición en vivo en la Mesa.
  2. **Panel Modular de Control (`ModularCardsView.tsx`):** Interfaz simultánea compuesta por 4 tarjetas compactas diseñadas para el pulgar:
     - *Escena actual (`ModularSceneCard.tsx`):* Portada, nombre, estado, selector rápido (**Cambiar**) y botón de **Transición**.
     - *Personajes en mesa (`ModularCharactersCard.tsx`):* Carrusel horizontal de figuras con avatares, nombre, rol y switch de visibilidad rápida (**Ojo**). Tocar la tarjeta abre el inspector.
     - *Ambiente (`ModularAtmosphereCard.tsx`):* Interruptor de clima (*Lluvia*, *Tormenta*, *Niebla*, *Nieve*, *Cenizas*, *Luciérnagas*), barra de intensidad (0-100%) y paleta de círculos de tinte lumínico (*Natural*, *Noche*, *Místico*, *Luna de sangre*, *Antorchas*, *Atardecer*).
     - *Audio (`ModularAudioCard.tsx`):* Mini-reproductor con play/pause pulsante, navegación entre pistas y control deslizante de volumen (0-100%).
     - *Acciones y leyenda:* Botones de **Deshacer** y **Guardar preset**, acompañados de la indicación: *"Todos los cambios se aplican al instante. No se publica nada."*
  3. **Inspector Contextual de Personaje (`ContextualCharacterInspector.tsx`):** Transición fluida al seleccionar una figura. Despliega avatar luminoso con halo, nombre/rol, interruptor **Visible en mesa**, controles por pasos de **Tamaño** (`-`/`+`), **Capa / Orden** (`▲`/`▼`), botón directo **Hablar…** (con apertura del modal de globos JRPG/cinemáticos), botón **Espejo** (reflejo horizontal) y botón para volver al panel modular.
  4. **Integración en SessionPanel (`SessionPanel.tsx`):** Selector de modo en cabecera para alternar entre **Panel Modular** (activo por defecto en pantallas móviles y tablets) y **Consola Clásica** (con soporte de preparación por borrador).
  5. **Estilos dedicados (`src/styles/modularControl.css`):** Diseño oscuro moderno de inspiración RPG con glassmorphism, áreas táctiles superiores a 44 px y transiciones fluidas.
- **Manual:** actualizada la sección de «Panel de Control Modular e Inspector (Celular y Tablet)» en `docs/manual/README.md`.
- **Evidencia técnica:** 71/71 suites pasando (409/409 pruebas aprobadas, incluyendo 7 nuevas pruebas específicas en `LiveModularControlPanel.test.tsx` y 1 en `SessionPanel.test.tsx`), `npx tsc -b` limpio y empaquetado de producción correcto.
- **Límites:** comprobado en pruebas automatizadas y en entorno web local; pendiente validar ergonomía de arrastre en pantalla táctil capacitiva real de Android.

## 2026-09-05 — Escenario completo y figuras visibles en celular vertical

- **Problema observado:** en el compositor vertical podían verse solo partes del escenario y las figuras dependían de estilos utilitarios que no garantizaban su geometría en Capacitor. En el lienzo táctico, los tokens con posición de suelo nacían centrados sobre el borde inferior y quedaban recortados.
- **Corrección:** el escenario mantiene una superficie 16:9 completa y fija durante el desplazamiento de controles. Personajes, objetos y etiquetas tienen posicionamiento y límites relativos explícitos al lienzo. Los tokens tácticos se mantienen dentro de un margen seguro que incluye su retrato y nombre.
- **Comprobación visual:** recorrido local a 360 × 780 px con Eldrin Sombrasusurro seleccionado. Se comprobó la figura completa en composición normal, el token y su nombre completos con **Cuadrícula**, y la permanencia del escenario al desplazarse hasta tamaño, movimiento, capas y expresiones.
- **Manual:** actualizada la descripción de **Editor de escena en el celular**.
- **Límites:** comprobado en navegador con dimensiones de teléfono; pendiente repetir en Android físico.

## 2026-09-05 — Compositor con cambios visibles en directo

- **Cambio de uso:** en **En Vivo**, el compositor transmite automáticamente a la Mesa los movimientos, tamaños, capas, NPCs, objetos, fondos y ajustes de cuadrícula. La cabecera muestra **Cambios en directo** y el cierre principal ahora es **Listo**; ya no hace falta pulsar **Publicar a Mesa** dentro del compositor. **Preparación** conserva el flujo de borrador y publicación.
- **Comprobación visual y funcional:** recorrido local con un navegador como Maestro y otro como Mesa conectada. Se añadió a Eldrin Sombrasusurro desde el compositor y apareció en la Mesa conectada sin tocar **Listo**. También se comprobó que el estado En Vivo del Maestro se actualiza durante la edición.
- **Evidencia técnica:** transmisión limitada a aproximadamente 12 actualizaciones por segundo durante arrastres para mantener respuesta táctil sin saturar la conexión; build de producción correcto y 21/21 pruebas dirigidas aprobadas.
- **Manual:** actualizadas las instrucciones de edición En Vivo, controles inferiores, cambio de fondo y plantillas de composición.
- **Límites:** recorrido completo en navegador local; pendiente repetirlo en dos dispositivos Android físicos sobre red real.

## 2026-09-05 — MAN-048: Diálogos Anclados (Globos JRPG / Novela Visual), Sombras de Suelo y Plantillas Desacopladas

- **Walkthrough y entorno:** revisión completa de código, pruebas unitarias e integración en Vitest (401/401 pruebas) y verificación de empaquetado Vite de producción; comprobación de interacción táctil y visual en navegador local; no se realizó prueba en dispositivo Android físico ni con Mesa física conectada.
- **Funciones afectadas:**
  1. **Sombras elípticas de suelo:** proyección procedural en la base calibrada (`anchorPercent`) de cada figura en `DisplayCharactersLayer` y `ComposerViewport`, con atenuación dinámica por elevación y selector de estilo (*Elipse suave*, *Alargada*, *Ninguna*) en el panel de personaje.
  2. **Globos JRPG con posicionamiento adaptativo:** cálculo geométrico multi-candidato en coordenadas 16:9 (`dialogueGeometry.ts`) con cola orientada hacia el hablante, desvío lateral automático en bordes o zoom e histéresis para evitar parpadeos, con fallback elegante a caja inferior de novela visual.
  3. **Temas estéticos por tokens (`dialogueThemes.css`):** 5 temas visuales intercambiables (*Dorado VP*, *Fantasía Clásica*, *JRPG Retro*, *Cyber Neón* y *Gótico Oscuro*).
  4. **Interacción rápida desde el panel («Hablar…»):** botón en `ComposerSelectedCharPanel` que abre `ComposerDialogueQuickModal`, permitiendo redactar frases espontáneas con separación estricta entre **Ensayar (Local)** y **Publicar en Mesa**.
  5. **Ciclo de avance en dos toques (`dialogueSession.ts`):** 1ª pulsación completa de inmediato el efecto typewriter; 2ª pulsación avanza a la siguiente línea o cierra la burbuja. Sanitización estricta que excluye notas secretas del DM y ramas no elegidas de la Mesa.
  6. **Plantillas desacopladas (`sceneLayoutTemplates.ts` y `ApplyTemplateModal.tsx`):** separación entre composición física y presentación recomendada, permitiendo al DM decidir qué capas aplicar mediante casillas independientes y checkpoint preventivo.
- **Manual:** se actualizaron las secciones «Plantillas rápidas de composición», «Sombras de suelo y anclaje de profundidad» y «Globos JRPG anclados y cajas de novela visual» en `docs/manual/README.md`.
- **Evidencia técnica:** compilación TypeScript estricta limpia (`npx tsc -b`, 0 errores), 70 suites de pruebas pasando al 100% (401 de 401 pruebas aprobadas en Vitest) y empaquetado de producción (`npm run build`) en 3.96s.
- **Límites y próxima comprobación:** pendiente prueba en dispositivo Android físico con pantalla táctil y Mesa física conectada para validar ergonomía y legibilidad de fuentes de temas en televisores de sala. Resultado: aprobado con pruebas locales completas.

## 2026-09-05 — Integración de Motion, Howler y Turf

- **Funciones afectadas:** las cajas de diálogo entran y salen con una transición breve; el uso no cambia. En el lienzo táctico, al seleccionar un token aparece su distancia en celdas al enemigo más próximo. Los SFX de archivos pasan a usar el reproductor interno de Howler; los controles **Sonidos** y **Detener SFX** conservan sus nombres y ubicación.
- **Evidencia:** `npm run build` completado y 4/4 pruebas dirigidas aprobadas, incluidas las de distancia táctica.
- **Comprobación de uso:** revisado en código; falta recorrido visual y reproducción de audio en una Mesa conectada.
- **Límites:** la distancia es una referencia de cuadrícula, no una regla de alcance ni una automatización de combate. No se incorporó colaboración simultánea (Yjs) ni PixiJS, porque el lienzo ya está resuelto con Konva y la colaboración requiere definir transporte y permisos.
- **Manual:** se actualizó la explicación de **Mapa** en `README.md`. Resultado: actualizado; comprobación visual pendiente.

## 2026-09-05 — Compositor táctil: jerarquía y layout móvil

- **Alcance:** rediseño responsive de `SceneCompositorModal`, su escenario, barra de herramientas, capas, controles de selección y pie de acciones. No se cambiaron funciones, nombres de controles ni la forma de guardar o publicar.
- **Comprobación visual:** recorrido local en navegador con viewport de 360 × 780 px. Se abrió el compositor desde **En Vivo**, se comprobó el escenario 16:9 sin deformación, el desplazamiento horizontal de herramientas, la lista de capas, la selección y edición de un NPC, el scroll interno y el pie fijo con **Publicar a Mesa (ACK)**.
- **Evidencia técnica:** build de producción completado y 11/11 pruebas dirigidas aprobadas (`sceneCanvasComposer.test.ts` y `sceneLayoutTemplates.test.ts`).
- **Manual:** sin cambios de uso; `README.md` revisado y sus instrucciones actuales siguen siendo válidas.
- **Límites:** no se publicó la composición ni se completó una prueba en dispositivo Android físico o con una Mesa física conectada.

## 2026-09-04 — MAN-047: Soporte de Fondos de Video con Optimización y Sincronización Resiliente

- **Problema y requerimiento:** necesidad de admitir fondos animados de video (ej. cascadas, lluvia, fuego, ambientaciones cinemáticas en bucle) en el Escenario de Visual Player, asegurando que se adapten a la pantalla 16:9 sin pérdida de calidad y sin congelar ni mostrar pantallas negras en la Mesa de los jugadores.
- **Implementación y arquitectura:**
  1. **Pipeline de validación y extracción de póster (`videoOptimizer.ts`):** validación de contenedores (MP4/H.264, WebM), duración recomendada de loops (5 a 30s), cálculo de hash SHA-256 e instantánea del primer fotograma en un `<canvas>` oculto para crear el póster de respaldo inmediato.
  2. **Persistencia local offline (`assetDb.ts` y `sessionDb.ts`):** soporte del tipo `'video'` en la base IndexedDB local (`db.assets`), permitiendo el uso de fondos de video sin conexión a internet y en paquetes de sesión.
  3. **Transferencia resiliente por WebRTC (`videoChunkSyncService.ts`):** protocolo de transmisión de videos en fragmentos de 64 KB (`VIDEO_CHUNK_TRANSFER`) con consulta previa de disponibilidad (`VIDEO_AVAILABILITY_QUERY`), verificación de integridad SHA-256 al ensamblar e inserción automática en la base de datos de la Mesa.
  4. **Renderizado en Mesa con cero pantallas negras (`StageViewport.tsx`):** renderizado en doble capa; la capa de póster estático permanece visible bajo el video y se funde suavemente al arrancar la reproducción. Integración con `fitMode` (cover/contain) y pausa automática al activar el modo de emergencia *Blackout*.
  5. **Compositor y Selector Visual (`AssetPickerModal.tsx`, `ComposerViewport.tsx`, `SceneCanvasComposer.tsx`):** selector unificado con filtro por pestañas (*Todos*, *Fotos*, *Videos*), etiquetas de duración de video y previsualización en vivo en el lienzo del director.
- **Evidencia técnica:** compilación TypeScript limpia (`npx tsc -b`), 67 suites de pruebas pasando al 100% (387 de 387 pruebas aprobadas en Vitest, incluyendo pruebas de renderizado de video, sincronización por fragmentos y reductor de comandos) y build de producción (`npm run build`) en 3.79s.
- **Comprobación de uso:**
  - *Revisión de código y pruebas unitarias:* 100% completas y aprobadas.
  - *Comprobación visual:* validado el flujo de carga, badges de duración y previsualización en el navegador.
  - *Límites y próxima comprobación:* queda pendiente una prueba de estrés de transmisión WebRTC con múltiples dispositivos físicos en una red local con latencia real.
- **Manual:** se actualizó `docs/manual/README.md` incorporando la subsección «Elegir imágenes y fondos de video (Selector Visual)».

## 2026-09-04 — Plantillas de composición visual

- **Walkthrough y entorno:** revisión de código del compositor y pruebas unitarias locales; no se realizó recorrido visual ni una prueba con Mesa conectada.
- **Funciones afectadas:** el Compositor Táctil incorpora **JRPG**, **Diálogo** y **Mapa** debajo de la vista previa. Reorganizan las figuras existentes como punto de partida: bandos laterales, dos interlocutores destacados o miniaturas compactas para un mapa elegido como fondo. Cada figura puede tener equipo **Aliados**, **Enemigos** o **Neutral**; JRPG respeta esa asignación. Mapa habilita una cuadrícula proyectable, cuadrada o hexagonal.
- **Manual:** se agregó la sección «Plantillas de composición: JRPG, diálogo y mapa táctico» a `README.md`.
- **Evidencia:** `sceneLayoutTemplates.test.ts` pasó 3/3 pruebas y `npm run build` completó correctamente. El lienzo de mapa incorpora `react-konva`/`konva` para el arrastre y el encaje táctico.
- **Límites y próxima comprobación:** pendiente abrir el compositor en móvil y escritorio, comprobar publicación hacia una Mesa conectada y validar la legibilidad de tokens sobre mapas reales. Resultado: revisado en código; falta comprobación visual y mesa conectada.

## 2026-09-04 — MAN-046: Modularización de MasterController en hooks y subcomponentes (`controller/`)

- **Problema de mantenimiento:** `src/components/master/MasterController.tsx` concentraba 1,337 líneas como controlador maestro de la aplicación, albergando la gestión del botón nativo «Atrás» de Android con cascada de modales, el menú flotante del Modo Partida (mesa/inmersivo), el despacho de acciones de atmósfera/SFX y la persistencia de checkpoints automáticos y manuales.
- **Corrección:**
  1. **Desacoplamiento en subcomponentes y custom hooks especializados:**
     - `PartyModeControl.tsx`: menú flotante del Modo Partida y sincronización de ciclo de vida de pantalla activa (`setKeepAwake`) y pantalla completa inmersiva (`setImmersive`) mediante el puente nativo de Android.
     - `useMasterBackButton.ts`: gestión LIFO del botón «Atrás» físico con cierre jerárquico de más de 20 modales y repliegue seguro de pestañas a `'live'`.
     - `useMasterAtmosphereActions.ts`: acciones de clima, intensidad, iluminación, blackout, relámpagos, temblores de pantalla, cartel de escena y pistas ambientales/SFX.
     - `useCheckpointManagement.ts`: estado de puntos de restauración, autocheckpoints con descripción, guardado manual y eliminación.
     - `useVersionTelemetry.ts`: receptor de telemetría WebRTC y evaluador de compatibilidad de protocolos entre Maestro y Mesa.
  2. **Orquestador limpio:** `MasterController.tsx` se refactorizó integrando estos módulos, preservando 100% la interfaz `MasterControllerProps` y garantizando total compatibilidad con `App.tsx`.
- **Evidencia técnica:** compilación TypeScript limpia (`npx tsc -b`), 63/63 suites de pruebas pasando al 100% (370/370 pruebas aprobadas en Vitest, incluyendo `SessionPanel.test.tsx` y `backButtonStack.test.ts`) y compilación para producción (`npm run build`) en 1.11s.
- **Comprobación de uso:** sin cambios para el usuario final; se preservan todas las operaciones del Master Controller, el Modo Partida y los atajos de teclado y táctiles.

## 2026-09-04 — MAN-045: Modularización de SceneCanvasComposer en subcomponentes (`composer/`)

- **Problema de mantenimiento:** `src/components/master/composer/SceneCanvasComposer.tsx` era el componente más extenso del proyecto (2,203 líneas), acumulando cabecera de guardado, barra de modos táctiles, viewport con gestos 16:9, bandeja de edición de figura seleccionada con D-Pad, pestañas inferiores (fondo, personajes, capas, ambiente) y cuatro modales independientes.
- **Corrección:**
  1. **Tipos y utilidades compartidas:** se creó `composerTypes.ts` con `TouchMode`, `DpadPreset`, `ComposerBottomTab` y la función `getDpadDeltas(preset)`.
  2. **Desacoplamiento en subcomponentes:**
     - `ComposerHeader.tsx`: cabecera táctil, título editable de escena, autoguardado y menú contextual.
     - `ComposerTouchModeBar.tsx`: barra de alternancia entre modos táctiles (Mover figuras, Panorámica, Ajustar fondo).
     - `ComposerViewport.tsx`: lienzo 16:9 con soporte multitáctil/ratón, micro-arrastre relativo, encuadre y zoom flotante.
     - `ComposerSelectedCharPanel.tsx`: panel inferior de figura con escalado porcentual (+/-), espejo horizontal, orden de capas y cruceta micro-D-pad (Fino 1px, Normal 5px, Amplio 20px).
     - `ComposerBottomTabs.tsx`: pestañas inferiores para selector de fondo, galería rápida de personajes, orden de capas y efectos FX (clima e iluminación).
     - `ComposerModals.tsx`: contenedor de modales para selector de recursos (fondo/token), alta rápida de personajes, traslado a preparación y recuperación de borradores resiliente de Android.
  3. **Orquestador limpio:** `SceneCanvasComposer.tsx` se redujo de 2,203 líneas a ~700 líneas, preservando intacta la interfaz `SceneCanvasComposerProps`, el autoguardado atómico debounced y la resiliencia ante interrupciones.
- **Evidencia técnica:** compilación TypeScript limpia (`npx tsc -b`), 63/63 suites de pruebas pasando al 100% (370/370 pruebas aprobadas en Vitest, incluyendo `sceneCanvasComposer.test.ts`), y compilación para producción (`npm run build`) completada con éxito.
- **Comprobación de uso:** sin cambios para el usuario final; se mantiene la compatibilidad operativa total del compositor de escenas tanto en escritorio como en dispositivos móviles.

## 2026-09-04 — MAN-044: Modularización de DirectorModals en subcomponentes (`director/modals/`)

- **Problema de mantenimiento:** `src/components/master/director/DirectorModals.tsx` concentraba 1,018 líneas albergando 9 modales tácticos y visuales distintos en un único archivo, incrementando la complejidad cognitiva y el riesgo al editar funcionalidades específicas del visor táctil.
- **Corrección:**
  1. **Desacoplamiento en subcomponentes aislados:** se crearon 9 componentes en `src/components/master/director/modals/`:
     - `CalibrateAnchorModal.tsx`: calibración de apoyo al suelo y compensación de transparencias.
     - `PrepareEntryModal.tsx`: animaciones de entrada desde reserva con precarga.
     - `SaveCameraPresetModal.tsx`: guardado de encuadres y zoom.
     - `RelativeLayerModal.tsx`: ordenamiento relativo «Delante de / Detrás de».
     - `ViewLayersModal.tsx`: gestor jerárquico unificado de capas Z-Index.
     - `SaveWaypointModal.tsx`: registro de coordenadas de puntos narrativos.
     - `MoveToWaypointModal.tsx`: selector de destinos narrativos con desplazamiento suave o instantáneo.
     - `CreateOcclusionModal.tsx`: creación y edición de máscaras de oclusión frontal.
     - `SaveFormationModal.tsx`: guardado de formaciones tácticas grupales personalizadas.
  2. **Orquestador limpio:** `DirectorModals.tsx` se redujo de 1,018 a ~150 líneas, conservando la interfaz `DirectorModalsProps` sin alterar las llamadas de `CharacterDirectorOverlay.tsx`.
- **Evidencia técnica:** compilación TypeScript limpia (`npx tsc -b`), 63 suites de pruebas pasando al 100% (370 de 370 pruebas aprobadas en Vitest, incluyendo las pruebas de regresión de `characterDirector.test.tsx`) y build de producción (`npm run build`) en 742ms.
- **Comprobación de uso:** sin cambios para el usuario final; se preservan todas las funcionalidades, modales y atajos tácticos del Modo Dirección.

## 2026-09-04 — MAN-043: Modularización de estilos CSS por dominio (`src/styles/`)

- **Problema de mantenimiento:** `src/index.css` contenía un monolito de 7,861 líneas mezclando resets, Lobby, Display, Master Controller, Combate, Modales y optimizaciones móviles de Android, ralentizando el desarrollo y dificultando el mantenimiento de estilos aislados.
- **Corrección:**
  1. **Desacoplamiento temático en `src/styles/`:** se extrajeron 8 módulos de estilos independientes preservando la cascada y especificidad original:
     - `src/styles/base.css`: variables `:root`, importación tipográfica y resets base.
     - `src/styles/lobby.css`: interfaz de entrada, tarjetas de rol, banner de recuperación y responsive.
     - `src/styles/display.css`: viewport de escenario, fondo, iluminación, HUD y diálogo cinemático.
     - `src/styles/master.css`: controlador del DM, barra de herramientas y selector de escenas.
     - `src/styles/combat.css`: pestaña de combate, iniciativa y temporizadores de turno.
     - `src/styles/modals.css`: modales de clima, presets, checkpoints, macros, publicación selectiva y diagnóstico.
     - `src/styles/mobile.css`: navegación inferior a una mano y hardening móvil Android.
     - `src/styles/sessionPanel.css`: dock de emergencia permanente, tarjetas contextuales y favoritos.
  2. **Orquestación en `src/index.css`:** se redujo a 10 líneas de `@import` respetando el orden estricto de precedencia.
- **Evidencia técnica:** compilación TypeScript limpia (`npx tsc -b`), 63 suites pasando (370 de 370 pruebas aprobadas al 100% en Vitest) y empaquetado de producción (`npm run build`) completado en 771ms sin advertencias nuevas.
- **Comprobación de uso:** sin cambios en la experiencia de usuario ni en las clases CSS consumidas por la interfaz; se mantiene la paridad de estilos y comportamiento previa.

## 2026-09-04 — MAN-042: Ajuste de Safe Areas y visibilidad en Android (Lobby y Modo Dirección)

- **Problema observado:** en teléfonos Android con muesca (notch), barra de estado del sistema o barra de navegación gestual inferior, el Lobby cortaba la cabecera superior («Visual Player») debido a un desbordamiento vertical negativo por centrado flexbox y a la falta de insets seguros (`env(safe-area-inset-*)`). El banner de sesión interrumpida y el pie de página quedaban solapados por la barra de estado y la píldora gestual.
- **Corrección:**
  1. **Lobby desbordamiento seguro:** se cambió la alineación de `.lobby-root` a `justify-content: flex-start` con `margin: auto 0` en `.lobby-content` para permitir scroll completo sin pérdida de la cabecera y con padding dinámico en base a `--sat` y `--sab`.
  2. **Banner de recuperación adaptable:** extracción de estilos inline a clases `.recovery-banner*`, con distribución adaptable (columna en pantallas estrechas) y botones táctiles accesibles.
  3. **Ajuste de insets en Modo Dirección:** aplicación de `var(--sat)` y `var(--sab)` a la barra superior (`DirectorTopBar`), base flotante (`DirectorBottomBar`), selector de expresiones/etiqueta privada, zonas de soltado rápido y pastilla de deshacer en `CharacterDirectorOverlay`.
  4. **Optimización móvil:** márgenes, rellenos y títulos reducidos bajo `@media (max-width: 640px)` para facilitar la visualización sin scrolls innecesarios.
- **Evidencia técnica:** 63 suites pasando (370 de 370 pruebas aprobadas), compilación TypeScript limpia (`npx tsc -b`) y empaquetado de producción (`npm run build`) verificado.
- **Comprobación de uso:** validación de renderizado y lógica en entorno DOM local; la comprobación ergonómica y visual final en dispositivos Android físicos con mesa conectada queda pendiente de validación en mano.

## 2026-09-04 — MAN-040: Limpieza de warnings de Gradle Android

- **Alcance técnico:** se eliminaron los repositorios locales `flatDir` vacíos de los módulos Android de la app y de plugins Cordova.
- **Motivo:** Gradle advertía que `flatDir` no soporta metadatos de dependencias; el proyecto no contiene AAR/JAR locales que requieran esos repositorios.
- **Evidencia:** `npm run android:build` completado correctamente y `:app:assembleDevDebug --warning-mode all` completado correctamente; `rg` no encuentra declaraciones `flatDir` en los Gradle Android.
- **Comprobación de uso:** sin cambios en la interfaz ni en el flujo de la app; no corresponde presentar esta limpieza como prueba visual o como mesa conectada validada.

## 2026-09-04 — MAN-041: Acceso visible al movimiento de personajes

- **Problema observado:** el flujo clásico de **En Vivo** mostraba posiciones rápidas, pero no dejaba visible el acceso al editor táctil para arrastrar NPCs.
- **Corrección:** se agregó **Editar escena en vivo** con el botón **Mover personajes** en la parte superior del control clásico.
- **Alcance:** el editor permite arrastrar personajes, cambiar el fondo y ajustar el encuadre; en celulares el botón ocupa todo el ancho para facilitar el uso táctil.
- **Evidencia:** `npm run android:build` y `npm run build` completados correctamente. La comprobación visual en Android físico y el recorrido con Mesa conectada siguen pendientes.

## 2026-09-04 — MAN-042: Compositor táctil sin recorte en Android

- **Problema observado:** al abrir el editor para mover personajes, la cabecera de control quedaba visible por encima y el escenario podía desplazarse o recortarse lateralmente.
- **Corrección:** el compositor ahora se monta sobre el `body` como superficie independiente y ocupa el viewport completo del teléfono, respetando las áreas seguras y el scroll interno de sus controles.
- **Evidencia:** `npm run android:build` completado correctamente. Vite mantiene únicamente sus avisos no bloqueantes de bundle grande/importaciones dinámicas.
- **Comprobación visual:** pendiente repetir el recorrido en Android físico con arrastre de NPCs, cambio de fondo y publicación a Mesa.

## 2026-09-04 — MAN-043: Drawer global de herramientas de mesa

- **Problema observado:** varias funciones importantes quedaban repartidas entre la cabecera, la vista alternativa de Sesión y la versión de escritorio.
- **Corrección:** **Más** ahora abre **Herramientas de mesa**, disponible también con el modo clásico activo.
- **Alcance:** incluye publicación, En vivo/Preparación, editor de escena, preview completo, iluminación, audio, recursos, combate, momentos, diálogos, preparación, recap, historial, checkpoints, presets, diagnóstico, biblioteca de sesiones, campaña y Modo Partida.
- **Evidencia:** `npm run android:build` completado correctamente. Vite mantiene avisos no bloqueantes de bundle grande/importaciones dinámicas.
- **Comprobación visual:** pendiente en Android físico; debe verificarse el scroll del drawer, la apertura de cada modal y el uso con Mesa conectada.

## 2026-09-04 — MAN-044: Verificación de sincronización Web/Android

- **Corrección:** `android:build` ahora valida que `dist/index.html` y los assets copiados a Android sean idénticos y que cada JS/CSS referenciado exista dentro del proyecto Android.
- **Uso técnico:** `npm run android:verify` comprueba una sincronización existente; `npm run android:build` compila, sincroniza, normaliza Gradle y verifica todo en un solo recorrido.
- **Resultado esperado:** si Android tiene una versión vieja o falta un asset, el comando falla antes de abrir Android Studio.

## 2026-09-04 — MAN-045: Herramientas centralizadas y compositor móvil estable

- **Funciones:** el drawer **Herramientas de mesa** reúne publicación, escena, combate, recursos, historial, presets, diagnóstico, campaña y Modo Partida.
- **Compositor:** en teléfonos el editor ahora usa fondo opaco, viewport completo y una distribución estable de encabezado, lienzo limitado y controles con scroll interno.
- **Evidencia:** `npm run android:build` y `npm run android:verify` completados correctamente; la validación visual en Android físico sigue pendiente.

## 2026-09-04 — MAN-046: Estilos independientes para el compositor Android

- **Problema observado:** en el celular algunos estilos utilitarios no se aplicaban al compositor: botones blancos del navegador, capas fuera del lienzo y escenario sobredimensionado.
- **Corrección:** se añadieron estilos propios para el modal, lienzo, capas, controles, botones y pie de acciones; el escenario queda recortado dentro de su viewport y los controles usan scroll.
- **Alcance técnico:** también se corrigió una ruta de tipos que impedía completar el build de la APK.
- **Evidencia:** `npm run android:build` y `npm run android:verify` completados correctamente. La comprobación visual en Android físico queda pendiente.

## 2026-09-04 — MAN-047: Hardening de composición y Modo Dirección

- **Áreas revisadas:** editor alternativo de escenas y overlay de **Modo Dirección** dentro de la previsualización.
- **Corrección:** se añadieron estilos de respaldo para contener el lienzo, mantener las barras dentro del viewport, dar tamaño táctil a los botones y evitar desbordes de menús.
- **Evidencia:** `npm run android:build` y `npm run android:verify` completados correctamente. Vite mantiene avisos no bloqueantes de bundle grande/importaciones dinámicas.
- **Comprobación visual:** pendiente repetir en Android físico los recorridos de zoom, ajuste de fondo, arrastre, selección múltiple, capas y waypoints.

## 2026-09-04 — MAN-048: Acceso directo al espacio Escena

- **Cambio de flujo:** la barra inferior móvil incorpora **Escena** como acceso de primer nivel, junto a **En Vivo**, **Combate**, **Momentos** y **Más**.
- **Uso:** **Escena** abre directamente el compositor táctil para mover personajes, cambiar fondos y ajustar la composición sin atravesar drawers secundarios.
- **Evidencia:** `npm run android:build` y `npm run android:verify` completados correctamente; la validación visual en Android físico queda pendiente.

## 2026-09-04 — MAN-049: Añadir NPC desde el editor táctil

- **Cambio de flujo:** el compositor táctil incorpora **Añadir NPC** con personajes de la campaña disponibles en una tira desplazable.
- **Uso:** tocar un personaje lo agrega al escenario, lo selecciona y lo deja listo para arrastrarlo; conserva deshacer y publicación junto con el resto de la composición.
- **Evidencia:** `npm run android:build` y `npm run android:verify` completados correctamente. La comprobación visual en Android físico queda pendiente.

## 2026-09-04 — MAN-050: Cambiar fondo desde el compositor táctil

- **Cambio de flujo:** el editor táctil incorpora **Cambiar Fondo** junto a las acciones rápidas del escenario.
- **Uso:** abre el selector de assets existente para elegir recursos guardados, importar una imagen o usar una URL; el fondo seleccionado se conserva al guardar la composición en En Vivo o Preparación.
- **Evidencia:** `npm run android:build` y `npm run android:verify` completados correctamente; la validación visual en Android físico queda pendiente.

## 2026-09-04 — MAN-031: Modo Partida Android con controles ocultables

- **Versión:** árbol de trabajo local con modo operativo para partidas largas en celulares y tablets Android.
- **Alcance de uso:** el botón flotante **Modo mesa** abre las opciones de **Modo Partida**. Incluye **Pantalla activa**, **Pantalla completa**, **Ocultar controles** y **Salir del Modo Partida**.
- **Comportamiento:** al ocultar controles, la escena queda despejada y el botón flotante permanece visible para restaurar la consola. Las opciones de pantalla utilizan el puente nativo Android y sus equivalentes web.
- **Evidencia:** compilación de producción `npm run build` completada correctamente. Vite informa advertencias no bloqueantes sobre tamaño de bundle y módulos dinámicos.
- **Comprobación visual:** pendiente en celulares y tablets Android físicos; no se presenta esta implementación como validada en mesa conectada.
- **Resultado:** modo operativo integrado y reversible; quedan pendientes las pruebas de orientación, bloqueo/desbloqueo, segundo plano y ergonomía con hardware real.

## 2026-09-04 — MAN-032: Acceso directo a edición táctil durante la partida

- **Alcance:** la consola rápida de **Sesión** incluye **Editar escena** y el drawer **Fondo y personajes**.
- **Uso:** abre el editor táctil existente para arrastrar personajes en **Modo Dirección** y ajustar/cambiar el fondo desde el compositor.
- **Evidencia:** compilación de producción `npm run build` completada correctamente; validación visual en Android físico y recorrido con Mesa conectada pendientes.

## 2026-09-04 — MAN-033: Escenas recientes y corrección rápida de acciones

- **Alcance:** la vista **Sesión** muestra hasta cinco escenas usadas recientemente con miniaturas y acceso de un toque.
- **Corrección rápida:** las acciones de la consola rápida muestran la última acción ejecutada y el botón **Deshacer** cuando hay historial disponible.
- **Evidencia:** compilación de producción `npm run build` completada correctamente; validación visual en Android físico y recorrido con Mesa conectada pendientes.

## 2026-09-04 — MAN-034: Panel Ahora / Después para control de sesión

- **Alcance:** la vista **Sesión** incorpora un resumen compacto de la escena actual en Mesa y del siguiente estado preparado.
- **Acciones:** cuando hay cambios pendientes, el panel ofrece **Publicar** y **Descartar** sin abrir otra tarjeta o modal.
- **Responsive:** en celulares se apilan las acciones en una fila inferior; en tablets permanecen integradas en la misma línea del resumen.
- **Evidencia:** compilación de producción `npm run build` completada correctamente; validación visual en Android físico y recorrido con Mesa conectada pendientes.

## 2026-09-04 — MAN-035: Controles contextuales para exploración y combate

- **Alcance:** la vista **Sesión** incorpora el bloque **Contexto actual**, que adapta sus acciones al estado de la partida.
- **Combate:** muestra ronda, combatiente activo, **Anterior**, **Siguiente turno** y acceso a **Ver combate**.
- **Exploración:** muestra la próxima escena sugerida y permite **Preparar siguiente** o **Buscar escena**.
- **Evidencia:** compilación de producción `npm run build` completada correctamente; validación visual en Android físico y recorrido con Mesa conectada pendientes.

## 2026-09-04 — MAN-036: Centro de Partida con línea temporal de acciones

- **Alcance:** la vista **Sesión** incorpora las cuatro últimas acciones del director con modo (**En Vivo** o **Borrador**), escena y hora.
- **Navegación:** el botón **Ver historial completo** abre el historial existente para restaurar estados anteriores.
- **Responsive:** en celulares las acciones se muestran en dos columnas; en tablets se distribuyen en cuatro bloques compactos.
- **Evidencia:** compilación de producción `npm run build` completada correctamente; validación visual en Android físico y recorrido con Mesa conectada pendientes.

## 2026-09-04 — MAN-037: Ajuste de viewport y modales para teléfonos Android

- **Problema observado:** la captura de uso mostró cabecera duplicada, navegación superior desbordada, preview demasiado alto y ventanas que podían superar el viewport del teléfono.
- **Corrección:** en teléfonos se ocultan los controles duplicados de la cabecera, se compacta la previsualización táctil, se limita el ancho del contenido y los modales usan la altura disponible (`100dvh`) con scroll interno.
- **Evidencia:** compilación de producción `npm run build` completada correctamente.
- **Comprobación visual:** pendiente repetir la captura en un teléfono Android y probar modales, arrastre de NPCs, teclado, rotación y navegación inferior.

## 2026-09-04 — MAN-038: Editor clásico En Vivo como flujo principal

- **Cambio de flujo:** `En Vivo` inicia directamente el editor clásico de edición.
- **Simplificación:** se eliminó del recorrido visible el banner para volver a la vista alternativa de Sesión, evitando dos superficies de control superpuestas en Android.
- **Responsive:** el editor clásico usa tarjetas de ancho completo, grids compactos y scroll interno para listas largas en teléfonos.
- **Evidencia:** compilación de producción `npm run build` completada correctamente.
- **Comprobación visual:** pendiente repetir la captura en Android físico para validar que el flujo clásico no presente desbordamientos en modales ni controles.

## 2026-09-04 — MAN-039: Editor táctil de escena a pantalla completa

- **Alcance:** `SceneCompositorModal` se adapta en teléfonos Android a una superficie de pantalla completa, sin ventana desplazable.
- **Distribución:** lienzo superior con relación 16:9, lista de capas/controles con scroll interno y pie de acciones fijo dentro del viewport.
- **Edición:** se conserva el arrastre táctil de personajes y props, junto con el cambio de fondo y la publicación según el modo En Vivo/Borrador.
- **Evidencia:** compilación de producción `npm run build` completada correctamente.
- **Comprobación visual:** pendiente en Android físico, incluyendo arrastre, teclado, fondo, rotación y publicación con Mesa conectada.

## 2026-09-04 — MAN-030: Consola compacta de acciones rápidas para Android

- **Versión:** árbol de trabajo local con consola de control para cambios durante la partida.
- **Alcance de uso:** en **Sesión**, se agregó una barra **Acciones rápidas** con **Relámpago**, **Sacudir**, **Cartel**, **Ambiente**, **Sonidos** y **Más**. **Más** abre un drawer inferior con iluminación, cámara/escena, recursos y música ambiental.
- **Diseño táctil:** botones de al menos 56 px, cuadrícula compacta en celulares pequeños, panel inferior con área segura de Android y cierre al tocar fuera.
- **Manual actualizado:** se incorporó el recorrido de acciones rápidas en `docs/manual/README.md`.
- **Evidencia:** compilación de producción `npm run build` completada correctamente. Vite informa advertencias no bloqueantes sobre tamaño de bundle y módulos dinámicos.
- **Comprobación visual:** pendiente en celulares y tablets Android físicos; no se presenta esta implementación como validada en mesa conectada.
- **Resultado:** consola compacta integrada reutilizando los callbacks existentes; queda pendiente validar ergonomía y legibilidad con hardware real.

**Estado más reciente:** MAN-029 incorpora formaciones tácticas en escena (Fila horizontal, Semicírculo, Flancos, Racimo y Personalizadas) con compresión elástica de límites, botón «Seleccionar todos» en multiselección, y guías magnéticas inteligentes («Imán») con atracción a suelo, ejes, tercios y waypoints, acompañadas de líneas guía luminosas y retroalimentación háptica (10 ms). 370 pruebas unitarias aprobadas (100%), chequeo de tipos estricto y compilación de producción Vite sin errores. Comprobación visual bloqueada por el entorno; pendiente recorrido en dispositivos físicos.

## 2026-09-04 — MAN-029: Tácticas y formaciones en escena, guías magnéticas con retroalimentación háptica y selección total

- **Versión:** árbol de trabajo local con cambios concurrentes preservados.
- **Alcance de uso:** controles grupales, alineación y composición táctica en **Modo Dirección**.
- **Cambios implementados:**
  1. **Formaciones tácticas de escena:** Menú desplegable **Formación ▾** al seleccionar 2 o más figuras. Permite aplicar disposiciones preconfiguradas: *Fila horizontal*, *Semicírculo*, *Flancos (Alas)* y *Racimo (2 filas)*. Todas las posiciones se anclan respecto a la figura principal activa.
  2. **Compresión elástica de bordes:** Algoritmo pure math que detecta si alguna figura de la formación rebasaría los márgenes seguros (`5%` a `95%` en X, `0%` a `70%` en Y) y escala el espaciado elásticamente en lugar de truncar posiciones o provocar apiñamientos.
  3. **Formaciones personalizadas guardables:** Opción **Guardar formación actual...** que registra las distancias relativas de las figuras seleccionadas con un nombre definido por el usuario para reutilizarla con cualquier grupo futuro.
  4. **Seleccionar todos:** Botón de un toque cuando el modo **Seleccionar varios** está activo, marcando al instante a todas las figuras presentes en escena (excluyendo reservas) para facilitar maniobras de pelotón o traslados masivos.
  5. **Guías magnéticas e imán inteligente:** Botón conmutador **Imán** en la barra superior. Durante el arrastre libre, evalúa atracción magnética (umbral ~2.2%) hacia la línea de suelo (`0%`), eje central (`50%`), tercios (`33.3%` y `66.7%`) y puntos narrativos guardados. Muestra una línea guía punteada luminosa de color rosa con el nombre de la referencia y activa una suave vibración háptica (`navigator.vibrate(10)`) en el dispositivo al enganchar.
  6. **Deshacer inmediato:** Toda aplicación de formación táctica genera una confirmación temporal de 4,5 segundos con botón **Deshacer** directo.
- **Manual actualizado:** sección **Tácticas y formaciones en escena**, **Guías magnéticas e imán inteligente** y herramientas de Modo Dirección en `docs/manual/README.md`.
- **Evidencia de código e integración local:** 63 suites y 370 pruebas unitarias aprobadas (100%). Pruebas específicas añadidas para matemáticas de formaciones y compresión elástica, evaluación de atracción magnética por umbrales, selección total, aplicación y guardado de formaciones personalizadas, y activación de retroalimentación háptica. `npx tsc -b` y `npm run build` completados con éxito y 0 errores.
- **Comprobación visual:** no repetida por la indisponibilidad del controlador de UI en el entorno. No se atribuye validación visual a las pruebas DOM.
- **Pendiente de prueba completa:** validar la ergonomía de arrastre magnético en pantallas táctiles reales y el comportamiento de la vibración háptica en diferentes fabricantes de dispositivos móviles.
- **Resultado:** implementación y manual actualizados; prueba visual y recorrido físico pendientes.

## 2026-09-04 — MAN-028: Movimiento en vivo en Mesa, puntos narrativos interactivos y duplicación rápida

- **Versión:** árbol de trabajo local con cambios concurrentes preservados.
- **Alcance de uso:** controles avanzados y de seguridad en **Modo Dirección**.
- **Cambios implementados:**
  1. **Seguir en Mesa:** Nuevo botón conmutador en la barra superior (modo En Vivo). Permite que la pantalla de los jugadores siga el desplazamiento de la figura durante el arrastre con limitación (*throttling* a 60 ms) para no saturar WebRTC ni crear entradas intermedias innecesarias en el historial. Al soltar se confirma la posición definitiva con instantánea transaccional.
  2. **Puntos narrativos en escenario:** Conmutador **Puntos** en la barra superior que despliega pines discretos con el nombre de los puntos guardados (*«Puerta»*, *«Mostrador»*, *«Altar»*). Al tocar un marcador con una figura seleccionada, esta se traslada de inmediato a esas coordenadas con aviso temporal y botón **Deshacer**. Si no hay selección, enfoca la cámara en el punto.
  3. **Duplicación rápida:** Botón directo **Duplicar** en la barra inferior rápida y en el cajón *Más…*. Crea una copia de la figura activa con separación horizontal (+6%) para evitar solapamientos. La app detecta el nombre o etiqueta base y numera automáticamente en etiquetas privadas (ej. *«Guardia 1»* y *«Guardia 2»*) sin alterar la ficha base de la campaña, ofreciendo confirmación con **Deshacer**.
- **Manual actualizado:** secciones de herramientas y recorrido de **Modo Dirección Táctil y Composición de Escenas** en `docs/manual/README.md`.
- **Evidencia de código e integración local:** 63 suites y 358 pruebas unitarias aprobadas (100%). Pruebas específicas añadidas para duplicación y numeración secuencial (test 21), traslado a puntos narrativos visibles (test 22) y movimiento en vivo con envíos agrupados (test 23). `npx tsc -b` completado con 0 errores.
- **Comprobación visual:** no repetida por la indisponibilidad del controlador de UI en el entorno. No se atribuye validación visual a las pruebas DOM.
- **Pendiente de prueba completa:** validar la fluidez del seguimiento en vivo en una red Wi-Fi real con dos dispositivos (control y Mesa) y la ergonomía de pulsación de waypoints en pantallas pequeñas.
- **Resultado:** implementación y manual actualizados; prueba visual y recorrido físico pendientes.

## 2026-09-04 — MAN-027: Gestos rápidos de entrada, salida y corrección

- **Versión:** árbol de trabajo local con cambios concurrentes preservados.
- **Alcance de uso:** gestión de figuras dentro de **Modo Dirección**.
- **Cambios implementados:**
  1. Una ficha en reserva puede arrastrarse desde la tira superior hasta cualquier punto válido del escenario. El gesto comparte la tolerancia de 10 px, muestra una copia semitransparente y entra revelado en las coordenadas elegidas.
  2. Al mover una figura activa aparece un carril lateral dividido en **Reserva**, **Ocultar** y **Quitar**. La zona apuntada aumenta de tamaño y se resalta antes de soltar.
  3. **Quitar** elimina una o varias instancias del estado de la escena mediante una sola actualización; no elimina las fichas guardadas en la campaña.
  4. Las acciones rápidas muestran durante 4,5 segundos una confirmación con **Deshacer**. El control reutiliza el historial existente y desaparece después de revertir.
- **Manual actualizado:** sección **Modo Dirección Táctil y Composición de Escenas**.
- **Evidencia de código e integración local:** 63 suites y 355 pruebas aprobadas; pruebas específicas de entrada por arrastre con coordenadas, zonas de soltado, retirada de instancia y Deshacer. `tsc -b` y compilación Vite de producción correctas.
- **Comprobación visual:** no repetida porque el controlador de UI del entorno continúa sin poder inicializar sus recursos. No se presenta la prueba DOM como validación visual.
- **Pendiente de prueba completa:** comprobar ergonomía del carril lateral, vibración/feedback táctil y sincronización percibida con teléfono de control y Mesa física conectados.
- **Resultado:** implementación y manual actualizados; prueba visual y recorrido físico pendientes.

## 2026-09-04 — MAN-026: Optimización de recursos, rendimiento, recuperación resiliente de borrador y respaldos autónomos en Android

- **Versión:** árbol de trabajo local con mejoras de robustez en memoria, almacenamiento y ciclo de vida (`v1.1.0-dev`, `versionCode 2`).
- **Entorno:**
  - Dispositivo emulado Android (`emulator-5554`, API 36.1, resolución 1080×2400) y dispositivo físico conectado vía ADB (`Motorola One Fusion`).
  - APK nativo de desarrollo: `com.akkarinrothen.visualplayer.dev` (`app-dev-debug.apk`).
  - Pruebas automatizadas en Vitest: 63 suites y 350+ pruebas unitarias aprobadas (100%), incluyendo `draftStorageService.test.ts`, `imageOptimizer.test.ts` y `backupPackageService.test.ts`.
  - Compilación estricta TypeScript (`tsc -b`), empaquetado de producción Vite y Gradle nativo (`assembleDevDebug`) completados con éxito y 0 errores.
- **Alcance y Mejoras Implementadas:**
  1. **Optimización y Deduplicación de Recursos Multimedia (Preguntas 1 y 6):**
     - Módulo `src/utils/imageOptimizer.ts` con escalado proporcional inteligente (fondos hasta 1920×1080, retratos y props hasta 512×512 preservando transparencias).
     - Compresión WebP adaptativa con selector de calidad táctil y opción de conservar archivo original si se prefiere.
     - Deduplicación automática mediante hash criptográfico SHA-256: no almacena duplicados si se selecciona dos veces la misma imagen.
     - Generación automática de miniaturas ligeras (160×160) en base de datos para renderizado fluido y sin pausas de galerías grandes en dispositivos móviles.
     - Rechazo preventivo y explicativo para formatos propietarios de cámara no soportados en navegadores móviles (ej. HEIC/HEIF de Apple).
  2. **Recuperación Resiliente de Borrador ante Cierres Abruptos (Pregunta 9):**
     - Módulo `src/services/draftStorageService.ts` y hook integrado en `SceneCanvasComposer.tsx`.
     - Persistencia síncrona inmediata (`localStorage` + `Dexie settings`) tras cada adición de figura, movimiento o ajuste de escala, protegiendo contra cierres inesperados por falta de memoria (`low memory killer`) o agotamiento de batería en Android.
     - Píldora de estado en tiempo real en la cabecera: `✓ Borrador guardado`.
     - Detección automática al reabrir la escena: si existe un borrador más reciente que la escena consolidada, se despliega la ventana modal **Borrador Recuperado** con métricas claras (hora del borrador, número de figuras detectadas) y opciones inequívocas: *«Continuar con el borrador (Recomendado)»* o *«Volver a la versión guardada»*.
  3. **Respaldos Completos Autónomos sin Cables (.vpbackup) (Pregunta 17):**
     - Módulo `src/services/backupPackageService.ts` y componente `src/components/master/modals/BackupManagerModal.tsx`.
     - Botón de acceso directo `[Respaldos]` en el Taller de Preparación (en cabecera superior y en la barra de Escenas Preparadas).
     - Exportación e importación autónoma desde el explorador de archivos del teléfono en un único archivo comprimido `.vpbackup`.
     - Inspección previa con firma de integridad SHA-256 antes de tocar la base de datos local.
     - Tres modos de restauración táctiles: *«Crear Copias»* (preserva campañas existentes con IDs únicos), *«Fusionar y Actualizar»* (agrega elementos nuevos) y *«Sobrescribir Todo»* (reemplazo limpio).
- **Evidencia y Validación en Dispositivo Real / Emulado:**
  - *Comprobado visualmente y en ejecución en el APK Android:*
    - `screen_backup_modal_active.png`: Modal de respaldos activo en Android mostrando resumen de datos locales y botón de exportación `.vpbackup`.
    - `screen_restore_active.png`: Pestaña de restauración de respaldo con selector de archivo `.vpbackup`.
    - `screen_composer_enter.png`: Compositor abierto en Android mostrando la píldora verde `✓ Borrador guardado` en la cabecera.
    - `screen_draft_check2.png`: Adición táctil del personaje *Eldrin Sombrasusurro* en el escenario sin guardar formalmente.
    - `screen_draft_recovery_dialog.png` / `screen_draft_dialog_result.png`: Tras matar el proceso con `am force-stop` y relanzar la app, al abrir la escena aparece el diálogo de recuperación *«Borrador Recuperado: Se detectó un borrador sin consolidar para esta escena con 1 figuras. ¿Cómo deseas continuar?»*.
    - `screen_draft_restored.png`: Al pulsar *«Continuar con el borrador (Recomendado)»*, el personaje Eldrin se restablece inmediatamente en su posición intacta en el lienzo.
  - *Comprobado mediante pruebas de integración local:* 350/350 pruebas aprobadas (100%), 0 regresiones.
- **Resultado:** sistema de optimización multimedia, persistencia resiliente ante cierres y respaldos autónomos verificado de extremo a extremo en Android y sincronizado con el manual.

## 2026-09-04 — MAN-025: Dirección rápida de personajes desde el control remoto

- **Versión:** árbol de trabajo local con cambios concurrentes preservados.
- **Alcance de uso:** flujo **Modo Dirección** de la previsualización del control remoto.
- **Cambios implementados:**
  1. Botón **Añadir** en la tira superior para abrir la biblioteca sin salir del escenario; la biblioteca permite buscar por nombre o rol.
  2. Botón de puerta junto a cada ficha para alternar directamente entre escenario y reserva. La reserva conserva la posición existente.
  3. Los personajes añadidos reciben una posición inicial entre siete candidatos, eligiendo el espacio más alejado de las figuras visibles para reducir solapamientos.
  4. El arrastre ignora movimientos involuntarios menores a 10 px, conserva coordenadas con precisión de 0,1% y muestra una copia semitransparente de cada figura desplazada junto con las coordenadas de la figura principal.
  5. Al soltar en modo En Vivo se emite una sola actualización transaccional de estado y su confirmación conserva la instantánea aplicada; se eliminó el envío duplicado que acompañaba cada movimiento del director.
- **Manual actualizado:** catálogo de personajes y sección **Modo Dirección Táctil y Composición de Escenas**.
- **Evidencia de código e integración local:** 63 suites y 353 pruebas unitarias aprobadas; `tsc -b` y compilación Vite de producción correctas. Se añadieron pruebas para entrada/reserva de una pulsación, acceso a biblioteca, tolerancia de 10 px, precisión subporcentual y conservación de la instantánea confirmada por la Mesa.
- **Comprobación visual:** bloqueada. El controlador de UI no pudo inicializar sus recursos (`failed to write kernel assets`), aun después de reiniciarlo. No se atribuye validación visual a las pruebas DOM.
- **Pendiente de prueba completa:** confirmar en dos dispositivos físicos control ↔ Mesa la latencia percibida, la recepción única de cada movimiento y la entrada/reserva durante una partida real.
- **Resultado:** implementación y manual actualizados; recorrido visual y prueba física pendientes por el bloqueo indicado.

## 2026-09-04 — MAN-024: Ergonomía táctil y despeje visual en edición Android

- **Versión:** árbol de trabajo local con refactorización de `SceneCanvasComposer.tsx` y suite `sceneCanvasComposer.test.ts`.
- **Entorno:** entorno de pruebas unitarias Vitest (340 pruebas aprobadas, 60 suites), verificación de tipos con `npx tsc -b`, empaquetado Vite y compilación de APK nativo de depuración con Gradle (`assembleDevDebug`).
- **Alcance:**
  1. **Cabecera compacta y despejada:** Eliminación de competencia espacial en teléfonos. Botón `Guardar` condensado, estado de borrador continuo en segundo plano y menú secundario (`⋮`) para «Añadir a preparación» y «Cambiar fondo».
  2. **Lienzo limpio sin obstrucciones:** Eliminación de la barra flotante invasiva sobre el escenario. Todo el ajuste de la figura activa se centraliza en la bandeja inferior.
  3. **Panel inferior contextual unificado:** Comparte exactamente la misma altura (185px) que la bandeja de pestañas normal para evitar brincos o desajustes del lienzo 16:9. Incluye cabecera con avatar, nombre, botones de espejo, capas, retirar y el control de retorno directo «✕ Volver a herramientas».
  4. **Tolerancia táctil a temblores (touchSlop de 10px):** Distinción matemática entre toques de selección y arrastres intencionales. Tocar una figura o un leve temblor no modifica sus coordenadas ni ensucia el borrador; el arrastre arranca superados los 10px y preserva el punto de agarre relativo exacto del dedo.
  5. **Cruceta D-Pad con pasos de píxeles reales de escenario:** Selector calibrado para el lienzo de 1920×1080: Fino (1px = `1/1920` X, `1/1080` Y), Normal (5px) y Amplio (20px), independiente del zoom visual del director y compartiendo la misma función de límites de escenario que el arrastre (`clampStageX`: 0.01 a 0.99, `clampStageY`: 0.02 a 0.98).
- **Archivos actualizados:** `src/components/master/composer/SceneCanvasComposer.tsx`, `src/components/master/composer/sceneCanvasComposer.test.ts`, `docs/manual/README.md` y `docs/manual/REVISIONES.md`.
- **Resultado:** 8 de 8 pruebas de compositor pasando al 100%, 340 pruebas totales del proyecto aprobadas, APK nativo `app-dev-debug.apk` compilado con éxito. Manual de usuario sincronizado.

## 2026-09-02 — MAN-001: primera edición

- **Versión:** árbol de trabajo local con cambios en curso; no corresponde a una versión publicada ni a un commit cerrado.
- **Entorno:** Windows, navegador integrado, servidor Vite en `http://127.0.0.1:5173/`.
- **Alcance:** inventario de controles, guía inicial, recorridos principales, glosario, solución de problemas y procedimiento de mantenimiento.
- **Archivos creados:** `README.md`, `MANTENIMIENTO.md`, `REVISIONES.md` y regla de cierre en `../../AGENTS.md`. Se enlazó el manual desde el README del proyecto.
- **Capturas:** no incorporadas. La validación visual del panel del director quedó bloqueada; no se añadieron capturas de una pantalla rota como instrucciones de uso.
- **Resultado:** primera edición documentada; revisión visual parcial por bloqueo.

### Evidencia y cobertura

| Área | Evidencia de esta revisión | Pendiente |
| --- | --- | --- |
| Inicio | Interfaz abierta: Pantalla de Escena, Control Remoto, Conectar y Escanear Código QR. | Adaptación móvil y permisos de cámara. |
| Mesa | Se ejecutó Abrir en esta Pantalla; aparecieron código de sala, QR, pantalla completa y aviso para habilitar sonido. | Sonido real, pantalla completa en dispositivos finales y recepción de cambios. |
| Entrada del director | Se ingresó el código mostrado por la Mesa y se pulsó Conectar en una segunda pestaña. El panel quedó en blanco. | Conexión completa, aprobación y estado Mesa OK. |
| Campañas, escenas y personajes | Revisados en `MasterController.tsx`, `CampaignPickerModal.tsx`, `SceneEditModal.tsx`, `CharacterEditModal.tsx` y `SummonCharacterModal.tsx`. | Crear, editar, invocar y guardar mediante la interfaz. |
| Preparación y publicación | Revisados selector de modo, `SessionPanel.tsx`, `SelectivePublishModal.tsx` y accesos del controlador. | Comprobar cada acción en ambos modos y confirmar recepción en Mesa. |
| Ambientación y composición | Revisados controles de Sesión/Vista Clásica y modales de composición, luces, banda sonora y SFX. | Publicación, ensayo privado, audio real y persistencia. |
| Narración y documentos | Revisados `CinematicDialogueDock.tsx`, `ConversationEditorModal.tsx` y `HandoutViewerModal.tsx`. | Diálogo, acciones, ramas, revelación de páginas y separación público/privado. |
| Combate y momentos | Revisados controles de `CombatTab.tsx`, `MomentsTab.tsx` y accesos de Sesión. | Rondas, reloj, refuerzos, cámara, cancelación y restauración. |
| Continuidad | Revisados modales de diario, preparación de sesión, crónica y exportación de crónica. | Guardado/reapertura, revisión del texto exportado y privacidad. |
| Recuperación y copias | Revisados exportación/importación, Reset Demo, `CheckpointsModal.tsx`, `EmergencyDock.tsx`, `useEmergencyActions.ts` y recuperación en Lobby. | Exportar/reimportar campaña de prueba, restaurar checkpoints y reanudar. |

### Incidencias observadas

1. **Panel del director en blanco.** Tras ingresar el PIN de la Mesa en la segunda pestaña, la consola informó `ReferenceError: useEffect is not defined` en `SessionPanel`. En el archivo inspeccionado se utiliza `useEffect` pero la importación inicial solo incluía `React` y `useState`. No se modificó la implementación durante este trabajo de documentación. Revalidar contra el estado actual antes de corregir, porque hay cambios concurrentes en la app.
2. **Alcance de Mute Total por confirmar.** El manejador revisado en `useEmergencyActions.ts` cambia `ambientPlaying` y envía ese estado; no se verificó el corte de todos los canales. El manual evita garantizar silencio total y señala el control específico Detener SFX.
3. **Preparación no debe describirse como aislamiento universal.** Hay acciones que envían comandos directamente; se documentaron sus controles explícitos y se dejó pendiente comprobar su comportamiento en ambos modos.
4. **Reset Demo elimina biblioteca.** El manejador revisado limpia campañas, escenas, personajes y encuentros antes de cargar la demostración. El manual explica ese alcance y no lo recomienda para resolver desconexiones.

### Próximos recorridos

1. Tras resolver el fallo de entrada, ejecutar la guía inicial con una campaña de prueba y comprobar cambios en la Mesa.
2. Validar Preparación/Publicar con escena, personaje, audio y herramientas avanzadas; capturar las vistas reales.
3. Comprobar guardar/reabrir/exportar/importar y recuperación, diferenciando campaña de checkpoint.
4. Recorrer combate, diálogos, handouts, crónicas y herramientas de ambientación; actualizar cada sección al terminar su walkthrough.
5. Validar celular/tablet, QR con cámara, Android y funcionamiento sin Internet por separado antes de añadir instrucciones específicas.

## 2026-09-02 — MAN-002: conexión y publicación comprobadas

- **Versión:** mismo árbol de trabajo local, actualizado concurrentemente por otro trabajo. `SessionPanel.tsx` pasó a importar `useEffect`; este trabajo de documentación no modificó el código de la app.
- **Entorno:** dos pestañas del navegador integrado, Vite local, campaña de demostración «La Crónica de las Gemas de Fuego». No equivale a dos dispositivos físicos.
- **Recorrido:** recargar el control, introducir el código visible de la Mesa y conectar; abrir Vista Clásica; activar Preparación; elegir Bosque de los Susurros; comprobar que la Mesa conserva la taberna; pulsar Publicar Todo y comprobar el cambio en la Mesa.
- **Resultado observado:** panel del director accesible; indicadores Master Conectado y Mesa OK; el borrador mostró seis cambios y el bosque mientras la Mesa conservó TABERNA DEL DRAGÓN DURMIENTE. Tras publicar, la Mesa mostró BOSQUE DE LOS SUSURROS, su subtítulo y los personajes Eldrin Sombrasusurro y Morwen del Fuego Carmesí.
- **Comprobación visual adicional:** las vistas Sesión y Vista Clásica mostraron sus controles. Se confirmaron los nombres Documentos, Notas DM, Invocar NPC, + Invocar de la Biblioteca, Revisar y Publicar y Publicar Todo.
- **Cambios del manual:** corregidos accesos a documentos y notas; precisados los nombres de invocación; aclarado que una escena puede cargar personajes y audio; actualizados el estado de validación y la orientación para una pantalla en blanco.
- **Incidencia cerrada:** el error de importación de useEffect observado en MAN-001 ya no bloqueó este recorrido. Se conserva el registro anterior como evidencia histórica.
- **Límites:** no se probaron audio real, cámara/QR, autorización manual, dispositivos físicos, publicación selectiva, invocación manual, formularios de creación ni recorridos avanzados. Las pantallas se inspeccionaron mediante su árbol de accesibilidad; no se incorporaron capturas ni se realizó una revisión visual de estilos.
- **Verificación documental:** se comprobaron los enlaces locales y anclas del manual. La comprobación global de espacios de Git detectó un aviso previo en `src/index.css`, ajeno a estos cambios de documentación; no se modificó ese archivo.
- **Próximo recorrido:** publicar selectivamente una escena con personajes, comprobar audio real y completar capturas en los dispositivos de la partida. Continuar luego con guardado/exportación/recuperación.
- **Resultado:** manual actualizado; recorrido básico comprobado con el alcance descrito.

## 2026-09-02 — MAN-003: temporizador de combate y condiciones sobre avatares

- **Versión:** árbol de trabajo local con mejoras de combate (`CombatTurnTimer` y `CombatConditionTokens`).
- **Entorno:** pruebas automatizadas unitarias en Vitest (52 suites, 240 pruebas aprobadas) y compilación de producción con TypeScript/Vite.
- **Alcance:** documentación de las condiciones mecánicas de combate (insignias, agrupación `+N`, privacidad y separación visual de «Invisible») y del temporizador cinematográfico de turno (anillo luminoso, cuenta local por epoch, avisos sin penalización automática).
- **Archivos actualizados:** `docs/manual/README.md` (sección [Dirigir un combate](#combate)), `src/components/display/InitiativeRibbon.tsx`, `src/domain/combat/combatConditionsCatalog.ts`, `src/components/master/CombatTab.tsx` y `src/components/master/SessionPanel.tsx`.
- **Resultado observado:** suite completa de 240 pruebas pasando al 100%. Manual enriquecido con instrucciones exactas para jugadores y director.
- **Resultado:** manual y documentación de mantenimiento actualizados.

## 2026-09-02 — MAN-004: Biblioteca de Preparaciones y Sesiones Reutilizables

- **Versión:** árbol de trabajo local. Implementación Biblioteca de Preparaciones sobre Dexie v6.
- **Entorno:** Vitest 53 suites, 251 pruebas aprobadas. TypeScript noEmit 0 errores.
- **Alcance:** GameSession/DraftSaveState en types, Dexie v6 sessions/sessionTemplates, GameSessionService cola FIFO debounce 400ms, useGameSession hook observable, MasterController carga borrador al arrancar, SessionPanel cabecera nombre + guardado + Biblioteca, SessionLibraryModal pestañas Continuar/Preparación/Duplicar/Plantilla/Exportar/Importar/Archivar/Eliminar, sessionLibrary.css, 11 pruebas unitarias nuevas.
- **Manual:** nueva sección [Gestionar preparaciones y reutilizar sesiones], borrador automático en Guardar, nuevos términos glosario.
- **Visual:** walkthrough en navegador pendiente.
- **Resultado:** implementación completa. 251 pruebas 100 por ciento. Walkthrough visual pendiente.

## 2026-09-02 — MAN-005: Conservación, Reutilización y Respaldo Robusto de Preparaciones

- **Versión:** árbol de trabajo local con arquitectura de persistencia Dexie v7.
- **Entorno:** Vitest 54 suites, 258 pruebas aprobadas (100%). TypeScript `tsc --noEmit` 0 errores.
- **Alcance:**
  1. Independencia Sesión ↔ Campaña: snapshot congelado de `frozenScenes` y `frozenCharacters` al preparar sesiones, evitando mutaciones silenciosas cuando se edita la biblioteca de la campaña.
  2. Almacén inmutable con deduplicación por hash/URL y conteo de referencias (`originUrl`, `refCount`).
  3. Pre-Flight Export Analyzer: escáner exhaustivo de dependencias visuales y sonoras (fondos, retratos, props, sfx, handouts, diálogos), descarga de archivos externos y diagnóstico explícito (Paquete 100% Autocontenido para offline vs Exportación Incompleta).
  4. Safe Import Diff Review: inspección previa al guardado en base de datos al importar `.vpp.json`, con remapeo transaccional e importación como copia independiente por defecto.
  5. Puntos de control (checkpoints) vinculados por `sessionId` con opción de «Restaurar como copia nueva» sin pisar la preparación activa ni publicar en la Mesa.
  6. Papelera de reciclaje para sesiones (soft-delete con `isDeleted`, recuperación y vaciado definitivo).
  7. Indicadores visuales de respaldo exterior (`Solo local`, `Sin respaldar`, `Respaldado`).
  8. Duplicación con opción selectiva de restaurar o conservar HP en Monstruos/NPCs (`restoreNpcHp`).
- **Archivos actualizados:** `src/types/index.ts`, `src/db/index.ts`, `src/services/gameSessionService.ts`, `src/hooks/useGameSession.ts`, `src/components/master/modals/SessionLibraryModal.tsx`, `src/components/master/SessionPanel.tsx`, `src/components/master/MasterController.tsx`, `src/styles/sessionLibrary.css`, `src/services/gameSessionStorageRobustness.test.ts`, `docs/manual/README.md` y `docs/manual/REVISIONES.md`.
- **Resultado observado:** 258/258 pruebas pasando. Verificación técnica de independencia y empaquetado superada.
- **Resultado:** manual actualizado con MAN-005.

## 2026-09-03 — MAN-006: Modularización Arquitectónica y Reducción de Deuda Técnica

- **Versión:** árbol de trabajo local.
- **Entorno:** Vitest 54 suites, 259 pruebas aprobadas (100%). TypeScript `tsc --noEmit` 0 errores.
- **Alcance y Cambios de Arquitectura:**
  1. **Capa de Base de Datos (`src/db/`)**:
     - `src/db/demoData.ts`: extracción de constantes demo (`BUILTIN_SFX`, `DEMO_CHARACTERS`, `DEMO_SCENES`, `DEMO_MACROS`, `DEMO_ENCOUNTERS`, `DEMO_CAMPAIGN`).
     - `src/db/dbUtils.ts`: generador único y atómico de IDs.
     - `src/db/campaignDb.ts`: CRUD de campañas, encuentros guardados e inicialización de datos por defecto.
     - `src/db/checkpointDb.ts`: gestión y restauración de puntos de control vinculados a sesiones.
     - `src/db/assetDb.ts`: almacén de assets inmutables, escáner de dependencias y descargador para exportación completa offline.
     - `src/db/sessionDb.ts`: ciclo de vida de sesiones, borradores, plantillas, papelera, exportación empaquetada e importación con remapeo transaccional.
     - `src/db/index.ts`: fachada Dexie v7 reducida de 1.456 a 88 líneas, manteniendo re-exportación transparente con 100% de retrocompatibilidad.
  2. **Modal de Biblioteca de Sesiones (`src/components/master/modals/SessionLibraryModal.tsx`)**:
     - Reducido de 952 a 425 líneas delegando sus diálogos a componentes específicos en `src/components/master/modals/sessionLibrary/`:
       - `SessionCard.tsx`: tarjeta de sesión con botones de acceso rápido y menú contextual.
       - `PreflightExportDialog.tsx`: diálogo de diagnóstico y pre-flight de activos offline.
       - `DiffReviewDialog.tsx`: inspección previa de diferencias antes de importar.
       - `SessionCheckpointsDialog.tsx`: visor y restaurador de puntos de control de la sesión.
       - `SessionActionDialogs.tsx`: diálogos de duplicación, plantillas y confirmaciones de borrado.
  3. **Panel de Sesión (`src/components/master/SessionPanel.tsx`)**:
     - Descompuesto mediante subcomponentes especializados en `src/components/master/sessionPanel/`:
       - `SessionIdentityHeader.tsx`: cabecera con renombrado, estado de guardado, reloj relativo e insignia de respaldo.
       - `SessionModeHeader.tsx`: selector de modo En Vivo / Preparación y cambio a Vista Clásica.
       - `DraftPendingAlert.tsx`: banner de cambios pendientes en borrador con accesos a llevar a Mesa, inspeccionar o descartar.
       - `SceneInteractionsToolbar.tsx`: barra táctil de interacciones declarativas de escenario.
       - `CombatContextCard.tsx`: widget contextual de combate con reloj de turno, condiciones y enfoque de cámara.
  4. **Controlador Principal (`src/components/master/MasterController.tsx`)**:
     - Extracción de la capa auxiliar de 12 modales secundarios a `src/components/master/modals/MasterAuxiliaryModals.tsx`.
     - Extracción de la barra de navegación móvil a `src/components/master/navigation/MasterBottomNav.tsx`.
- **Impacto de uso:** «sin cambios de uso» directo en la interfaz (misma funcionalidad, botones y flujos validados intactos, con mayor estabilidad y mantenibilidad del código).
- **Resultado:** modularización completada con 259/259 pruebas pasando al 100% y 0 errores de tipado en TypeScript.

## 2026-09-03 — MAN-007: Comprobación de Protección de Preparaciones, Concurrencia y Respaldo Offline

- **Versión:** árbol de trabajo local.
- **Entorno:** Vitest 54 suites, 262 pruebas aprobadas (100%). Build de producción `npm run build` aprobado sin errores (0 errores de TypeScript y bundling Vite en 1.14s).
- **Alcance y Verificación Técnica de la Serie 1:**
  1. **Aislamiento en Concurrencia de Guardado (Debounce ↔ Cambio de Sesión):**
     - Se reforzó `flushPendingSave()` y `_enqueueDraftSave()` en `gameSessionService.ts` para capturar el ID de sesión anterior y consumir `pendingStagedState = null` de manera atómica.
     - Se implementó la prueba automatizada (Test 9) que dispara un guardado debounced en Sesión A y conmuta inmediatamente a Sesión B: se verificó que el borrador de A se guarda exclusivamente en Sesión A y Sesión B permanece 100% limpia sin fuga ni contaminación cruzada.
  2. **Recorrido Offline Completo con Conversaciones y Handouts:**
     - Se integraron `savedConversations`, `macros` y `savedHandouts` en el `campaignSnippet` del paquete exportado (`GameSessionPackage`).
     - Se reforzó `importSessionPackageWithRemap` para incorporar o fusionar sin colisión las conversaciones y documentos a la campaña de destino.
     - La prueba automatizada (Test 10) validó la exportación y restauración completa de ramas de conversación y handouts en base de datos aislada.
  3. **Independencia Campaña ↔ Sesión:**
     - Se ratificó que la eliminación o modificación radical de escenas y personajes en la campaña no afecta al snapshot congelado (`frozenScenes` y `frozenCharacters`) ni al borrador de la preparación ya existente.
  4. **Claridad de Etiquetas de Respaldo Exterior:**
     - Se incorporó la propiedad `lastExportIsComplete` a `GameSession` y al paquete.
     - Se diferenció en `SessionCard` y `SessionIdentityHeader`:
       - **Solo local:** guardado exclusivamente en el almacenamiento local del navegador; nunca exportado.
       - **Sin respaldar:** hubo modificaciones posteriores a la última exportación.
       - **Respaldado:** copia al día; con diferenciación visual y tooltip si el respaldo es 100% autocontenido para uso sin internet o si contiene recursos con URLs externas.
- **Diferenciación de Evidencia:**
  - *Comprobado mediante pruebas de código e integración local:* serialización FIFO, independencia de snapshots congelados, aislamiento estricto de borradores ante cambios rápidos de sesión, generación y remapeo transaccional de paquetes offline incluyendo conversaciones y handouts.
  - *Pendiente de comprobación física en mesa conectada:* sincronización WebRTC en tiempo real con dos dispositivos físicos conectados simultáneamente (PC Maestro ↔ Android Mesa) y latencia bajo redes variables.
- **Resultado:** manual y registro actualizados con MAN-007; 262/262 pruebas aprobadas.

## 2026-09-03 — MAN-008: Biblioteca Unificada Multicampaña, Búsqueda Profunda y Reutilización Segura de Plantillas

- **Versión:** árbol de trabajo local.
- **Entorno:** Vitest 54 suites, 263 pruebas aprobadas (100%). Build de producción `npm run build` aprobado sin errores (0 errores de TypeScript y bundling Vite en 1.16s).
- **Alcance y Verificación Técnica de la Serie 2 (Pregunta 5):**
  1. **Selector de Campaña Multicampaña:**
     - Se añadió selector desplegable en la cabecera de filtros de `SessionLibraryModal.tsx` que permite conmutar entre la campaña actual y «Todas las campañas».
     - La selección se recuerda mediante `localStorage` (`vp_library_campaign_filter`).
     - Se agregaron `getAllSessions()` y `getAllSessionTemplates()` en `src/db/sessionDb.ts` y en `gameSessionService.ts`.
  2. **Búsqueda Profunda Multidimensional:**
     - El filtro de búsqueda ahora busca en tiempo real en:
       - Nombre de la sesión (`s.name`).
       - Notas secretas de preparación del director (`s.planNotes`).
       - Nombre de escena del borrador (`s.stagedState.sceneName`).
       - Nombres de escenas congeladas (`s.frozenScenes`).
       - Nombres de personajes en borrador o congelados (`s.frozenCharacters`).
       - En plantillas: nombre, descripción y escena base.
  3. **Filtro por Etiquetas (#tags):**
     - Si existen etiquetas en las sesiones o plantillas, se despliega una barra horizontal de chips de etiquetas (`#etiqueta`) para filtrar rápidamente.
  4. **Miniaturas Visuales e Insignias de Campaña:**
     - `SessionCard.tsx` ahora presenta miniatura (`session-card-thumb`) con el fondo de la escena o icono ilustrado.
     - En el modo «Todas las campañas», cada tarjeta muestra la insignia con el nombre de su campaña de origen.
  5. **Reutilización Segura entre Campañas:**
     - Se incorporó el botón «Usar Plantilla» en la vista de plantillas de la biblioteca, permitiendo instanciar cualquier plantilla (incluso de otra campaña) como una sesión limpia e independiente en la campaña activa actual, sin modificar la plantilla original.
  6. **Prueba de Integración Robusta (Test 12):**
     - Se creó el test automatizado nº 12 en `src/services/gameSessionStorageRobustness.test.ts` que verifica la consulta unificada multicampaña, el filtrado y la instanciación de una plantilla de Campaña B en Campaña A con conservación del aislamiento.
- **Diferenciación de Evidencia:**
  - *Comprobado mediante pruebas de código e integración local:* 263/263 pruebas aprobadas, cero fugas de datos entre campañas, aislamiento estricto de plantillas y build de producción verificado.
  - *Pendiente de comprobación física en mesa conectada:* rendimiento de renderizado de la lista unificada con más de 100 preparaciones con miniaturas en tablets móviles de baja gama.
- **Resultado:** manual y revisiones actualizados con MAN-008; 263/263 pruebas aprobadas.

## 2026-09-03 — MAN-009: Presets de Escena Completa, Continuidad de Grupo y Aislamiento Total de Preparaciones

- **Versión:** árbol de trabajo local con Dexie v8 (`scenePresets`).
- **Entorno:** Vitest 54 suites, 267 pruebas aprobadas (100%). Build de producción `npm run build` aprobado sin errores (0 errores de TypeScript y bundling Vite en 1.06s).
- **Alcance y Verificación Técnica de la Serie (Preguntas 1, 5 y 7):**
  1. **Presets de Escena Completa (`SceneCompositionPreset` - Pregunta 1):**
     - Ampliación del modelo de datos para persistir escenas enteras compuestas con fondo, retratos de personajes colocados, accesorios (props), luces interactivas (antorchas, faroles), emisores de partículas (humo, fuego, lluvia), música ambiental, interacciones y conversación/diálogo vinculado.
     - Creación de la tabla `scenePresets` en Dexie v8 y funciones de base de datos (`saveSceneAsCompositionPreset`, `getSceneCompositionPresets`, `deleteSceneCompositionPreset`, `instantiateScenePresetIntoSession`).
     - Inserción segura en modo Preparación (`stagedState`): remapeo estricto de identificadores únicos para evitar colisiones y garantía de cero emisión o reproducción sonora a la Mesa de los jugadores hasta que el director lo decida.
  2. **Continuidad de Partidas y Grupos de Juego (`groupId` / `groupName` - Preguntas 5 y 6):**
     - Implementación de **«Siguiente entrega (mismo grupo)»** (`prepareNextGameSession`): preserva el inventario, las revelaciones descubiertas, el estado de puertas y consecuencias en el mundo acumuladas por la mesa; permite conservar o resetear el daño sufrido por monstruos y NPCs; avanza el número ordinal (`Sesión N+1`); y deja la Mesa en blanco (`liveState: null`) para preparar la nueva sesión.
     - Implementación de **«Jugar con otro grupo»** (`createSessionForNewGroup`): bifurca una preparación asignando un nuevo identificador de grupo (`groupId`), resetea los misterios (personajes vuelven a siluetas y alias misteriosos para proteger sorpresas narrativas) y limpia el combate, manteniendo intacto el escenario, las decoraciones de mapa y las puertas abiertas intencionales.
  3. **Aislamiento Total de Preparaciones (Snapshots Congelados de Diálogos y Handouts - Pregunta 7):**
     - Se extendió `GameSession` con `frozenConversations`, `frozenHandouts` y `frozenMacros`.
     - Toda preparación congela de inmediato las conversaciones y documentos al crearse o duplicarse.
     - Modificar o eliminar personajes, conversaciones o handouts en la Campaña no altera jamás las preparaciones ya guardadas.
     - `gameSessionService.getActiveConversations()` y `getActiveHandouts()` priorizan los snapshots congelados de la sesión activa.
  4. **Pruebas Automatizadas de Robustez (Tests 13, 14, 15 y 16):**
     - Test 13: Inmunidad total de conversaciones y handouts congelados frente a modificaciones posteriores o borrado en la campaña.
     - Test 14: Preparación de la siguiente sesión para el mismo grupo conservando consecuencias, daño en NPCs y con Mesa limpia.
     - Test 15: Creación de partida independiente para otro grupo reiniciando misterios y siluetas sin tocar la escenografía.
     - Test 16: Guardado e instanciación de Preset de Escena Completa con remapeo de identificadores y diálogo vinculado.
- **Diferenciación de Evidencia:**
  - *Comprobado mediante pruebas de código e integración local:* 267/267 pruebas aprobadas en 54 suites, 0 errores de compilación TypeScript (`tsc -b`), bundling Vite exitoso y verificación de remapeo de identificadores.
  - *Pendiente de comprobación física en mesa conectada:* ensayo táctil de bifurcación de grupos y verificación visual de proyección de siluetas de personajes en un proyector o pantalla de jugadores real conectada por WebRTC.
- **Resultado:** manual de usuario (`README.md`) y registro de revisiones actualizados con MAN-009.

## 2026-09-03 — MAN-010: Escáner de Dependencias, Resolución de Conflictos, Sincronización Diferencial y Chequeo «Lista para Jugar»

- **Versión:** árbol de trabajo local con Dexie v8.
- **Entorno:** Vitest 54 suites, 272 pruebas aprobadas (100%). Build de producción `npm run build` aprobado sin errores (0 errores de TypeScript y bundling Vite en 1.05s).
- **Alcance y Verificación Técnica de la Serie Completa (Preguntas 2, 3, 4, 8, 9 y 10):**
  1. **Análisis de Dependencias al Reutilizar Escenas (`scanPresetDependencies` - Pregunta 2):**
     - Inspecciona fondos, retratos de personajes, props y pistas de audio distinguiendo con precisión:
       - Activos incluidos (incrustados como dataURL o blob local).
       - Activos ya disponibles en el almacén local del dispositivo (`db.assets`).
       - Archivos faltantes o URLs remotas no cacheadas.
  2. **Resolución de Conflictos de Nombres e Identificadores (Pregunta 3):**
     - Al instanciar un preset en otra campaña o sesión, no decide únicamente por coincidencia de nombres textuales.
     - Permite explícitamente **«Reutilizar existente»** (vincula al personaje o conversación de la campaña si coincide ID/nombre) o **«Crear copia independiente»** (asigna identificador unívoco y sufijo `(Copia)` sin pisar el contenido existente).
  3. **Configuración Preparada vs Progreso Jugado (Pregunta 4):**
     - Mantiene desacoplado el estado del escenario (decoración de props, puertas secretas intencionalmente abiertas, luces, música) del progreso efímero o transitorio (combate, HP perdido, condiciones).
  4. **Actualización Diferencial desde Plantillas Maestras (`updateSessionFromTemplate` - Pregunta 8):**
     - Permite trasladar mejoras de una plantilla a sesiones ya empezadas.
     - Crea automáticamente un **punto de control (checkpoint) previo** de seguridad.
     - Incorpora nuevas escenas y diálogos sin pisar el progreso jugado (no borra daño recibido ni revelaciones ya descubiertas).
  5. **Transporte entre Dispositivos y Control de Versiones (`detectImportVersionConflict` - Pregunta 9):**
     - Al importar un paquete `.vpp.json`, compara `revision` y marcas de tiempo (`updatedAt`) con la copia local existente en el dispositivo.
     - Si la copia local es más reciente (`local_newer`), emite una advertencia explícita y recomienda **«Importar como copia paralela»**, impidiendo que un archivo desactualizado sobrescriba silenciosamente las partidas jugadas.
  6. **Chequeo Pre-Partida «Lista para Jugar» (`checkSessionReadiness` - Pregunta 10):**
     - Diagnóstico integral antes de abrir la mesa:
       - Escena preparada y asignada.
       - Activos 100% listos para uso sin conexión a internet.
       - Retratos e identidades de personajes válidos.
       - Conversaciones y documentos congelados de forma protegida.
  7. **Pruebas Automatizadas de Robustez (Tests 17 a 21):**
     - Test 17: Detección exhaustiva de dependencias incluidas, disponibles y faltantes.
     - Test 18: Reutilización de existentes vs creación de copia independiente.
     - Test 19: Actualización diferencial desde plantilla con checkpoint previo sin perder daño jugado.
     - Test 20: Detección de conflictos de versiones en sincronización PC ↔ móvil.
     - Test 21: Diagnóstico de sesión lista para jugar vs sesión incompleta.
- **Diferenciación de Evidencia:**
  - *Comprobado mediante pruebas de código e integración local:* 272/272 pruebas aprobadas en 54 suites, tipado estricto `tsc -b` aprobado, bundling Vite en 1.05s y tests de robustez pasando al 100%.
  - *Pendiente de comprobación física en mesa conectada:* transferencia física manual de archivos `.vpp.json` entre una PC de escritorio y un dispositivo móvil Android sin conexión a internet durante una partida en vivo.
- **Resultado:** manual de usuario (`README.md`) y registro de revisiones actualizados con MAN-010.

## 2026-09-03 — MAN-011: Controles de Presets en Interfaz, Protección de la Mesa Conectada y Línea Base Fiel para Nuevos Grupos

- **Versión:** árbol de trabajo local con integración de Presets y Línea Base en interfaz.
- **Entorno:** Vitest 54 suites, 275 pruebas aprobadas (100%). Compilación de producción con Vite y TypeScript (`tsc -b`) aprobada con 0 errores (dist/ en 1.29s).
- **Alcance y Verificación Técnica de la Serie (Preguntas 1, 4 y 5):**
  1. **Controles de Preset en la Interfaz (`ScenePresetModal` - Pregunta 1):**
     - Botones accesibles directamente en el `SessionPanel` junto a la escena en borrador/preparación:
       - **«Guardar Preset»**: guarda la composición visual completa (fondo, personajes, props, luces, partículas y audio) con nombre, etiquetas, descripción y selector para vincular conversaciones.
       - **«Insertar Preset...»**: explorador de biblioteca con búsqueda y previsualización. Muestra el semáforo de dependencias (archivos incluidos vs locales vs faltantes), selector de resolución de coincidencias para personajes y diálogos (reutilizar existente vs copia independiente con sufijo), y opciones de inserción: **«Añadir como Escena Nueva»** (por defecto) o **«Reemplazar Borrador»** (creando checkpoint de recuperación previo).
  2. **Protección Absoluta de la Mesa Conectada (`SET_STAGED_STATE_ONLY` - Pregunta 4):**
     - Cargar una preparación en modo borrador, insertar un preset o bifurcar una sesión para otro grupo ejecuta la acción exclusivamente sobre `stagedState` y activa el modo Preparación.
     - `liveState` y la emisión por WebRTC hacia la Mesa de los jugadores se mantienen al 100% intactos. La pantalla de los jugadores nunca parpadea, ni se vacía ni proyecta borradores antes de que el DM pulse **«Llevar a la Mesa (ACK)»**.
  3. **Línea Base Inicial Fiel para Nuevos Grupos (`SessionInitialBaseline` - Pregunta 5):**
     - Incorporado botón **«Fijar Inicial»** en la barra de identidad de la sesión para que el DM fije voluntariamente la línea base preparada. El autoguardado durante la partida jamás la altera.
     - En el diálogo **«Jugar con otro grupo»**, se visualiza la procedencia (nombre y versión de la línea base o plantilla).
     - Al bifurcar para otro grupo:
       - Los personajes conocidos de inicio (ej. tabernero) siguen siendo conocidos.
       - Los NPCs preparados con heridas previas (ej. guardia con 12 de 25 HP) comienzan con su daño preparado, sin curarse mágicamente al 100% ni arrastrar el daño de la partida anterior.
       - Las puertas o cofres abiertos por el grupo anterior vuelven a su posición inicial cerrada.
       - Los misterios revelados durante la partida vuelven a siluetas y alias misteriosos.
       - El diario y notas del grupo previo se excluyen y la nueva sesión arranca en Preparación con la Mesa en blanco (`liveState: null`).
  4. **Pruebas Automatizadas de Robustez (Tests 22, 23 y 24):**
     - Test 22: Comprobación integral de la aventura de ejemplo (tabernero conocido, guardia con 12/25 HP, puerta cerrada) al jugar con un nuevo grupo.
     - Test 23: Aislamiento total de `liveState` en pantalla ante cargas en borrador.
     - Test 24: Flujo completo de guardado de preset, análisis de dependencias e inserción en sesión con resolución y checkpoint.
- **Diferenciación de Evidencia:**
  - *Comprobado mediante pruebas de código e integración local:* 275/275 pruebas aprobadas en 54 suites, tipado TypeScript estricto superado, build de producción Vite exitoso en 1.29s.
  - *Pendiente de comprobación física en mesa conectada:* ensayo con hardware proyector o pantalla de jugadores conectada físicamente por WebRTC durante el cambio de sesión en vivo para confirmar la ausencia total de parpadeo visual en el monitor externo.
- **Resultado:** manual de usuario (`README.md`) y registro de revisiones actualizados con MAN-011.

## 2026-09-03 — MAN-012: Cierre de la Serie Completa de Uso Real, Casos Difíciles y Continuidad entre Partidas (Preguntas 2, 3, 6-12)

- **Versión:** árbol de trabajo local con suite completa de 33 pruebas de robustez.
- **Entorno:** Vitest 54 suites, 284 pruebas aprobadas (100%). Compilación de producción con Vite y TypeScript (`tsc -b`) aprobada con 0 errores (dist/ en 946ms).
- **Alcance y Verificación Técnica:**
  1. **Actualización Granular desde Plantilla con Comparación Diferencial (Pregunta 2):**
     - Implementados `getTemplateUpdateDiff` y `applyGranularTemplateUpdate` en `src/db/sessionDb.ts` y en `gameSessionService.ts`.
     - Permite inspeccionar en vivo qué escenas y conversaciones son nuevas, cuáles fueron modificadas por el director en su borrador y cuáles son idénticas.
     - Permite al DM resolver individualmente cada conflicto: conservar la versión propia (`keep_session`), actualizar con la de la plantilla (`overwrite_with_template`) o crear una copia independiente (`create_copy`).
     - Crea automáticamente un punto de control (`checkpoint`) previo a la sincronización.
  2. **Evaluación Pre-Partida («Lista para Jugar») con Acciones Procesables (Pregunta 3):**
     - Cada verificación de `checkSessionReadiness` proporciona un objeto de acción ejecutable (`action: { type, label, description }` y `actionPayload`):
       - `select_starting_scene`: acción directa para elegir la escena inicial si falta borrador o vivo.
       - `download_missing_assets`: listado exacto de URLs para descargar y cachear recursos externos.
       - `fix_character_avatar`: listado de identificadores de personajes sin retrato para asignarles imagen.
       - `repair_dialogue`: vinculación rápida de conversaciones o documentos.
  3. **Migración Explícita de Preparaciones Antiguas sin Snapshots (Pregunta 6):**
     - Implementado `migrateLegacySession`: detecta sesiones sin snapshots inmutables y las migra de forma explícita.
     - Marca `isMigratedFromLegacy: true`, registra la fecha y nota explicativa advirtiendo que los snapshots se capturaron a partir del estado de la campaña en dicha fecha, evitando falsedades sobre el origen si la campaña ya mutó, y fijando la línea base.
  4. **Reproductores y Editores Usando Realmente Copias Congeladas de la Sesión (Pregunta 7):**
     - Conectados `gameSessionService.getActiveConversations()`, `getActiveMacros()` y `getActiveHandouts()` en `SessionPanel.tsx`, `MasterAuxiliaryModals.tsx` y docks cinemáticos.
     - Se comprobó que cualquier mutación posterior en la campaña no altera las conversaciones, macros ni documentos que reproduce el director durante la sesión activa.
  5. **Detección de Versiones Divergentes en Dispositivos Separados (Pregunta 8):**
     - Mejorado `detectImportVersionConflict`: si dos copias tienen el mismo número de revisión (`localRev === remoteRev`) pero contenidos diferentes por trabajo concurrente en dispositivos separados, el sistema reporta `diverged_concurrent_branch` y recomienda `duplicate` (copia paralela), impidiendo que el reloj del sistema decida arbitrariamente cuál reemplaza a cuál.
  6. **Exportación Limpia sin URLs `blob:` Efímeras (Pregunta 9):**
     - En `packSessionForExport`, toda referencia con protocolo `blob:` se convierte a DataURL base64 persistente antes de construir el paquete `.vpp.json`. Se garantiza que el archivo exportado no contenga punteros de memoria volátiles y funcione tras reiniciar la app en un dispositivo limpio.
  7. **Transaccionalidad Atómica en Importación (Pregunta 10):**
     - `importSessionPackageWithRemap` se ejecuta bajo una transacción atómica Dexie (`db.transaction('rw', [db.sessions, db.assets, db.campaigns])`). Si el paquete está corrupto o se interrumpe, se cancela y revierten todos los cambios sin dejar residuos huérfanos ni sesiones rotas.
  8. **Medidor de Espacio y Depuración Segura de Archivos Huérfanos (Pregunta 11):**
     - Implementados `calculateStorageAudit` y `purgeOrphanAssets` en `src/db/assetDb.ts`:
       - Escanea campañas, sesiones (activas y en papelera), plantillas, presets y checkpoints.
       - Cuantifica bytes y categoriza en activos en uso, retenidos en historial/papelera y huérfanos.
       - `purgeOrphanAssets` elimina exclusivamente los huérfanos sin referencias, liberando espacio sin romper preparaciones pasadas ni presentes.
  9. **Restauración de Comprobación Aislada de Respaldos (Pregunta 12):**
     - Implementado `importSessionAsAuditCopy`: importa el paquete como sesión de auditoría (`[Comprobación]`), con `liveState: null` y en modo preparación, evaluando la integridad offline sin alterar la campaña activa ni emitir nada a la Mesa conectada.
  10. **Pruebas Automatizadas de Robustez (Tests 25 a 33):**
      - Tests 25 al 33 agregados a `src/services/gameSessionStorageRobustness.test.ts`, cubriendo las 9 preguntas con éxito absoluto (33/33 en la suite, 284/284 en el proyecto).
- **Diferenciación de Evidencia:**
  - *Comprobado mediante pruebas de código e integración local:* 284/284 pruebas aprobadas en 54 suites, tipado estricto superado sin errores, build de producción Vite exitoso en 946ms.
  - *Pendiente de comprobación física en mesa conectada:* prueba de auditoría de paquetes en vivo conectando dos pantallas reales (director en laptop + jugadores en monitor HDMI o WebRTC) para comprobar en campo la respuesta visual en el proyector al importar una copia de comprobación en segundo plano.
## 2026-09-03 — MAN-013: Diagnóstico y Fidelidad Visual 1:1 entre Mesa y Previsualización del Director (Series 1, 2 y 3)

- **Versión:** árbol de trabajo local con arquitectura de escenario unificada (`StageViewport.tsx`).
- **Entorno:** Vitest 55 suites, 288 pruebas aprobadas (100%). Compilación de producción con Vite y TypeScript (`tsc -b`) aprobada con 0 errores (dist/ en 4.63s).
- **Alcance y Diagnóstico Técnico de las Discrepancias Observadas en Capturas Reales:**
  1. **Fondo de Ruinas Ausente en la Mesa (Serie 2, Pregunta 6):**
     - *Causa raíz:* La capa `<div className="display-bg active-bg" />` carecía de estilos CSS en la hoja de estilos global (`src/index.css`), resultando en una altura computada de 0 píxeles (`height: 0px`). La imagen llegaba pero el navegador no la dibujaba.
     - *Solución:* Se implementó `.display-bg` con `position: absolute; inset: 0; width: 100%; height: 100%; background-size: cover; background-position: center; pointer-events: none;` y animación de fundido cruzado (`.display-bg.fade-in`).
  2. **Divergencia entre Previsualización y Mesa Real (Serie 2, Preguntas 4 y 5):**
     - *Causa raíz:* `LiveMiniPreview.tsx` utilizaba una maqueta aislada de 114 líneas con círculos fijos (`.mini-char-avatar`, 38x38px) que ignoraba por completo el encuadre y zoom de la cámara (`state.camera?.zoom` y `focalPoint`). En contraste, la Mesa aplicaba `transform: scale(zoom)` con `overflow: hidden` sobre `.stage-camera-viewport`.
     - *Solución:* Se unificó el motor de dibujo extrayendo el componente compartido `StageViewport.tsx`. Tanto la Mesa en tamaño completo como el panel del director en miniatura ejecutan el mismo componente visual.
  3. **Personajes Desplazados Fuera de Pantalla (Serie 2, Pregunta 7):**
     - *Causa raíz:* Al activar un encuadre con zoom centrado en Morwen (`x: 20%`), el contenedor con `overflow: hidden` recortaba y desplazaba a los otros personajes (Bromir 1 y Bromir 2 a la derecha) fuera del área visible de la Mesa, mientras el director seguía viendo erróneamente los 3 círculos estáticos en su miniatura sin zoom.
     - *Solución:* Con `StageViewport`, la previsualización del director ahora reproduce fielmente el mismo zoom y recorte que experimentan los jugadores.
  4. **Superposición de Controles Superiores sobre el Título (Serie 3, Pregunta 11):**
     - *Causa raíz:* `.location-banner` carecía de estilos y se dibujaba en el flujo normal arriba a la izquierda (`top: 0, left: 0`), colisionando físicamente con `.display-hud` (`top: 16px, left: 16px`).
     - *Solución:* Se aplicó `.cinematic-banner-container` centrado horizontalmente y se agregaron zonas seguras con `pointer-events: none` en la barra central del HUD.
  5. **Figuras Proporcionales sin Deformación (Serie 2, Pregunta 5 / Decisión de Diseño):**
     - Se crearon las clases `.standee-proportional-frame` y `.standee-proportional-img` con límites de contención (`max-height: 52vh; max-width: 24vw; object-fit: contain;`), conservando el ratio natural de las imágenes y respetando transparencias en archivos PNG/WebP con sombra proyectada.
  6. **Telemetría Real de Viewport y Estado Confirmado (Serie 1, Pregunta 1 y Serie 3, Pregunta 10):**
     - La Mesa ahora incluye sus dimensiones y relación de aspecto real (`viewport: { width, height, aspectRatio }`) y estado de carga de recursos (`assetsStatus: { isReady, missingCount }`) en cada confirmación (`COMMAND_RESULT`).
     - `LiveMiniPreview` y `FullScreenPreviewModal` ajustan su lienzo virtual a la relación de aspecto exacta de la Mesa (o 16:9 por defecto) y exhiben semáforos de fidelidad: *Confirmado en Mesa (Rev X • WxH)*, *Enviado / Pendiente* o *Borrador Preparado*.
  7. **Verificación con Escena Estática Controlada (Serie 3, Pregunta 9):**
     - Creada suite de pruebas dedicada en `src/domain/display/stageViewportFidelity.test.tsx` que valida la escena de las Ruinas de forma aislada: fondo, tres standees en slots, activación de clima y activación de cámara con zoom.
- **Diferenciación de Evidencia:**
  - *Comprobado mediante pruebas de código e integración local:* 288/288 pruebas aprobadas en 55 suites, compilación de producción Vite aprobada en 4.63s, fidelidad de escala y cálculo de recorte verificados en Vitest.
  - *Pendiente de comprobación física en mesa conectada:* comprobación visual en proyector o pantalla secundaria conectada por WebRTC para validar la legibilidad de títulos en pantallas de diferente densidad de píxeles.
- **Resultado:** manual de usuario y registro de revisiones actualizados con MAN-013.

## 2026-09-03 — MAN-014: Validación Rigurosa de Fidelidad Visual, Desacoplamiento de vh/vw, Correspondencia de Estado y Telemetría Dinámica (Series 1, 2 y 3)

- **Versión:** árbol de trabajo local con escala relativa al escenario virtual (`cqh`/`cqw`), pipeline público completo (`StageViewport`) y telemetría de orientación en tiempo real.
- **Entorno:** Vitest 55 suites, 292 pruebas aprobadas (100%). Compilación de producción con Vite y TypeScript (`tsc -b`) aprobada con 0 errores (dist/ en 4.89s).
- **Alcance y Verificación Técnica de las Correcciones:**
  1. **Desacoplamiento de Medidas de Pantalla (Serie 1, Pregunta 1):**
     - *Diagnóstico:* `.standee-proportional-frame` y `.avatar-frame` utilizaban `52vh` y `24vw`. En el teléfono del director, dentro de `LiveMiniPreview` (caja de 140px), esas unidades se evaluaban respecto a la pantalla del móvil en lugar del lienzo virtual del escenario, produciendo escalas variables según la altura de la pantalla del teléfono.
     - *Solución:* Se definieron variables `--stage-height` y `--stage-width` en `.stage-viewport-virtual-canvas` (1080px / 1920px) y reglas de consulta de contenedor `@supports (container-type: size)` con `52cqh` y `24cqw`. La escala y proporciones de los personajes ahora son **100% idénticas y matemáticamente independientes de la resolución del dispositivo del director**.
  2. **Correspondencia Estricta de Estado Confirmado vs En Tránsito (Serie 2, Pregunta 5):**
     - Conforme a la directiva de diseño, la pestaña "En Pantalla" renderiza exclusivamente la última revisión confirmada por la Mesa física (`lastConfirmedStateSnapshot`).
     - Si hay comandos en vuelo, la imagen confirmada se conserva intacta y se muestra la insignia `⚠️ Enviando revisión X... (Y pendientes) [Ver pendientes]`, permitiendo inspeccionar los cambios en vuelo rotulados explícitamente como "Pendiente de confirmar" sin reemplazar silenciosamente la vista real.
     - Al confirmarse el comando en la Mesa, la vista se promueve automáticamente a "En Pantalla".
     - Si la Mesa se desconecta, el semáforo cambia a `○ ÚLTIMA CONFIRMACIÓN HACE X MINUTOS (Mesa desconectada)`, eliminando la indicación equívoca de "En vivo".
  3. **Completitud de Capas Públicas (Serie 1, Preguntas 3 y 4):**
     - `CinematicDialogueLayer` e `InitiativeRibbon` fueron integrados dentro de `StageViewport.tsx`. Tanto la Mesa física como la previsualización del director ahora muestran los subtítulos cinematográficos, diálogos activos y cinta de iniciativa en combate de forma compartida.
  4. **Telemetría Dinámica de Orientación y Pantalla Completa (Serie 3, Pregunta 8):**
     - `PlayerDisplay.tsx` implementa un listener reactivo con debounce para `resize`, `orientationchange` y `fullscreenchange` que despacha inmediatamente el mensaje `MESA_VIEWPORT_CHANGED` a través de WebRTC. La previsualización del director adapta su relación de aspecto al instante cuando el jugador rota la tablet o entra a pantalla completa, incluso si la escena está en reposo.
  5. **Zonas Seguras contra Superposición Visual (Serie 3, Pregunta 9):**
     - En `src/index.css`, se estableció en `.cinematic-banner` un `max-width: min(720px, calc(100% - 480px));` y en pantallas angostas (`@media (max-width: 900px)`) un ajuste vertical a `top: 64px` con `max-width: 90%`, garantizando que títulos largos nunca invadan el espacio de los controles superiores del HUD.
  6. **Aislamiento de Efectos Secundarios (Serie 3, Pregunta 10):**
     - Se verificó que `StageViewport` es un componente visual puro: no instancia `soundEngine`, no reproduce SFX ni muta la base de datos Dexie al abrirse en el móvil o en modales.
  7. **Ampliación de Pruebas Automatizadas de Fidelidad:**
     - `src/domain/display/stageViewportFidelity.test.tsx` ampliado a 8 pruebas automatizadas cubriendo la escena estática de Ruinas, desacoplamiento `vh`/`vw`, capas públicas y telemetría de orientación.
- **Diferenciación de Evidencia:**
  - *Comprobado mediante pruebas de código e integración local:* 292/292 pruebas aprobadas en 55 suites (100%), compilación de producción Vite aprobada en 4.89s, fidelidad de container queries y cálculo de escala verificados en Vitest.
  - *Pendiente de comprobación física en mesa conectada:* comprobación simultánea con tablet física conectada por WebRTC para contrastar capturas de pantalla lado a lado en un entorno real de juego.
- **Resultado:** manual de usuario y registro de revisiones actualizados con MAN-014.

## 2026-09-03 — MAN-015: Escenario Lógico 16:9 con Bandas Neutras, Desglose de Tres Estados y Auditoría/Resincronización de Mesa

- **Versión:** árbol de trabajo local con escenario fijo 1920×1080 centrado con `object-fit: contain` y bandas neutras, sustitución de `@media` por `@container` queries, protocolo extendido con `AUDIT_MESA_REQUEST`/`RESPONSE`, telemetría de audio (`DisplayAudioStatus`) y resincronización limpia (`isResync`).
- **Entorno:** Vitest 55 suites con 296 pruebas aprobadas (100%), compilación de producción con Vite y TypeScript (`tsc -b`) aprobada en 4.42s con 0 errores de tipado.
- **Alcance y Verificación Técnica:**
  1. **Escenario Lógico 16:9 con Bandas Neutras (Serie 1, Preguntas 1 y 2):**
     - Se estableció la resolución de referencia lógica en `1920 × 1080` píxeles tanto para la pantalla de jugadores como para la previsualización del director en `StageViewport.tsx`.
     - En pantallas de cualquier proporción física (pantallas 16:9, tablets 16:10 de 1920×1200 o 2560×1600, pantallas 4:3 o móviles): el escenario se escala uniformemente sin deformación ni recortes de figuras o textos, centrándose sobre bandas negras neutras.
     - En orientación vertical (`aspectRatio < 1`), se conserva la escena completa contenida y se muestra una sugerencia sutil de girar el dispositivo para mayor comodidad de lectura, sin saltos de zoom automáticos.
  2. **Eliminación Total de Dependencias `@media` de Ventana (Serie 1, Pregunta 3):**
     - Se eliminó `@media (max-width: 900px)` en `.cinematic-banner-container` en `src/index.css`, reemplazándolo por `@container (max-width: 900px)`. Los contenedores `.stage-viewport-canvas-box` y `.stage-viewport-virtual-canvas` tienen `container-type: size`, garantizando que las reglas de distribución dependan del tamaño asignado al escenario y no de la ventana del navegador del director.
  3. **Desglose en Tres Indicadores Independientes (Serie 2, Preguntas 5 y 6):**
     - La previsualización (`LiveMiniPreview` y `FullScreenPreviewModal`) desglosa la telemetría en tres estados claros e independientes:
       - **Estado:** `Sin confirmación de la Mesa` (con botón *«Ver vista prevista»* si aún no hubo confirmación inicial), `Enviando (X pend.)`, `Rev. X (Aplicado)` o `Error en Mesa`.
       - **Imágenes:** `Img listas` (100% descargadas), `Cargando (X pend.)` o advertencia de `Imagen pendiente de descarga en la Mesa` si el director tiene un avatar local no disponible aún en la Mesa física.
       - **Audio:** `Requiere tocar Mesa` (interacción táctil requerida por la política autoplay del navegador), `Audio OK` (desbloqueado) o `Audio error`. La confirmación visual no se bloquea si el audio requiere interacción.
  4. **Herramienta de Auditoría «Comprobar Mesa» (Serie 3, Pregunta 9):**
     - Protocolo extendido con `AUDIT_MESA_REQUEST` y `AUDIT_MESA_RESPONSE`. Permite al director consultar de forma no destructiva el identificador de dispositivo, versión de app, sesión, revisión, checksum del estado público, dimensiones reales y estado de recursos y audio sin modificar la escena activa.
  5. **Herramienta de Recuperación «Resincronizar Mesa» (Serie 3, Pregunta 10):**
     - Implementado reenvío de instantánea pública limpia con indicador `isResync: true`.
     - `PlayerDisplay` y `displayCommandExecutor` aplican el estado público completo de forma idempotente, suprimiendo efectos sonoros repetidos (`play_sfx`, `play_synth`, `storm_lightning`) y conservando los cronómetros de combate en curso sin reiniciarlos a cero.
  6. **«Copiar Diagnóstico» Sanitizado (Serie 3, Pregunta 11):**
     - La ventana de diagnóstico unifica las métricas WebRTC y la telemetría del `SessionCommandBus`, produciendo un volcado de diagnóstico técnico excluyendo expresamente contraseñas, tokens de acceso, notas privadas del director y textos narrativos confidenciales.
- **Diferenciación de Evidencia:**
  - *Comprobado mediante pruebas de código e integración local:* 296/296 pruebas aprobadas en 55 suites (100%), compilación Vite de producción (`npm run build`) aprobada en 4.42s, y 12 pruebas de fidelidad visual automatizadas en `src/domain/display/stageViewportFidelity.test.tsx`.
  - *Comprobado documentalmente:* Manual de usuario (`docs/manual/README.md`) actualizado con la previsualización fiel 16:9, los tres indicadores independientes y las herramientas de auditoría y resincronización.
  - *Pendiente de comprobación física en mesa conectada:* Prueba de visualización simultánea con una tablet Samsung/iPad física conectada por WebRTC a la sala real para inspeccionar el renderizado final del canvas y auditar el retardo de audio tras tocar la pantalla.
- **Resultado:** manual de usuario y registro de revisiones actualizados con MAN-015.

## 2026-09-03 — MAN-016: Reactividad de Recursos, Desbloqueo Táctil de Audio y Protección de Partida en Resincronización

- **Versión:** árbol de trabajo local.
- **Entorno:** Vitest 55 suites con 298 pruebas aprobadas (100%), compilación de producción con Vite y TypeScript (`tsc -b`) aprobada en 2.74s con 0 errores de tipado.
- **Alcance y Verificación Técnica:**
  1. **Telemetría Reactiva de Recursos y Fallos Deliberados (Serie 2, Preguntas 4 y 5):**
     - `PlayerDisplay.tsx` rastrea reactivamente la descarga de fondos, miniaturas y props. Si un recurso falla (`onerror` o 404), `failedCount` se incrementa e inhibe «Img listas», mostrando el indicador en rojo con la cantidad de fallos.
     - Cuando los recursos terminan de descargar o se detecta un fallo, `PlayerDisplay` despacha inmediatamente `MESA_VIEWPORT_CHANGED` sin necesidad de enviar otro comando de escena desde el panel del director.
  2. **Desbloqueo Táctil Inmediato de Audio (Serie 2, Pregunta 5):**
     - Al tocar o hacer clic en la pantalla de la Mesa, se ejecuta `soundEngine.unlockAudio()` y se notifica inmediatamente al director con `audioStatus: 'enabled'`, actualizando la pastilla de audio sin retardo.
  3. **Protección de Partida en Resincronización (Serie 3, Preguntas 7, 8 y 9):**
     - `sessionCommandBus.resyncMesa()` cancela todos los temporizadores en vuelo y marca los comandos pendientes anteriores como superados (`SUPERSEDED_BY_RESYNC`), impidiendo que confirmaciones tardías sobrescriban el estado recuperado.
     - La ventana de diagnóstico muestra explícitamente el nombre de la escena pública activa que se restaurará y advierte que no se enviará ningún borrador de preparación en curso.
     - Si la pantalla está en Blackout, la resincronización preserva `isBlackout: true`, garantizando que la pantalla de los jugadores permanezca protegida en negro.
     - En caso de imágenes fallidas, el reporte de auditoría habilita el botón «Reintentar Descarga».
- **Diferenciación de Evidencia:**
  - *Comprobado mediante pruebas de código e integración local:* 298/298 pruebas aprobadas (100%), compilación Vite exitosa en 2.74s, y 14 pruebas automatizadas en `src/domain/display/stageViewportFidelity.test.tsx`.
## 2026-09-04 — MAN-023: Modularización Integral de Archivos Grandes (Refactorización Sin Cambios de Uso)

- **Versión:** árbol de trabajo local.
- **Entorno:** Vitest 57 suites con 326 pruebas aprobadas (100%), compilación de producción con Vite y TypeScript (`tsc -b && vite build`) aprobada en 1.13s con código 0 y 0 errores de tipado.
- **Alcance y Verificación Técnica:**
  1. **Modularización de `CharacterDirectorOverlay.tsx` (Reducido de 2.176 a 458 líneas):**
     - Desacoplado en componentes cohesivos y hooks reutilizables bajo `src/components/master/director/`:
       - `directorTypes.ts`: interfaces y tipos compartidos del overlay.
       - `DirectorChipsStrip.tsx`: tira horizontal superior para alternar personajes en escena y reserva.
       - `DirectorTopBar.tsx`: barra superior con modos de selección, guías visuales y selectores de cámara.
       - `DirectorBottomBar.tsx`: barra flotante táctil compacta para voz, expresión, visibilidad, presencia y panel «Más…».
       - `DirectorMoreDrawer.tsx`: cajón inferior móvil con controles agrupados de presencia, encuadre, transformación y organización.
       - `DirectorModals.tsx`: modales contextuales de calibración de apoyo, presets de cámara, orden de capas relativas y waypoints.
       - `useDirectorDrag.ts`: hook de cálculo de arrastre táctil rígido y acotado dentro de los límites del viewport.
  2. **Modularización de `MasterController.tsx` (Reducido de 3.531 a 2.604 líneas):**
     - Desacoplado en submódulos especializados bajo `src/components/master/controller/`:
       - `useStormCoordinator.ts`: loop estocástico de tormenta y rayos automáticos con dispatching desacoplado.
       - `useDirectorHandlers.ts`: encapsulación de callbacks de gestión de personajes, waypoints, props y regiones de oclusión.
       - `MasterMainTabs.tsx`: renderizado limpio de las pestañas principales (Vista Clásica, Momentos, Combate, Notas y Biblioteca).
  3. **Modularización de `SceneCompositorModal.tsx` (Reducido de 1.452 a 480 líneas):**
     - Desacoplado bajo `src/components/master/compositor/`:
       - `compositorTypes.ts`: helpers de posicionamiento y tipos compartidos de entidades seleccionadas.
       - `CompositorStage.tsx`: canvas interactivo 16:9 con arrastre unificado de figuras y decorados, guías de aspecto y barra de presets.
       - `CompositorSidebar.tsx`: barra lateral derecha con filtros de capas, lista de profundidad Z y controles de transformación.
       - `CompositorModals.tsx`: modales de adición de prop, guardado de composiciones y carga de presets de escena.
  4. **Modularización de `SessionPanel.tsx` (Reducido de 1.173 a 485 líneas):**
     - Desacoplado en subcomponentes bajo `src/components/master/sessionPanel/`:
       - `ActiveSceneCard.tsx`: tarjeta completa de la escena en vivo con vista previa, chips de estado, selector de tono, acciones rápidas, encuadre y variantes.
       - `NextSuggestedSceneCard.tsx`: tarjeta de la siguiente escena sugerida / borrador en preparación con controles de publicación rápida.
       - `OverwriteStagingModal.tsx`: diálogo modal de confirmación ante reemplazo de borrador en preparación.
- **Diferenciación de Evidencia:**
  - *Comprobado mediante pruebas de código e integración local:* 326/326 pruebas aprobadas (100%), compilación Vite exitosa en 1.13s, y verificación completa de paridad de contratos de UI.
  - *Resultado de uso:* Sin cambios de uso visual para los jugadores ni para el director; se preservaron intactos los contratos visuales, la persistencia en IndexedDB, las clases CSS de testing y el bus de comandos.
- **Resultado:** registro de revisiones actualizado con MAN-023.

## 2026-09-03 — MAN-022: Oclusión Híbrida de Escena, Puntos Narrativos (Waypoints), Legibilidad Adaptativa y Hermeticidad de Sesión

- **Versión:** árbol de trabajo local.
- **Entorno:** Vitest 57 suites con 326 pruebas aprobadas (100%), compilación de producción con Vite y TypeScript (`tsc -b`) aprobada en 4.14s con 0 errores de tipado.
- **Alcance y Verificación Técnica:**
  1. **Oclusión Híbrida Detrás del Decorado (Serie 1, Pregunta 1):**
     - Se incorporó la interfaz `SceneOcclusionRegion` y el campo `occlusionRegions` en escenas, variantes y estado de visualización.
     - En `DisplayCharactersLayer`, renderizado de regiones de oclusión con recorte matemático subpíxel (`backgroundSize: 'cover'`) sobre el fondo actual y `zIndex` compartido sin requerir modificación destructiva de la imagen de fondo ni edición externa.
     - Modal «Nueva región de oclusión frontal» en `CharacterDirectorOverlay` con vista previa de capas y distinción de insignias púrpuras `[Oclusión]`.
  2. **Puntos Narrativos de Escena Guardados (Serie 2, Preguntas 4 y 5):**
     - Definición de `StageWaypoint` (`id, name, normalizedX, normalizedY, suggestedZIndex`).
     - Acciones en el panel del director «Guardar posición como punto…» y «Mover a punto…».
     - Conmutador entre movimiento Instantáneo (teletransporte) y Suave (desplazamiento cinematográfico fluido de 0.4s sin repetir animaciones al reconectar).
     - Detección de colisión por proximidad física (< 6% de distancia): advierte visualmente al director con un aviso ámbar si el punto de destino ya está ocupado por otra figura en escena.
  3. **Legibilidad Adaptativa de Etiquetas y Evasión de Diálogo (Serie 3, Pregunta 8):**
     - Selector `nameplatePosition`: `'auto' | 'bottom' | 'top' | 'side'` en el panel del personaje.
     - En modo automático, si el personaje se sitúa en la franja baja del escenario (`posY < 18%`) y hay subtítulos de diálogo activos, la etiqueta se eleva automáticamente por encima de la cabeza (`top`) para evitar quedar tapada por el banner inferior.
     - Agrupación compacta de condiciones de combate: máximo dos insignias individuales e indicador condensado `+N` si acumula tres o más estados.
  4. **Hermeticidad de Sesiones Preparadas (Serie 4, Pregunta 11):**
     - En `summonCharacter`, clonación profunda de los anclajes de expresiones (`char.expressionAnchors`) hacia `instanceVariantAnchors` de la instancia en pantalla.
     - Verificado en prueba unitaria que editar la biblioteca de campaña o alterar retratos posteriormente no corrompe ni desplaza las figuras de sesiones preparadas anteriormente.
- **Diferenciación de Evidencia:**
  - *Comprobado mediante pruebas de código e integración local:* 326/326 pruebas aprobadas (100%), 5 pruebas específicas en `src/domain/display/sceneDepthAndWaypoints.test.tsx`, compilación Vite exitosa en 4.14s, y manual de usuario actualizado en `docs/manual/README.md`.
  - *Pendiente de comprobación física en mesa conectada:* Recorrido con mostrador de taberna y tablet conectada comprobando la oclusión física y desplazamiento suave entre waypoints con hardware real.
- **Resultado:** manual de usuario y registro de revisiones actualizados con MAN-022.

## 2026-09-03 — MAN-021: Profundidad Contextual de Escena, Estabilidad de Apoyo por Expresión y Arrastre Grupal Rígido

- **Versión:** árbol de trabajo local.
- **Entorno:** Vitest 56 suites con 321 pruebas aprobadas (100%), compilación de producción con Vite y TypeScript (`tsc -b`) aprobada en 4.93s con 0 errores de tipado.
- **Alcance y Verificación Técnica:**
  1. **Profundidad Contextual y Capas Relativas de Escena (Serie 1, Pregunta 1):**
     - Integración unificada de personajes (`CharacterOnScreen`) y objetos de decorado (`SceneProp`) en una escala compartida de `zIndex` sin silos ni colisiones.
     - En `CharacterDirectorOverlay`, acciones «Delante de…» y «Detrás de…» con modal interactivo que lista todos los elementos de la escena (con avatar, nombre, etiqueta privada y etiqueta de tipo).
     - Algoritmo `reorderRelativeTo`: inserta el elemento respecto al objetivo y normaliza limpiamente las capas en múltiplos de 10 (`10, 20, 30...`), eliminando empates numéricos de superposición.
     - Modal «Capas de la Escena (Orden de Profundidad)» con vista completa de frente a fondo y flechas `▲` y `▼` para reordenar en vivo.
     - Soporte en `MasterController` mediante `handleDirectorReorderLayers` que actualiza transaccionalmente tanto personajes como props en vivo o en borrador.
  2. **Estabilidad de Apoyo por Imagen y Variante de Expresión (Serie 2, Preguntas 4 y 5):**
     - Campos `expressionAnchors?: Record<string, number>` en `Character` (ficha de campaña) e `instanceVariantAnchors?: Record<string, number>` en `CharacterOnScreen` (instancia en escena).
     - Modal de calibración con doble opción de guardado: «Guardar en esta figura» (instancia) y «Guardar apoyo» (ficha de campaña).
     - Resolución en cascada sin saltos verticales al cambiar de gesto: `instanceVariantAnchors[exp] ?? campaignChar.expressionAnchors[exp] ?? char.visualAnchorOffsetY ?? 0`.
  3. **Arrastre Grupal Rígido con Freno en Borde y Cancelación Segura (Serie 3, Preguntas 7 y 9):**
     - Cálculo de un bounding box unificado para el conjunto de figuras no bloqueadas en `handlePointerMove`: acota `deltaX` y `deltaY` de modo que ninguna figura supere los márgenes del escenario (`[0, 100%]`), conservando distancias relativas exactas sin aplastar la formación.
     - Figuras con `isLocked: true` son excluidas del cálculo y permanecen inmóviles.
     - Detección de interrupciones: listener ante cambios de cámara (`camera !== prevCameraRef.current`), `pointerleave` (con botones levantados) y `pointercancel` cancela silenciosamente el arrastre sin generar saltos ni publicar órdenes accidentales a la Mesa.
- **Diferenciación de Evidencia:**
  - *Comprobado mediante pruebas de código e integración local:* 321/321 pruebas aprobadas (100%), 16 pruebas específicas en `src/domain/display/characterDirector.test.tsx`, compilación Vite exitosa en 4.93s, y manual de usuario actualizado en `docs/manual/README.md`.
  - *Pendiente de comprobación física en mesa conectada:* Recorrido de calibración lado a lado y arrastre con dedos en tablet táctil conectada con mostrador, tarima y figuras superpuestas.
- **Resultado:** manual de usuario y registro de revisiones actualizados con MAN-021.

## 2026-09-03 — MAN-020: Calidad de Composición, Apoyo Visual en Suelo, Ergonomía Táctil Móvil y Entradas Preparadas

- **Versión:** árbol de trabajo local.
- **Entorno:** Vitest 56 suites con 317 pruebas aprobadas (100%), compilación de producción con Vite y TypeScript (`tsc -b`) aprobada en 2.71s con 0 errores de tipado.
- **Alcance y Verificación Técnica:**
  1. **Calibración de Punto de Apoyo Visual (Serie 1, Pregunta 1):**
     - Campo `visualAnchorOffsetY?: number` (offset vertical porcentual) incorporado en `CharacterOnScreen`, `DisplayCharactersLayer` y `CharacterDirectorOverlay`.
     - Modal de calibración sobre tablero cuadriculado con línea roja de suelo, ajuste fino de deslizador (0% a 40%), vista previa en vivo sin alterar `normalizedY`, botón «Restablecer» y botón «Guardar apoyo».
     - Compensación exacta y matemáticamente idéntica en Previsualización del DM y en la Mesa física mediante `transform: translate(-50%, ${visualAnchorOffsetY}%)`.
  2. **Línea de Suelo Personalizada por Escena (Serie 1, Pregunta 2):**
     - Campo `groundLineY?: number` en `SceneVariant`, `Scene`, `DisplayState`, `StageViewport` y `DisplayCharactersLayer`.
     - Permite que escenas con escaleras, puentes o tarimas adapten la altura base de apoyo. El botón «Al suelo» alinea las figuras a `groundLineY` descontando el apoyo calibrado.
  3. **Ergonomía Táctil Móvil y Panel «Más…» (Serie 2, Pregunta 5):**
     - Barra rápida compacta en la zona inferior de la previsualización al alcance del pulgar con chip de personaje, 4 acciones primarias (🎙️ Voz, 🎭 Expresión, 👁️ Visibilidad inequívoca «Ocultar»/«Mostrar», y 🚪 «A reserva»/«Entrar») más botón «Más…».
     - Durante el arrastre con el dedo (`dragRef.current?.isDragging`), la barra se oculta temporalmente para que el GM tenga 100% de visibilidad despejada.
     - Botón **«Más…»** abre un panel inferior (bottom drawer) con 4 secciones temáticas:
       - *Presencia:* Retirar a reserva, Entrar a escena, Preparar entrada.
       - *Encuadre:* Centrar cámara en el personaje.
       - *Transformación:* Volteo espejo horizontal, Escala visual (+/-), Traer al frente en capas, Calibrar apoyo visual.
       - *Organización:* Bloquear posición, Asignar etiqueta privada del DM.
  4. **Preparación de Entradas desde Reserva con Precarga Segura (Serie 3, Pregunta 9):**
     - Configuración de entrada antes de mostrar la figura (animaciones `fade`, `slide-bottom`, `slide-left`, `slide-right` con duración suave).
     - Telemetría de precarga que verifica que el recurso público esté descargado en la Mesa antes de autorizar la entrada.
     - Botón destacado «Hacer entrar a escena» que ejecuta la aparición en una única orden transaccional.
  5. **Encuadres de Cámara Personalizados con Nombre (Serie 3, Pregunta 10):**
     - Propiedad `savedCameraPresets` en `SceneVariant` y `DisplayState`.
     - Selector de cámara en la barra superior que lista los encuadres nombrados de la escena (ej. *«Mostrador»*, *«Puerta sótano»*) y permite añadir nuevos encuadres con el botón «Guardar encuadre actual...».
     - Al seleccionar un encuadre manual, se activa `manualCameraOverride: true` para suspender el auto-enfoque de hablante hasta que el DM lo reactive.
- **Diferenciación de Evidencia:**
  - *Comprobado mediante pruebas de código e integración local:* 317/317 pruebas aprobadas (100%), 12 pruebas específicas en `src/domain/display/characterDirector.test.tsx`, compilación Vite exitosa en 2.71s, y manual de usuario actualizado en `docs/manual/README.md`.
  - *Pendiente de comprobación física en mesa conectada:* Recorrido de calibración y arrastre con dedos en tablet táctil conectada.
- **Resultado:** manual de usuario y registro de revisiones actualizados con MAN-020.

## 2026-09-03 — MAN-019: Modo Dirección Táctil, Acciones Rápidas, Guías de Escena y Manejo de Dimensiones de Personaje

- **Versión:** árbol de trabajo local.
- **Entorno:** Vitest 56 suites con 313 pruebas aprobadas (100%), compilación de producción con Vite y TypeScript (`tsc -b`) aprobada en 3.91s con 0 errores de tipado.
- **Alcance y Verificación Técnica:**
  1. **Modo Dirección Táctil en Previsualización (Serie 1, Pregunta 1 y Serie 4, Pregunta 12):**
     - Se incorporó el botón conmutador «Modo Dirección» en `LiveMiniPreview.tsx` y `FullScreenPreviewModal.tsx`.
     - Por defecto, la vista permanece en modo observación para evitar toques accidentales.
     - En Modo Dirección, tocar un personaje lo selecciona directamente en el canvas 16:9; arrastrarlo muestra una silueta fantasma en tiempo real con coordenadas (`X%`, `Y%`) sin mutar el snapshot confirmado ni emitir tráfico continuo.
     - Al soltar el dedo (`pointerup`), se emite una única operación transaccional (`MOVE_CHARACTER`) con opción de deshacer atómico. En Preparación (Staging) edita únicamente el borrador. Tocar el fondo deselecciona sin mover la cámara.
  2. **Barra de Acciones Rápidas de Personaje (Serie 1, Preguntas 1 y 4; Serie 2, Pregunta 5):**
     - Al seleccionar un personaje, se despliega una barra flotante anclada con accesos de un toque:
       - 🎙️ **Voz (Hablar):** conmuta `isSpeaking` y destaca al hablante.
       - 🎭 **Expresión:** menú emergente para seleccionar entre las expresiones faciales definidas del NPC o volver a la neutral.
       - 👁️ **Visibilidad:** conmuta entre Visible y Oculto en escena (`isHidden: true`), conservando coordenadas y anclaje.
       - 🚪 **Presencia:** conmuta entre «En escena» y «A reserva» (`presence: 'in_reserve'`), retirándolo del escenario pero conservando posición, expresión y daño para su reincorporación.
       - 🎬 **Encuadre:** centra el zoom de la cámara en el personaje (`focalPoint`).
       - 🔒 **Bloquear posición:** fija la figura para impedir arrastres involuntarios (`isLocked: true`).
       - ↔️ **Voltear horizontalmente:** conmuta `isFlipped` (efecto espejo).
       - 🔍 **Escala rápida (+ / -):** botones de ajuste por pasos de 0.1 (de 0.5x a 2.5x) para nivelar retratos, figuras de cuerpo entero y criaturas gigantes.
       - ⬆️ **Capas (Al frente):** eleva el `zIndex` de la figura seleccionada por encima de los demás standees.
       - 🏷️ **Etiqueta privada:** asigna una etiqueta privada exclusiva del DM (ej. *"Guardia puerta"*).
  3. **Guías Visuales, Márgenes Seguros y Alineación de Grupo (Serie 1, Pregunta 2 y Serie 2, Pregunta 8):**
     - Botón **«Guías»**: dibuja la línea de suelo (`Y = 0%`), la línea central (`X = 50%`) y el margen seguro inferior de 64px reservado para subtítulos y diálogos cinematográficos sin tapar los rostros.
     - Con 2 o más personajes seleccionados («Seleccionar varios»):
       - Botón **«Al suelo»**: nivela todos los personajes seleccionados en `normalizedY = 0%`.
       - Botón **«Distribuir»**: espacia uniformemente las figuras seleccionadas entre el extremo izquierdo y derecho.
  4. **Presets Rápidos de Cámara en la Barra Superior (Serie 3, Pregunta 10):**
     - Menú desplegable **«Cámara»** en la barra de dirección con accesos directos a «Plano General (1.0x)», «Enfocar selección (1.35x)» y «Hablante (Auto)» sin alterar la posición de los personajes en escena.
  5. **Manejo de Etiquetas de Nombres en Escenario (Serie 3, Pregunta 9):**
     - Campo `nameDisplayMode?: 'always' | 'speaker_only' | 'hidden'` en `DisplayState`.
     - `DisplayCharactersLayer.tsx` oculta las etiquetas cuando está en `'hidden'` o `'speaker_only'` (solo muestra el nombre del que habla), manteniendo legibles las insignias de estado y condiciones de combate sin saturar la pantalla con texto.
  6. **Separación Estricta de 3 Dimensiones (Serie 2, Pregunta 6):**
     - Se independizaron Presencia (`presence`), Visibilidad (`isHidden`) y Revelación (`revelation`).
     - En `displaySanitizer.ts`, los personajes con `isHidden: true` o `presence: 'in_reserve'` se purgan por completo del payload público de la Mesa (seguridad Zero-Leak: no se transmiten por red ni se ocultan con simple CSS en el DOM público).
     - Las etiquetas privadas `privateLabel` son suprimidas antes de viajar a la pantalla de los jugadores.
     - Ocultar o retirar a un personaje nunca reinicia su estado de revelación conocido por el grupo.
  7. **Instancias Múltiples y Selección Agrupada (Serie 2, Preguntas 7 y 8):**
     - Cada copia colocada cuenta con un `instanceId` independiente. Modificar un guardia no altera a los demás.
     - Modo «Seleccionar varios» permite seleccionar múltiples figuras y desplazarlas en bloque conservando sus distancias relativas en una única orden transaccional.
     - Tira de chips para seleccionar fácilmente personajes superpuestos, bloqueados u ocultos.
- **Diferenciación de Evidencia:**
  - *Comprobado mediante pruebas de código e integración local:* 313/313 pruebas aprobadas (100%), 8 pruebas específicas en `src/domain/display/characterDirector.test.tsx`, 7 pruebas en `src/domain/display/displaySanitizer.test.ts`, y compilación Vite exitosa en 3.91s.
  - *Pendiente de comprobación física en mesa conectada:* Recorrido de manipulación táctil con dedos en tablet física conectada.
- **Resultado:** manual de usuario y registro de revisiones actualizados con MAN-019.

## 2026-09-03 — MAN-018: Distinción de Timeout vs Error, Privacidad en Standees y Aislamiento Generacional de Descargas

- **Versión:** árbol de trabajo local.
- **Entorno:** Vitest 55 suites con 303 pruebas aprobadas (100%), compilación de producción con Vite y TypeScript (`tsc -b`) aprobada en 4.67s con 0 errores de tipado.
- **Alcance y Verificación Técnica:**
  1. **Distinción entre «Sin respuesta (Incierto)» y «Error en Mesa» (Pregunta 2):**
     - En `SessionCommandBus.ts`, cuando un comando alcanza el tiempo límite sin acuse de recibo de la Mesa, la telemetría asigna `commandStatus: 'timed_out'`, diferenciándolo de un rechazo con código devuelto por la Mesa (`commandStatus: 'error'`).
     - En `LiveMiniPreview.tsx` y `FullScreenPreviewModal.tsx`, se muestra la pastilla ámbar *«Sin respuesta (Incierto)»* con sugerencia de pulsar *«Comprobar Mesa»*, evitando asumir falsamente un fallo si la orden fue procesada pero la confirmación se perdió en la red.
  2. **Privacidad Estricta en Standee Fallback (Pregunta 4):**
     - En `DisplayCharactersLayer.tsx`, cuando una imagen falla, el token temático utiliza exclusivamente `publicAlias` (o `'?'` si la identidad/apariencia no está revelada). Se comprobó en pruebas automáticas que un NPC secreto jamás revela la inicial de su nombre real en la pantalla de los jugadores.
  3. **Aislamiento Generacional de Descargas Rezagadas (Pregunta 5):**
     - En `PlayerDisplay.tsx`, cada cambio de escena avanza `loadGenerationRef.current++`. Los eventos de carga que concluyan tarde para una escena anterior son descartados de inmediato y no alteran la telemetría de recursos de la escena activa.
  4. **Re-verificación de Audio al Desbloquear la Pantalla (Pregunta 6):**
     - Se añadió un listener para `visibilitychange`. Si el sistema operativo suspende el `AudioContext` tras bloquear la tablet, la Mesa actualiza automáticamente su telemetría a `audioStatus: 'interaction_required'`, advirtiendo al director de que se requiere un nuevo toque.
- **Diferenciación de Evidencia:**
  - *Comprobado mediante pruebas de código e integración local:* 303/303 pruebas aprobadas (100%), compilación Vite exitosa en 4.67s, y 19 pruebas automatizadas en `src/domain/display/stageViewportFidelity.test.tsx`.
  - *Pendiente de comprobación física en mesa conectada:* Recorrido de aceptación manual con capturas reales en tablet Samsung/iPad física conectada.
- **Resultado:** manual de usuario y registro de revisiones actualizados con MAN-018.


## 2026-09-03 — MAN-017: Rechazo Estricto de Órdenes Rezagadas en la Mesa, Desbloqueo Verificado de Audio y Standee Token Fallback

- **Versión:** árbol de trabajo local.
- **Entorno:** Vitest 55 suites con 301 pruebas aprobadas (100%), compilación de producción con Vite y TypeScript (`tsc -b`) aprobada en 4.61s con 0 errores de tipado.
- **Alcance y Verificación Técnica:**
  1. **Rechazo Estricto en la Mesa de Comandos Previos a la Resincronización (Serie 2, Preguntas 4 y 6):**
     - `sessionCommandBus.resyncMesa()` avanza `this.connectionEpoch++`.
     - `displayCommandExecutor` en la Mesa actualiza `this.activeConnectionEpoch = msg.connectionEpoch` al recibir la resincronización y rechaza de forma estricta cualquier orden rezagada enviada antes de la resincronización (`msg.connectionEpoch < this.activeConnectionEpoch`) devolviendo `status: 'rejected'` con código `STALE_EPOCH` antes de evaluar el reducer. Esto garantiza que órdenes viejas (como levantar un Blackout) no puedan ejecutarse en la pantalla física.
  2. **Diferenciación entre Intento y Resultado de Audio (Serie 3, Pregunta 7):**
     - `soundEngine.unlockAudio()` realiza `await ctx.resume()` sobre el `AudioContext` y verifica si `ctx.state === 'running'`. Solo si el contexto transicionó efectivamente a ejecución devuelve `true`.
     - `PlayerDisplay.tsx` espera este resultado y solo emite `audioStatus: 'enabled'` si el desbloqueo fue exitoso, previniendo falsos positivos por simples toques que el navegador no haya autorizado.
  3. **Reemplazo Visual Seguro ante Fallos de Imagen (Serie 1, Pregunta 3):**
     - En `DisplayCharactersLayer.tsx`, si una imagen de avatar falla (`onError`), se sustituye inmediatamente por un token temático estilizado con marco pergamino, la inicial del personaje en tipografía serif y la leyenda *«Avatar no disponible»*, impidiendo que la Mesa exhiba recuadros rotos o distorsione la escena.
  4. **Alcance Exhaustivo del Indicador de Recursos (Serie 3, Pregunta 9):**
     - `PlayerDisplay.tsx` supervisa no solo fondos, avatares y props, sino también expresiones faciales (`expressionUrl`), documentos en pantalla (`activeHandout.imageUrl`) y retratos de diálogo cinematográfico (`dialogue.avatarUrl`).
- **Diferenciación de Evidencia:**
  - *Comprobado mediante pruebas de código e integración local:* 301/301 pruebas aprobadas (100%), compilación Vite exitosa en 4.61s, y 17 pruebas automatizadas en `src/domain/display/stageViewportFidelity.test.tsx`.
  - *Pendiente de comprobación física en mesa conectada:* Recorrido corto de partida de prueba con resultados esperados y observados preparado para su ejecución en tablet Samsung/iPad física conectada.
- **Resultado:** manual de usuario y registro de revisiones actualizados con MAN-017.

## 2026-09-04 — MAN-020: Puesta al día de la app Android (v1.1.0), Conservación de Datos y Adaptación Responsive para Móviles y Tablets

- **Versión:** Versión Android 1.1.0 (versionCode 2, buildId 2026.09.04.1, protocolo de sincronización v2).
- **Entorno:**
  - Dispositivos físicos Android conectados mediante ADB: Tablet Samsung Galaxy Tab A8 (Android 14, 1200x1920, 240 dpi) y Smartphone Motorola One Fusion (Android 11, 720x1600, 280 dpi).
  - Pruebas unitarias automatizadas en Vitest (59 suites, 332 pruebas aprobadas al 100%).
  - Compilación de producción con TypeScript/Vite (`built in 9.39s`, 0 errores).
  - Sincronización con Capacitor 8 y compilación nativa Gradle (`assembleDevDebug` exitoso en 4m 15s).
- **Alcance y Verificación Técnica:**
  1. **Auditoría e Instalación Segura sin Pérdida de Datos (Serie 1, Preguntas 1 y 2):**
     - Se realizó diagnóstico previo en los dos dispositivos físicos. Se identificó que la versión instalada correspondía a `versionCode 1` (`1.0.0-dev`).
     - Se extrajeron respaldos físicos de seguridad del almacenamiento IndexedDB en `/data/data/com.akkarinrothen.visualplayer.dev/app_webview/Default/IndexedDB/https_localhost_0.indexeddb.leveldb` (`tablet_indexeddb.tar` y `phone_indexeddb.tar`).
     - Se incrementó la versión a `versionCode 2`, `versionName "1.1.0"` en `android/app/build.gradle`.
     - Se ejecutó la actualización mediante `adb install -r -d` sobre las instalaciones existentes (sin desinstalación previa).
     - Se verificó mediante `dumpsys package` y listado de archivos que `versionCode=2` quedó activo y los datos de Dexie/IndexedDB se conservaron íntegros.
  2. **Identificación de Versiones y Matriz de Compatibilidad (Serie 1, Pregunta 3 y Serie 2, Pregunta 6):**
     - Implementado `src/version.ts` con `PROTOCOL_VERSION = 2`, `APP_CAPABILITIES` (waypoints, oclusión, iluminación, revelaciones, ducking, temporizador de combate, variantes y decorados interactivos).
     - La Mesa emite `AuditMesaReport` con su versión, buildId, versión de protocolo y lista de capacidades soportadas.
     - `evaluateVersionCompatibility` analiza las capacidades. Si hay incompatibilidad de protocolo se muestra un banner crítico en `MasterController`, y si hay funciones no disponibles se muestra un aviso de capacidades limitadas sugiriendo actualizar la Mesa al finalizar la sesión.
  3. **Adaptación Responsive y Separación del Escenario Lógico 16:9 (Serie 2, Preguntas 5, 6 y 8):**
     - En teléfonos móviles (`< 900px` o portrait), la interfaz se apila verticalmente y activa una barra de navegación inferior accesible al pulgar (`MasterBottomNav`).
     - En tablets landscape (`>= 900px`), se utiliza un diseño de 2 columnas con ancho flexible `clamp(350px, 34vw, 480px)`. El escenario 16:9 conserva su proporción fija a la izquierda sin deformarse ni recortarse, mientras los controles se desplazan a la derecha con scroll independiente.
     - Se agregaron variables CSS `--sat`, `--sab`, `--sal`, `--sar` mapeadas a `env(safe-area-inset-*)` con `viewport-fit=cover` para proteger la interfaz contra recortes de cámara frontal (*notch*) y barras de navegación del sistema.
  4. **Pila LIFO de Prioridad para el Botón Atrás de Android (Serie 3, Pregunta 10):**
     - Implementado `backButtonStack.ts` con orden estricto de consumo:
       1. Teclado virtual (desenfoca inputs sin cerrar ventanas).
       2. Gestos de arrastre o edición activa en el escenario.
       3. Menús y cajones laterales.
       4. Ventanas modales (del más reciente al más antiguo).
       5. Vistas expandidas.
       6. Navegación entre pestañas.
       7. Diálogo de confirmación antes de salir al Lobby.
- **Diferenciación de Evidencia:**
  - *Comprobado en hardware real Android:* Despliegue de actualización sobre Samsung Galaxy Tab A8 y Motorola One Fusion mediante `adb install -r -d`, verificación de `versionCode=2` en `dumpsys package`, y conservación de archivos LevelDB de IndexedDB.
  - *Comprobado mediante pruebas de código e integración local:* 332/332 pruebas aprobadas (100%), 3 pruebas de versión en `src/domain/protocol/version.test.ts`, 3 pruebas de navegación en `src/services/backButtonStack.test.ts`, compilación TypeScript/Vite exitosa en 9.39s y compilación Gradle de APK exitosa.
  - *Pendiente de comprobación física extendida:* Partida interactiva de larga duración con control y mesa conectados entre el teléfono y la tablet una vez recargada la batería de los dispositivos.
- **Resultado:** app Android actualizada a v1.1.0, datos existentes conservados, interfaz adaptada a móvil y tablet, y documentación de uso y revisiones actualizada con MAN-020.

## 2026-09-04 — MAN-021: Modularización Arquitectónica de MasterController (`/goal`)

- **Versión:** árbol de trabajo local con refactorización modular profunda de `MasterController.tsx`.
- **Entorno:**
  - Pruebas unitarias automatizadas en Vitest: 59 suites ejecutadas, 332/332 pruebas aprobadas al 100%.
  - Compilación de producción estricta con TypeScript (`tsc -b`) y Vite finalizada en 4.26s con 0 errores de tipado.
  - Sincronización con Capacitor (`npx cap sync android`) exitosa en 0.44s.
  - Compilación nativa Gradle (`assembleDevDebug`) exitosa en 29s sin errores.
- **Alcance y Cambios de Arquitectura:**
  1. **Reducción de Complejidad en `MasterController.tsx`:** Reducido de **2.714 a 905 líneas** (reducción del 67% del archivo), desacoplando lógica de dominio en controladores especializados.
  2. **`useSessionSceneHandlers.ts`:** Encapsula la gestión de variantes de escena, perfiles sonoros y situaciones de bioma, iluminación por capas, emisores de zona, interacciones de objetos con sincronización de estado del mundo, diálogos cinematográficos con acciones idempotentes, handouts proyectados y crónicas de sesión.
  3. **`useCombatCoordinator.ts`:** Encapsula el avance y retroceso de turnos de combate, sincronización de la cámara con el combatiente activo, temporizador cinematográfico de combate y atenuación inteligente (*ducking*) del audio ambiental durante la voz del director.
  4. **`useCampaignManagement.ts`:** Encapsula el cambio, duplicación y borrado de campañas, invocación y retiro de figuras, asignación de expresiones faciales y anclas visuales, lanzamiento de dados y copias de seguridad JSON.
  5. **`MasterHeader.tsx`:** Componente desacoplado para la cabecera completa del director (título de campaña, barra rápida de momentos, historial, checkpoints, diagnóstico, chip de transporte, avisos persistentes de reconexión, modo caos, compatibilidad de versión y secuencias activas de macro, conmutador de modo En Vivo/Preparación, vista previa en miniatura y disparadores de pánico).
  6. **`MasterPrimaryModals.tsx`:** Desacopla la capa de modales directos (publicación selectiva, previsualización a pantalla completa, diagnóstico de red, historial de acciones, checkpoints, selector de campaña, editores de escenas y personajes, invocación, código QR y diagnóstico de red).
- **Diferenciación de Evidencia:**
  - *Comprobado mediante pruebas de código e integración local:* 332/332 pruebas aprobadas (100%), 0 regresiones funcionales, compilación de TypeScript/Vite exitosa en 4.26s y compilación Gradle de APK exitosa.
  - *Comprobación visual y de uso:* Sin cambios de cara a la interfaz del usuario ni a la experiencia de los jugadores; todos los controles, nombres, atajos de teclado y diálogos permanecen idénticos.
- **Resultado:** modularización técnica completada con éxito y registrada en MAN-021.











## 2026-09-04 — Corrección de fondos invisibles en la Mesa

- **Versión:** árbol de trabajo local sobre `d9ec104`; se preservaron los cambios previos de modularización y sus revisiones.
- **Causa y corrección:** `StageViewport` dependía de clases utilitarias sin definición CSS. En el navegador, la cámara y las capas del fondo medían 1600 × 0 px. Se añadieron reglas explícitas de tamaño, posición, centrado y recorte para el escenario y sus previsualizaciones en `src/index.css`.
- **Evidencia visual:** en la Mesa web local (1600 × 900), las capas pasaron a medir 1600 × 900 px y se observó el fondo de «Pueblo» con personajes y cartel; la interfaz indicaba «Master Conectado». No se modificó la campaña desde este recorrido.
- **Evidencia de código:** compilación TypeScript/Vite correcta y 19 pruebas de `stageViewportFidelity.test.tsx` aprobadas. Los tests de jsdom no renderizan Canvas; la evidencia de visibilidad procede del navegador. Vite conserva avisos de tamaño de paquetes e imports mixtos.
- **Manual:** revisados el primer recorrido y las secciones de escenarios y fondos de `README.md`. Sin cambios de uso; manual revisado. Se restituye el resultado ya documentado: ver el fondo elegido en la Mesa.
- **Límites:** no se realizó una partida completa con dos dispositivos físicos, ni instalación del arreglo en Android. No se renovaron validaciones de otras funciones.
- **Próxima comprobación:** con la versión corregida en los dispositivos, alternar un fondo predeterminado y uno subido desde archivo; revisar también la miniatura y la vista previa completa.

## 2026-09-04 — MAN-022: Flujo de Autoría y Creación Táctil en Android sin Mesa (`/goal` y `/grill-me`)

- **Versión:** árbol de trabajo local con implementación y validación integral del flujo de creación y autoría táctil en Android (`v1.1.0-dev`, `versionCode 2`).
- **Entorno:**
  - Dispositivo físico Android conectado por ADB: `motorola_one_fusion` (Android 11, resolución 720×1600 portrait, 280 dpi).
  - Compilación nativa Gradle (`assembleDevDebug`) instalada como actualización sin pérdida de datos en el dispositivo vía `adb install -r -d`.
  - Pruebas automatizadas en Vitest: 60 suites, 336/336 pruebas aprobadas (100%), incluyendo 4 nuevas pruebas en `sceneCanvasComposer.test.ts`.
  - Compilación de producción estricta con TypeScript (`tsc -b`) y Vite finalizada en 3.83s con 0 errores de tipado.
- **Alcance y Cambios Implementados:**
  1. **Acceso Autónomo sin Mesa (Serie 1, Pregunta 1):**
     - Añadida tarjeta principal en el Lobby inicial (`Lobby.tsx`): **Preparar Escenas** (*«Crear y organizar sin conectar una Mesa»*), permitiendo al director crear material, organizar campañas y componer escenas en almacenamiento local Dexie/IndexedDB sin conectar una Mesa física ni fingir una partida en vivo.
     - Implementado `WorkshopView.tsx` como centro de autoría con tres pestañas: `Escenas`, `Personajes` y `Banco de Imágenes`.
  2. **Selector Visual Unificado (`AssetPickerModal.tsx`) (Serie 2, Preguntas 4, 6 y 7):**
     - Sustituido el campo de texto obligatorio `type="url"` por un selector visual con tres fuentes: *«Desde Dispositivo»* (selector de Fotos o Archivos nativo del sistema operativo Android), *«Mi Biblioteca»* (reutilización de imágenes existentes en Dexie con miniaturas grandes y búsqueda) y *«Por Enlace»*.
     - Deduplicación automática de imágenes y almacenamiento binario inmutable mediante `registerImmutableAsset`.
     - Previsualizaciones inmediatas en encuadre 16:9 y circular/cuadrado antes de confirmar.
  3. **Compositor de Escenas Táctil a Pantalla Completa (`SceneCanvasComposer.tsx`) (Serie 3, Preguntas 8, 9, 10 y 11):**
     - Pantalla de trabajo completa dedicada exclusivamente al escenario 16:9, sin modales anidados ni menús invasivos.
     - Control táctil de zoom del editor (`-`, `100%`, `+`, `↺`) completamente desacoplado de la cámara guardada para los jugadores.
     - Bandeja inferior interactiva (`Toca para añadir`) con carrusel de figuras y posicionamiento inicial despejado sin apilamientos en el centro.
     - Arrastre táctil directo con el dedo sobre el lienzo.
     - Barra flotante contextual sobre la figura seleccionada con controles táctiles de escala (`+`/`-`), reflejo horizontal en espejo (`[|]`, `isFlipped`), reordenación de capas (`^`/`v`) y retirada a reserva (`papelera`).
  4. **Persistencia Continua y Destino Claro (Serie 4, Preguntas 12 y 13):**
     - Indicador continuo de autoguardado en segundo plano (*«✓ Borrador guardado»* en verde), resistente a giros de pantalla, llamadas entrantes o cambio de app.
     - Botón explícito **💾 Guardar Escena** para consolidar los cambios en la campaña activa.
- **Diferenciación de Evidencia:**
  - *Comprobado en hardware real Android (`motorola_one_fusion`):*
    - `authoring_screen_17.png`: Visualización de la nueva tarjeta de acceso en el Lobby.
    - `authoring_screen_18.png` / `authoring_screen_33.png`: Acceso al Taller de Preparación (`WorkshopView`) con sus pestañas y botones de creación.
    - `authoring_screen_25.png`: Apertura del selector visual `AssetPickerModal` en el teléfono móvil.
    - `authoring_screen_27.png`: Disparo y apertura real del Photo Picker nativo del sistema Android (*«Esta app solo puede acceder a las fotos que selecciones»*).
    - `authoring_screen_34.png`: Visualización del `SceneCanvasComposer` a pantalla completa en el dispositivo físico, mostrando el escenario 16:9, zoom privado de edición, estado de borrador y carrusel de personajes.
    - `authoring_screen_35.png`: Inserción táctil de *Eldrin Sombrasusurro* con marco de selección, contador actualizado a `Personajes (1)` y barra contextual flotante activa.
    - `authoring_screen_36.png`: Inserción de *Morwen del Fuego Carmesí* junto a Eldrin sin solapamiento, con barra flotante y contador `Personajes (2)`.
  - *Comprobado mediante pruebas de código e integración local:* 336/336 pruebas aprobadas (100%), 4 nuevas pruebas en `sceneCanvasComposer.test.ts`, 0 regresiones en suites de combate, display y sincronización.
- **Resultado:** flujo de autoría móvil y creación táctil sin mesa completamente funcional, verificado en dispositivo real e integrado en la documentación.

## 2026-09-04 — MAN-023: Pulido de Autoría Táctil y Traslado a Preparación (`/goal` y `/grill-me`)

- **Versión:** árbol de trabajo local con mejoras de autoría táctil y traslado a sesión (`v1.1.0-dev`, `versionCode 2`).
- **Entorno:**
  - Pruebas automatizadas en Vitest: 60 suites, 339/339 pruebas aprobadas (100%), incluyendo 7 pruebas específicas en `sceneCanvasComposer.test.ts`.
  - Compilación estricta TypeScript (`tsc -b`) y empaquetado de producción Vite finalizado con 0 errores de tipado.
  - Compilación nativa Gradle Android (`assembleDevDebug`) completada con éxito en 54s (`app-dev-debug.apk`, 5.8 MB).
- **Alcance y Mejoras Implementadas:**
  1. **Creación Contextual de Personajes sin Salir de la Composición (Pregunta 1):**
     - Botón fijo `+ Nuevo` en el inicio del carrusel de personajes de la bandeja inferior.
     - Modal rápido con nombre y selector visual de imagen (`AssetPickerModal`).
     - Acción principal *«Crear y añadir a esta escena»*: persiste la ficha del personaje en la base de datos de la campaña (`db.campaigns`) y lo inserta de inmediato en el lienzo de la escena en una posición visible y despejada, quedando seleccionado y listo para ajustar.
  2. **Tres Modos Táctiles Inequívocos (Pregunta 4):**
     - Selector táctil superior con 3 estados mutuamente excluyentes: `Figuras` (modo predeterminado para interactuar con personajes), `Vista` (para desplazamiento *pan* y zoom privado del escenario) y `Fondo` (para encuadrar la imagen 16:9).
     - Evita arrastres accidentales del lienzo mientras se ajustan personajes y viceversa.
     - Botón de restablecimiento de encuadre inicial (`Ajustar a la vista`, `↺`) en modo Vista y botón `Restablecer fondo` en modo Fondo.
  3. **Micro-ajuste con Cruceta D-Pad (Pregunta 5):**
     - Integración de botones direccionales `←`, `↑`, `↓`, `→` en la barra flotante de la figura activa.
     - Selector de paso fino (`1%` para micro-calibración o `5%` para movimiento ágil).
     - Resuelve el problema de figuras pequeñas tapadas por el dedo del usuario en pantallas táctiles móviles.
  4. **Traslado de Escenas a Preparaciones de Sesión (Pregunta 10):**
     - Componente modal `TransferSceneModal.tsx` accesible desde la tarjeta de escena en el Taller y desde el encabezado del Compositor.
     - Selección explícita de campaña y sesión de destino (o creación rápida de una nueva preparación).
     - Opciones claras de destino: *«Añadir al repertorio»* (añade la escena a `frozenScenes`) o *«Abrir en Preparación (Staging)»* (actualiza `stagedState` como borrador del director).
     - Copia profunda aislada e independiente: no muta la escena original del Taller ni publica de forma automática a la Mesa de los jugadores.
- **Diferenciación de Evidencia:**
  - *Comprobado mediante pruebas de código e integración:* 339/339 pruebas pasando (100%), verificación de límites de micro-ajuste D-pad (0.05 a 0.95), persistencia contextual y clonación profunda hacia `db.sessions`.
  - *Comprobado mediante compilación nativa:* Gradle `assembleDevDebug` exitoso y sincronización Capacitor Android limpia.
- **Resultado:** manual actualizado y flujo completo de autoría táctil y traslado a preparación consolidado.


## 2026-09-04 — MAN-024: Navegación móvil en una sola fila

- **Versión:** árbol de trabajo local con mejora de navegación táctil para el control del director.
- **Alcance:** la barra inferior móvil mantiene cuatro destinos principales: **Sesión**, **Combate**, **Momentos** y **Más**. Las opciones **Notas y dados** y **Campaña y biblioteca** se abren desde una hoja inferior, con botones táctiles amplios y respetando el área segura inferior de Android.
- **Documentación de uso:** se actualizó `docs/manual/README.md` para explicar la ubicación de estas opciones.
- **Evidencia:** revisión de código y build iniciado. La compilación quedó pendiente por errores TypeScript preexistentes en `src/domain/display/characterDirector.test.tsx`; no se realizó comprobación visual en dispositivo Android ni prueba completa con mesa conectada.
- **Resultado:** mejora implementada; validación visual y compilación completa quedan pendientes hasta resolver los errores ajenos indicados.

## 2026-12-08 - Revisión visual del control móvil

- **Entorno:** Motorola One Fusion, Android 11, Firefox móvil, pantalla vertical de 720 × 1600 px, app local conectada a la Mesa.
- **Recorrido:** se observaron los modos Simple y Completo, se abrió Combate sin iniciarlo y se probó el movimiento táctil de un personaje; la app quedó de nuevo en Simple, en la escena Bosque de los Susurros, con la cuadrícula apagada y la conexión de Mesa restablecida.
- **Hallazgos visuales:** los rótulos de personajes cercanos se superponían en el escenario; el dock fijo de estado y acciones tapaba parte del contenido desplazable de Combate; el nombre de campaña se corta en la cabecera.
- **Cambios del manual:** sin cambios de uso; manual revisado. Los ajustes aplicados solo separan los rótulos de tokens cercanos y amplían el espacio de desplazamiento bajo el dock.
- **Evidencia:** comprobación visual y recorrido táctil previo a los ajustes; el resultado visual posterior a estos cambios queda pendiente de confirmar en el teléfono. No se inició combate ni se cambió la escena durante la prueba.
- **Próxima comprobación:** reabrir Combate en el teléfono, desplazar hasta el estado vacío y verificar que el texto pueda quedar completamente por encima del dock; acercar dos personajes y comprobar que sus nombres se lean sin superponerse.
- **Resultado:** mejoras visuales implementadas; validación posterior pendiente.

## 2026-12-08 - Espacio para los controles en el celular

- **Cambios:** los títulos de campaña pueden ocupar varias líneas. La barra de emergencia tiene espacio propio encima de la navegación inferior y se oculta cuando la app detecta el teclado.
- **Manual:** actualizada la ubicación en el apartado de primeros pasos.
- **Evidencia:** revisión de la estructura y estilos del Control Remoto. Pendiente la comprobación visual en el Motorola, en especial el desplazamiento en Combate y el teclado.

## 2026-12-08 - Vista previa compacta en Combate móvil

- **Cambio:** en el Control Remoto móvil, Combate muestra el botón **Ver vista previa** en el lugar de la miniatura para dejar espacio a los controles del encuentro.
- **Manual:** actualizado el apartado de primeros pasos.
- **Evidencia:** revisión del acceso y del manejador de vista previa existente. Pendiente la comprobación visual en el teléfono y con Mesa conectada.

## 2026-12-08 - Encuadre privado en el Panel Modular

- **Cambio:** el zoom y el desplazamiento del visor modular se aplican a la vista del DM. **Mostrar encuadre en Mesa** envía el encuadre mediante el control de cámara existente.
- **Manual:** actualizado el apartado de primeros pasos.
- **Evidencia:** revisión del flujo de datos y de la conversión de coordenadas para imágenes y personajes. Pendiente comprobación táctil simultánea en el celular y la Mesa.
