import {
  getMasterAnimeCount,
  getMasterGameCount,
  MASTER_ANIMES,
  MASTER_VIDEOGAMES,
} from "@/data/catalog";
import { ANIME_EXPANDED_CATALOG } from "./datasets/animeExpanded";
import { VIDEOJUEGOS_EXPANDED_CATALOG } from "./datasets/videojuegosExpanded";
import { SubThemeOption, ThemeCategoryConfig, ThemeCategoryId } from "./types";

const MASTER_ANIME_SUB_IDS = new Set(MASTER_ANIMES.map((a) => a.subThemeId));
const MASTER_VG_SUB_IDS = new Set(MASTER_VIDEOGAMES.map((g) => g.subThemeId));

const shonenCount = getMasterAnimeCount("shonen");
const allAnimeCount = getMasterAnimeCount("all");
const classicAnimeCount = getMasterAnimeCount("classic");
const modernAnimeCount = getMasterAnimeCount("modern");

const allGamesCount = getMasterGameCount("all");
const classicGamesCount = getMasterGameCount("classic");
const modernGamesCount = getMasterGameCount("modern");

const ANIME_BASE_SUBTHEMES: SubThemeOption[] = [
  {
    id: "anime_shonen_mega",
    label: `Mega Pack Shōnen (${shonenCount}+)`,
    description: `Todos los shōnen juntos: Dragon Ball, Naruto, One Piece, Bleach, JJK, HxH, KNY, CSM, MHA… (${shonenCount} personajes)`,
    categoryId: "anime",
    kind: "characters",
    countHint: `${shonenCount}`,
    hasRealImages: false,
  },
  {
    id: "anime_all_master",
    label: `Todos los Animes (${allAnimeCount}+)`,
    description: `Las 30 franquicias maestras combinadas (${allAnimeCount} personajes con Modo Friki)`,
    categoryId: "anime",
    kind: "characters",
    countHint: `${allAnimeCount}`,
    hasRealImages: false,
  },
  {
    id: "anime_classic_master",
    label: "Animes Clásicos (90s–2000s)",
    description: "Dragon Ball, Naruto, One Piece, Bleach, Evangelion, Cowboy Bebop, Saint Seiya…",
    categoryId: "anime",
    kind: "characters",
    countHint: `${classicAnimeCount}`,
    hasRealImages: false,
  },
  {
    id: "anime_modern_master",
    label: "Animes Modernos (2010s+)",
    description: "JJK, AoT, Demon Slayer, Chainsaw Man, Solo Leveling, Frieren, Blue Lock…",
    categoryId: "anime",
    kind: "characters",
    countHint: `${modernAnimeCount}`,
    hasRealImages: false,
  },
  {
    id: "anime_top",
    label: "Top Popularidad Global",
    description: "Los 75 personajes más populares del anime mundial",
    categoryId: "anime",
    kind: "characters",
    countHint: "75",
    hasRealImages: true,
  },
  ...MASTER_ANIMES.map((a) => ({
    id: a.subThemeId,
    label: a.title,
    description:
      a.characters
        .slice(0, 4)
        .map((c) => c.name)
        .join(", ") + "…",
    categoryId: "anime" as ThemeCategoryId,
    kind: "characters" as const,
    countHint: `${a.characters.length}`,
    hasRealImages: Boolean(a.anilistId),
  })),
  ...ANIME_EXPANDED_CATALOG.filter((a) => !MASTER_ANIME_SUB_IDS.has(a.id)).map(
    (a) => ({
      id: a.id,
      label: a.label,
      description:
        a.characters
          .slice(0, 3)
          .map((c) => c.name)
          .join(", ") + "…",
      categoryId: "anime" as ThemeCategoryId,
      kind: "characters" as const,
      countHint: `${a.characters.length}`,
      hasRealImages: Boolean(a.anilistId),
    })
  ),
];

