import {
  GridBoardData,
  GridEntity,
  GridTagDef,
  GridUniverseConfig,
  GridUniverseId,
} from "./gridTypes";
import { extractTargetNameVariants } from "./latamLocalization";
import {
  buildAnimeMultiversoGridEntities,
  buildDbGridEntities,
  buildJjkKnyGridEntities,
  buildNarutoGridEntities,
  buildOnePieceGridEntities,
  buildShonenMixGridEntities,
  buildVideojuegosGridEntities,
} from "./gridCatalogAdapter";

const SHONEN_MIX_GRID_ENTITIES = buildShonenMixGridEntities();
const NARUTO_GRID_ENTITIES = buildNarutoGridEntities();
const DB_GRID_ENTITIES = buildDbGridEntities();
const ONEPIECE_GRID_ENTITIES = buildOnePieceGridEntities();
const JJK_KNY_GRID_ENTITIES = buildJjkKnyGridEntities();
const MULTIVERSO_GRID_ENTITIES = buildAnimeMultiversoGridEntities();
const VIDEOJUEGOS_GRID_ENTITIES = buildVideojuegosGridEntities();

export const GRID_UNIVERSES: GridUniverseConfig[] = [
  {
    id: "pokemon",
    label: "Pokémon",
    description: "Tipos elementales, generaciones (Kanto–Paldea), iniciales y legendarios.",
    incompatiblePairs: [
      ["gen1", "gen2"],
      ["gen1", "gen3"],
      ["gen1", "gen4"],
      ["gen2", "gen3"],
      ["gen2", "gen4"],
      ["gen3", "gen4"],
      ["starter", "legendary"],
    ],
    tags: [
      { id: "fire", label: "Tipo Fuego" },
      { id: "water", label: "Tipo Agua" },
      { id: "grass", label: "Tipo Planta" },
      { id: "electric", label: "Tipo Eléctrico" },
      { id: "psychic", label: "Tipo Psíquico" },
      { id: "flying", label: "Tipo Volador" },
      { id: "dragon_dark", label: "Tipo Dragón / Siniestro" },
      { id: "gen1", label: "1ª Gen (Kanto)" },
      { id: "gen2", label: "2ª Gen (Johto)" },
      { id: "gen3", label: "3ª Gen (Hoenn)" },
      { id: "gen4", label: "4ª Gen+ (Sinnoh/Más)" },
      { id: "starter", label: "Inicial / Evolución" },
      { id: "legendary", label: "Legendario / Singular" },
    ],
    entities: [
      { id: "pk-charizard", name: "Charizard", tags: ["fire", "flying", "gen1", "starter"] },
      { id: "pk-charmeleon", name: "Charmeleon", tags: ["fire", "gen1", "starter"] },
      { id: "pk-charmander", name: "Charmander", tags: ["fire", "gen1", "starter"] },
      { id: "pk-arcanine", name: "Arcanine", tags: ["fire", "gen1"] },
      { id: "pk-ninetales", name: "Ninetales", tags: ["fire", "gen1"] },
      { id: "pk-moltres", name: "Moltres", tags: ["fire", "flying", "gen1", "legendary"] },
      { id: "pk-flareon", name: "Flareon", tags: ["fire", "gen1"] },
      { id: "pk-blastoise", name: "Blastoise", tags: ["water", "gen1", "starter"] },
      { id: "pk-wartortle", name: "Wartortle", tags: ["water", "gen1", "starter"] },
      { id: "pk-squirtle", name: "Squirtle", tags: ["water", "gen1", "starter"] },
      { id: "pk-gyarados", name: "Gyarados", tags: ["water", "flying", "gen1"] },
      { id: "pk-lapras", name: "Lapras", tags: ["water", "gen1"] },
      { id: "pk-vaporeon", name: "Vaporeon", tags: ["water", "gen1"] },
      { id: "pk-starmie", name: "Starmie", tags: ["water", "psychic", "gen1"] },
      { id: "pk-slowbro", name: "Slowbro", tags: ["water", "psychic", "gen1"] },
      { id: "pk-venusaur", name: "Venusaur", tags: ["grass", "gen1", "starter"] },
      { id: "pk-ivysaur", name: "Ivysaur", tags: ["grass", "gen1", "starter"] },
      { id: "pk-bulbasaur", name: "Bulbasaur", tags: ["grass", "gen1", "starter"] },
      { id: "pk-exeggutor", name: "Exeggutor", tags: ["grass", "psychic", "gen1"] },
      { id: "pk-pikachu", name: "Pikachu", tags: ["electric", "gen1", "starter"] },
      { id: "pk-raichu", name: "Raichu", tags: ["electric", "gen1"] },
      { id: "pk-zapdos", name: "Zapdos", tags: ["electric", "flying", "gen1", "legendary"] },
      { id: "pk-jolteon", name: "Jolteon", tags: ["electric", "gen1"] },
      { id: "pk-electabuzz", name: "Electabuzz", tags: ["electric", "gen1"] },
      { id: "pk-mewtwo", name: "Mewtwo", tags: ["psychic", "gen1", "legendary"] },
      { id: "pk-mew", name: "Mew", tags: ["psychic", "gen1", "legendary"] },
      { id: "pk-alakazam", name: "Alakazam", tags: ["psychic", "gen1"] },
      { id: "pk-articuno", name: "Articuno", tags: ["flying", "gen1", "legendary"] },
      { id: "pk-dragonite", name: "Dragonite", tags: ["flying", "dragon_dark", "gen1"] },
      { id: "pk-pidgeot", name: "Pidgeot", tags: ["flying", "gen1"] },
      { id: "pk-typhlosion", name: "Typhlosion", tags: ["fire", "gen2", "starter"] },
      { id: "pk-cyndaquil", name: "Cyndaquil", tags: ["fire", "gen2", "starter"] },
      { id: "pk-hooh", name: "Ho-Oh", aliases: ["Ho Oh"], tags: ["fire", "flying", "gen2", "legendary"] },
      { id: "pk-entei", name: "Entei", tags: ["fire", "gen2", "legendary"] },
      { id: "pk-houndoom", name: "Houndoom", tags: ["fire", "dragon_dark", "gen2"] },
      { id: "pk-feraligatr", name: "Feraligatr", tags: ["water", "gen2", "starter"] },
      { id: "pk-totodile", name: "Totodile", tags: ["water", "gen2", "starter"] },
      { id: "pk-suicune", name: "Suicune", tags: ["water", "gen2", "legendary"] },
      { id: "pk-kingdra", name: "Kingdra", tags: ["water", "dragon_dark", "gen2"] },
      { id: "pk-lugia", name: "Lugia", tags: ["psychic", "flying", "gen2", "legendary"] },
      { id: "pk-meganium", name: "Meganium", tags: ["grass", "gen2", "starter"] },
      { id: "pk-chikorita", name: "Chikorita", tags: ["grass", "gen2", "starter"] },
      { id: "pk-celebi", name: "Celebi", tags: ["grass", "psychic", "gen2", "legendary"] },
      { id: "pk-ampharos", name: "Ampharos", tags: ["electric", "gen2"] },
      { id: "pk-raikou", name: "Raikou", tags: ["electric", "gen2", "legendary"] },
      { id: "pk-espeon", name: "Espeon", tags: ["psychic", "gen2"] },
      { id: "pk-umbreon", name: "Umbreon", tags: ["dragon_dark", "gen2"] },
      { id: "pk-tyranitar", name: "Tyranitar", tags: ["dragon_dark", "gen2"] },
      { id: "pk-crobat", name: "Crobat", tags: ["flying", "gen2"] },
      { id: "pk-blaziken", name: "Blaziken", tags: ["fire", "gen3", "starter"] },
      { id: "pk-torchic", name: "Torchic", tags: ["fire", "gen3", "starter"] },
      { id: "pk-swampert", name: "Swampert", tags: ["water", "gen3", "starter"] },
      { id: "pk-mudkip", name: "Mudkip", tags: ["water", "gen3", "starter"] },
      { id: "pk-kyogre", name: "Kyogre", tags: ["water", "gen3", "legendary"] },
      { id: "pk-sharpedo", name: "Sharpedo", tags: ["water", "dragon_dark", "gen3"] },
      { id: "pk-sceptile", name: "Sceptile", tags: ["grass", "gen3", "starter"] },
      { id: "pk-treecko", name: "Treecko", tags: ["grass", "gen3", "starter"] },
      { id: "pk-rayquaza", name: "Rayquaza", tags: ["flying", "dragon_dark", "gen3", "legendary"] },
      { id: "pk-salamence", name: "Salamence", tags: ["flying", "dragon_dark", "gen3"] },
      { id: "pk-altaria", name: "Altaria", tags: ["flying", "dragon_dark", "gen3"] },
      { id: "pk-gardevoir", name: "Gardevoir", tags: ["psychic", "gen3"] },
      { id: "pk-metagross", name: "Metagross", tags: ["psychic", "gen3"] },
      { id: "pk-jirachi", name: "Jirachi", tags: ["psychic", "gen3", "legendary"] },
      { id: "pk-deoxys", name: "Deoxys", tags: ["psychic", "gen3", "legendary"] },
      { id: "pk-latios", name: "Latios", tags: ["psychic", "dragon_dark", "gen3", "legendary"] },
      { id: "pk-latias", name: "Latias", tags: ["psychic", "dragon_dark", "gen3", "legendary"] },
      { id: "pk-manectric", name: "Manectric", tags: ["electric", "gen3"] },
      { id: "pk-absol", name: "Absol", tags: ["dragon_dark", "gen3"] },
      { id: "pk-infernape", name: "Infernape", tags: ["fire", "gen4", "starter"] },
      { id: "pk-heatran", name: "Heatran", tags: ["fire", "gen4", "legendary"] },
      { id: "pk-ceruledge", name: "Ceruledge", tags: ["fire", "gen4"] },
      { id: "pk-empoleon", name: "Empoleon", tags: ["water", "gen4", "starter"] },
      { id: "pk-greninja", name: "Greninja", tags: ["water", "dragon_dark", "gen4", "starter"] },
      { id: "pk-palkia", name: "Palkia", tags: ["water", "dragon_dark", "gen4", "legendary"] },
      { id: "pk-torterra", name: "Torterra", tags: ["grass", "gen4", "starter"] },
      { id: "pk-decidueye", name: "Decidueye", tags: ["grass", "gen4", "starter"] },
      { id: "pk-shaymin", name: "Shaymin", tags: ["grass", "flying", "gen4", "legendary"] },
      { id: "pk-luxray", name: "Luxray", tags: ["electric", "gen4"] },
      { id: "pk-rotom", name: "Rotom", tags: ["electric", "gen4"] },
      { id: "pk-zekrom", name: "Zekrom", tags: ["electric", "dragon_dark", "gen4", "legendary"] },
      { id: "pk-gallade", name: "Gallade", tags: ["psychic", "gen4"] },
      { id: "pk-cresselia", name: "Cresselia", tags: ["psychic", "gen4", "legendary"] },
      { id: "pk-togekiss", name: "Togekiss", tags: ["flying", "gen4"] },
      { id: "pk-garchomp", name: "Garchomp", tags: ["dragon_dark", "gen4"] },
      { id: "pk-giratina", name: "Giratina", tags: ["dragon_dark", "gen4", "legendary"] },
      { id: "pk-darkrai", name: "Darkrai", tags: ["dragon_dark", "gen4", "legendary"] },
      { id: "pk-hydreigon", name: "Hydreigon", tags: ["dragon_dark", "gen4"] },
      { id: "pk-reshiram", name: "Reshiram", tags: ["fire", "dragon_dark", "gen4", "legendary"] },
    ],
  },
  {
    id: "anime",
    label: "Anime Shōnen (Mix)",
    description: `Naruto, Dragon Ball, One Piece, JJK, Demon Slayer, Bleach y AoT (${SHONEN_MIX_GRID_ENTITIES.length} personajes).`,
    incompatiblePairs: [
      ["dark_hair", "light_hair"],
      ["high_power", "tactical_power"],
      ["naruto", "db"],
      ["naruto", "onepiece"],
      ["naruto", "jjk"],
      ["naruto", "kny"],
      ["naruto", "bleach_aot"],
      ["db", "onepiece"],
      ["db", "jjk"],
      ["db", "kny"],
      ["db", "bleach_aot"],
      ["onepiece", "jjk"],
      ["onepiece", "kny"],
      ["onepiece", "bleach_aot"],
      ["jjk", "kny"],
      ["jjk", "bleach_aot"],
      ["kny", "bleach_aot"],
    ],
    tags: [
      { id: "naruto", label: "Naruto" },
      { id: "db", label: "Dragon Ball" },
      { id: "onepiece", label: "One Piece" },
      { id: "jjk", label: "Jujutsu Kaisen" },
      { id: "kny", label: "Demon Slayer" },
      { id: "bleach_aot", label: "Bleach / Attack on Titan" },
      { id: "protag", label: "Protagonista / Aliado" },
      { id: "villain", label: "Villano / Antagonista" },
      { id: "main_cast", label: "Personaje Principal" },
      { id: "high_power", label: "Poder Élite (3500+)" },
      { id: "tactical_power", label: "Escala Mortal (<2200)" },
      { id: "sword", label: "Usa Espada / Arma" },
      { id: "dark_hair", label: "Pelo Oscuro" },
      { id: "light_hair", label: "Pelo Claro / Rubio / Color" },
      { id: "fire_energy", label: "Poder Elemental / Energía" },
    ],
    entities: SHONEN_MIX_GRID_ENTITIES,
  },
  {
    id: "anime_naruto",
    label: "Naruto (Universo Completo)",
    description: `Konoha, Akatsuki, Uchiha, Kages, Jinchūriki y Ojos Especiales (${NARUTO_GRID_ENTITIES.length} personajes).`,
    incompatiblePairs: [
      ["dark_hair", "light_hair"],
      ["leaf", "rogue_other"],
      ["protag", "villain"],
    ],
    tags: [
      { id: "leaf", label: "Aldea de la Hoja" },
      { id: "rogue_other", label: "Otra Aldea / Renegado" },
      { id: "akatsuki", label: "Akatsuki" },
      { id: "uchiha", label: "Clan Uchiha" },
      { id: "kage_sannin", label: "Kage / Sannin" },
      { id: "dojutsu", label: "Ojos Especiales (Dōjutsu)" },
      { id: "jinchuriki", label: "Jinchūriki / Bestia" },
      { id: "main_cast", label: "Personaje Principal" },
      { id: "high_power", label: "Nivel Kage / Élite (3500+)" },
      { id: "weapon", label: "Usa Espada / Arma" },
      { id: "protag", label: "Héroe / Aliado" },
      { id: "villain", label: "Villano / Antagonista" },
      { id: "dark_hair", label: "Pelo Oscuro" },
      { id: "light_hair", label: "Pelo Claro / Rubio / Color" },
    ],
    entities: NARUTO_GRID_ENTITIES,
  },
  {
    id: "anime_db",
    label: "Dragon Ball (Universo Completo)",
    description: `Saiyajins, Guerreros Z, Dioses, Fusiones y Villanos (${DB_GRID_ENTITIES.length} personajes).`,
    incompatiblePairs: [
      ["earth_namek", "saiyan"],
      ["earth_namek", "android_bio"],
      ["high_power", "mortal_tier"],
      ["protag", "villain"],
    ],
    tags: [
      { id: "saiyan", label: "Saiyajin / Híbrido" },
      { id: "protag", label: "Guerrero Z / Aliado" },
      { id: "villain", label: "Villano / Antagonista" },
      { id: "main_cast", label: "Personaje Principal" },
      { id: "high_power", label: "Nivel Dios / Z (4500+)" },
      { id: "mortal_tier", label: "Nivel Clásico (<2500)" },
      { id: "god_fusion", label: "Dios / Ángel / Fusión" },
      { id: "android_bio", label: "Androide / Bio / Demonio" },
      { id: "earth_namek", label: "Terrícola / Namekiano" },
      { id: "golden_silver", label: "Transformación Rubia / Plateada" },
      { id: "dark_hair", label: "Pelo Oscuro" },
      { id: "weapon_ki", label: "Usa Espada / Arma" },
    ],
    entities: DB_GRID_ENTITIES,
  },
  {
    id: "anime_onepiece",
    label: "One Piece (Universo Completo)",
    description: `Sombrero de Paja, Yonko, Marina, Shichibukai, Frutas del Diablo y Haki (${ONEPIECE_GRID_ENTITIES.length} personajes).`,
    incompatiblePairs: [
      ["strawhat", "marine_wg"],
      ["devil_fruit", "no_fruit"],
      ["protag", "villain"],
    ],
    tags: [
      { id: "strawhat", label: "Sombrero de Paja" },
      { id: "yonko_legend", label: "Yonko / Leyenda" },
      { id: "marine_wg", label: "Marina / Shichibukai" },
      { id: "devil_fruit", label: "Fruta del Diablo" },
      { id: "no_fruit", label: "Sin Fruta (Haki / Espada)" },
      { id: "conqueror", label: "Haki del Rey" },
      { id: "main_cast", label: "Personaje Principal" },
      { id: "high_power", label: "Élite Nuevo Mundo (3800+)" },
      { id: "sword", label: "Usa Espada / Arma" },
      { id: "protag", label: "Aliado / Héroe" },
      { id: "villain", label: "Antagonista / Rival" },
      { id: "elemental", label: "Fuego / Hielo / Luz / Rayo" },
    ],
    entities: ONEPIECE_GRID_ENTITIES,
  },
  {
    id: "anime_jjk_kny",
    label: "Jujutsu Kaisen & Demon Slayer",
    description: `Hechiceros, Maldiciones, Pilares y Lunas Superiores (${JJK_KNY_GRID_ENTITIES.length} personajes).`,
    incompatiblePairs: [
      ["jjk", "kny"],
      ["dark_hair", "light_hair"],
      ["high_power", "apprentice"],
      ["protag", "villain"],
    ],
    tags: [
      { id: "jjk", label: "Jujutsu Kaisen" },
      { id: "kny", label: "Demon Slayer" },
      { id: "protag", label: "Hechicero / Cazador" },
      { id: "villain", label: "Maldición / Demonio / Villano" },
      { id: "elite", label: "Pilar / Grado Especial / Luna" },
      { id: "main_cast", label: "Personaje Principal" },
      { id: "high_power", label: "Poder Élite (3500+)" },
      { id: "apprentice", label: "Rango Estándar (<2400)" },
      { id: "sword", label: "Usa Espada / Arma" },
      { id: "dark_hair", label: "Pelo Oscuro" },
      { id: "light_hair", label: "Pelo Claro / Rubio / Color" },
      { id: "elemental", label: "Fuego / Rayo / Hielo / Agua" },
    ],
    entities: JJK_KNY_GRID_ENTITIES,
  },
  {
    id: "anime_multiverso",
    label: "Anime Multiverso (Los 30 Animes)",
    description: `Todos los 30 animes del catálogo: DB, Naruto, One Piece, JJK, KNY, Bleach, AoT, HxH, FMA, CSM, MHA, Death Note, JoJo's y más (${MULTIVERSO_GRID_ENTITIES.length} personajes).`,
    incompatiblePairs: [
      ["shonen_big3", "modern_shonen"],
      ["shonen_big3", "classic_90s"],
      ["shonen_big3", "tactical_cult"],
      ["shonen_big3", "sports_fantasy"],
      ["modern_shonen", "classic_90s"],
      ["modern_shonen", "tactical_cult"],
      ["modern_shonen", "sports_fantasy"],
      ["classic_90s", "tactical_cult"],
      ["classic_90s", "sports_fantasy"],
      ["tactical_cult", "sports_fantasy"],
      ["high_power", "tactical_power"],
      ["dark_hair", "light_hair"],
      ["protag", "villain"],
    ],
    tags: [
      { id: "shonen_big3", label: "DB / Naruto / One Piece" },
      { id: "modern_shonen", label: "JJK / KNY / AoT / MHA / CSM" },
      { id: "classic_90s", label: "Bleach / HxH / FMA / Saint Seiya" },
      { id: "tactical_cult", label: "Death Note / JoJo's / Code Geass / Eva" },
      { id: "sports_fantasy", label: "Solo Leveling / OPM / Haikyuu / Blue Lock" },
      { id: "protag", label: "Héroe / Aliado" },
      { id: "villain", label: "Villano / Antagonista" },
      { id: "main_cast", label: "Personaje Principal" },
      { id: "high_power", label: "Poder Élite (3500+)" },
      { id: "tactical_power", label: "Escala Mortal (<2200)" },
      { id: "lineage_eye", label: "Linaje / Dōjutsu / Fruta / Raza" },
      { id: "weapon", label: "Usa Espada / Arma" },
      { id: "power_energy", label: "Energía / Magia / Stand" },
      { id: "dark_hair", label: "Pelo Oscuro" },
      { id: "light_hair", label: "Pelo Claro / Rubio / Color" },
    ],
    entities: MULTIVERSO_GRID_ENTITIES,
  },
  {
    id: "videojuegos",
    label: "Videojuegos (Las 30 Sagas Maestras)",
    description: `Nintendo, Souls/GoW/FF/Genshin/Persona, Lucha, LoL/Valorant/Halo, RE/GTA/TLOU/AC/Undertale (${VIDEOJUEGOS_GRID_ENTITIES.length} personajes).`,
    incompatiblePairs: [
      ["nintendo", "action_rpg"],
      ["nintendo", "fighting"],
      ["nintendo", "shooter_moba"],
      ["nintendo", "horror_narrative"],
      ["action_rpg", "fighting"],
      ["action_rpg", "shooter_moba"],
      ["action_rpg", "horror_narrative"],
      ["fighting", "shooter_moba"],
      ["fighting", "horror_narrative"],
      ["shooter_moba", "horror_narrative"],
      ["high_power", "tactical_power"],
      ["protag", "villain"],
      ["classic", "modern"],
    ],
    tags: [
      { id: "nintendo", label: "Nintendo (Mario / Zelda / Pokémon / Sonic)" },
      { id: "action_rpg", label: "Souls / Elden Ring / GoW / Witcher / FF / DMC" },
      { id: "fighting", label: "Lucha (MK / Street Fighter / Tekken)" },
      { id: "shooter_moba", label: "LoL / Valorant / Overwatch / Halo / Apex" },
      { id: "horror_narrative", label: "Terror / Mundo Abierto (RE / GTA / TLOU / RDR)" },
      { id: "protag", label: "Héroe / Jugable / Aliado" },
      { id: "villain", label: "Villano / Jefe / Antagonista" },
      { id: "main_cast", label: "Protagonista / Ícono" },
      { id: "high_power", label: "Jefe / Nivel Dios (3500+)" },
      { id: "tactical_power", label: "Humano / Superviviente (<2200)" },
      { id: "magic_power", label: "Magia / Poder / Tech" },
      { id: "weapon", label: "Usa Arma / Espada" },
      { id: "classic", label: "Era Clásica (Pre-2010)" },
      { id: "modern", label: "Era Moderna (2010+)" },
    ],
    entities: VIDEOJUEGOS_GRID_ENTITIES,
  },
  {
    id: "futbol",
    label: "Fútbol Mundial",
    description: "Clubes gigantes, selecciones, posiciones y campeones del mundo (62 jugadores).",
    incompatiblePairs: [
      ["arg", "bra"],
      ["arg", "col"],
      ["arg", "eur"],
      ["bra", "col"],
      ["bra", "eur"],
      ["col", "eur"],
    ],
    tags: [
      { id: "realmadrid", label: "Real Madrid" },
      { id: "barca", label: "FC Barcelona" },
      { id: "premier", label: "Premier League" },
      { id: "arg", label: "Argentina" },
      { id: "bra", label: "Brasil" },
      { id: "col", label: "Colombia" },
      { id: "eur", label: "Europa (UEFA)" },
      { id: "fwd", label: "Delantero" },
      { id: "mid", label: "Mediocampista" },
      { id: "def_gk", label: "Defensa / Arquero" },
      { id: "wc_winner", label: "Campeón del Mundo" },
    ],
    entities: [
      { id: "fb-messi", name: "Lionel Messi", aliases: ["Messi"], tags: ["barca", "arg", "fwd", "wc_winner"] },
      { id: "fb-maradona", name: "Diego Maradona", aliases: ["Maradona"], tags: ["barca", "arg", "mid", "wc_winner"] },
      { id: "fb-mascherano", name: "Javier Mascherano", aliases: ["Mascherano"], tags: ["barca", "premier", "arg", "mid", "def_gk"] },
      { id: "fb-aguero", name: "Sergio Agüero", aliases: ["Aguero", "Kun Aguero"], tags: ["barca", "premier", "arg", "fwd"] },
      { id: "fb-alvarez", name: "Julián Álvarez", aliases: ["Julian Alvarez"], tags: ["premier", "arg", "fwd", "wc_winner"] },
      { id: "fb-dimaria", name: "Ángel Di María", aliases: ["Di Maria"], tags: ["realmadrid", "premier", "arg", "fwd", "mid", "wc_winner"] },
      { id: "fb-enzo", name: "Enzo Fernández", aliases: ["Enzo Fernandez"], tags: ["premier", "arg", "mid", "wc_winner"] },
      { id: "fb-martinez", name: "Dibu Martínez", aliases: ["Emiliano Martinez", "Dibu"], tags: ["premier", "arg", "def_gk", "wc_winner"] },
      { id: "fb-macallister", name: "Alexis Mac Allister", aliases: ["Mac Allister"], tags: ["premier", "arg", "mid", "wc_winner"] },
      { id: "fb-romero", name: "Cuti Romero", aliases: ["Cristian Romero"], tags: ["premier", "arg", "def_gk", "wc_winner"] },
      { id: "fb-tevez", name: "Carlos Tévez", aliases: ["Tevez"], tags: ["premier", "arg", "fwd"] },
      { id: "fb-higuain", name: "Gonzalo Higuaín", aliases: ["Higuain"], tags: ["realmadrid", "premier", "arg", "fwd"] },
      { id: "fb-riquelme", name: "Juan Román Riquelme", aliases: ["Riquelme"], tags: ["barca", "arg", "mid"] },
      { id: "fb-ronaldo", name: "Ronaldo Nazário", aliases: ["Ronaldo", "Fenomeno"], tags: ["realmadrid", "barca", "bra", "fwd", "wc_winner"] },
      { id: "fb-ronaldinho", name: "Ronaldinho", tags: ["barca", "bra", "fwd", "mid", "wc_winner"] },
      { id: "fb-neymar", name: "Neymar Jr", aliases: ["Neymar"], tags: ["barca", "bra", "fwd"] },
      { id: "fb-vinicius", name: "Vinícius Jr", aliases: ["Vinicius", "Vini"], tags: ["realmadrid", "bra", "fwd"] },
      { id: "fb-rodrygo", name: "Rodrygo", tags: ["realmadrid", "bra", "fwd"] },
      { id: "fb-roberto-carlos", name: "Roberto Carlos", tags: ["realmadrid", "bra", "def_gk", "wc_winner"] },
      { id: "fb-marcelo", name: "Marcelo", tags: ["realmadrid", "bra", "def_gk"] },
      { id: "fb-kaka", name: "Kaká", aliases: ["Kaka"], tags: ["realmadrid", "bra", "mid", "wc_winner"] },
      { id: "fb-casemiro", name: "Casemiro", tags: ["realmadrid", "premier", "bra", "mid"] },
      { id: "fb-alisson", name: "Alisson Becker", aliases: ["Alisson"], tags: ["premier", "bra", "def_gk"] },
      { id: "fb-ederson", name: "Ederson", tags: ["premier", "bra", "def_gk"] },
      { id: "fb-thiago-silva", name: "Thiago Silva", tags: ["premier", "bra", "def_gk"] },
      { id: "fb-raphinha", name: "Raphinha", tags: ["barca", "premier", "bra", "fwd"] },
      { id: "fb-dani-alves", name: "Dani Alves", tags: ["barca", "bra", "def_gk"] },
      { id: "fb-james", name: "James Rodríguez", aliases: ["James"], tags: ["realmadrid", "premier", "col", "mid"] },
      { id: "fb-luisdiaz", name: "Luis Díaz", aliases: ["Luis Diaz", "Lucho Diaz"], tags: ["premier", "col", "fwd"] },
      { id: "fb-falcao", name: "Radamel Falcao", aliases: ["Falcao"], tags: ["premier", "col", "fwd"] },
      { id: "fb-mina", name: "Yerry Mina", tags: ["barca", "premier", "col", "def_gk"] },
      { id: "fb-ospina", name: "David Ospina", aliases: ["Ospina"], tags: ["premier", "col", "def_gk"] },
      { id: "fb-cuadrado", name: "Juan Guillermo Cuadrado", aliases: ["Cuadrado"], tags: ["premier", "col", "mid", "def_gk"] },
      { id: "fb-davinson", name: "Davinson Sánchez", aliases: ["Davinson Sanchez"], tags: ["premier", "col", "def_gk"] },
      { id: "fb-rincon", name: "Freddy Rincón", aliases: ["Rincon"], tags: ["realmadrid", "col", "mid"] },
      { id: "fb-lerma", name: "Jefferson Lerma", aliases: ["Lerma"], tags: ["premier", "col", "mid"] },
      { id: "fb-munoz", name: "Daniel Muñoz", aliases: ["Daniel Munoz"], tags: ["premier", "col", "def_gk"] },
      { id: "fb-cr7", name: "Cristiano Ronaldo", aliases: ["CR7", "Cristiano"], tags: ["realmadrid", "premier", "eur", "fwd"] },
      { id: "fb-zidane", name: "Zinedine Zidane", aliases: ["Zidane"], tags: ["realmadrid", "eur", "mid", "wc_winner"] },
      { id: "fb-ramos", name: "Sergio Ramos", aliases: ["Ramos"], tags: ["realmadrid", "eur", "def_gk", "wc_winner"] },
      { id: "fb-casillas", name: "Iker Casillas", aliases: ["Casillas"], tags: ["realmadrid", "eur", "def_gk", "wc_winner"] },
      { id: "fb-kroos", name: "Toni Kroos", aliases: ["Kroos"], tags: ["realmadrid", "eur", "mid", "wc_winner"] },
      { id: "fb-modric", name: "Luka Modrić", aliases: ["Modric"], tags: ["realmadrid", "premier", "eur", "mid"] },
      { id: "fb-mbappe", name: "Kylian Mbappé", aliases: ["Mbappe"], tags: ["realmadrid", "eur", "fwd", "wc_winner"] },
      { id: "fb-bellingham", name: "Jude Bellingham", aliases: ["Bellingham"], tags: ["realmadrid", "eur", "mid"] },
      { id: "fb-benzema", name: "Karim Benzema", aliases: ["Benzema"], tags: ["realmadrid", "eur", "fwd"] },
      { id: "fb-bale", name: "Gareth Bale", aliases: ["Bale"], tags: ["realmadrid", "premier", "eur", "fwd"] },
      { id: "fb-figo", name: "Luís Figo", aliases: ["Figo"], tags: ["realmadrid", "barca", "eur", "mid"] },
      { id: "fb-henry", name: "Thierry Henry", aliases: ["Henry"], tags: ["barca", "premier", "eur", "fwd", "wc_winner"] },
      { id: "fb-pique", name: "Gerard Piqué", aliases: ["Pique"], tags: ["barca", "premier", "eur", "def_gk", "wc_winner"] },
      { id: "fb-fabregas", name: "Cesc Fàbregas", aliases: ["Fabregas"], tags: ["barca", "premier", "eur", "mid", "wc_winner"] },
      { id: "fb-iniesta", name: "Andrés Iniesta", aliases: ["Iniesta"], tags: ["barca", "eur", "mid", "wc_winner"] },
      { id: "fb-xavi", name: "Xavi Hernández", aliases: ["Xavi"], tags: ["barca", "eur", "mid", "wc_winner"] },
      { id: "fb-puyol", name: "Carles Puyol", aliases: ["Puyol"], tags: ["barca", "eur", "def_gk", "wc_winner"] },
      { id: "fb-busquets", name: "Sergio Busquets", aliases: ["Busquets"], tags: ["barca", "eur", "mid", "wc_winner"] },
      { id: "fb-lewandowski", name: "Robert Lewandowski", aliases: ["Lewandowski"], tags: ["barca", "eur", "fwd"] },
      { id: "fb-yamal", name: "Lamine Yamal", aliases: ["Yamal"], tags: ["barca", "eur", "fwd"] },
      { id: "fb-alonso", name: "Xabi Alonso", tags: ["realmadrid", "premier", "eur", "mid", "wc_winner"] },
      { id: "fb-ozil", name: "Mesut Özil", aliases: ["Ozil"], tags: ["realmadrid", "premier", "eur", "mid", "wc_winner"] },
      { id: "fb-debruyne", name: "Kevin De Bruyne", aliases: ["De Bruyne", "KDB"], tags: ["premier", "eur", "mid"] },
      { id: "fb-haaland", name: "Erling Haaland", aliases: ["Haaland"], tags: ["premier", "eur", "fwd"] },
      { id: "fb-rodri", name: "Rodri", tags: ["premier", "eur", "mid"] },
    ],
  },
  {
    id: "superheroes",
    label: "Superhéroes y Villanos",
    description: "Marvel, DC Comics, Vengadores, Liga de la Justicia, vuelo y poderes (46 personajes).",
    incompatiblePairs: [["marvel", "dc"]],
    tags: [
      { id: "marvel", label: "Marvel" },
      { id: "dc", label: "DC Comics" },
      { id: "team", label: "Vengadores / Liga Justicia" },
      { id: "villain", label: "Villano / Antihéroe" },
      { id: "flies", label: "Puede Volar" },
      { id: "tech", label: "Sin poderes (Tech / Entrenado)" },
      { id: "cape", label: "Usa Capa o Armadura" },
      { id: "dark_hair", label: "Pelo Oscuro" },
    ],
    entities: [
      { id: "sh-ironman", name: "Iron Man (Hombre de Hierro)", aliases: ["Tony Stark"], tags: ["marvel", "team", "flies", "tech", "cape", "dark_hair"] },
      { id: "sh-thor", name: "Thor", tags: ["marvel", "team", "flies", "cape"] },
      { id: "sh-cap", name: "Capitán América", aliases: ["Steve Rogers", "Captain America"], tags: ["marvel", "team"] },
      { id: "sh-hulk", name: "Hulk", aliases: ["Bruce Banner"], tags: ["marvel", "team", "dark_hair"] },
      { id: "sh-spiderman", name: "Spider-Man (El Hombre Araña)", aliases: ["Peter Parker", "Spiderman", "Hombre Araña"], tags: ["marvel", "team", "dark_hair"] },
      { id: "sh-blackwidow", name: "Black Widow (Viuda Negra)", aliases: ["Natasha Romanoff", "Viuda Negra"], tags: ["marvel", "team", "tech"] },
      { id: "sh-hawkeye", name: "Hawkeye (Ojo de Halcón)", aliases: ["Ojo de Halcón", "Clint Barton"], tags: ["marvel", "team", "tech"] },
      { id: "sh-strange", name: "Doctor Strange (Dr. Extraño)", aliases: ["Dr Strange", "Doctor Extraño"], tags: ["marvel", "team", "flies", "cape", "dark_hair"] },
      { id: "sh-vision", name: "Visión", aliases: ["Vision"], tags: ["marvel", "team", "flies", "cape"] },
      { id: "sh-scarlet", name: "Bruja Escarlata (Scarlet Witch)", aliases: ["Wanda Maximoff", "Scarlet Witch"], tags: ["marvel", "team", "villain", "flies"] },
      { id: "sh-falcon", name: "Falcon (Halcón)", aliases: ["Sam Wilson", "Halcón"], tags: ["marvel", "team", "flies", "tech", "cape"] },
      { id: "sh-warmachine", name: "War Machine (Máquina de Guerra)", aliases: ["Máquina de Guerra", "James Rhodes"], tags: ["marvel", "team", "flies", "tech", "cape"] },
      { id: "sh-blackpanther", name: "Black Panther (Pantera Negra)", aliases: ["T'Challa", "Pantera Negra"], tags: ["marvel", "team", "cape", "dark_hair"] },
      { id: "sh-capmarvel", name: "Capitana Marvel", aliases: ["Carol Danvers", "Captain Marvel"], tags: ["marvel", "team", "flies"] },
      { id: "sh-antman", name: "Ant-Man (Hombre Hormiga)", aliases: ["Scott Lang", "Hombre Hormiga"], tags: ["marvel", "team", "tech", "cape", "dark_hair"] },
      { id: "sh-wolverine", name: "Wolverine (Guepardo / Lobezno)", aliases: ["Logan", "Guepardo", "Lobezno"], tags: ["marvel", "team", "dark_hair"] },
      { id: "sh-deadpool", name: "Deadpool", aliases: ["Wade Wilson"], tags: ["marvel", "villain", "tech"] },
      { id: "sh-thanos", name: "Thanos", tags: ["marvel", "villain", "cape"] },
      { id: "sh-ultron", name: "Ultrón", aliases: ["Ultron"], tags: ["marvel", "villain", "flies", "cape"] },
      { id: "sh-loki", name: "Loki", tags: ["marvel", "villain", "cape", "dark_hair"] },
      { id: "sh-venom", name: "Venom", aliases: ["Eddie Brock"], tags: ["marvel", "villain"] },
      { id: "sh-greengoblin", name: "Duende Verde (Green Goblin)", aliases: ["Green Goblin", "Norman Osborn"], tags: ["marvel", "villain", "flies", "tech", "cape"] },
      { id: "sh-vulture", name: "El Buitre (Vulture)", aliases: ["Vulture", "Buitre"], tags: ["marvel", "villain", "flies", "tech", "cape"] },
      { id: "sh-zemo", name: "Barón Zemo", aliases: ["Zemo"], tags: ["marvel", "villain", "tech", "dark_hair"] },
      { id: "sh-magneto", name: "Magneto", tags: ["marvel", "villain", "flies", "cape"] },
      { id: "sh-doom", name: "Doctor Doom (Dr. Muerte)", aliases: ["Victor Von Doom", "Doctor Muerte"], tags: ["marvel", "villain", "flies", "cape"] },
      { id: "sh-batman", name: "Batman", aliases: ["Bruce Wayne"], tags: ["dc", "team", "tech", "cape", "dark_hair"] },
      { id: "sh-superman", name: "Superman", aliases: ["Clark Kent"], tags: ["dc", "team", "flies", "cape", "dark_hair"] },
      { id: "sh-wonderwoman", name: "Wonder Woman (Mujer Maravilla)", aliases: ["Mujer Maravilla", "Diana Prince"], tags: ["dc", "team", "flies", "cape", "dark_hair"] },
      { id: "sh-flash", name: "Flash", aliases: ["Barry Allen"], tags: ["dc", "team"] },
      { id: "sh-aquaman", name: "Aquaman", aliases: ["Arthur Curry"], tags: ["dc", "team", "cape"] },
      { id: "sh-cyborg", name: "Cyborg (Cíborg)", aliases: ["Victor Stone"], tags: ["dc", "team", "flies", "tech", "cape"] },
      { id: "sh-greenlantern", name: "Linterna Verde (Green Lantern)", aliases: ["Green Lantern", "Hal Jordan"], tags: ["dc", "team", "flies", "dark_hair"] },
      { id: "sh-shazam", name: "Shazam", tags: ["dc", "team", "flies", "cape", "dark_hair"] },
      { id: "sh-martian", name: "Detective Marciano (Martian Manhunter)", aliases: ["Martian Manhunter"], tags: ["dc", "team", "flies", "cape"] },
      { id: "sh-greenarrow", name: "Flecha Verde (Green Arrow)", aliases: ["Green Arrow", "Oliver Queen"], tags: ["dc", "team", "tech"] },
      { id: "sh-nightwing", name: "Nightwing (Ala Nocturna)", aliases: ["Dick Grayson", "Ala Nocturna"], tags: ["dc", "team", "tech", "dark_hair"] },
      { id: "sh-joker", name: "Joker (El Guasón)", aliases: ["El Guasón", "Guasón"], tags: ["dc", "villain", "tech"] },
      { id: "sh-harley", name: "Harley Quinn", tags: ["dc", "villain", "tech"] },
      { id: "sh-lex", name: "Lex Luthor", tags: ["dc", "villain", "tech", "cape"] },
      { id: "sh-darkseid", name: "Darkseid", tags: ["dc", "villain", "flies", "cape"] },
      { id: "sh-zod", name: "General Zod", aliases: ["Zod"], tags: ["dc", "villain", "flies", "cape", "dark_hair"] },
      { id: "sh-blackadam", name: "Black Adam", tags: ["dc", "villain", "flies", "cape", "dark_hair"] },
      { id: "sh-deathstroke", name: "Deathstroke", aliases: ["Slade Wilson"], tags: ["dc", "villain", "tech", "cape"] },
      { id: "sh-sinestro", name: "Sinestro", tags: ["dc", "villain", "flies", "dark_hair"] },
      { id: "sh-brainiac", name: "Brainiac", tags: ["dc", "villain", "flies", "cape"] },
    ],
  },
];

