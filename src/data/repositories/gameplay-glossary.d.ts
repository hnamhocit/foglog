type DataRecord = { id?: string; slug?: string; name?: string; killerId?: string; ownerCharacterId?: string; [key: string]: any };
declare const data: DataRecord[];
export default data;
export const gameplayGlossary: typeof data;
export declare function getGameplayGlossary(): typeof data;
