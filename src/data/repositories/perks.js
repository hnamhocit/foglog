import data from '../generated/perks.json';

/** @type {typeof data} */
export const perks = data;
export const getPerks = () => data;
const bySlug = new Map(data.map((row) => [row.slug, row]));
export const getPerkBySlug = (slug) => bySlug.get(slug);
export const getPerksByCharacter = (characterId) => data.filter((row) => (row.ownerCharacterId || row.killerId || row.survivorId) === characterId);
export default data;
