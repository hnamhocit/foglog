type DataRecord = { id?: string; slug?: string; name?: string; killerId?: string; ownerCharacterId?: string; [key: string]: any };
declare const data: DataRecord[];
export default data;
export const academyLessons: typeof data;
export declare function getAcademyLessons(): typeof data;
