type DataRecord = { id?: string; slug?: string; name?: string; killerId?: string; ownerCharacterId?: string; [key: string]: any };
declare const data: Record<string, any>;
export default data;
export const assetDiscoveryCache: typeof data;
export declare function getAssetDiscoveryCache(): typeof data;
