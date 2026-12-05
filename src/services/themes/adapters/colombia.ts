import {
  ACTORES_COLOMBIA_DATASET,
  NOVELAS_COLOMBIA_DATASET,
} from "../datasets/colombia";
import { DraftItem } from "../types";

export async function fetchColombiaSubTheme(
  subThemeId: string
): Promise<DraftItem[]> {
  switch (subThemeId) {
    case "actores_colombia":
      return ACTORES_COLOMBIA_DATASET;
    case "novelas_colombia":
      return NOVELAS_COLOMBIA_DATASET;
    default:
      return [];
  }
}
