import { test, expect, type Browser, type Page } from '@playwright/test';

/**
 * Two real screens, each in its own browser profile:
 *  - Mesa  (tablet):  /?role=display&room=<code>
 *  - Master (phone):  /?join=<code>&secret=e2e
 * They talk over WebRTC through the local signaling server.
 */

const SCENES = {
  taberna: /Taberna del Drag[oó]n Durmiente/i,
  bosque: /Bosque de los Susurros/i,
  ruinas: /Ruinas de la Torre/i,
};

let roomSeq = 0;
function newRoomCode(): string {
  // Each test uses its own room so a previous test cannot interfere.
  roomSeq += 1;
  return `E2E${Date.now().toString(36).slice(-4).toUpperCase()}${roomSeq}`;
}

async function openScreen(browser: Browser): Promise<Page> {
  const context = await browser.newContext();
  const page = await context.newPage();
  // Ambient audio comes from an external CDN; not needed to check sync.
  await page.route(/cdn\.pixabay\.com/, (route) => route.abort());
  return page;
}

async function openMesa(page: Page, room: string) {
  await page.goto(`/?role=display&room=${room}`);
  await expect(page.getByText(/Sala de jugadores lista/i)).toBeVisible();
}

async function openMaster(page: Page, room: string) {
  await page.goto(`/?join=${room}&secret=e2e`);
}

async function expectConnected(mesa: Page, master: Page) {
  await expect(mesa.getByText('Master Conectado')).toBeVisible();
  await expect(master.getByText(/Mesa conectada/i).first()).toBeVisible();
}

/** Picks a scene from "Cambio rápido de mapa" on the Master. */
async function changeScene(master: Page, scene: RegExp) {
  await master.getByText(scene).first().click();
}

async function expectMesaShows(mesa: Page, scene: RegExp) {
  await expect(mesa.getByTestId('player-display-root').getByText(scene).first()).toBeVisible();
}

test.describe('Master + Mesa', () => {
  let mesa: Page;
  let master: Page;
  let room: string;

  test.beforeEach(async ({ browser }) => {
    room = newRoomCode();
    mesa = await openScreen(browser);
    master = await openScreen(browser);
    await openMesa(mesa, room);
    await openMaster(master, room);
    await expectConnected(mesa, master);
  });

  test.afterEach(async () => {
    await master?.context().close();
    await mesa?.context().close();
  });

  test('se conectan y la Mesa sigue los cambios de escena', async () => {
    await expectMesaShows(mesa, SCENES.taberna);

    await changeScene(master, SCENES.bosque);
    await expectMesaShows(mesa, SCENES.bosque);

    await changeScene(master, SCENES.ruinas);
    await expectMesaShows(mesa, SCENES.ruinas);
  });

  test('el Master sale y vuelve a entrar sin tocar la Mesa', async () => {
    await changeScene(master, SCENES.bosque);
    await expectMesaShows(mesa, SCENES.bosque);

    await master.getByTitle('Salir al Lobby').click();
    await expect(mesa.getByText('Master Conectado')).toBeHidden();

    // The tablet must stay in its room (MAN-196: no self-destruct loop).
    await openMaster(master, room);
    await expectConnected(mesa, master);

    await changeScene(master, SCENES.ruinas);
    await expectMesaShows(mesa, SCENES.ruinas);
  });

  test('la Mesa se reinicia y el Master se reconecta solo', async () => {
    await changeScene(master, SCENES.bosque);
    await expectMesaShows(mesa, SCENES.bosque);

    await mesa.reload();
    await expectConnected(mesa, master);

    // After reconnecting, the Master pushes the current scene back to the Mesa.
    await expectMesaShows(mesa, SCENES.bosque);

    await changeScene(master, SCENES.ruinas);
    await expectMesaShows(mesa, SCENES.ruinas);
  });

  test('el Master pierde Internet un momento y la Mesa sigue respondiendo', async () => {
    await changeScene(master, SCENES.bosque);
    await expectMesaShows(mesa, SCENES.bosque);

    await master.context().setOffline(true);
    await expect(master.getByText('Sin Internet')).toBeVisible();
    await master.context().setOffline(false);

    await expectConnected(mesa, master);
    await changeScene(master, SCENES.ruinas);
    await expectMesaShows(mesa, SCENES.ruinas);
  });

  test('el celular del Master se cierra de golpe y otro vuelve a entrar', async ({ browser }) => {
    await changeScene(master, SCENES.bosque);
    await expectMesaShows(mesa, SCENES.bosque);

    // No "Salir": the app is killed (battery, Android closing it, etc.).
    await master.context().close();
    await expect(mesa.getByText('Master Conectado')).toBeHidden({ timeout: 40_000 });

    master = await openScreen(browser);
    await openMaster(master, room);
    await expectConnected(mesa, master);

    await changeScene(master, SCENES.ruinas);
    await expectMesaShows(mesa, SCENES.ruinas);
  });
});
