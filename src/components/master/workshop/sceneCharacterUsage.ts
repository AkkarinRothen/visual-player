import type { Scene } from '../../../types';

/** Campaign character IDs referenced by the base scene or any variant. */
export const getSceneCharacterIds = (scene: Scene): Set<string> => {
  const characterIds = new Set<string>();
  if (scene.activeCharacters !== undefined) {
    scene.activeCharacters.forEach((character) => {
      characterIds.add(character.characterId || character.id);
    });
  } else {
    (scene.suggestedNpcIds || []).forEach((id) => characterIds.add(id));
  }
  (scene.variants || []).forEach((variant) => {
    (variant.activeCharacters || []).forEach((character) => {
      characterIds.add(character.characterId || character.id);
    });
  });
  return characterIds;
};

export const getScenesUsingCharacter = (scenes: Scene[], characterId: string): Scene[] =>
  scenes.filter((scene) => getSceneCharacterIds(scene).has(characterId));
