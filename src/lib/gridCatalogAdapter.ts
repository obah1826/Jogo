import {
  CharacterEntry,
  FranchiseEntry,
  MASTER_ANIME_BY_SUBTHEME,
  MASTER_ANIMES,
  MASTER_VIDEOGAMES,
} from "@/data/catalog";
import { GridEntity } from "./gridTypes";

function normName(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\([^)]*\)/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function mergeGridEntities(
  primary: GridEntity[],
  fallback: GridEntity[]
): GridEntity[] {
  const byKey = new Map<string, GridEntity>();
  const out: GridEntity[] = [];

  const absorb = (item: GridEntity) => {
    const k = normName(item.name);
    if (!k) return;
    const existing = byKey.get(k);
    if (!existing) {
      const cloned: GridEntity = {
        ...item,
        tags: [...new Set(item.tags)],
        ...(item.aliases && item.aliases.length > 0
          ? { aliases: [...new Set(item.aliases)] }
          : {}),
      };
      byKey.set(k, cloned);
      out.push(cloned);
      return;
    }

    const mergedTags = new Set(existing.tags);
    for (const t of item.tags) mergedTags.add(t);
    existing.tags = [...mergedTags];

    if (item.aliases && item.aliases.length > 0) {
      const mergedAliases = new Set(existing.aliases ?? []);
      for (const a of item.aliases) mergedAliases.add(a);
      existing.aliases = [...mergedAliases];
    }
  };

  for (const item of primary) absorb(item);
  for (const item of fallback) absorb(item);
  return out;
}

function mapTags(
  char: CharacterEntry,
  allowed: Set<string>,
  remapper: Record<string, string> = {},
  extraTags: string[] = []
): string[] {
  const out = new Set<string>(extraTags);
  for (const rawTag of char.tags) {
    const mapped = remapper[rawTag] ?? rawTag;
    if (allowed.has(mapped)) {
      out.add(mapped);
    }
  }
  return [...out];
}

function toGridEntity(
  idPrefix: string,
  char: CharacterEntry,
  allowed: Set<string>,
  remapper: Record<string, string> = {},
  extraTags: string[] = []
): GridEntity {
  return {
    id: `${idPrefix}-${char.id}`,
    name: char.name,
    ...(char.aliases && char.aliases.length > 0 ? { aliases: char.aliases } : {}),
    tags: mapTags(char, allowed, remapper, extraTags),
  };
}

export function buildNarutoGridEntities(extras: GridEntity[] = []): GridEntity[] {
  const naruto = MASTER_ANIME_BY_SUBTHEME.naruto;
  if (!naruto) return extras;
  const allowed = new Set([
    "leaf",
    "akatsuki",
    "uchiha",
    "kage_sannin",
    "dojutsu",
    "jinchuriki",
    "weapon",
    "protag",
    "villain",
    "dark_hair",
    "light_hair",
  ]);
  const primary = naruto.characters.map((c) => toGridEntity("g-nr", c, allowed));
  return mergeGridEntities(primary, extras);
}

export function buildDbGridEntities(extras: GridEntity[] = []): GridEntity[] {
  const db = MASTER_ANIME_BY_SUBTHEME.dragon_ball;
  if (!db) return extras;
  const allowed = new Set([
    "saiyan",
    "protag",
    "villain",
    "god_fusion",
    "android_bio",
    "earth_namek",
    "golden_silver",
    "dark_hair",
    "weapon_ki",
  ]);
  const primary = db.characters.map((c) =>
    toGridEntity("g-db", c, allowed, { weapon: "weapon_ki" })
  );
  return mergeGridEntities(primary, extras);
}

export function buildOnePieceGridEntities(extras: GridEntity[] = []): GridEntity[] {
  const op = MASTER_ANIME_BY_SUBTHEME.one_piece;
  if (!op) return extras;
  const allowed = new Set([
    "strawhat",
    "yonko_legend",
    "marine_wg",
    "devil_fruit",
    "conqueror",
    "sword",
    "protag",
    "villain",
    "elemental",
  ]);
  const primary = op.characters.map((c) =>
    toGridEntity("g-op", c, allowed, { weapon: "sword" })
  );
  return mergeGridEntities(primary, extras);
}

export function buildJjkKnyGridEntities(): GridEntity[] {
  const jjk = MASTER_ANIME_BY_SUBTHEME.jujutsu_kaisen;
  const kny = MASTER_ANIME_BY_SUBTHEME.demon_slayer;
  const allowed = new Set([
    "jjk",
    "kny",
    "protag",
    "villain",
    "elite",
    "sword",
    "dark_hair",
    "light_hair",
    "elemental",
  ]);
  const list: GridEntity[] = [];
  if (jjk) {
    for (const c of jjk.characters) {
      list.push(toGridEntity("g-jk", c, allowed, { weapon: "sword" }, ["jjk"]));
    }
  }
  if (kny) {
    for (const c of kny.characters) {
      list.push(toGridEntity("g-kn", c, allowed, { weapon: "sword" }, ["kny"]));
    }
  }
  return list;
}