export function getGridUniverse(id: GridUniverseId): GridUniverseConfig {
  return GRID_UNIVERSES.find((u) => u.id === id) ?? GRID_UNIVERSES[0];
}

export function normalizeGridText(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function findMatchingEntity(
  universe: GridUniverseConfig,
  rawAnswer: string,
  rowTagId?: string,
  colTagId?: string,
  excludedEntityIds?: Set<string> | string[]
): GridEntity | null {
  const norm = normalizeGridText(rawAnswer);
  if (!norm) return null;

  const excluded =
    excludedEntityIds instanceof Set
      ? excludedEntityIds
      : excludedEntityIds
        ? new Set(excludedEntityIds)
        : null;

  const candidates: Array<{ entity: GridEntity; rank: number }> = [];

  for (const entity of universe.entities) {
    const nameVariants = extractTargetNameVariants(entity.name);
    const isExactName = nameVariants.some(
      (v) => normalizeGridText(v) === norm
    );
    const isAlias =
      !isExactName &&
      Boolean(
        entity.aliases?.some((alias) => normalizeGridText(alias) === norm)
      );
    if (!isExactName && !isAlias) continue;

    const fitsCell =
      rowTagId && colTagId
        ? entity.tags.includes(rowTagId) && entity.tags.includes(colTagId)
        : false;
    const isUnused = excluded ? !excluded.has(entity.id) : true;

    // Lower rank wins: fitting cell > unused > exact name over alias
    const rank =
      (fitsCell ? 0 : 100) +
      (isUnused ? 0 : 20) +
      (isExactName ? 0 : 5);
    candidates.push({ entity, rank });
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => a.rank - b.rank);
  return candidates[0].entity;
}

export function getValidEntitiesForCell(
  universe: GridUniverseConfig,
  rowTagId: string,
  colTagId: string
): GridEntity[] {
  return universe.entities.filter(
    (e) => e.tags.includes(rowTagId) && e.tags.includes(colTagId)
  );
}

function hasIncompatibleAxes(
  rows: GridTagDef[],
  cols: GridTagDef[],
  pairs?: Array<[string, string]>
): boolean {
  if (!pairs || pairs.length === 0) return false;
  const rowIds = new Set(rows.map((r) => r.id));
  const colIds = new Set(cols.map((c) => c.id));
  for (const [a, b] of pairs) {
    if ((rowIds.has(a) && colIds.has(b)) || (rowIds.has(b) && colIds.has(a))) {
      return true;
    }
  }
  return false;
}

/**
 * Verifies that 9 distinct entities can fill all 9 cells of the candidate 3x3 board
 * using a fast DFS bipartite matching.
 */
function hasDistinctNineCover(cellOptions: GridEntity[][]): boolean {
  const used = new Set<string>();
  const order = cellOptions
    .map((opts, idx) => ({ idx, len: opts.length }))
    .sort((a, b) => a.len - b.len)
    .map((o) => o.idx);

  function dfs(step: number): boolean {
    if (step === 9) return true;
    const cellIdx = order[step];
    for (const entity of cellOptions[cellIdx]) {
      if (!used.has(entity.id)) {
        used.add(entity.id);
        if (dfs(step + 1)) return true;
        used.delete(entity.id);
      }
    }
    return false;
  }

  return dfs(0);
}

function shuffleTags(tags: GridTagDef[]): GridTagDef[] {
  const copy = [...tags];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function tryBuildBoard(
  universe: GridUniverseConfig,
  rows: GridTagDef[],
  cols: GridTagDef[],
  minOptionsPerCell: number
): GridBoardData | null {
  if (hasIncompatibleAxes(rows, cols, universe.incompatiblePairs)) {
    return null;
  }

  const cellOptions: GridEntity[][] = [];
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const valid = getValidEntitiesForCell(universe, rows[r].id, cols[c].id);
      if (valid.length < minOptionsPerCell) {
        return null;
      }
      cellOptions.push(valid);
    }
  }

  if (!hasDistinctNineCover(cellOptions)) {
    return null;
  }

  return {
    rows,
    cols,
    cells: Array.from({ length: 9 }, (_, i) => ({
      row: Math.floor(i / 3),
      col: i % 3,
      mark: null,
      entityId: null,
      entityName: null,
      playerName: null,
    })),
  };
}

