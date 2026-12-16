# Guía para agentes (Codex, Claude y otros)

Visual Player es una herramienta para partidas de rol en vivo: el **Master** controla la partida desde una tablet o PC, la **Mesa** (TV o tablet) muestra la escena a los jugadores y los **celulares** de los jugadores se unen como área de control. Se sincronizan por WebRTC (PeerJS) de igual a igual.

El dueño del proyecto es Cristian. Escribile siempre en **español** (rioplatense, como el manual).

## Stack

- React 19 + TypeScript + Vite, Tailwind CSS, Zustand (estado), Radix UI, Lucide.
- Capacitor 8 para la app Android (`android/`, `capacitor.config.ts`).
- Persistencia local con Dexie (IndexedDB).
- Red: WebRTC + PeerJS, STUN/TURN. Funciones serverless de Vercel en `api/` (credenciales TURN, sesiones).
- Tests: Vitest (unitarios, junto al código como `*.test.ts(x)`) y Playwright (`e2e/`). Lint con oxlint. CI en `.github/workflows/ci.yml`.

## Estructura

- `src/components/` — `master/` (controlador del Master), `display/` (pantalla de la Mesa), `lobby/`, `canvas/`, `common/`, `ui/`.
- `src/services/` — conexión, emparejamiento, reconexión, sesiones, audio, etc.
- `src/stores/`, `src/domain/`, `src/hooks/`, `src/db/`, `src/platform/`, `src/utils/`, `src/types/`.
- `src/styles/` — CSS por área. **El CSS del área de control del celular está en `src/styles/mobileControlArea.css`.**
- `e2e/` — pruebas de punta a punta con Master + Mesa reales y un servidor de señalización local.
- `scripts/` — build de Android y creación de packs (`npm run pack:create`).
- `docs/manual/` — manual de uso para personas que no programan (ver más abajo).

## Comandos

```powershell
npm install
npx vite              # servidor de desarrollo
npm run test          # Vitest
npm run test:e2e      # Playwright (levanta su propio servidor de señalización y Vite)
npm run lint
npm run build         # tsc + vite build
npm run android:build # build web + cap sync android
```

### Previsualizar el área de control del celular

1. Ejecutar `npx vite`.
2. Abrir `http://localhost:5173/?join=ABCD&secret=x` (con un viewport de celular, por ejemplo 390×844, y también en horizontal).
3. Sin Mesa conectada se ve la interfaz pero no hay sincronización: eso es una **comprobación visual**, no una prueba completa con mesa conectada.

Para Chrome en Windows: si Playwright no encuentra su navegador, usar el Chrome instalado del sistema.

## Packs de recursos (`packs/`, `*.vppack`)

- `packs/` y los `.vppack` están en `.gitignore` y **nunca deben subirse**.
- Contienen arte comercial de terceros y el repositorio es **público**: no redistribuir, no copiar ese arte a `public/`, `src/assets/`, tests ni capturas que se suban.

## Flujo de trabajo

1. **Revisar `git status` antes de empezar.** La carpeta local puede tener trabajo sin subir de otros agentes (archivos modificados, parches `MAN-*.patch`, ramas con commits sin empujar). No descartarlo, no sobrescribirlo, no hacer `git reset --hard`, `git checkout -- .` ni `git clean`.
2. Trabajar en una rama nueva, no directamente en `main` (por ejemplo `codex/<tema>`).
3. Hacer los cambios en la carpeta local y probarlos (`npm run test`, `npm run lint`, y `npm run test:e2e` o una comprobación visual cuando cambie la interfaz).
4. **Subir a GitHub solo con la aprobación de Cristian.** Con su aprobación: `git push` de la rama y abrir un Pull Request hacia `main`. No empujar directo a `main` ni hacer force-push.
5. Antes de un `git pull`, confirmar que no haya cambios locales que puedan chocar. Si el pull no es seguro, no hacerlo y avisar.
6. Los cambios se identifican con códigos `MAN-<número>` en commits y PR (por ejemplo «Cargar las ventanas grandes recién al usarlas (MAN-217)»).
7. Hay otro worktree en `../Visual Player - build-1.2.4` (rama `apk-1.2.4`) para builds del APK: no tocarlo salvo que se pida.

# Documentación de uso de Visual Player

El manual está dirigido a personas que no saben programación. Su punto de entrada es `docs/manual/README.md`.

## Cierre de cambios y walkthroughs

- Al terminar un walkthrough (recorrido de comprobación de la app), revisar el impacto sobre el manual siguiendo `docs/manual/MANTENIMIENTO.md`.
- Si cambia una función, un botón, una ubicación, un requisito, la visibilidad para jugadores o la forma de guardar, actualizar las secciones afectadas en el mismo trabajo.
- Registrar el resultado en `docs/manual/REVISIONES.md`, incluso si fue «sin cambios de uso». No cambiar la fecha de validación de funciones que no se comprobaron.
- Diferenciar revisión del código, comprobación visual y prueba completa con mesa conectada. No presentar funciones planeadas o pruebas pendientes como confirmadas.
- Si un fallo impide comprobar un recorrido, registrar el fallo y el alcance pendiente; completar la documentación que sí pueda respaldarse.
- Usar instrucciones breves, nombres exactos de controles, ejemplos de partidas y resultados esperados. Explicar los términos técnicos que aparezcan en la interfaz.
- Mantener los detalles de desarrollo y las evidencias técnicas en mantenimiento/revisiones; el manual debe centrarse en cómo usar la app.
- Respetar los cambios en curso de otros trabajos. El mantenimiento del manual no autoriza a sobrescribir implementaciones ajenas.
