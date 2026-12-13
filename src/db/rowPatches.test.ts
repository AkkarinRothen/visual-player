import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Campaign, DisplayState, GameSession, Scene } from '../types';
import {
  db,
  duplicateCampaign,
  getAllCampaigns,
  saveCampaignScene,
  updateCampaign,
  updateGameSessionDraft,
} from './index';

const scene = (id: string, name = id) => ({ id, name, backgroundUrl: `${id}.png` }) as Scene;
const campaign = (id = 'camp', scenes = [scene('a'), scene('b'), scene('c')]): Campaign => ({
  id, title: id, description: '', createdAt: 1, updatedAt: 1, scenes, characters: [],
});
const withScene = (camp: Campaign, changed: Scene): Campaign => ({
  ...camp,
  scenes: camp.scenes.map((item) => (item.id === changed.id ? changed : item)),
});
const names = (camp?: Campaign) => camp?.scenes.map((item) => item.name);

describe('guardar solo la escena cambiada', () => {
  beforeEach(async () => {
    await db.campaigns.clear();
    await db.sessions.clear();
    await db.campaigns.put(campaign());
    await db.campaigns.put(campaign('otra'));
  });

  it('no reescribe la campaña y todas las lecturas ven el cambio', async () => {
    const changed = scene('b', 'B jugada');
    await saveCampaignScene(withScene(campaign(), changed), changed);
    expect(await db.rowPatches.count()).toBe(1);

    const expected = ['a', 'B jugada', 'c'];
    expect(names(await db.campaigns.get('camp'))).toEqual(expected);
    expect(names((await db.campaigns.bulkGet(['otra', 'camp']))[1])).toEqual(expected);
    expect((await getAllCampaigns()).map(names)).toEqual([expected, ['a', 'b', 'c']]);
    expect(names(await db.campaigns.where('id').equals('camp').first())).toEqual(expected);
    expect(names((await db.campaigns.filter((item) => item.id === 'camp').toArray())[0])).toEqual(expected);
    expect((await db.campaigns.get('camp'))!.updatedAt).toBeGreaterThan(1);
    expect(names((await duplicateCampaign('camp'))!)).toEqual(expected);
    await db.transaction('rw', db.campaigns, async () => {
      expect(names(await db.campaigns.get('camp'))).toEqual(expected);
    });
  });

  it('guardar la campaña entera manda sobre los cambios sueltos anteriores', async () => {
    await saveCampaignScene(campaign(), scene('b', 'vieja'));
    await saveCampaignScene(campaign('otra'), scene('a', 'de la otra'));
    await updateCampaign(campaign('camp', [scene('a'), scene('b', 'nueva')]));
    expect(names(await db.campaigns.get('camp'))).toEqual(['a', 'nueva']);
    expect(names(await db.campaigns.get('otra'))).toEqual(['de la otra', 'b', 'c']);
    expect(await db.rowPatches.count()).toBe(1);
  });

  it('actualizar otro dato conserva las escenas cambiadas', async () => {
    await saveCampaignScene(campaign(), scene('b', 'B jugada'));
    await db.campaigns.update('camp', { title: 'Nuevo título' });
    const saved = await db.campaigns.get('camp');
    expect(saved!.title).toBe('Nuevo título');
    expect(names(saved)).toEqual(['a', 'B jugada', 'c']);
  });

  it('un guardado que falla o se cancela no pierde el cambio suelto', async () => {
    await saveCampaignScene(campaign(), scene('b', 'B jugada'));
    await expect(db.campaigns.add(campaign())).rejects.toThrow();
    await expect(db.transaction('rw', db.campaigns, async () => {
      await db.campaigns.put(campaign());
      throw new Error('cancelado');
    })).rejects.toThrow('cancelado');
    expect(names(await db.campaigns.get('camp'))).toEqual(['a', 'B jugada', 'c']);
  });

  it('eliminar una campaña elimina sus cambios y no revive si vuelve a crearse', async () => {
    await saveCampaignScene(campaign(), scene('b', 'B jugada'));
    await db.campaigns.delete('camp');
    expect(await db.rowPatches.count()).toBe(0);
    expect(await db.campaigns.get('camp')).toBeUndefined();
    await db.campaigns.put(campaign());
    expect(names(await db.campaigns.get('camp'))).toEqual(['a', 'b', 'c']);
    await saveCampaignScene(campaign(), scene('b', 'otra vez'));
    await db.campaigns.clear();
    expect(await db.rowPatches.count()).toBe(0);
  });

  it('si la campaña no estaba guardada, la guarda entera', async () => {
    await saveCampaignScene(campaign('nueva'), scene('a', 'cambiada'));
    expect(names(await db.campaigns.get('nueva'))).toEqual(['a', 'b', 'c']);
  });

  it('el borrador de la sesión se actualiza sin perder el resto', async () => {
    await db.sessions.put({ id: 's1', campaignId: 'camp', status: 'draft', revision: 1, updatedAt: 1, frozenScenes: [scene('a')] } as unknown as GameSession);
    for (const sceneName of ['uno', 'dos', 'tres']) {
      await updateGameSessionDraft('s1', { sceneName } as DisplayState);
    }
    expect(await db.rowPatches.count()).toBe(1);
    const [saved] = await db.sessions.where('campaignId').equals('camp').toArray();
    expect(saved).toMatchObject({ stagedState: { sceneName: 'tres' }, revision: 4 });
    expect(saved.frozenScenes).toHaveLength(1);
    expect(saved.initialBaselineConfig!.state.sceneName).toBe('uno');

    await db.sessions.update('s1', { name: 'Renombrada' });
    expect(await db.sessions.get('s1')).toMatchObject({ name: 'Renombrada', revision: 4, stagedState: { sceneName: 'tres' } });
  });

  it('una base de la versión anterior se abre con todas sus campañas', async () => {
    db.close();
    await Dexie.delete('VisualPlayerDB');
    const old = new Dexie('VisualPlayerDB');
    old.version(11).stores({ campaigns: 'id, title, createdAt, updatedAt', settings: 'key' });
    await old.table('campaigns').put(campaign());
    old.close();
    await db.open();
    await saveCampaignScene(campaign(), scene('c', 'C jugada'));
    expect(names(await db.campaigns.get('camp'))).toEqual(['a', 'b', 'C jugada']);
  });
});
