import type { Campaign, SavedEncounter, Scene } from '../types';
import { db } from './index';
import { getPatchId } from './rowPatches';

// ─── Campaign CRUD ────────────────────────────────────────────────────────────

export async function getAllCampaigns(): Promise<Campaign[]> {
  return await db.campaigns.toArray();
}

export async function getActiveCampaignId(): Promise<string> {
  const setting = await db.settings.get('activeCampaignId');
  if (setting) return setting.value;
  return 'camp-default';
}

export async function setActiveCampaignId(id: string): Promise<void> {
  await db.settings.put({ key: 'activeCampaignId', value: id });
}

export async function createCampaign(camp: Campaign): Promise<void> {
  await db.campaigns.put(camp);
  await setActiveCampaignId(camp.id);
}

export async function updateCampaign(camp: Campaign): Promise<void> {
  camp.updatedAt = Date.now();
  await db.campaigns.put(camp);
}

/** Saves one scene of a campaign without rewriting the images of all the others. */
export async function saveCampaignScene(camp: Campaign, scene: Scene): Promise<void> {
  const updatedAt = Date.now();
  camp.updatedAt = updatedAt;
  await db.transaction('rw', [db.campaigns, db.rowPatches], async () => {
    if ((await db.campaigns.where('id').equals(camp.id).count()) === 0) {
      await db.campaigns.put(camp);
      return;
    }
    await db.rowPatches.put({
      id: getPatchId('campaigns', camp.id, `scene:${scene.id}`),
      scene,
      updatedAt,
    });
  });
}

export async function duplicateCampaign(id: string): Promise<Campaign | null> {
  const original = await db.campaigns.get(id);
  if (!original) return null;

  const duplicated: Campaign = {
    ...original,
    id: `campaign-${Date.now()}`,
    title: `${original.title} (Copia)`,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };

  await db.campaigns.put(duplicated);
  return duplicated;
}

export async function deleteCampaign(id: string): Promise<void> {
  await db.campaigns.delete(id);
  const remaining = await getAllCampaigns();
  if (remaining.length > 0) {
    await setActiveCampaignId(remaining[0].id);
  }
}

// ─── Saved Encounters CRUD ────────────────────────────────────────────────────

export async function getCampaignEncounters(campaignId: string): Promise<SavedEncounter[]> {
  return await db.encounters.where('campaignId').equals(campaignId).toArray();
}

export async function saveEncounter(encounter: SavedEncounter): Promise<void> {
  await db.encounters.put(encounter);
}

export async function deleteEncounter(id: string): Promise<void> {
  await db.encounters.delete(id);
}

// ─── Inicialización de datos por defecto ──────────────────────────────────────

export async function initDefaultDataIfNeeded(): Promise<Campaign> {
  const count = await db.campaigns.count();
  if (count === 0) {
    const { DEMO_CAMPAIGN, DEMO_CHARACTERS, DEMO_SCENES, DEMO_ENCOUNTERS } = await import('./demoData');
    await db.campaigns.put(DEMO_CAMPAIGN);
    await setActiveCampaignId(DEMO_CAMPAIGN.id);
    for (const char of DEMO_CHARACTERS) {
      await db.characters.put(char);
    }
    for (const sc of DEMO_SCENES) {
      await db.scenes.put(sc);
    }
    for (const enc of DEMO_ENCOUNTERS) {
      await db.encounters.put(enc);
    }
    return DEMO_CAMPAIGN;
  }
  const activeId = await getActiveCampaignId();
  const activeCamp = await db.campaigns.get(activeId);
  if (activeCamp) {
    const { DEMO_MACROS, DEMO_ENCOUNTERS, DEMO_SCENES, DEMO_CHARACTERS } = await import('./demoData');
    let dirty = false;

    if (!activeCamp.macros || activeCamp.macros.length === 0) {
      activeCamp.macros = DEMO_MACROS;
      dirty = true;
    }
    if (!activeCamp.encounters || activeCamp.encounters.length === 0) {
      activeCamp.encounters = DEMO_ENCOUNTERS;
      dirty = true;
      for (const enc of DEMO_ENCOUNTERS) {
        await db.encounters.put(enc);
      }
    }

    // Upgrade legacy broken Unsplash demo URLs to offline local SVG artwork (never touching user images)
    const demoSceneMap = new Map(DEMO_SCENES.map((s) => [s.id, s.backgroundUrl]));
    if (Array.isArray(activeCamp.scenes)) {
      for (const sc of activeCamp.scenes) {
        if (sc.backgroundUrl?.includes('images.unsplash.com') && demoSceneMap.has(sc.id)) {
          sc.backgroundUrl = demoSceneMap.get(sc.id)!;
          dirty = true;
        }
      }
    }
    const demoCharMap = new Map(DEMO_CHARACTERS.map((c) => [c.id, c]));
    if (Array.isArray(activeCamp.characters)) {
      for (const ch of activeCamp.characters) {
        const ref = demoCharMap.get(ch.id);
        if (ref && ch.defaultAvatarUrl?.includes('images.unsplash.com')) {
          ch.defaultAvatarUrl = ref.defaultAvatarUrl;
          if (ref.expressions) {
            ch.expressions = { ...ref.expressions };
          }
          dirty = true;
        }
      }
    }

    if (dirty) {
      await db.campaigns.put(activeCamp);
    }
    return activeCamp;
  }

  const campaigns = await db.campaigns.toArray();
  if (campaigns[0]) return campaigns[0];
  const { DEMO_CAMPAIGN } = await import('./demoData');
  return DEMO_CAMPAIGN;
}
