/// <reference lib="dom" />
import { test, expect, type Browser, type Page } from '@playwright/test';

/**
 * A whole game run from a phone, upright and lying down: open a scene, bring in a
 * character, play music and start a combat. Every step is checked on the Mesa.
 */

const PHONES = [
  { name: 'vertical', viewport: { width: 360, height: 740 } },
  { name: 'horizontal', viewport: { width: 740, height: 360 } },
];

/** One second of silence: the sample campaign's music lives on an external site. */
function silentWav(): Buffer {
  const samples = 8000;
  const wav = Buffer.alloc(44 + samples, 128);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(36 + samples, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(8000, 24);
  wav.writeUInt32LE(8000, 28);
  wav.writeUInt16LE(1, 32);
  wav.writeUInt16LE(8, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(samples, 40);
  return wav;
}

async function openPage(browser: Browser, options: Parameters<Browser['newContext']>[0] = {}): Promise<Page> {
  const page = await (await browser.newContext(options)).newPage();
  await page.route(/cdn\.pixabay\.com/, (route) =>
    route.fulfill({ contentType: 'audio/wav', headers: { 'access-control-allow-origin': '*' }, body: silentWav() }),
  );
  return page;
}

/** Keeps every sound the Mesa starts, so the test can tell whether music is really playing. */
async function watchSounds(page: Page) {
  await page.addInitScript(() => {
    const sounds = new Set<HTMLMediaElement>();
    (window as unknown as { sounds: Set<HTMLMediaElement> }).sounds = sounds;
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
      sounds.add(this);
      return play.call(this);
    };
  });
}

const musicPlaying = (mesa: Page) =>
  mesa.evaluate(() =>
    [...(window as unknown as { sounds: Set<HTMLMediaElement> }).sounds].some(
      (sound) => /pixabay/.test(sound.src) && !sound.paused && sound.currentTime > 0,
    ),
  );

for (const phone of PHONES) {
  test(`partida completa desde el celular en ${phone.name}`, async ({ browser }) => {
    const mesa = await openPage(browser, { viewport: { width: 1280, height: 720 } });
    await watchSounds(mesa);
    const master = await openPage(browser, { viewport: phone.viewport, isMobile: true, hasTouch: true });
    const errors: string[] = [];
    for (const page of [mesa, master]) page.on('pageerror', (error) => errors.push(error.message));

    const table = mesa.getByTestId('player-display-root');
    const figures = table.locator('[data-character-id]');
    const showSection = (name: RegExp) => master.locator('.modular-filter-pill').filter({ hasText: name }).tap();

    await test.step('conectar el celular con la Mesa', async () => {
      const room = `CEL${Date.now().toString(36).slice(-5).toUpperCase()}`;
      await mesa.goto(`/?role=display&room=${room}`);
      await expect(mesa.getByText(/Sala de jugadores lista/i)).toBeVisible();
      await master.goto(`/?join=${room}&secret=e2e`);
      // The first attempt sometimes fails and the app retries by itself
      await expect(mesa.getByText('Master Conectado')).toBeVisible({ timeout: 60_000 });
      await mesa.getByRole('button', { name: 'Activar sonido' }).click();
      await master.getByText('Completo', { exact: true }).first().tap();
    });

    await test.step('abrir una escena', async () => {
      await showSection(/Mapa/);
      await master.getByText(/Bosque de los Susurros/).first().tap();
      await expect(table.getByText(/Bosque de los Susurros/i).first()).toBeVisible();
      await expect(figures).toHaveCount(2);
    });

    await test.step('poner un personaje', async () => {
      await showSection(/PJ/);
      await master.getByRole('button', { name: 'Invocar' }).first().tap();
      await master.locator('.roster-card').filter({ hasText: 'Bromir Rompehierro' }).first().tap();
      await expect(figures).toHaveCount(3);
      await expect(table.getByText('Bromir Rompehierro').first()).toBeAttached();
    });

    await test.step('pausar y reproducir la música', async () => {
      await showSection(/Audio/);
      const audio = master.getByLabel('Control de Audio');
      await expect(audio).toBeVisible();
      if (await audio.getByRole('button', { name: 'Pausar música' }).count()) {
        await audio.getByRole('button', { name: 'Pausar música' }).tap();
      }
      await expect.poll(() => musicPlaying(mesa)).toBe(false);
      await audio.getByRole('button', { name: 'Reproducir música' }).tap();
      await expect(audio.getByText('Reproduciendo en mesa')).toBeVisible();
      await expect.poll(() => musicPlaying(mesa)).toBe(true);
    });

    await test.step('iniciar el combate y pasar el turno', async () => {
      await showSection(/Combate/);
      await master.getByRole('button', { name: 'Iniciar Combate' }).first().tap();
      const ribbon = table.locator('.initiative-ribbon-container');
      await expect(ribbon.getByText('RONDA 1')).toBeVisible();
      await expect(ribbon.getByText('Bromir Rompehierro').first()).toBeVisible();
      const active = ribbon.locator('.token-active .token-name');
      const next = await ribbon.locator('.token-next .token-name').innerText();
      await expect(active).not.toHaveText(next);
      await master.getByRole('button', { name: /Siguiente turno/i }).first().tap();
      await expect(active).toHaveText(next);
    });

    expect(errors).toEqual([]);
    await master.context().close();
    await mesa.context().close();
  });
}
