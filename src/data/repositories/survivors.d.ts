type DataRecord = { id?: string; slug?: string; name?: string; killerId?: string; ownerCharacterId?: string; [key: string]: any };
declare const data: { records: DataRecord[]; [key: string]: any };
export default data;
export const survivors: typeof data;
export declare function getSurvivors(): DataRecord[];
export declare function getSurvivorBySlug(slug: string): DataRecord | undefined;
export declare function getSurvivorById(id: string): DataRecord | undefined;
