type DataRecord = { id?: string; slug?: string; name?: string; killerId?: string; ownerCharacterId?: string; [key: string]: any };
declare const data: DataRecord[];
export default data;
export const perks: typeof data;
export declare function getPerks(): DataRecord[];
export declare function getPerkBySlug(slug: string): DataRecord | undefined;
export declare function getPerksByCharacter(characterId: string): DataRecord[];
