import {
  FUTBOL_ARQUEROS_DATASET,
  FUTBOL_DEFENSAS_DATASET,
  FUTBOL_DELANTEROS_DATASET,
  FUTBOL_EQUIPOS_DATASET,
  FUTBOL_LIGAS_DATASET,
  FUTBOL_MEDIOS_DATASET,
  FUTBOL_TODOS_DATASET,
} from "../datasets/futbol";
import { DraftItem } from "../types";

export async function fetchFutbolSubTheme(
  subThemeId: string
): Promise<DraftItem[]> {
  switch (subThemeId) {
    case "futbol_todos":
      return FUTBOL_TODOS_DATASET;
    case "futbol_arqueros":
      return FUTBOL_ARQUEROS_DATASET;
    case "futbol_defensas":
      return FUTBOL_DEFENSAS_DATASET;
    case "futbol_medios":
      return FUTBOL_MEDIOS_DATASET;
    case "futbol_delanteros":
      return FUTBOL_DELANTEROS_DATASET;
    case "futbol_equipos":
      return FUTBOL_EQUIPOS_DATASET;
    case "futbol_ligas":
      return FUTBOL_LIGAS_DATASET;
    default:
      return [];
  }
}
