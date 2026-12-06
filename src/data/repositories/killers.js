import data from '../generated/killers.json';

/** @type {typeof data} */
export const killers = data;
export const getKillers = () => data;
const bySlug = new Map(data.map((row) => [row.slug, row]));
export const getKillerBySlug = (slug) => bySlug.get(slug);
export const getKillerById = (id) => data.find((row) => row.id === id);
export default data;
