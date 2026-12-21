import { ANIME_QUESTIONS } from "@/data/cifra/anime";
import { CIENCIA_MUNDO_QUESTIONS } from "@/data/cifra/cienciaMundo";
import { COLOMBIA_LATAM_QUESTIONS } from "@/data/cifra/colombiaLatam";
import { CULTURA_POP_QUESTIONS } from "@/data/cifra/culturaPop";
import { CURIOSIDADES_QUESTIONS } from "@/data/cifra/curiosidades";
import { DEPORTES_QUESTIONS } from "@/data/cifra/deportes";
import { VIDEOJUEGOS_QUESTIONS } from "@/data/cifra/videojuegos";
import { CifraQuestion } from "./cifraTypes";

export interface CifraCategoryPack {
  id: string;
  label: string;
  shortLabel: string;
}

export const CIFRA_CATEGORY_PACKS: CifraCategoryPack[] = [
  { id: "cultura_pop", label: "Cultura Pop & Cine", shortLabel: "Cine & Pop" },
  { id: "videojuegos", label: "Videojuegos", shortLabel: "Videojuegos" },
  { id: "anime", label: "Anime & Manga", shortLabel: "Anime" },
  { id: "deportes", label: "Deportes", shortLabel: "Deportes" },
  { id: "ciencia_mundo", label: "Ciencia & Mundo", shortLabel: "Ciencia" },
  { id: "colombia_latam", label: "Colombia & Latam", shortLabel: "Latam" },
  { id: "curiosidades", label: "Curiosidades", shortLabel: "Curiosidades" },
];

export const CIFRA_QUESTIONS: CifraQuestion[] = [
  ...CULTURA_POP_QUESTIONS,
  ...VIDEOJUEGOS_QUESTIONS,
  ...ANIME_QUESTIONS,
  ...DEPORTES_QUESTIONS,
  ...CIENCIA_MUNDO_QUESTIONS,
  ...COLOMBIA_LATAM_QUESTIONS,
  ...CURIOSIDADES_QUESTIONS,
];

export function getCifraCategoryLabel(categoryId: string): string {
  return (
    CIFRA_CATEGORY_PACKS.find((c) => c.id === categoryId)?.label ?? "General"
  );
}

export function collectCifraQuestions(categoryIds: string[]): CifraQuestion[] {
  if (!categoryIds || categoryIds.length === 0) {
    return CIFRA_QUESTIONS;
  }
  const allowed = new Set(categoryIds);
  const filtered = CIFRA_QUESTIONS.filter((q) => allowed.has(q.categoryId));
  return filtered.length > 0 ? filtered : CIFRA_QUESTIONS;
}

export function formatCifraValue(
  value: number,
  decimals = 0,
  unit?: string
): string {
  const isYear = unit?.trim().toLowerCase() === "año";
  return new Intl.NumberFormat("es-CO", {
    useGrouping: !isYear,
    minimumFractionDigits: 0,
    maximumFractionDigits: Math.max(decimals, Number.isInteger(value) ? 0 : 3),
  }).format(value);
}
