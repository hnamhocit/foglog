type DataRecord = { id?: string; slug?: string; name?: string; killerId?: string; ownerCharacterId?: string; [key: string]: any };
declare const data: DataRecord[];
export default data;
export const addons: typeof data;
export declare function getAddons(): DataRecord[];
export declare function getAddonBySlug(slug: string): DataRecord | undefined;
export declare function getAddonsByKiller(killerId: string): DataRecord[];
