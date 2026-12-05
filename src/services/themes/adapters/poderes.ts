import { PODERES_DATASET } from "../datasets/poderes";
import { DraftItem } from "../types";

export async function fetchPoderesSubTheme(): Promise<DraftItem[]> {
  return PODERES_DATASET;
}
