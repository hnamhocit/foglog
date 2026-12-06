import data from '../generated/killer-tier-rankings.json';

/** @type {typeof data} */
export const killerTierRankings = data;
export const getTierList = (id = data.id) => id === data.id ? data : undefined;
export const getTierEntries = (tier) => data.placements.filter((row) => row.tier === tier);
export default data;
