import { fetchResilientJson } from "../http";
import { DraftItem } from "../types";

interface AkababHero {
  id: number;
  name: string;
  biography?: {
    publisher?: string | null;
    alignment?: string | null;
  };
  images?: {
    md?: string;
    lg?: string;
    sm?: string;
  };
}

export async function fetchSuperheroesSubTheme(
  subThemeId: string
): Promise<DraftItem[]> {
  const all = await fetchResilientJson<AkababHero[]>(
    "https://akabab.github.io/superhero-api/api/all.json"
  );

  return all
    .filter((hero) => {
      const pub = (hero.biography?.publisher || "").toLowerCase();
      if (subThemeId === "marvel") return pub.includes("marvel");
      if (subThemeId === "dc") return pub.includes("dc comics") || pub === "dc";
      if (subThemeId === "comics_indie") {
        return (
          Boolean(pub) &&
          !pub.includes("marvel") &&
          !pub.includes("dc comics") &&
          pub !== "dc"
        );
      }
      return false;
    })
    .filter((hero) => Boolean(hero.images?.md || hero.images?.lg))
    .map((hero) => {
      const alignment = hero.biography?.alignment;
      const role =
        alignment === "bad"
          ? "Villano"
          : alignment === "good"
          ? "Héroe"
          : "Antihéroe";
      const franchise =
        subThemeId === "marvel"
          ? "Marvel"
          : subThemeId === "dc"
          ? "DC Comics"
          : hero.biography?.publisher || "Cómics";
      return {
        id: `hero-${hero.id}`,
        name: hero.name,
        imageUrl: hero.images?.md || hero.images?.lg || hero.images?.sm || null,
        franchise,
        subtitle: role,
      };
    });
}
