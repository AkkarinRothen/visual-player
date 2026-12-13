import type { CharacterOnScreen, ElementTransitionDirective } from '../../types/character.types';
import type { Scene, SceneProp, SceneVariant, SceneVisibilityBaseline } from '../../types/scene.types';

export interface SceneRevealCue {
  key: string;
  label: string;
  propIds: string[];
  characterIds: string[];
  elements: Array<{
    id: string;
    type: 'prop' | 'character';
    animation: ElementTransitionDirective['animation'];
    durationMs: number;
  }>;
}

type RevealCandidate = {
  id: string;
  type: 'prop' | 'character';
  group: string;
  order: number;
  fallbackOrder: number;
  animation: ElementTransitionDirective['animation'];
  durationMs: number;
};

export function getNextSceneRevealCue(
  props: SceneProp[] = [],
  characters: CharacterOnScreen[] = []
): SceneRevealCue | null {
  const candidates: RevealCandidate[] = [
    ...props.flatMap((prop, index) =>
      prop.visible === false
        ? [{
            id: prop.id,
            type: 'prop' as const,
            group: prop.revealGroup?.trim() || '',
            order: Number.isFinite(prop.revealOrder) ? prop.revealOrder! : index,
            fallbackOrder: index,
            animation: prop.revealAnimation || 'fade',
            durationMs: prop.revealDurationMs || 300,
          }]
        : []
    ),
    ...characters.flatMap((character, index) =>
      character.isHidden === true && character.presence !== 'in_reserve'
        ? [{
            id: character.id,
            type: 'character' as const,
            group: character.revealGroup?.trim() || '',
            order: Number.isFinite(character.revealOrder) ? character.revealOrder! : props.length + index,
            fallbackOrder: props.length + index,
            animation: character.revealAnimation || 'fade',
            durationMs: character.revealDurationMs || 300,
          }]
        : []
    ),
  ].sort((a, b) => a.order - b.order || a.fallbackOrder - b.fallbackOrder);

  const next = candidates[0];
  if (!next) return null;
  const matches = next.group
    ? candidates.filter((candidate) => candidate.group.toLocaleLowerCase() === next.group.toLocaleLowerCase())
    : [next];

  return {
    key: next.group ? `group:${next.group.toLocaleLowerCase()}` : `${next.type}:${next.id}`,
    label: next.group || (next.type === 'prop' ? props.find((item) => item.id === next.id)?.name : characters.find((item) => item.id === next.id)?.name) || 'Siguiente aparición',
    propIds: matches.filter((candidate) => candidate.type === 'prop').map((candidate) => candidate.id),
    characterIds: matches.filter((candidate) => candidate.type === 'character').map((candidate) => candidate.id),
    elements: matches.map((candidate) => ({
      id: candidate.id,
      type: candidate.type,
      animation: candidate.animation,
      durationMs: candidate.durationMs,
    })),
  };
}

export function getSceneRevealCueSequence(
  props: SceneProp[] = [],
  characters: CharacterOnScreen[] = []
): SceneRevealCue[] {
  const sequence: SceneRevealCue[] = [];
  let remainingProps = props.map((prop) => ({ ...prop }));
  let remainingCharacters = characters.map((character) => ({ ...character }));

  while (true) {
    const cue = getNextSceneRevealCue(remainingProps, remainingCharacters);
    if (!cue) return sequence;
    sequence.push(cue);
    remainingProps = remainingProps.map((prop) => cue.propIds.includes(prop.id) ? { ...prop, visible: true } : prop);
    remainingCharacters = remainingCharacters.map((character) => cue.characterIds.includes(character.id) ? { ...character, isHidden: false } : character);
  }
}

export function createRevealTransitions(cue: SceneRevealCue, now = Date.now()): ElementTransitionDirective[] {
  return cue.elements.map((element, index) => ({
    transitionId: `reveal-${now}-${index}`,
    targetId: element.id,
    targetType: element.type,
    direction: 'enter',
    animation: element.animation,
    durationMs: element.durationMs,
  }));
}

export function createHideTransitions(cue: SceneRevealCue, now = Date.now()): ElementTransitionDirective[] {
  return createRevealTransitions(cue, now).map((transition) => ({
    ...transition,
    transitionId: transition.transitionId.replace('reveal-', 'hide-'),
    direction: 'exit',
  }));
}

export function createSceneVisibilityBaseline(
  props: SceneProp[] = [],
  characters: CharacterOnScreen[] = [],
  characterSettings: Scene['characterRevealSettings'] = {}
): SceneVisibilityBaseline {
  const characterBaseline: Record<string, boolean> = {};
  for (const character of characters) {
    characterBaseline[character.id] = character.isHidden !== true;
    if (character.characterId) characterBaseline[character.characterId] = character.isHidden !== true;
  }
  for (const [characterId, setting] of Object.entries(characterSettings || {})) {
    characterBaseline[characterId] = setting.isHidden !== true;
  }
  return {
    props: Object.fromEntries(props.map((prop) => [prop.id, prop.visible !== false])),
    characters: characterBaseline,
  };
}

export function getSceneVisibilityBaseline(
  scene: Scene,
  variant?: SceneVariant | null
): SceneVisibilityBaseline {
  if (variant?.visibilityBaseline) return variant.visibilityBaseline;
  if (scene.visibilityBaseline) {
    const baseline = {
      props: { ...scene.visibilityBaseline.props },
      characters: { ...scene.visibilityBaseline.characters },
    };
    for (const prop of variant?.props || []) baseline.props[prop.id] = prop.visible !== false;
    for (const character of variant?.activeCharacters || []) {
      baseline.characters[character.id] = character.isHidden !== true;
      if (character.characterId) baseline.characters[character.characterId] = character.isHidden !== true;
    }
    const variantSettings = variant?.activeCharacters === undefined && scene.activeCharacters === undefined
      ? { ...scene.characterRevealSettings, ...variant?.characterRevealSettings }
      : variant?.activeCharacters !== undefined
        ? variant.characterRevealSettings || {}
        : {};
    for (const [characterId, setting] of Object.entries(variantSettings)) {
      baseline.characters[characterId] = setting.isHidden !== true;
    }
    return baseline;
  }
  const props = variant?.props ?? scene.props ?? [];
  const characters = variant?.activeCharacters ?? scene.activeCharacters ?? [];
  const characterSettings = variant?.activeCharacters !== undefined
    ? variant.characterRevealSettings || {}
    : scene.activeCharacters !== undefined
      ? {}
      : { ...scene.characterRevealSettings, ...variant?.characterRevealSettings };
  return createSceneVisibilityBaseline(props, characters, characterSettings);
}

export function resetSceneVisibility(
  props: SceneProp[],
  characters: CharacterOnScreen[],
  baseline: SceneVisibilityBaseline
): { props: SceneProp[]; characters: CharacterOnScreen[] } {
  return {
    props: props.map((prop) => ({
      ...prop,
      visible: baseline.props[prop.id] ?? false,
    })),
    characters: characters.map((character) => ({
      ...character,
      isHidden: !(baseline.characters[character.id] ?? baseline.characters[character.characterId || ''] ?? true),
    })),
  };
}
