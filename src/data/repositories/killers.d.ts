type DataRecord = { id?: string; slug?: string; name?: string; killerId?: string; ownerCharacterId?: string; [key: string]: any };
declare const data: DataRecord[];
export default data;
export const killers: typeof data;
export declare function getKillers(): DataRecord[];
export declare function getKillerBySlug(slug: string): DataRecord | undefined;
export declare function getKillerById(id: string): DataRecord | undefined;
