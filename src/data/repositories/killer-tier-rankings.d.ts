type DataRecord = { id?: string; slug?: string; name?: string; killerId?: string; ownerCharacterId?: string; [key: string]: any };
declare const data: DataRecord & { placements: DataRecord[] };
export default data;
export const killerTierRankings: typeof data;
export declare function getTierList(id?: string): DataRecord | undefined;
export declare function getTierEntries(tier: string): DataRecord[];
