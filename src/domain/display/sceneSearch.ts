import type { Character, PropAsset, Scene } from '../../types';

/** Lowercase and without accents, so "dragon" finds "Dragón". */
export const normalizeSearchText = (text: string): string =>
  text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase().replace(/\s+/g, ' ').trim();

/** Finds a scene by its name, variants, images and characters. Every typed word must appear. */
export const matchesSceneSearch = (
  scene: Scene,
  searchQuery: string,
  campaignCharacters: Character[],
  campaignPropAssets: PropAsset[]
) => {
  const query = normalizeSearchText(searchQuery);
  if (!query) return true;
  const suggestedNames = (scene.activeCharacters === undefined ? scene.suggestedNpcIds || [] : [])
    .map((id) => campaignCharacters.find((character) => character.id === id)?.name || '')
    .filter(Boolean);
  const getCharacterTerms = (character: NonNullable<Scene['activeCharacters']>[number]) => {
    const source = character.characterId
      ? campaignCharacters.find((candidate) => candidate.id === character.characterId)
      : undefined;
    const visualStateName = source?.visualStates?.find((state) => state.id === character.visualStateId)?.name;
    return [character.name, character.activeExpression, visualStateName];
  };
  const getPropTerms = (prop: NonNullable<Scene['props']>[number]) => {
    const source = campaignPropAssets.find((candidate) => candidate.id === prop.assetId);
    const visualStateName = source?.visualStates?.find((state) => state.id === prop.visualStateId)?.name;
    return [prop.name, source?.name, visualStateName];
  };
  const searchableText = [
    scene.name,
    scene.subtitle,
    scene.locationBanner,
    ...(scene.variants || []).map((variant) => variant.name),
    ...(scene.props || []).flatMap(getPropTerms),
    ...(scene.activeCharacters || []).flatMap(getCharacterTerms),
    ...(scene.variants || []).flatMap((variant) => [
      ...(variant.props || []).flatMap(getPropTerms),
      ...(variant.activeCharacters || []).flatMap(getCharacterTerms),
    ]),
    ...suggestedNames,
  ].filter(Boolean).join(' ');
  const normalizedText = normalizeSearchText(searchableText);
  return query.split(' ').every((word) => normalizedText.includes(word));
};
