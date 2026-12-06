import data from '../generated/survivors.json';

/** @type {typeof data} */
export const survivors = data;
export const getSurvivors = () => data.records;
const bySlug = new Map(data.records.map((row) => [row.slug, row]));
export const getSurvivorBySlug = (slug) => bySlug.get(slug);
export const getSurvivorById = (id) => data.records.find((row) => row.id === id);
export default data;