export function buildShonenMixGridEntities(): GridEntity[] {
  const allowed = new Set([
    "naruto",
    "db",
    "onepiece",
    "jjk",
    "kny",
    "bleach_aot",
    "protag",
    "villain",
    "sword",
    "dark_hair",
    "light_hair",
    "fire_energy",
  ]);
  const remapper = {
    weapon: "sword",
    power_energy: "fire_energy",
    elemental: "fire_energy",
    golden_silver: "light_hair",
  };
  const mapping: Array<{ subId: string; tag: string }> = [
    { subId: "naruto", tag: "naruto" },
    { subId: "dragon_ball", tag: "db" },
    { subId: "one_piece", tag: "onepiece" },
    { subId: "jujutsu_kaisen", tag: "jjk" },
    { subId: "demon_slayer", tag: "kny" },
    { subId: "bleach", tag: "bleach_aot" },
    { subId: "attack_on_titan", tag: "bleach_aot" },
  ];

  const all: GridEntity[] = [];
  for (const m of mapping) {
    const fran = MASTER_ANIME_BY_SUBTHEME[m.subId];
    if (!fran) continue;
    for (const c of fran.characters) {
      all.push(toGridEntity(`g-mix-${m.tag}`, c, allowed, remapper, [m.tag]));
    }
  }
  return mergeGridEntities(all, []);
}

const MULTIVERSO_GROUP_BY_SUBTHEME: Record<string, "big_classic" | "new_gen" | "tactical_cult"> = {
  // Clásicos Shōnen (los 4 grandes clásicos + clásicos pre-2010)
  dragon_ball: "big_classic",
  naruto: "big_classic",
  one_piece: "big_classic",
  bleach: "big_classic",
  hunter_x_hunter: "big_classic",
  fullmetal_alchemist: "big_classic",
  saint_seiya: "big_classic",
  inuyasha: "big_classic",
  yugioh: "big_classic",
  pokemon_anime: "big_classic",

  // Nueva Era / Shōnen Moderno
  jujutsu_kaisen: "new_gen",
  demon_slayer: "new_gen",
  attack_on_titan: "new_gen",
  my_hero_academia: "new_gen",
  chainsaw_man: "new_gen",
  one_punch_man: "new_gen",
  tokyo_ghoul: "new_gen",
  sword_art_online: "new_gen",
  black_clover: "new_gen",
  mob_psycho_100: "new_gen",
  solo_leveling: "new_gen",
  frieren: "new_gen",
  haikyuu: "new_gen",
  blue_lock: "new_gen",

  // Tácticos, Culto y Seinen
  death_note: "tactical_cult",
  jojo: "tactical_cult",
  evangelion: "tactical_cult",
  cowboy_bebop: "tactical_cult",
  vinland_saga: "tactical_cult",
  code_geass: "tactical_cult",
};

export function buildAnimeMultiversoGridEntities(): GridEntity[] {
  const allowed = new Set([
    "big_classic",
    "new_gen",
    "tactical_cult",
    "protag",
    "villain",
    "weapon",
    "power_energy",
    "dark_hair",
    "light_hair",
  ]);
  const remapper = {
    golden_silver: "light_hair",
    elemental: "power_energy",
  };
  const list: GridEntity[] = [];
  for (const fran of MASTER_ANIMES) {
    const groupTag = MULTIVERSO_GROUP_BY_SUBTHEME[fran.subThemeId];
    if (!groupTag) continue;
    for (const c of fran.characters) {
      list.push(toGridEntity("g-mv", c, allowed, remapper, [groupTag]));
    }
  }
  return mergeGridEntities(list, []);
}

const GAME_GROUP_BY_SUBTHEME: Record<
  string,
  "nintendo" | "action_rpg" | "fighting" | "shooter_moba" | "horror_narrative"
> = {
  super_mario: "nintendo",
  zelda: "nintendo",
  pokemon_games: "nintendo",
  sonic: "nintendo",

  god_of_war: "action_rpg",
  the_witcher: "action_rpg",
  elden_ring: "action_rpg",
  final_fantasy: "action_rpg",
  genshin_impact: "action_rpg",
  devil_may_cry: "action_rpg",
  persona: "action_rpg",
  dark_souls: "action_rpg",
  hollow_knight: "action_rpg",
  undertale: "action_rpg",

  street_fighter: "fighting",
  mortal_kombat: "fighting",
  tekken: "fighting",

  lol: "shooter_moba",
  valorant: "shooter_moba",
  overwatch: "shooter_moba",
  halo: "shooter_moba",
  apex_legends: "shooter_moba",

  resident_evil: "horror_narrative",
  gta: "horror_narrative",
  red_dead_redemption: "horror_narrative",
  cyberpunk_2077: "horror_narrative",
  metal_gear: "horror_narrative",
  the_last_of_us: "horror_narrative",
  silent_hill: "horror_narrative",
  assassins_creed: "horror_narrative",
};

export function buildVideojuegosGridEntities(): GridEntity[] {
  const allowed = new Set([
    "nintendo",
    "action_rpg",
    "fighting",
    "shooter_moba",
    "horror_narrative",
    "protag",
    "villain",
    "weapon",
    "classic",
    "modern",
  ]);
  const list: GridEntity[] = [];
  for (const fran of MASTER_VIDEOGAMES as FranchiseEntry[]) {
    const groupTag = GAME_GROUP_BY_SUBTHEME[fran.subThemeId];
    if (!groupTag) continue;
    for (const c of fran.characters) {
      list.push(toGridEntity("g-vg", c, allowed, {}, [groupTag]));
    }
  }
  return mergeGridEntities(list, []);
}
