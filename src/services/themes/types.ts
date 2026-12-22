export interface DraftItem {
  id: string;
  name: string;
  imageUrl: string | null;
  franchise: string;
  subtitle?: string;
  roleTag?: string;
  tags?: string[];
  aliases?: string[];
}

export type ThemeCategoryId =
  | "futbol"
  | "colombia"
  | "cine_series"
  | "videojuegos"
  | "anime"
  | "pokemon"
  | "superheroes"
  | "poderes"
  | "custom";

export type SubThemeKind = "characters" | "titles" | "mix";

export interface SubThemeOption {
  id: string;
  label: string;
  description?: string;
  categoryId: ThemeCategoryId;
  kind?: SubThemeKind;
  countHint?: string;
  hasRealImages?: boolean;
}

export interface ThemeCategoryConfig {
  id: ThemeCategoryId;
  label: string;
  description: string;
  subThemes: SubThemeOption[];
}

export interface FetchPoolOptions {
  includeDeepCuts?: boolean;
}

export interface FetchPoolResult {
  items: DraftItem[];
  warnings: string[];
}