const VIDEOJUEGOS_SUBTHEMES: SubThemeOption[] = [
  {
    id: "vg_all_master",
    label: `Todos los Videojuegos (${allGamesCount}+)`,
    description: `Las 30 sagas gamer maestras combinadas (${allGamesCount} personajes)`,
    categoryId: "videojuegos",
    kind: "characters",
    countHint: `${allGamesCount}`,
    hasRealImages: false,
  },
  {
    id: "vg_classic_master",
    label: "Videojuegos Clásicos (Retro & Sagas)",
    description: "Mario, Zelda, Resident Evil, MK, Street Fighter, Tekken, GTA, Final Fantasy, MGS…",
    categoryId: "videojuegos",
    kind: "characters",
    countHint: `${classicGamesCount}`,
    hasRealImages: false,
  },
  {
    id: "vg_modern_master",
    label: "Videojuegos Modernos",
    description: "Elden Ring, Cyberpunk, Valorant, Genshin Impact, Hollow Knight, Persona, TLOU…",
    categoryId: "videojuegos",
    kind: "characters",
    countHint: `${modernGamesCount}`,
    hasRealImages: false,
  },
  ...MASTER_VIDEOGAMES.map((g) => ({
    id: g.subThemeId,
    label: g.title,
    description:
      g.subThemeId === "lol"
        ? "Todos los campeones de Runaterra (Riot Data Dragon)"
        : g.subThemeId === "valorant"
          ? "Todos los agentes jugables + lore extendido"
          : g.characters
              .slice(0, 4)
              .map((c) => c.name)
              .join(", ") + "…",
    categoryId: "videojuegos" as ThemeCategoryId,
    kind: "characters" as const,
    countHint: g.subThemeId === "lol" ? "165+" : `${g.characters.length}`,
    hasRealImages: g.subThemeId === "lol" || g.subThemeId === "valorant",
  })),
  ...VIDEOJUEGOS_EXPANDED_CATALOG.filter((g) => !MASTER_VG_SUB_IDS.has(g.id)).map(
    (g) => ({
      id: g.id,
      label: g.label,
      description:
        g.characters
          .slice(0, 3)
          .map((c) => c.name)
          .join(", ") + "…",
      categoryId: "videojuegos" as ThemeCategoryId,
      kind: "characters" as const,
      countHint: `${g.characters.length}`,
      hasRealImages: false,
    })
  ),
  {
    id: "steam_popular",
    label: "Steam Populares y Destacados",
    description: "Títulos más vendidos y destacados en Steam",
    categoryId: "videojuegos",
    kind: "titles",
    countHint: "40+",
    hasRealImages: true,
  },
  {
    id: "freetogame",
    label: "Catálogo FreeToGame (General)",
    description: "Amplio catálogo de juegos populares PC/Web",
    categoryId: "videojuegos",
    kind: "titles",
    countHint: "100+",
    hasRealImages: true,
  },
  {
    id: "ftg_shooter",
    label: "Juegos Shooter & Battle Royale",
    description: "Títulos de disparos y supervivencia",
    categoryId: "videojuegos",
    kind: "titles",
    countHint: "60+",
    hasRealImages: true,
  },
  {
    id: "ftg_rpg",
    label: "Juegos MMORPG & Action RPG",
    description: "Títulos de rol y mundo abierto",
    categoryId: "videojuegos",
    kind: "titles",
    countHint: "60+",
    hasRealImages: true,
  },
  {
    id: "ftg_strategy",
    label: "Juegos Estrategia & Cartas",
    description: "Títulos tácticos, MOBA y cartas",
    categoryId: "videojuegos",
    kind: "titles",
    countHint: "50+",
    hasRealImages: true,
  },
];

