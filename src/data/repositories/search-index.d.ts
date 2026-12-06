type DataRecord = { id?: string; slug?: string; name?: string; killerId?: string; ownerCharacterId?: string; [key: string]: any };
declare const data: { groups: Array<{ title: string; items: DataRecord[] }> };
export default data;
export const searchIndex: typeof data;
export declare function searchContent(query: string, limit?: number): DataRecord[];
