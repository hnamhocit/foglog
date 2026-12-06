type DataRecord = { id?: string; slug?: string; name?: string; killerId?: string; ownerCharacterId?: string; [key: string]: any };
declare const data: { records: DataRecord[]; [key: string]: any };
export default data;
export const survivorBuilds: typeof data;
export declare function getSurvivorBuilds(): typeof data;
