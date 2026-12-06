export type CategoryType = "anime" | "videogame";
export type EraType = "classic" | "modern";
export type CharacterRole = "main" | "secondary" | "antagonist" | "deep_cut";

export interface CharacterEntry {
  id: string;
  name: string;
  role: CharacterRole;
  description: string;
  tags: string[];
  aliases?: string[];
  power: number;
  imageUrl?: string | null;
}

export interface FranchiseEntry {
  id: string;
  subThemeId: string;
  title: string;
  category: CategoryType;
  era: EraType;
  releaseYear: number;
  synopsis: string;
  targetCount: number;
  isShonen?: boolean;
  anilistId?: number;
  malId?: number;
  characters: CharacterEntry[];
}