export function generateValidGridBoard(
  universeId: GridUniverseId
): GridBoardData {
  const universe = getGridUniverse(universeId);

  // First pass: prefer rich boards where every cell has >= 2 valid answers
  for (const minOpts of [2, 1]) {
    for (let attempt = 0; attempt < 350; attempt++) {
      const shuffled = shuffleTags(universe.tags);
      const board = tryBuildBoard(
        universe,
        shuffled.slice(0, 3),
        shuffled.slice(3, 6),
        minOpts
      );
      if (board) return board;
    }
  }

  // Fallback deterministic search
  const all = universe.tags;
  for (const minOpts of [2, 1]) {
    for (let r1 = 0; r1 < all.length; r1++) {
      for (let r2 = r1 + 1; r2 < all.length; r2++) {
        for (let r3 = r2 + 1; r3 < all.length; r3++) {
          const rows = [all[r1], all[r2], all[r3]];
          const rem = all.filter((_, idx) => idx !== r1 && idx !== r2 && idx !== r3);
          for (let c1 = 0; c1 < rem.length; c1++) {
            for (let c2 = c1 + 1; c2 < rem.length; c2++) {
              for (let c3 = c2 + 1; c3 < rem.length; c3++) {
                const board = tryBuildBoard(
                  universe,
                  rows,
                  [rem[c1], rem[c2], rem[c3]],
                  minOpts
                );
                if (board) return board;
              }
            }
          }
        }
      }
    }
  }

  throw new Error(`No se pudo generar un tablero válido para ${universe.label}`);
}

export const WINNING_LINES: number[][] = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

export function evaluateGridWinner(cells: GridBoardData["cells"]): {
  winnerMark: GridBoardData["cells"][number]["mark"] | "DRAW" | null;
  winningLine: number[] | null;
} {
  for (const line of WINNING_LINES) {
    const [a, b, c] = line;
    const mark = cells[a]?.mark;
    if (mark && mark === cells[b]?.mark && mark === cells[c]?.mark) {
      return { winnerMark: mark, winningLine: line };
    }
  }

  if (cells.every((c) => c.mark !== null)) {
    return { winnerMark: "DRAW", winningLine: null };
  }

  return { winnerMark: null, winningLine: null };
}
