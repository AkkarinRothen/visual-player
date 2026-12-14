/// <reference lib="dom" />
import { test, expect, type Browser, type Page } from '@playwright/test';

/** Scenes prepared in the Taller must reach the Mesa exactly as they were left (MAN-204). */

async function openPage(browser: Browser): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await page.route(/cdn\.pixabay\.com/, (route) => route.abort());
  return page;
}

async function connect(browser: Browser, master: Page): Promise<Page> {
  const room = `ESC${Date.now().toString(36).slice(-5).toUpperCase()}`;
  const mesa = await openPage(browser);
  await mesa.goto(`/?role=display&room=${room}`);
  await expect(mesa.getByText(/Sala de jugadores lista/i)).toBeVisible();
  await master.goto(`/?join=${room}&secret=e2e`);
  await expect(mesa.getByText('Master Conectado')).toBeVisible();
  return mesa;
}

const figures = (mesa: Page) => mesa.getByTestId('player-display-root').locator('[data-character-id]');

async function openWorkshop(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: /Abrir Taller/ }).click();
}

async function sceneAction(page: Page, scene: string, action: string) {
  await page.getByRole('button', { name: `Más acciones para ${scene}` }).click();
  await page.getByText(action, { exact: true }).click();
}

test.describe('Escenas preparadas', () => {
  test('la primera escena entra con sus personajes y los conserva al volver', async ({ browser }) => {
    const master = await openPage(browser);
    const mesa = await connect(browser, master);
    await expect(figures(mesa)).toHaveCount(2);

    await master.getByRole('button', { name: 'Mapa siguiente' }).first().click();
    await expect(mesa.getByText(/Bosque de los Susurros/i).first()).toBeVisible();
    await master.getByRole('button', { name: 'Mapa anterior' }).first().click();
    await expect(mesa.getByText(/Taberna del Drag/i).first()).toBeVisible();
    await expect(figures(mesa)).toHaveCount(2);
  });

  test('lo colocado en el lienzo táctil aparece en el mismo lugar de la Mesa', async ({ browser }) => {
    const master = await openPage(browser);
    await openWorkshop(master);
    await sceneAction(master, 'Bosque de los Susurros', 'Abrir lienzo táctil');

    const stage = master.getByTestId('composer-stage');
    const figure = stage.locator('[data-character-id]').first();
    await expect(stage.locator('[data-character-id]')).toHaveCount(2);
    const box = (await figure.boundingBox())!;
    const grab = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    await master.mouse.move(grab.x, grab.y);
    await master.mouse.down();
    await master.mouse.move(grab.x - 150, grab.y - 60, { steps: 8 });
    await master.mouse.up();
    const placed = await figure.evaluate((el) => [parseFloat(el.style.left), parseFloat(el.style.bottom)]);
    await master.getByRole('button', { name: 'Guardar', exact: true }).click();
    await expect(stage).toBeHidden();

    const mesa = await connect(browser, master);
    await master.getByRole('button', { name: 'Mapa siguiente' }).first().click();
    await expect(mesa.getByText(/Bosque de los Susurros/i).first()).toBeVisible();
    await expect(figures(mesa)).toHaveCount(2);
    await expect
      .poll(() => figures(mesa).first().evaluate((el) => [parseFloat(el.style.left), parseFloat(el.style.bottom)]))
      .toEqual(placed);
    expect(placed[1]).toBeGreaterThan(5);
  });

  test('el traslado a una preparación confirma y permite abrirla, también desde el lienzo', async ({ browser }) => {
    const page = await openPage(browser);
    await openWorkshop(page);
    await sceneAction(page, 'Bosque de los Susurros', 'Abrir lienzo táctil');
    await page.getByTitle('Más acciones de la escena').click();
    await page.getByText('Añadir a preparación').click();
    await page.getByRole('button', { name: '+ Nueva preparación' }).click();
    await page.getByPlaceholder('Nombre de la nueva sesión...').fill('Sesión de prueba');
    await page.getByPlaceholder('Nombre de la nueva sesión...').press('Enter');
    await page.getByText(/Abrir como escena en preparación/).click();
    await page.getByText('Confirmar Traslado').click();
    await expect(page.getByText('¡Escena incorporada con éxito!')).toBeVisible();
    await page.getByRole('button', { name: 'Seguir en el Taller' }).click();
    await page.getByTitle('Volver', { exact: true }).click();

    await sceneAction(page, 'Bosque de los Susurros', 'Llevar a sesión preparada');
    await page.getByText('Confirmar Traslado').click();
    await expect(page.getByText('¡Escena incorporada con éxito!')).toBeVisible();
    await page.getByRole('button', { name: 'Abrir Preparación' }).click();
    await expect(page.getByText('Preparación abierta desde el Taller').first()).toBeVisible();
  });

  test('lo cambiado en la partida se recuerda y se puede volver a lo preparado', async ({ browser }) => {
    const master = await openPage(browser);
    const mesa = await connect(browser, master);
    await expect(figures(mesa)).toHaveCount(2);
    const changed = master.getByTestId('modular-scene-changed');
    await expect(changed).toBeHidden();

    await master.getByRole('button', { name: 'Llenar' }).first().click();
    await expect(changed).toBeVisible();
    await master.getByRole('button', { name: 'Mapa siguiente' }).first().click();
    await expect(master.getByText(/quedó como la jugaste/)).toBeVisible();
    await master.getByRole('button', { name: 'Mapa anterior' }).first().click();
    await expect(master.getByRole('button', { name: 'Mapa entero' }).first()).toBeVisible();

    await changed.getByRole('button').click();
    await changed.getByRole('button').click();
    await expect(master.getByRole('button', { name: 'Llenar' }).first()).toBeVisible();
    await expect(changed).toBeHidden();
    await expect(figures(mesa)).toHaveCount(2);

    await master.getByRole('button', { name: 'Deshacer', exact: true }).last().click();
    await expect(changed).toBeVisible();
  });

  test('una escena eliminada se recupera en su lugar', async ({ browser }) => {
    const page = await openPage(browser);
    await openWorkshop(page);
    await sceneAction(page, 'Bosque de los Susurros', 'Eliminar escena');
    await page.getByRole('button', { name: 'Eliminar', exact: true }).click();
    const card = page.getByRole('button', { name: 'Preparar escena Bosque de los Susurros' });
    await expect(card).toBeHidden();
    await page.getByRole('button', { name: 'Deshacer', exact: true }).click();
    await expect(card).toBeVisible();
    await expect(page.getByText(/recuperada/)).toBeVisible();
    await page.reload();
    await page.getByRole('button', { name: /Abrir Taller/ }).click();
    await expect(page.getByRole('button', { name: /^Preparar escena/ }).nth(1)).toHaveAccessibleName(/Bosque/);
  });

  test('el selector encuentra una escena sin acentos y la lanza a la Mesa', async ({ browser }) => {
    const master = await openPage(browser);
    const mesa = await connect(browser, master);
    await master.getByRole('button', { name: 'Escenas', exact: true }).click();
    await master.getByLabel('Buscar escena').fill('torre quebrada');
    await master.getByRole('button', { name: /^Lanzar: Ruinas/ }).click();
    await expect(mesa.getByText(/Ruinas de la Torre/i).first()).toBeVisible();

    await master.getByRole('button', { name: /^Elegir escena\. Ahora/ }).click();
    await master.getByLabel('Buscar escena').fill('dragon');
    await master.getByRole('button', { name: /^Preparar en borrador: Taberna/ }).click();
    await expect(master.getByText(/quedó en el borrador/)).toBeVisible();
    await expect(mesa.getByText(/Ruinas de la Torre/i).first()).toBeVisible();
  });

  for (const viewport of [{ width: 411, height: 890 }, { width: 914, height: 387 }]) {
    test(`en el celular (${viewport.width}×${viewport.height}) se prepara y se guarda sin buscar botones`, async ({ browser }) => {
      const page = await openPage(browser);
      await page.setViewportSize(viewport);
      await openWorkshop(page);
      const more = page.getByRole('button', { name: 'Más acciones para Bosque de los Susurros' });
      expect((await more.boundingBox())!.height).toBeGreaterThanOrEqual(44);

      await page.getByRole('button', { name: 'Preparar Bosque de los Susurros' }).click();
      const save = page.getByRole('button', { name: 'Guardar Cambios' });
      await expect(save).toBeInViewport({ ratio: 1 });
      await save.click();
      await expect(save).toBeHidden();

      await sceneAction(page, 'Bosque de los Susurros', 'Abrir lienzo táctil');
      await expect(page.getByTestId('composer-stage')).toBeInViewport({ ratio: 1 });
      await page.getByRole('button', { name: 'Ocultar panel' }).click();
      await expect(page.getByRole('button', { name: 'Capas', exact: true })).toBeHidden();
      await page.getByRole('button', { name: 'Mostrar panel' }).click();
      await expect(page.getByRole('button', { name: 'Capas', exact: true })).toBeVisible();
    });
  }

  for (const viewport of [{ width: 1280, height: 720 }, { width: 411, height: 890 }, { width: 360, height: 740 }, { width: 914, height: 387 }]) {
    test(`los avisos no tapan Guardar ni Volver (${viewport.width}×${viewport.height})`, async ({ browser }) => {
      const page = await openPage(browser);
      await page.setViewportSize(viewport);
      await openWorkshop(page);
      await sceneAction(page, 'Bosque de los Susurros', 'Duplicar escena');
      const notice = page.locator('[data-sonner-toast]').filter({ hasText: 'quedó junto a la original' });
      await expect(notice).toBeVisible();
      // Under the pointer the notice never goes away by itself
      await notice.hover();
      await page.getByRole('button', { name: 'Preparar Ruinas de la Torre Quebrada' }).click();
      await notice.hover();

      const save = page.getByRole('button', { name: 'Guardar Cambios' });
      await expect(save).toBeInViewport({ ratio: 1 });
      const [saveBox, noticeBox] = [(await save.boundingBox())!, (await notice.boundingBox())!];
      expect(noticeBox.y + noticeBox.height).toBeLessThanOrEqual(saveBox.y);
      expect(noticeBox.y).toBeGreaterThanOrEqual(60);
      await save.click({ timeout: 5_000 });
      await expect(save).toBeHidden();
    });
  }

  for (const viewport of [{ width: 1280, height: 720 }, { width: 411, height: 890 }]) {
    test(`los nombres de las figuras no se tapan en el lienzo (${viewport.width}×${viewport.height})`, async ({ browser }) => {
      const page = await openPage(browser);
      await page.setViewportSize(viewport);
      await openWorkshop(page);
      await sceneAction(page, 'Bosque de los Susurros', 'Abrir lienzo táctil');
      const stage = page.getByTestId('composer-stage');
      await page.getByRole('button', { name: /Gromm el Tabernero/ }).click();
      const names = stage.locator('[data-label-for]');
      await expect(names).toHaveCount(3);
      const overlaps = () =>
        names.evaluateAll((els) => {
          const boxes = els.map((el) => el.getBoundingClientRect());
          return boxes.filter((a, i) =>
            boxes.some((b, j) => j > i && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom),
          ).length;
        });
      await expect.poll(overlaps).toBe(0);

      // A figure can also be dragged by its name, and the names stay apart
      const moved = stage.locator('[data-character-id]').first();
      const before = await moved.evaluate((el) => parseFloat(el.style.left));
      const grab = (await names.first().boundingBox())!;
      await page.mouse.move(grab.x + 10, grab.y + grab.height / 2);
      await page.mouse.down();
      await page.mouse.move(grab.x + 60, grab.y + grab.height / 2 - 20, { steps: 8 });
      await page.mouse.up();
      expect(await moved.evaluate((el) => parseFloat(el.style.left))).toBeGreaterThan(before);
      await expect.poll(overlaps).toBe(0);
    });
  }

  for (const [width, height] of [[360, 740], [640, 360], [1280, 720]]) {
    test(`con muchas figuras amontonadas se leen todos los nombres (${width}×${height})`, async ({ browser }) => {
      const page = await openPage(browser);
      await openWorkshop(page);
      await sceneAction(page, 'Bosque de los Susurros', 'Abrir lienzo táctil');
      const stage = page.getByTestId('composer-stage');
      for (const name of [/Bromir Rompehierro/, /Gromm el Tabernero/, /Vaelthazar el Devorador/]) {
        await page.getByRole('button', { name }).first().click({ timeout: 10_000 });
        await page.getByTitle('Cerrar ajustes y volver a las herramientas').click({ timeout: 10_000 });
      }
      const names = stage.locator('[data-label-for]');
      await expect(names).toHaveCount(5);
      await page.setViewportSize({ width, height });
      // Pile every figure on the same spot, low on the stage
      const figure = stage.locator('[data-character-id]');
      const target = (await stage.boundingBox())!;
      for (let i = 0; i < 5; i++) {
        const grab = (await names.nth(i).boundingBox())!;
        const from = { x: grab.x + grab.width / 2, y: grab.y + grab.height / 2 };
        const box = (await figure.nth(i).boundingBox())!;
        await page.mouse.move(from.x, from.y);
        await page.mouse.down();
        await page.mouse.move(from.x + target.x + target.width / 2 - (box.x + box.width / 2), from.y, { steps: 6 });
        await page.mouse.up();
      }
      const badNames = () =>
        names.evaluateAll((els) => {
          const limits = document.querySelector('[data-testid="composer-stage"]')!.getBoundingClientRect();
          const boxes = els.map((el) => el.getBoundingClientRect());
          return boxes.filter((a, i) =>
            a.top < limits.top || a.bottom > limits.bottom || a.left < limits.left || a.right > limits.right ||
            boxes.some((b, j) => j !== i && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom),
          ).length;
        });
      await expect.poll(badNames).toBe(0);
    });
  }

  for (const [width, height] of [[360, 740], [640, 360], [1280, 800]]) {
    test(`las ventanas del Control tienen margen y sus botones entran (${width}×${height})`, async ({ browser }) => {
      const master = await openPage(browser);
      await connect(browser, master);
      const windows: [string, RegExp, string][] = [
        ['Escena', /^Iluminación/, 'Presets de Iluminación'],
        ['Escena', /^Música ambiental/, 'Selector de Banda Sonora'],
        ['Escena', /^Panel de sonidos/, 'Soundboard'],
        ['Escena', /^Mostrar recurso/, 'Visor de Handouts'],
        ['Partida', /^Diálogos/, 'Nueva Conversación'],
        ['Partida', /^Recap de campaña/, 'Crónica de Apertura'],
        ['Sistema', /^Packs de recursos/, 'Packs de Recursos'],
      ];
      for (const [tab, tool, title] of windows) {
        await master.setViewportSize({ width: 360, height: 740 });
        if (title === 'Presets de Iluminación') await master.getByText('Completo', { exact: true }).first().click();
        await master.locator('nav[aria-label="Navegación Móvil del Master"]').getByRole('button', { name: 'Más' }).click();
        await master.getByRole('button', { name: /Herramientas de mesa/ }).click();
        await master.getByRole('tab', { name: tab }).click();
        await master.getByRole('button', { name: tool }).first().click();
        const dialog = master.getByRole('dialog').filter({ hasText: title });
        await expect(dialog).toBeVisible();
        await master.setViewportSize({ width, height });

        // The close button is the one in the top right corner: nothing may cover or cut it
        const close = dialog.locator('button:has(svg.lucide-x)').first();
        await expect(close, title).toBeInViewport({ ratio: 1 });
        const measured = await close.evaluate((button) => {
          const r = button.getBoundingClientRect();
          const frame = button.closest('[role=dialog]')!.querySelector(':scope > div')!.getBoundingClientRect();
          const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
          return { margin: frame.right - r.right, onTop: button.contains(top) };
        });
        expect(measured.margin, title).toBeGreaterThanOrEqual(10);
        expect(measured.onTop, title).toBe(true);
        await close.click();
        await expect(dialog).toHaveCount(0);
      }
    });
  }

  test('a 640×360 el estado del mapa no queda debajo de Guardar', async ({ browser }) => {
    const master = await openPage(browser);
    await master.setViewportSize({ width: 640, height: 360 });
    await connect(browser, master);
    const tag = (await master.getByText('Mapa activo en mesa').first().boundingBox())!;
    const save = (await master.getByTestId('modular-save-full-scene-btn').first().boundingBox())!;
    expect(tag.y + tag.height <= save.y || tag.x + tag.width <= save.x).toBe(true);
  });

  for (const [width, height] of [[640, 360], [740, 360], [360, 740]]) {
    test(`los botones de Mapa y escena entran en la tarjeta a ${width}×${height}`, async ({ browser }) => {
      const master = await openPage(browser);
      await master.setViewportSize({ width, height });
      await connect(browser, master);
      const card = master.locator('section[aria-label="Escena actual"]').first();
      const fit = card.getByTestId('modular-fit-mode-btn');
      const edges = () =>
        card.evaluate((el) => {
          const box = el.getBoundingClientRect();
          return [...el.querySelectorAll('.modular-card-header button')].filter((button) => {
            const r = button.getBoundingClientRect();
            return r.left < box.left || r.right > box.right || r.right > window.innerWidth;
          }).length;
        });
      await expect(fit).toContainText('Llenar');
      expect(await edges()).toBe(0);
      await fit.click();
      await expect(fit).toContainText('Mapa entero');
      expect(await edges()).toBe(0);
    });
  }

  for (const [width, height] of [[360, 740], [640, 360], [1280, 800]]) {
    test(`el lienzo abierto desde el Estudio queda por encima a ${width}×${height}`, async ({ browser }) => {
      const page = await openPage(browser);
      await page.setViewportSize({ width, height });
      await openWorkshop(page);
      await page.getByRole('button', { name: 'Preparar Bosque de los Susurros' }).click();
      await page.getByTestId('scene-edit-tab-props').click();
      await page.getByRole('button', { name: 'Editar en lienzo' }).click();
      const apply = page.getByRole('button', { name: 'Aplicar a escena' });
      const isOnTop = (el: Element) => {
        const r = el.getBoundingClientRect();
        const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return Boolean(top && el.contains(top)) && Number(getComputedStyle(el.closest('[role=dialog]')!).zIndex) >
          Number(getComputedStyle(document.querySelector('.modal-overlay')!).zIndex);
      };
      await expect.poll(() => apply.evaluate(isOnTop)).toBe(true);
      await apply.click();
      await expect(page.locator('.compositor-modal')).toHaveCount(0);
      await expect(page.getByRole('button', { name: 'Guardar Cambios' })).toBeVisible();
    });
  }

  for (const [width, height] of [[360, 740], [640, 360], [1280, 800]]) {
    test(`Añadir NPC desde el Control suma el personaje en la Mesa (${width}×${height})`, async ({ browser }) => {
      const master = await openPage(browser);
      await master.setViewportSize({ width: 360, height: 740 });
      const mesa = await connect(browser, master);
      await expect(figures(mesa)).toHaveCount(2);
      await master.locator('nav[aria-label="Navegación Móvil del Master"]').getByRole('button', { name: 'Escena' }).click();
      // The bar with «Escena» only shows upright: the window has to survive turning the phone
      await master.setViewportSize({ width, height });
      const npcs = master.locator('.compositor-add-character-button');
      await expect(npcs).toHaveCount(5);
      const name = await npcs.nth(2).innerText();
      await npcs.nth(2).click();
      await master.getByRole('button', { name: 'Listo', exact: true }).click();
      await expect(figures(mesa)).toHaveCount(3);
      await expect(mesa.getByTestId('player-display-root').getByText(name).first()).toBeAttached();
    });
  }

  test('las ventanas del Control reciben la campaña y guardan en ella', async ({ browser }) => {
    const master = await openPage(browser);
    await master.setViewportSize({ width: 360, height: 740 });
    await connect(browser, master);
    await master.getByText('Completo', { exact: true }).first().click();
    const openTool = async (tab: string, tool: RegExp) => {
      await master.locator('nav[aria-label="Navegación Móvil del Master"]').getByRole('button', { name: 'Más' }).click();
      await master.getByRole('button', { name: /Herramientas de mesa/ }).click();
      await master.getByRole('tab', { name: tab }).click();
      await master.getByRole('button', { name: tool }).first().click();
    };

    await openTool('Partida', /^Diálogos/);
    const dialogue = master.getByRole('dialog').filter({ hasText: 'Nueva Conversación' });
    await dialogue.locator('input').first().fill('Charla de prueba');
    await dialogue.getByRole('button', { name: 'Guardar', exact: true }).click();
    await expect(dialogue).toHaveCount(0);

    await openTool('Partida', /^Recap de campaña/);
    const recap = master.getByRole('dialog').filter({ hasText: 'Crónica de Apertura' });
    await recap.getByRole('button', { name: 'Guardar en Campaña' }).click();
    await master.keyboard.press('Escape');
    await expect(recap).toHaveCount(0);

    const saved = () => master.evaluate(async () => {
      const { getAllCampaigns } = await import('/src/db/index.ts' as string);
      const [campaign] = await getAllCampaigns();
      return [campaign.savedConversations?.map((c: { title: string }) => c.title), Boolean(campaign.savedRecap), campaign.scenes.length, campaign.characters.length];
    });
    await expect.poll(saved).toEqual([['Charla de prueba'], true, 4, 5]);

    await openTool('Sistema', /^Biblioteca de sesiones/);
    const library = master.locator('.session-library-modal');
    const close = library.getByRole('button', { name: 'Cerrar biblioteca' });
    await expect(close).toBeInViewport({ ratio: 1 });
    await library.locator('.session-card button').last().click();
    await master.getByText('Duplicar', { exact: false }).first().click();
    await expect(master.locator('.session-dialog')).toBeInViewport();
    await master.keyboard.press('Escape');
    await close.click();
    await expect(library).toHaveCount(0);
  });

  test('el menú de una escena se cierra al tocar afuera en el celular', async ({ browser }) => {
    const page = await openPage(browser);
    await page.setViewportSize({ width: 360, height: 740 });
    await openWorkshop(page);
    await page.getByRole('button', { name: 'Más acciones para Bosque de los Susurros' }).click();
    await expect(page.getByText('Eliminar escena', { exact: true })).toBeInViewport();
    await page.mouse.click(180, 100);
    await expect(page.locator('.workshop-scene-menu')).toHaveCount(0);
  });

  test('la copia queda junto a la original y un cambio suelto sobrevive al reinicio', async ({ browser }) => {
    const page = await openPage(browser);
    await openWorkshop(page);
    await sceneAction(page, 'Bosque de los Susurros', 'Duplicar escena');
    await expect(page.getByText(/quedó junto a la original/)).toBeVisible();
    const names = page.locator('.workshop-scene-info strong');
    await expect(names.nth(2)).toHaveText('Bosque de los Susurros (Copia)');

    await page.getByRole('button', { name: 'Preparar Ruinas de la Torre Quebrada' }).click();
    await page.locator('.scene-studio form input[required]').fill('Ruinas cambiadas');
    await page.getByRole('button', { name: 'Guardar Cambios' }).click();
    await expect(names.nth(3)).toHaveText('Ruinas cambiadas');

    await openWorkshop(page);
    await expect(names).toHaveText([
      'Taberna del Dragón Durmiente', 'Bosque de los Susurros', 'Bosque de los Susurros (Copia)', 'Ruinas cambiadas', /Guarida/,
    ]);
  });
});