export const THEME_CATEGORIES: ThemeCategoryConfig[] = [
  {
    id: "futbol",
    label: "Fútbol",
    description:
      "Futbolistas por posición (Arqueros, Defensas, Medios, Delanteros), clubes y ligas del mundo.",
    subThemes: [
      {
        id: "futbol_todos",
        label: "Futbolistas · Todas las Posiciones",
        description:
          "92 jugadores emparejados automáticamente por puesto (Arquero, Defensa, Medio, Delantero)",
        categoryId: "futbol",
        kind: "characters",
        countHint: "92",
      },
      {
        id: "futbol_arqueros",
        label: "Arqueros (Porteros)",
        description: "Neuer, Buffon, Casillas, Courtois, Higuita, Ospina…",
        categoryId: "futbol",
        kind: "characters",
        countHint: "20",
      },
      {
        id: "futbol_defensas",
        label: "Defensas",
        description: "Maldini, Ramos, Puyol, Beckenbauer, Van Dijk, Córdoba…",
        categoryId: "futbol",
        kind: "characters",
        countHint: "24",
      },
      {
        id: "futbol_medios",
        label: "Mediocampistas",
        description: "Zidane, Xavi, Iniesta, Modrić, Maradona, Valderrama…",
        categoryId: "futbol",
        kind: "characters",
        countHint: "24",
      },
      {
        id: "futbol_delanteros",
        label: "Delanteros",
        description: "Messi, Cristiano, Pelé, Ronaldo, Mbappé, Falcao…",
        categoryId: "futbol",
        kind: "characters",
        countHint: "24",
      },
      {
        id: "futbol_equipos",
        label: "Equipos / Clubes de Fútbol",
        description:
          "Real Madrid, Barcelona, Bayern, Boca, Nacional, Millonarios…",
        categoryId: "futbol",
        kind: "titles",
        countHint: "32",
      },
      {
        id: "futbol_ligas",
        label: "Ligas y Torneos de Fútbol",
        description: "Premier, LaLiga, Champions, Libertadores, Liga BetPlay…",
        categoryId: "futbol",
        kind: "titles",
        countHint: "20",
      },
    ],
  },
  {
    id: "colombia",
    label: "Colombia TV y Actores",
    description:
      "Actores colombianos icónicos y novelas clásicas y modernas de nuestra televisión.",
    subThemes: [
      {
        id: "actores_colombia",
        label: "Actores y Actrices Colombianos",
        description: "Sofía Vergara, Abello, Orozco, Andrés Parra, Robinson Díaz…",
        categoryId: "colombia",
        kind: "characters",
        countHint: "26",
      },
      {
        id: "novelas_colombia",
        label: "Novelas Colombianas",
        description:
          "Betty la fea, Pedro el Escamoso, Café, Pasión de Gavilanes…",
        categoryId: "colombia",
        kind: "titles",
        countHint: "24",
      },
    ],
  },
  {
    id: "videojuegos",
    label: "Videojuegos",
    description:
      "30 sagas gamer (1,620+ personajes), títulos de Steam/FreeToGame o busca cualquier juego.",
    subThemes: VIDEOJUEGOS_SUBTHEMES,
  },
  {
    id: "anime",
    label: "Anime",
    description:
      "34 animes (1,630+ personajes), Mega Pack Shōnen 1,300+ y buscador en vivo.",
    subThemes: ANIME_BASE_SUBTHEMES,
  },
  {
    id: "pokemon",
    label: "Pokémon",
    description: "Criaturas oficiales por región (Gen 1 a Gen 9) o icónicos.",
    subThemes: [
      { id: "pkmn_gen1", label: "Gen 1 · Kanto", categoryId: "pokemon", kind: "characters", countHint: "151", hasRealImages: true },
      { id: "pkmn_gen2", label: "Gen 2 · Johto", categoryId: "pokemon", kind: "characters", countHint: "100", hasRealImages: true },
      { id: "pkmn_gen3", label: "Gen 3 · Hoenn", categoryId: "pokemon", kind: "characters", countHint: "135", hasRealImages: true },
      { id: "pkmn_gen4", label: "Gen 4 · Sinnoh", categoryId: "pokemon", kind: "characters", countHint: "107", hasRealImages: true },
      { id: "pkmn_gen5", label: "Gen 5 · Unova", categoryId: "pokemon", kind: "characters", countHint: "156", hasRealImages: true },
      { id: "pkmn_gen6", label: "Gen 6 · Kalos", categoryId: "pokemon", kind: "characters", countHint: "72", hasRealImages: true },
      { id: "pkmn_gen7", label: "Gen 7 · Alola", categoryId: "pokemon", kind: "characters", countHint: "88", hasRealImages: true },
      { id: "pkmn_gen8", label: "Gen 8 · Galar", categoryId: "pokemon", kind: "characters", countHint: "96", hasRealImages: true },
      { id: "pkmn_gen9", label: "Gen 9 · Paldea", categoryId: "pokemon", kind: "characters", countHint: "120", hasRealImages: true },
      { id: "pkmn_iconic", label: "Legendarios e Iniciales", categoryId: "pokemon", kind: "characters", countHint: "66", hasRealImages: true },
      { id: "pkmn_all", label: "Todas las Generaciones", categoryId: "pokemon", kind: "characters", countHint: "1025", hasRealImages: true },
    ],
  },
  {
    id: "superheroes",
    label: "Superhéroes y Villanos",
    description: "Personajes de Marvel, DC Comics y otras editoriales.",
    subThemes: [
      { id: "marvel", label: "Marvel Comics", categoryId: "superheroes", kind: "characters", countHint: "250+", hasRealImages: true },
      { id: "dc", label: "DC Comics", categoryId: "superheroes", kind: "characters", countHint: "150+", hasRealImages: true },
      { id: "comics_indie", label: "Otros Cómics e Independientes", description: "Dark Horse, Image, NBC Heroes…", categoryId: "superheroes", kind: "characters", countHint: "80+", hasRealImages: true },
    ],
  },
  {
    id: "cine_series",
    label: "Cine y Series",
    description:
      "Los Simpsons, Dr. House, Grey's Anatomy, sagas y buscador en vivo.",
    subThemes: [
      {
        id: "simpsons",
        label: "Los Simpsons",
        description: "Homero, Bart, Lisa, Sr. Burns, Flanders, Moe, Ralph…",
        categoryId: "cine_series",
        kind: "characters",
        countHint: "32",
        hasRealImages: false,
      },
      {
        id: "dr_house",
        label: "Dr. House",
        description: "Gregory House, Wilson, Cuddy, Foreman, Cameron, Chase…",
        categoryId: "cine_series",
        kind: "characters",
        countHint: "18",
        hasRealImages: false,
      },
      {
        id: "greys_anatomy",
        label: "Grey's Anatomy",
        description: "Meredith Grey, Derek, Cristina Yang, Bailey, Sloan…",
        categoryId: "cine_series",
        kind: "characters",
        countHint: "24",
        hasRealImages: false,
      },
      { id: "harry_potter", label: "Harry Potter", categoryId: "cine_series", kind: "characters", countHint: "20+", hasRealImages: true },
      { id: "star_wars", label: "Star Wars", categoryId: "cine_series", kind: "characters", countHint: "80+", hasRealImages: true },
      { id: "rick_morty", label: "Rick & Morty", categoryId: "cine_series", kind: "characters", countHint: "40", hasRealImages: true },
      { id: "tv_top", label: "Series Top (TVMaze)", description: "Más de 150 series mejor valoradas", categoryId: "cine_series", kind: "titles", countHint: "150+", hasRealImages: true },
    ],
  },
  {
    id: "poderes",
    label: "Poderes y Habilidades",
    description: "Más de 45 poderes icónicos listos para debatir.",
    subThemes: [
      { id: "poderes_iconicos", label: "Poderes Icónicos", categoryId: "poderes", kind: "mix", countHint: "48" },
    ],
  },
  {
    id: "custom",
    label: "Modo Custom",
    description: "Pega tu propia lista separada por comas o líneas.",
    subThemes: [
      { id: "custom_list", label: "Lista Personalizada", categoryId: "custom", kind: "mix" },
    ],
  },
];

export function getCategoryById(id: ThemeCategoryId): ThemeCategoryConfig {
  return (
    THEME_CATEGORIES.find((c) => c.id === id) ?? THEME_CATEGORIES[0]
  );
}

export function getSubThemeLabel(subThemeId: string): string {
  if (
    subThemeId.startsWith("anilist:") ||
    subThemeId.startsWith("jikan-search:")
  ) {
    const parts = subThemeId.split(":");
    return parts.slice(2).join(":") || "Anime buscado";
  }
  if (subThemeId.startsWith("steam-query:")) {
    return `Steam: "${subThemeId.slice("steam-query:".length)}"`;
  }
  for (const cat of THEME_CATEGORIES) {
    const match = cat.subThemes.find((s) => s.id === subThemeId);
    if (match) return match.label;
  }
  return subThemeId;
}
