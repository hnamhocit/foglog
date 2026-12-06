import data from '../generated/addons.json';

/** @type {typeof data} */
export const addons = data;
export const getAddons = () => data;
const bySlug = new Map(data.map((row) => [row.slug, row]));
export const getAddonBySlug = (slug) => bySlug.get(slug);
export const getAddonsByKiller = (killerId) => data.filter((row) => row.killerId === killerId);
export default data;
