/** @typedef {'killer'|'survivor'} CharacterRole */

export const CHARACTER_ROLES = Object.freeze({
  KILLER: 'killer',
  SURVIVOR: 'survivor',
});

export const CHARACTER_ROLE_LABELS = Object.freeze({
  killer: 'Killer',
  survivor: 'Survivor',
});

export function isCharacterRole(value) {
  return value === CHARACTER_ROLES.KILLER || value === CHARACTER_ROLES.SURVIVOR;
}

/** Normalize the existing Killer records and the new role-tagged Survivor records. */
export function characterReference(character, role = character?.role) {
  if (!character?.id || !character?.slug || !isCharacterRole(role)) return null;
  return { id: character.id, slug: character.slug, name: character.name, role };
}

export function characterHref(character) {
  const ref = characterReference(character);
  if (!ref) return '#';
  return `/${ref.role === CHARACTER_ROLES.KILLER ? 'killers' : 'survivors'}/${ref.slug}/`;
}
