export type CharacterRole = 'killer' | 'survivor';
export type PerkRole = CharacterRole | 'general';

export interface SourceReference {
  id: string;
  title: string;
  url: string;
  publisher: string;
  kind: string;
  checkedVersion?: string;
  checkedAt?: string;
  note?: string;
}

export interface AssetReference {
  assetId?: string | null;
  status: string;
  sourceIds?: string[];
  sourceType?: string;
  permissionStatus?: string;
  localPath?: string | null;
}

export interface Character {
  id: string;
  slug: string;
  name: string;
  gameAssetCode?: string;
  role: CharacterRole;
  localizedName?: string | null;
  origin: 'original' | 'licensed';
  chapter?: string | null;
  releaseDate?: string | null;
  uniquePerkIds: string[];
  sourceIds: string[];
  verification: Record<string, string>;
  artwork?: AssetReference;
}

export interface Killer extends Character {
  role: 'killer';
  powerId: string;
  powerName?: string;
  uniquePerkIds: string[];
}

export interface Survivor extends Character {
  role: 'survivor';
  uniquePerkIds: string[];
  uniquePerks: Array<{ id: string; name: string; slug: string }>;
  availability: 'available' | 'retired-owner-only';
  playstyles: string[];
  loreSummary?: string | null;
}

export interface Perk {
  id: string;
  slug: string;
  name: string;
  role: PerkRole;
  ownerType?: 'character' | 'general';
  ownerCharacterId?: string | null;
  survivorId?: string | null;
  sourceSurvivor?: string | null;
  aliases?: string[];
  categories: string[];
  tiers: Array<Record<string, string | number>>;
  sourceIds: string[];
  verifiedVersion: string;
}

export interface Power {
  id: string;
  killerId: string;
  addonIds: string[];
  sourceIds: string[];
}

export interface Item {
  id: string;
  category: string;
  addonIds: string[];
  sourceIds: string[];
}

export interface Addon {
  id: string;
  ownerType: 'power' | 'item';
  ownerId: string;
  sourceIds: string[];
}

export interface Offering {
  id: string;
  role: CharacterRole | 'general';
  sourceIds: string[];
}

export interface Loadout {
  id: string;
  role: CharacterRole;
  characterId: string;
  perkIds: string[];
  addonIds: string[];
  itemId?: string | null;
  offeringId?: string | null;
}

export interface GameplayGuide {
  characterId: string;
  role: CharacterRole;
  sourceIds: string[];
  verifiedVersion: string;
}

export interface Lore {
  characterId: string;
  sourceIds: string[];
  classification: Record<string, string>;
  verifiedVersion: string;
}
