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

function deriveCommonAnimeTags(char: CharacterEntry): string[] {
  const extra: string[] = [];
  if (char.role === "main") extra.push("main_cast");
  if (char.power >= 3500) extra.push("high_power");
  if (char.power < 2200) extra.push("tactical_power");
  return extra;
}

export function buildNarutoGridEntities(extras: GridEntity[] = []): GridEntity[] {
  const naruto = MASTER_ANIME_BY_SUBTHEME.naruto;
  if (!naruto) return extras;
  const allowed = new Set([
    "leaf",
    "rogue_other",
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
    "main_cast",
    "high_power",
  ]);
  const primary = naruto.characters.map((c) => {
    const extra = deriveCommonAnimeTags(c);
    if (!c.tags.includes("leaf")) extra.push("rogue_other");
    return toGridEntity("g-nr", c, allowed, {}, extra);
  });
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
    "main_cast",
    "high_power",
    "mortal_tier",
  ]);
  const primary = db.characters.map((c) => {
    const extra: string[] = [];
    if (c.role === "main") extra.push("main_cast");
    if (c.power >= 4500) extra.push("high_power");
    if (c.power < 2500) extra.push("mortal_tier");
    return toGridEntity("g-db", c, allowed, { weapon: "weapon_ki" }, extra);
  });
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
    "no_fruit",
    "conqueror",
    "sword",
    "protag",
    "villain",
    "elemental",
    "main_cast",
    "high_power",
  ]);
  const primary = op.characters.map((c) => {
    const extra: string[] = [];
    if (c.role === "main") extra.push("main_cast");
    if (c.power >= 3800) extra.push("high_power");
    if (!c.tags.includes("devil_fruit")) extra.push("no_fruit");
    return toGridEntity("g-op", c, allowed, { weapon: "sword" }, extra);
  });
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
    "main_cast",
    "high_power",
    "apprentice",
  ]);
  const list: GridEntity[] = [];
  const addFor = (fran: FranchiseEntry | undefined, prefix: string, tag: string) => {
    if (!fran) return;
    for (const c of fran.characters) {
      const extra = [tag];
      if (c.role === "main") extra.push("main_cast");
      if (c.power >= 3500) extra.push("high_power");
      if (c.power < 2400) extra.push("apprentice");
      list.push(toGridEntity(prefix, c, allowed, { weapon: "sword" }, extra));
    }
  };
  addFor(jjk, "g-jk", "jjk");
  addFor(kny, "g-kn", "kny");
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
    "main_cast",
    "high_power",
    "tactical_power",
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
      all.push(
        toGridEntity(`g-mix-${m.tag}`, c, allowed, remapper, [
          m.tag,
          ...deriveCommonAnimeTags(c),
        ])
      );
    }
  }
  return mergeGridEntities(all, []);
}

const MULTIVERSO_GROUP_BY_SUBTHEME: Record<
  string,
  "shonen_big3" | "modern_shonen" | "classic_90s" | "tactical_cult" | "sports_fantasy"
> = {
  dragon_ball: "shonen_big3",
  naruto: "shonen_big3",
  one_piece: "shonen_big3",

  jujutsu_kaisen: "modern_shonen",
  demon_slayer: "modern_shonen",
  attack_on_titan: "modern_shonen",
  my_hero_academia: "modern_shonen",
  chainsaw_man: "modern_shonen",

  bleach: "classic_90s",
  hunter_x_hunter: "classic_90s",
  fullmetal_alchemist: "classic_90s",
  saint_seiya: "classic_90s",
  inuyasha: "classic_90s",
  yugioh: "classic_90s",
  pokemon_anime: "classic_90s",

  death_note: "tactical_cult",
  jojo: "tactical_cult",
  evangelion: "tactical_cult",
  cowboy_bebop: "tactical_cult",
  vinland_saga: "tactical_cult",
  code_geass: "tactical_cult",

  solo_leveling: "sports_fantasy",
  one_punch_man: "sports_fantasy",
  mob_psycho_100: "sports_fantasy",
  black_clover: "sports_fantasy",
  frieren: "sports_fantasy",
  sword_art_online: "sports_fantasy",
  tokyo_ghoul: "sports_fantasy",
  haikyuu: "sports_fantasy",
  blue_lock: "sports_fantasy",
};

const LINEAGE_SOURCE_TAGS = new Set([
  "uchiha",
  "dojutsu",
  "jinchuriki",
  "saiyan",
  "god_fusion",
  "android_bio",
  "devil_fruit",
  "conqueror",
  "elite",
]);

export function buildAnimeMultiversoGridEntities(): GridEntity[] {
  const allowed = new Set([
    "shonen_big3",
    "modern_shonen",
    "classic_90s",
    "tactical_cult",
    "sports_fantasy",
    "protag",
    "villain",
    "main_cast",
    "high_power",
    "tactical_power",
    "lineage_eye",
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
      const extra = [groupTag, ...deriveCommonAnimeTags(c)];
      if (c.tags.some((t) => LINEAGE_SOURCE_TAGS.has(t))) {
        extra.push("lineage_eye");
      }
      list.push(toGridEntity("g-mv", c, allowed, remapper, extra));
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
    "main_cast",
    "high_power",
    "tactical_power",
    "magic_power",
  ]);
  const list: GridEntity[] = [];
  for (const fran of MASTER_VIDEOGAMES as FranchiseEntry[]) {
    const groupTag = GAME_GROUP_BY_SUBTHEME[fran.subThemeId];
    if (!groupTag) continue;
    for (const c of fran.characters) {
      const extra: string[] = [groupTag];
      if (c.role === "main") extra.push("main_cast");
      if (c.power >= 3500) extra.push("high_power");
      if (c.power < 2200) extra.push("tactical_power");
      if (
        c.tags.includes("power_energy") ||
        c.tags.includes("elemental") ||
        c.tags.includes("magic")
      ) {
        extra.push("magic_power");
      }
      list.push(toGridEntity("g-vg", c, allowed, {}, extra));
    }
  }
  return mergeGridEntities(list, []);
}
