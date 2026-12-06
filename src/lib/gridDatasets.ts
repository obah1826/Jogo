import {
  GridBoardData,
  GridEntity,
  GridTagDef,
  GridUniverseConfig,
  GridUniverseId,
} from "./gridTypes";
import {
  EXTRA_BLEACH_AOT_MIX_ENTITIES,
  EXTRA_DB_ENTITIES,
  EXTRA_JJK_KNY_ENTITIES,
  EXTRA_NARUTO_ENTITIES,
  EXTRA_ONEPIECE_ENTITIES,
  mergeUniqueGridEntities,
  projectDbToMix,
  projectJjkKnyToMix,
  projectNarutoToMix,
  projectOnePieceToMix,
} from "./gridAnimeExpansion";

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
    description: "Naruto, Dragon Ball, One Piece, JJK, Demon Slayer, Bleach y AoT (393 personajes).",
    incompatiblePairs: [
      ["dark_hair", "light_hair"],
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
      { id: "sword", label: "Usa Espada / Arma" },
      { id: "dark_hair", label: "Pelo Oscuro" },
      { id: "light_hair", label: "Pelo Claro / Rubio / Blanco" },
      { id: "fire_energy", label: "Poder Elemental / Energía" },
    ],
    entities: mergeUniqueGridEntities(
      [
        // NARUTO (22)
      { id: "an-naruto", name: "Naruto Uzumaki", aliases: ["Naruto"], tags: ["naruto", "protag", "light_hair", "fire_energy"] },
      { id: "an-sasuke", name: "Sasuke Uchiha", aliases: ["Sasuke"], tags: ["naruto", "protag", "villain", "sword", "dark_hair", "fire_energy"] },
      { id: "an-sakura", name: "Sakura Haruno", aliases: ["Sakura"], tags: ["naruto", "protag", "light_hair"] },
      { id: "an-kakashi", name: "Kakashi Hatake", aliases: ["Kakashi"], tags: ["naruto", "protag", "light_hair", "fire_energy"] },
      { id: "an-itachi", name: "Itachi Uchiha", aliases: ["Itachi"], tags: ["naruto", "villain", "dark_hair", "fire_energy"] },
      { id: "an-nagato", name: "Nagato (Pain)", aliases: ["Nagato", "Pain", "Pain Nagato"], tags: ["naruto", "villain", "fire_energy"] },
      { id: "an-madara", name: "Madara Uchiha", aliases: ["Madara"], tags: ["naruto", "villain", "sword", "dark_hair", "fire_energy"] },
      { id: "an-minato", name: "Minato Namikaze", aliases: ["Minato"], tags: ["naruto", "protag", "light_hair", "sword", "fire_energy"] },
      { id: "an-obito", name: "Obito Uchiha", aliases: ["Obito", "Tobi"], tags: ["naruto", "villain", "dark_hair", "fire_energy"] },
      { id: "an-jiraiya", name: "Jiraiya", tags: ["naruto", "protag", "light_hair", "fire_energy"] },
      { id: "an-tsunade", name: "Tsunade", tags: ["naruto", "protag", "light_hair"] },
      { id: "an-orochimaru", name: "Orochimaru", tags: ["naruto", "villain", "sword", "dark_hair"] },
      { id: "an-gaara", name: "Gaara", tags: ["naruto", "protag", "villain"] },
      { id: "an-shikamaru", name: "Shikamaru Nara", aliases: ["Shikamaru"], tags: ["naruto", "protag", "dark_hair"] },
      { id: "an-rocklee", name: "Rock Lee", aliases: ["Lee"], tags: ["naruto", "protag", "dark_hair"] },
      { id: "an-guy", name: "Might Guy", aliases: ["Gai", "Guy"], tags: ["naruto", "protag", "dark_hair", "fire_energy"] },
      { id: "an-hinata", name: "Hinata Hyuga", aliases: ["Hinata"], tags: ["naruto", "protag", "dark_hair"] },
      { id: "an-hashirama", name: "Hashirama Senju", aliases: ["Hashirama"], tags: ["naruto", "protag", "sword", "dark_hair"] },
      { id: "an-kisame", name: "Kisame Hoshigaki", aliases: ["Kisame"], tags: ["naruto", "villain", "sword", "fire_energy"] },
      { id: "an-deidara", name: "Deidara", tags: ["naruto", "villain", "light_hair", "fire_energy"] },
      { id: "an-killerbee", name: "Killer Bee", aliases: ["Bee"], tags: ["naruto", "protag", "sword", "light_hair", "fire_energy"] },
      { id: "an-zabuza", name: "Zabuza Momochi", aliases: ["Zabuza"], tags: ["naruto", "villain", "sword", "dark_hair"] },

      // DRAGON BALL (20)
      { id: "an-goku", name: "Son Goku", aliases: ["Goku", "Kakarotto"], tags: ["db", "protag", "dark_hair", "light_hair", "fire_energy"] },
      { id: "an-vegeta", name: "Vegeta", tags: ["db", "protag", "villain", "dark_hair", "light_hair", "fire_energy"] },
      { id: "an-gohan", name: "Gohan", aliases: ["Son Gohan", "Gohan Beast"], tags: ["db", "protag", "dark_hair", "light_hair", "sword", "fire_energy"] },
      { id: "an-trunks", name: "Trunks", aliases: ["Trunks del Futuro"], tags: ["db", "protag", "sword", "light_hair", "fire_energy"] },
      { id: "an-piccolo", name: "Piccolo", aliases: ["Pikoro"], tags: ["db", "protag", "villain", "fire_energy"] },
      { id: "an-krillin", name: "Krillin", aliases: ["Krilin"], tags: ["db", "protag", "fire_energy"] },
      { id: "an-freezer", name: "Freezer", aliases: ["Frieza"], tags: ["db", "villain", "light_hair", "fire_energy"] },
      { id: "an-cell", name: "Cell", aliases: ["Celula"], tags: ["db", "villain", "fire_energy"] },
      { id: "an-buu", name: "Majin Buu", aliases: ["Buu", "Kid Buu", "Super Buu"], tags: ["db", "villain", "fire_energy"] },
      { id: "an-broly", name: "Broly", tags: ["db", "villain", "protag", "dark_hair", "light_hair", "fire_energy"] },
      { id: "an-beerus", name: "Beerus", aliases: ["Bills"], tags: ["db", "villain", "fire_energy"] },
      { id: "an-whis", name: "Whis", aliases: ["Wiss"], tags: ["db", "protag", "light_hair"] },
      { id: "an-gokublack", name: "Goku Black", aliases: ["Zamasu"], tags: ["db", "villain", "sword", "dark_hair", "fire_energy"] },
      { id: "an-vegito", name: "Vegito", aliases: ["Vegetto"], tags: ["db", "protag", "sword", "dark_hair", "light_hair", "fire_energy"] },
      { id: "an-gogeta", name: "Gogeta", tags: ["db", "protag", "dark_hair", "light_hair", "fire_energy"] },
      { id: "an-gotenks", name: "Gotenks", tags: ["db", "protag", "light_hair", "fire_energy"] },
      { id: "an-jiren", name: "Jiren", tags: ["db", "villain", "fire_energy"] },
      { id: "an-android17", name: "Androide 17", aliases: ["Número 17", "17"], tags: ["db", "protag", "villain", "dark_hair"] },
      { id: "an-android18", name: "Androide 18", aliases: ["Número 18", "18"], tags: ["db", "protag", "villain", "light_hair"] },
      { id: "an-bardock", name: "Bardock", tags: ["db", "protag", "dark_hair", "light_hair", "fire_energy"] },

      // ONE PIECE (20)
      { id: "an-luffy", name: "Monkey D. Luffy", aliases: ["Luffy"], tags: ["onepiece", "protag", "dark_hair", "light_hair", "fire_energy"] },
      { id: "an-zoro", name: "Roronoa Zoro", aliases: ["Zoro"], tags: ["onepiece", "protag", "sword", "fire_energy"] },
      { id: "an-sanji", name: "Sanji", tags: ["onepiece", "protag", "light_hair", "fire_energy"] },
      { id: "an-nami", name: "Nami", tags: ["onepiece", "protag", "sword", "fire_energy"] },
      { id: "an-robin", name: "Nico Robin", aliases: ["Robin"], tags: ["onepiece", "protag", "dark_hair"] },
      { id: "an-shanks", name: "Shanks", tags: ["onepiece", "protag", "sword", "fire_energy"] },
      { id: "an-ace", name: "Portgas D. Ace", aliases: ["Ace"], tags: ["onepiece", "protag", "dark_hair", "fire_energy"] },
      { id: "an-sabo", name: "Sabo", tags: ["onepiece", "protag", "light_hair", "fire_energy"] },
      { id: "an-law", name: "Trafalgar Law", aliases: ["Law", "Trafalgar D. Water Law"], tags: ["onepiece", "protag", "sword", "dark_hair"] },
      { id: "an-whitebeard", name: "Barbablanca", aliases: ["Edward Newgate", "Whitebeard"], tags: ["onepiece", "protag", "sword", "light_hair", "fire_energy"] },
      { id: "an-doflamingo", name: "Doflamingo", aliases: ["Donquixote Doflamingo"], tags: ["onepiece", "villain", "light_hair"] },
      { id: "an-kaido", name: "Kaido", tags: ["onepiece", "villain", "sword", "dark_hair", "fire_energy"] },
      { id: "an-mihawk", name: "Dracule Mihawk", aliases: ["Mihawk"], tags: ["onepiece", "villain", "sword", "dark_hair"] },
      { id: "an-blackbeard", name: "Barbanegra", aliases: ["Marshall D. Teach", "Teach", "Blackbeard"], tags: ["onepiece", "villain", "dark_hair", "fire_energy"] },
      { id: "an-crocodile", name: "Crocodile", tags: ["onepiece", "villain", "sword", "dark_hair"] },
      { id: "an-katakuri", name: "Charlotte Katakuri", aliases: ["Katakuri"], tags: ["onepiece", "villain", "sword"] },
      { id: "an-akainu", name: "Akainu", aliases: ["Sakazuki"], tags: ["onepiece", "villain", "dark_hair", "fire_energy"] },
      { id: "an-kizaru", name: "Kizaru", aliases: ["Borsalino"], tags: ["onepiece", "villain", "dark_hair", "fire_energy"] },
      { id: "an-yamato", name: "Yamato", tags: ["onepiece", "protag", "sword", "light_hair"] },
      { id: "an-roger", name: "Gol D. Roger", aliases: ["Roger"], tags: ["onepiece", "protag", "sword", "dark_hair"] },

      // JUJUTSU KAISEN (16)
      { id: "an-itadori", name: "Yuji Itadori", aliases: ["Itadori", "Yuji"], tags: ["jjk", "protag", "fire_energy"] },
      { id: "an-gojo", name: "Satoru Gojo", aliases: ["Gojo"], tags: ["jjk", "protag", "light_hair", "fire_energy"] },
      { id: "an-megumi", name: "Megumi Fushiguro", aliases: ["Megumi"], tags: ["jjk", "protag", "dark_hair"] },
      { id: "an-nobara", name: "Nobara Kugisaki", aliases: ["Nobara"], tags: ["jjk", "protag", "sword"] },
      { id: "an-yuta", name: "Yuta Okkotsu", aliases: ["Yuta"], tags: ["jjk", "protag", "sword", "dark_hair"] },
      { id: "an-maki", name: "Maki Zenin", aliases: ["Maki"], tags: ["jjk", "protag", "sword", "dark_hair"] },
      { id: "an-nanami", name: "Kento Nanami", aliases: ["Nanami"], tags: ["jjk", "protag", "sword", "light_hair"] },
      { id: "an-todo", name: "Aoi Todo", aliases: ["Todo"], tags: ["jjk", "protag", "dark_hair"] },
      { id: "an-choso", name: "Choso", tags: ["jjk", "protag", "villain", "dark_hair"] },
      { id: "an-hakari", name: "Kinji Hakari", aliases: ["Hakari"], tags: ["jjk", "protag", "dark_hair"] },
      { id: "an-sukuna", name: "Ryomen Sukuna", aliases: ["Sukuna"], tags: ["jjk", "villain", "fire_energy"] },
      { id: "an-geto", name: "Suguru Geto", aliases: ["Geto"], tags: ["jjk", "villain", "dark_hair"] },
      { id: "an-toji", name: "Toji Fushiguro", aliases: ["Toji"], tags: ["jjk", "villain", "sword", "dark_hair"] },
      { id: "an-mahito", name: "Mahito", tags: ["jjk", "villain", "light_hair"] },
      { id: "an-jogo", name: "Jogo", tags: ["jjk", "villain", "fire_energy"] },
      { id: "an-kenjaku", name: "Kenjaku", tags: ["jjk", "villain", "dark_hair"] },

      // DEMON SLAYER (16)
      { id: "an-tanjiro", name: "Tanjiro Kamado", aliases: ["Tanjiro"], tags: ["kny", "protag", "sword", "dark_hair", "fire_energy"] },
      { id: "an-nezuko", name: "Nezuko Kamado", aliases: ["Nezuko"], tags: ["kny", "protag", "dark_hair", "fire_energy"] },
      { id: "an-zenitsu", name: "Zenitsu Agatsuma", aliases: ["Zenitsu"], tags: ["kny", "protag", "sword", "light_hair", "fire_energy"] },
      { id: "an-inosuke", name: "Inosuke Hashibira", aliases: ["Inosuke"], tags: ["kny", "protag", "sword", "dark_hair"] },
      { id: "an-rengoku", name: "Kyojuro Rengoku", aliases: ["Rengoku"], tags: ["kny", "protag", "sword", "light_hair", "fire_energy"] },
      { id: "an-giyu", name: "Giyu Tomioka", aliases: ["Giyu", "Tomioka"], tags: ["kny", "protag", "sword", "dark_hair"] },
      { id: "an-tengen", name: "Tengen Uzui", aliases: ["Tengen", "Uzui"], tags: ["kny", "protag", "sword", "light_hair"] },
      { id: "an-shinobu", name: "Shinobu Kocho", aliases: ["Shinobu"], tags: ["kny", "protag", "sword", "dark_hair"] },
      { id: "an-muichiro", name: "Muichiro Tokito", aliases: ["Muichiro", "Tokito"], tags: ["kny", "protag", "sword", "dark_hair"] },
      { id: "an-sanemi", name: "Sanemi Shinazugawa", aliases: ["Sanemi"], tags: ["kny", "protag", "sword", "light_hair"] },
      { id: "an-gyomei", name: "Gyomei Himejima", aliases: ["Gyomei"], tags: ["kny", "protag", "sword", "dark_hair"] },
      { id: "an-muzan", name: "Muzan Kibutsuji", aliases: ["Muzan"], tags: ["kny", "villain", "dark_hair"] },
      { id: "an-kokushibo", name: "Kokushibo", tags: ["kny", "villain", "sword", "dark_hair"] },
      { id: "an-akaza", name: "Akaza", tags: ["kny", "villain"] },
      { id: "an-doma", name: "Doma", aliases: ["Douma"], tags: ["kny", "villain", "light_hair"] },
      { id: "an-kaigaku", name: "Kaigaku", tags: ["kny", "villain", "sword", "dark_hair", "fire_energy"] },

      // BLEACH & ATTACK ON TITAN (14)
      { id: "an-ichigo", name: "Ichigo Kurosaki", aliases: ["Ichigo"], tags: ["bleach_aot", "protag", "sword", "fire_energy"] },
      { id: "an-aizen", name: "Sosuke Aizen", aliases: ["Aizen"], tags: ["bleach_aot", "villain", "sword", "dark_hair"] },
      { id: "an-kenpachi", name: "Kenpachi Zaraki", aliases: ["Kenpachi"], tags: ["bleach_aot", "protag", "sword", "dark_hair"] },
      { id: "an-byakuya", name: "Byakuya Kuchiki", aliases: ["Byakuya"], tags: ["bleach_aot", "protag", "sword", "dark_hair"] },
      { id: "an-hitsugaya", name: "Toshiro Hitsugaya", aliases: ["Hitsugaya", "Toshiro"], tags: ["bleach_aot", "protag", "sword", "light_hair"] },
      { id: "an-urahara", name: "Kisuke Urahara", aliases: ["Urahara"], tags: ["bleach_aot", "protag", "sword", "light_hair"] },
      { id: "an-ulquiorra", name: "Ulquiorra Cifer", aliases: ["Ulquiorra"], tags: ["bleach_aot", "villain", "sword", "dark_hair"] },
      { id: "an-grimmjow", name: "Grimmjow Jaegerjaquez", aliases: ["Grimmjow"], tags: ["bleach_aot", "villain", "sword", "light_hair"] },
      { id: "an-eren", name: "Eren Yeager", aliases: ["Eren"], tags: ["bleach_aot", "protag", "villain", "dark_hair"] },
      { id: "an-levi", name: "Levi Ackerman", aliases: ["Levi"], tags: ["bleach_aot", "protag", "sword", "dark_hair"] },
      { id: "an-mikasa", name: "Mikasa Ackerman", aliases: ["Mikasa"], tags: ["bleach_aot", "protag", "sword", "dark_hair"] },
      { id: "an-armin", name: "Armin Arlert", aliases: ["Armin"], tags: ["bleach_aot", "protag", "light_hair", "fire_energy"] },
      { id: "an-reiner", name: "Reiner Braun", aliases: ["Reiner"], tags: ["bleach_aot", "villain", "light_hair"] },
      { id: "an-zeke", name: "Zeke Yeager", aliases: ["Zeke"], tags: ["bleach_aot", "villain", "light_hair"] },
      ],
      [
        ...EXTRA_BLEACH_AOT_MIX_ENTITIES,
        ...projectNarutoToMix(EXTRA_NARUTO_ENTITIES),
        ...projectDbToMix(EXTRA_DB_ENTITIES),
        ...projectOnePieceToMix(EXTRA_ONEPIECE_ENTITIES),
        ...projectJjkKnyToMix(EXTRA_JJK_KNY_ENTITIES),
      ]
    ),
  },
  {
    id: "anime_naruto",
    label: "Naruto (Universo Completo)",
    description: "Konoha, Akatsuki, Uchiha, Kages, Jinchūriki y Ojos Especiales (71 personajes).",
    incompatiblePairs: [
      ["dark_hair", "light_hair"],
      ["protag", "villain"],
    ],
    tags: [
      { id: "leaf", label: "Aldea de la Hoja" },
      { id: "akatsuki", label: "Akatsuki" },
      { id: "uchiha", label: "Clan Uchiha" },
      { id: "kage_sannin", label: "Kage / Sannin" },
      { id: "dojutsu", label: "Ojos Especiales (Dōjutsu)" },
      { id: "jinchuriki", label: "Jinchūriki / Bestia" },
      { id: "weapon", label: "Usa Espada / Arma" },
      { id: "protag", label: "Héroe / Aliado" },
      { id: "villain", label: "Villano / Antagonista" },
      { id: "dark_hair", label: "Pelo Oscuro" },
      { id: "light_hair", label: "Pelo Claro / Rubio / Blanco" },
    ],
    entities: [
      { id: "nr-naruto", name: "Naruto Uzumaki", aliases: ["Naruto"], tags: ["leaf", "kage_sannin", "jinchuriki", "protag", "light_hair"] },
      { id: "nr-sasuke", name: "Sasuke Uchiha", aliases: ["Sasuke"], tags: ["leaf", "akatsuki", "uchiha", "dojutsu", "weapon", "protag", "dark_hair"] },
      { id: "nr-sakura", name: "Sakura Haruno", aliases: ["Sakura"], tags: ["leaf", "protag", "light_hair"] },
      { id: "nr-kakashi", name: "Kakashi Hatake", aliases: ["Kakashi"], tags: ["leaf", "kage_sannin", "dojutsu", "weapon", "protag", "light_hair"] },
      { id: "nr-itachi", name: "Itachi Uchiha", aliases: ["Itachi"], tags: ["leaf", "akatsuki", "uchiha", "dojutsu", "villain", "dark_hair"] },
      { id: "nr-nagato", name: "Nagato (Pain)", aliases: ["Nagato", "Pain", "Pain Nagato"], tags: ["akatsuki", "dojutsu", "weapon", "villain"] },
      { id: "nr-konan", name: "Konan", tags: ["akatsuki", "villain", "dark_hair"] },
      { id: "nr-obito", name: "Obito Uchiha", aliases: ["Obito", "Tobi"], tags: ["leaf", "akatsuki", "uchiha", "dojutsu", "jinchuriki", "weapon", "villain", "dark_hair"] },
      { id: "nr-madara", name: "Madara Uchiha", aliases: ["Madara"], tags: ["leaf", "uchiha", "dojutsu", "jinchuriki", "weapon", "villain", "dark_hair"] },
      { id: "nr-minato", name: "Minato Namikaze", aliases: ["Minato"], tags: ["leaf", "kage_sannin", "jinchuriki", "weapon", "protag", "light_hair"] },
      { id: "nr-jiraiya", name: "Jiraiya", tags: ["leaf", "kage_sannin", "protag", "light_hair"] },
      { id: "nr-tsunade", name: "Tsunade", tags: ["leaf", "kage_sannin", "protag", "light_hair"] },
      { id: "nr-orochimaru", name: "Orochimaru", tags: ["leaf", "akatsuki", "kage_sannin", "weapon", "villain", "dark_hair"] },
      { id: "nr-gaara", name: "Gaara", tags: ["kage_sannin", "jinchuriki", "protag"] },
      { id: "nr-shikamaru", name: "Shikamaru Nara", aliases: ["Shikamaru"], tags: ["leaf", "kage_sannin", "protag", "dark_hair"] },
      { id: "nr-lee", name: "Rock Lee", aliases: ["Lee"], tags: ["leaf", "protag", "dark_hair"] },
      { id: "nr-guy", name: "Might Guy", aliases: ["Gai", "Guy"], tags: ["leaf", "weapon", "protag", "dark_hair"] },
      { id: "nr-neji", name: "Neji Hyuga", aliases: ["Neji"], tags: ["leaf", "dojutsu", "protag", "dark_hair"] },
      { id: "nr-hinata", name: "Hinata Hyuga", aliases: ["Hinata"], tags: ["leaf", "dojutsu", "protag", "dark_hair"] },
      { id: "nr-hashirama", name: "Hashirama Senju", aliases: ["Hashirama"], tags: ["leaf", "kage_sannin", "weapon", "protag", "dark_hair"] },
      { id: "nr-tobirama", name: "Tobirama Senju", aliases: ["Tobirama"], tags: ["leaf", "kage_sannin", "weapon", "protag", "light_hair"] },
      { id: "nr-hiruzen", name: "Hiruzen Sarutobi", aliases: ["Hiruzen"], tags: ["leaf", "kage_sannin", "weapon", "protag", "light_hair"] },
      { id: "nr-kisame", name: "Kisame Hoshigaki", aliases: ["Kisame"], tags: ["akatsuki", "weapon", "villain", "dark_hair"] },
      { id: "nr-deidara", name: "Deidara", tags: ["akatsuki", "villain", "light_hair"] },
      { id: "nr-sasori", name: "Sasori", tags: ["akatsuki", "weapon", "villain"] },
      { id: "nr-hidan", name: "Hidan", tags: ["akatsuki", "weapon", "villain", "light_hair"] },
      { id: "nr-kakuzu", name: "Kakuzu", tags: ["akatsuki", "villain", "dark_hair"] },
      { id: "nr-bee", name: "Killer Bee", aliases: ["Bee"], tags: ["jinchuriki", "weapon", "protag", "light_hair"] },
      { id: "nr-zabuza", name: "Zabuza Momochi", aliases: ["Zabuza"], tags: ["weapon", "villain", "dark_hair"] },
      { id: "nr-kabuto", name: "Kabuto Yakushi", aliases: ["Kabuto"], tags: ["leaf", "villain", "light_hair"] },
      { id: "nr-shisui", name: "Shisui Uchiha", aliases: ["Shisui"], tags: ["leaf", "uchiha", "dojutsu", "weapon", "protag", "dark_hair"] },
      { id: "nr-boruto", name: "Boruto Uzumaki", aliases: ["Boruto"], tags: ["leaf", "dojutsu", "weapon", "protag", "light_hair"] },
      ...EXTRA_NARUTO_ENTITIES,
    ],
  },
  {
    id: "anime_db",
    label: "Dragon Ball (Universo Completo)",
    description: "Saiyajins, Guerreros Z, Dioses, Fusiones y Villanos (73 personajes).",
    incompatiblePairs: [
      ["earth_namek", "saiyan"],
      ["earth_namek", "android_bio"],
      ["protag", "villain"],
    ],
    tags: [
      { id: "saiyan", label: "Saiyajin / Híbrido" },
      { id: "protag", label: "Guerrero Z / Aliado" },
      { id: "villain", label: "Villano / Antagonista" },
      { id: "god_fusion", label: "Dios / Ángel / Fusión" },
      { id: "android_bio", label: "Androide / Bio / Demonio" },
      { id: "earth_namek", label: "Terrícola / Namekiano" },
      { id: "golden_silver", label: "Transformación Rubia / Plateada" },
      { id: "dark_hair", label: "Pelo Oscuro" },
      { id: "weapon_ki", label: "Usa Espada / Arma" },
    ],
    entities: [
      { id: "db-goku", name: "Son Goku", aliases: ["Goku", "Kakarotto"], tags: ["saiyan", "protag", "golden_silver", "dark_hair"] },
      { id: "db-vegeta", name: "Vegeta", tags: ["saiyan", "protag", "villain", "golden_silver", "dark_hair"] },
      { id: "db-gohan", name: "Gohan", aliases: ["Son Gohan", "Gohan Beast"], tags: ["saiyan", "protag", "golden_silver", "dark_hair", "weapon_ki"] },
      { id: "db-trunks", name: "Trunks", aliases: ["Trunks del Futuro"], tags: ["saiyan", "protag", "golden_silver", "weapon_ki"] },
      { id: "db-goten", name: "Son Goten", aliases: ["Goten"], tags: ["saiyan", "protag", "golden_silver", "dark_hair"] },
      { id: "db-piccolo", name: "Piccolo", aliases: ["Pikoro"], tags: ["protag", "villain", "earth_namek"] },
      { id: "db-krillin", name: "Krillin", aliases: ["Krilin"], tags: ["protag", "earth_namek"] },
      { id: "db-roshi", name: "Maestro Roshi", aliases: ["Roshi", "Muten Roshi"], tags: ["protag", "earth_namek", "weapon_ki"] },
      { id: "db-tenshinhan", name: "Ten Shin Han", aliases: ["Tien"], tags: ["protag", "earth_namek"] },
      { id: "db-yamcha", name: "Yamcha", tags: ["protag", "earth_namek", "dark_hair", "weapon_ki"] },
      { id: "db-freezer", name: "Freezer", aliases: ["Frieza"], tags: ["villain", "golden_silver"] },
      { id: "db-cell", name: "Cell", aliases: ["Celula"], tags: ["villain", "android_bio", "golden_silver"] },
      { id: "db-buu", name: "Majin Buu", aliases: ["Buu", "Kid Buu"], tags: ["villain", "android_bio"] },
      { id: "db-broly", name: "Broly", tags: ["saiyan", "protag", "villain", "golden_silver", "dark_hair"] },
      { id: "db-beerus", name: "Beerus", aliases: ["Bills"], tags: ["villain", "god_fusion"] },
      { id: "db-whis", name: "Whis", aliases: ["Wiss"], tags: ["protag", "god_fusion", "golden_silver", "weapon_ki"] },
      { id: "db-vegito", name: "Vegito", aliases: ["Vegetto"], tags: ["saiyan", "protag", "god_fusion", "golden_silver", "dark_hair"] },
      { id: "db-gogeta", name: "Gogeta", tags: ["saiyan", "protag", "god_fusion", "golden_silver", "dark_hair"] },
      { id: "db-gotenks", name: "Gotenks", tags: ["saiyan", "protag", "god_fusion", "golden_silver", "dark_hair"] },
      { id: "db-black", name: "Goku Black", aliases: ["Zamasu"], tags: ["saiyan", "villain", "god_fusion", "dark_hair", "weapon_ki"] },
      { id: "db-jiren", name: "Jiren", tags: ["villain"] },
      { id: "db-hit", name: "Hit", tags: ["villain"] },
      { id: "db-17", name: "Androide 17", aliases: ["Número 17", "17"], tags: ["protag", "villain", "android_bio", "earth_namek", "dark_hair"] },
      { id: "db-18", name: "Androide 18", aliases: ["Número 18", "18"], tags: ["protag", "villain", "android_bio", "earth_namek", "golden_silver"] },
      { id: "db-16", name: "Androide 16", aliases: ["Número 16", "16"], tags: ["protag", "android_bio"] },
      { id: "db-bardock", name: "Bardock", tags: ["saiyan", "protag", "golden_silver", "dark_hair"] },
      { id: "db-raditz", name: "Raditz", tags: ["saiyan", "villain", "dark_hair"] },
      { id: "db-nappa", name: "Nappa", tags: ["saiyan", "villain"] },
      { id: "db-janemba", name: "Janemba", tags: ["villain", "android_bio", "weapon_ki"] },
      { id: "db-dabura", name: "Dabura", tags: ["villain", "android_bio", "weapon_ki"] },
      ...EXTRA_DB_ENTITIES,
    ],
  },
  {
    id: "anime_onepiece",
    label: "One Piece (Universo Completo)",
    description: "Sombrero de Paja, Yonko, Marina, Shichibukai, Frutas del Diablo y Haki (70 personajes).",
    incompatiblePairs: [
      ["strawhat", "marine_wg"],
      ["protag", "villain"],
    ],
    tags: [
      { id: "strawhat", label: "Sombrero de Paja" },
      { id: "yonko_legend", label: "Yonko / Leyenda" },
      { id: "marine_wg", label: "Marina / Shichibukai" },
      { id: "devil_fruit", label: "Fruta del Diablo" },
      { id: "conqueror", label: "Haki del Rey" },
      { id: "sword", label: "Usa Espada / Arma" },
      { id: "protag", label: "Aliado / Héroe" },
      { id: "villain", label: "Antagonista / Rival" },
      { id: "elemental", label: "Fuego / Hielo / Luz / Rayo" },
    ],
    entities: [
      { id: "op-luffy", name: "Monkey D. Luffy", aliases: ["Luffy"], tags: ["strawhat", "yonko_legend", "devil_fruit", "conqueror", "protag", "elemental"] },
      { id: "op-zoro", name: "Roronoa Zoro", aliases: ["Zoro"], tags: ["strawhat", "conqueror", "sword", "protag", "elemental"] },
      { id: "op-nami", name: "Nami", tags: ["strawhat", "sword", "protag", "elemental"] },
      { id: "op-usopp", name: "Usopp", tags: ["strawhat", "sword", "protag"] },
      { id: "op-sanji", name: "Sanji", tags: ["strawhat", "protag", "elemental"] },
      { id: "op-chopper", name: "Tony Tony Chopper", aliases: ["Chopper"], tags: ["strawhat", "devil_fruit", "protag"] },
      { id: "op-robin", name: "Nico Robin", aliases: ["Robin"], tags: ["strawhat", "devil_fruit", "protag"] },
      { id: "op-franky", name: "Franky", tags: ["strawhat", "sword", "protag", "elemental"] },
      { id: "op-brook", name: "Brook", tags: ["strawhat", "devil_fruit", "sword", "protag", "elemental"] },
      { id: "op-jinbe", name: "Jinbe", tags: ["strawhat", "marine_wg", "protag"] },
      { id: "op-shanks", name: "Shanks", tags: ["yonko_legend", "conqueror", "sword", "protag"] },
      { id: "op-ace", name: "Portgas D. Ace", aliases: ["Ace"], tags: ["devil_fruit", "conqueror", "protag", "elemental"] },
      { id: "op-sabo", name: "Sabo", tags: ["devil_fruit", "sword", "protag", "elemental"] },
      { id: "op-law", name: "Trafalgar Law", aliases: ["Law"], tags: ["marine_wg", "devil_fruit", "sword", "protag"] },
      { id: "op-kid", name: "Eustass Kid", aliases: ["Kid", "Kidd"], tags: ["devil_fruit", "conqueror", "protag"] },
      { id: "op-whitebeard", name: "Barbablanca", aliases: ["Edward Newgate", "Whitebeard"], tags: ["yonko_legend", "devil_fruit", "conqueror", "sword", "protag"] },
      { id: "op-roger", name: "Gol D. Roger", aliases: ["Roger"], tags: ["yonko_legend", "conqueror", "sword", "protag"] },
      { id: "op-rayleigh", name: "Silvers Rayleigh", aliases: ["Rayleigh"], tags: ["yonko_legend", "conqueror", "sword", "protag"] },
      { id: "op-garp", name: "Monkey D. Garp", aliases: ["Garp"], tags: ["yonko_legend", "marine_wg", "conqueror", "protag"] },
      { id: "op-yamato", name: "Yamato", tags: ["devil_fruit", "conqueror", "sword", "protag", "elemental"] },
      { id: "op-hancock", name: "Boa Hancock", aliases: ["Hancock"], tags: ["marine_wg", "devil_fruit", "conqueror", "protag"] },
      { id: "op-mihawk", name: "Dracule Mihawk", aliases: ["Mihawk"], tags: ["marine_wg", "sword", "villain"] },
      { id: "op-doflamingo", name: "Doflamingo", aliases: ["Donquixote Doflamingo"], tags: ["marine_wg", "devil_fruit", "conqueror", "villain"] },
      { id: "op-crocodile", name: "Crocodile", tags: ["marine_wg", "devil_fruit", "sword", "villain"] },
      { id: "op-kuma", name: "Bartholomew Kuma", aliases: ["Kuma"], tags: ["marine_wg", "devil_fruit", "protag"] },
      { id: "op-kaido", name: "Kaido", tags: ["yonko_legend", "devil_fruit", "conqueror", "sword", "villain", "elemental"] },
      { id: "op-bigmom", name: "Big Mom", aliases: ["Charlotte Linlin"], tags: ["yonko_legend", "devil_fruit", "conqueror", "sword", "villain", "elemental"] },
      { id: "op-blackbeard", name: "Barbanegra", aliases: ["Teach", "Blackbeard"], tags: ["yonko_legend", "marine_wg", "devil_fruit", "villain"] },
      { id: "op-katakuri", name: "Charlotte Katakuri", aliases: ["Katakuri"], tags: ["devil_fruit", "conqueror", "sword", "villain"] },
      { id: "op-akainu", name: "Akainu", aliases: ["Sakazuki"], tags: ["marine_wg", "devil_fruit", "villain", "elemental"] },
      { id: "op-aokiji", name: "Aokiji", aliases: ["Kuzan"], tags: ["marine_wg", "devil_fruit", "villain", "elemental"] },
      { id: "op-kizaru", name: "Kizaru", aliases: ["Borsalino"], tags: ["marine_wg", "devil_fruit", "sword", "villain", "elemental"] },
      ...EXTRA_ONEPIECE_ENTITIES,
    ],
  },
  {
    id: "anime_jjk_kny",
    label: "Jujutsu Kaisen & Demon Slayer",
    description: "Hechiceros, Maldiciones, Pilares y Lunas Superiores (105 personajes).",
    incompatiblePairs: [
      ["jjk", "kny"],
      ["dark_hair", "light_hair"],
      ["protag", "villain"],
    ],
    tags: [
      { id: "jjk", label: "Jujutsu Kaisen" },
      { id: "kny", label: "Demon Slayer" },
      { id: "protag", label: "Hechicero / Cazador" },
      { id: "villain", label: "Maldición / Demonio / Villano" },
      { id: "elite", label: "Pilar / Grado Especial / Luna" },
      { id: "sword", label: "Usa Espada / Arma" },
      { id: "dark_hair", label: "Pelo Oscuro" },
      { id: "light_hair", label: "Pelo Claro / Rubio / Blanco" },
      { id: "elemental", label: "Fuego / Rayo / Hielo / Agua" },
    ],
    entities: [
      { id: "jk-itadori", name: "Yuji Itadori", aliases: ["Itadori", "Yuji"], tags: ["jjk", "protag", "elite"] },
      { id: "jk-gojo", name: "Satoru Gojo", aliases: ["Gojo"], tags: ["jjk", "protag", "elite", "light_hair"] },
      { id: "jk-megumi", name: "Megumi Fushiguro", aliases: ["Megumi"], tags: ["jjk", "protag", "sword", "dark_hair"] },
      { id: "jk-nobara", name: "Nobara Kugisaki", aliases: ["Nobara"], tags: ["jjk", "protag", "sword"] },
      { id: "jk-yuta", name: "Yuta Okkotsu", aliases: ["Yuta"], tags: ["jjk", "protag", "elite", "sword", "dark_hair"] },
      { id: "jk-maki", name: "Maki Zenin", aliases: ["Maki"], tags: ["jjk", "protag", "elite", "sword", "dark_hair"] },
      { id: "jk-nanami", name: "Kento Nanami", aliases: ["Nanami"], tags: ["jjk", "protag", "sword", "light_hair"] },
      { id: "jk-todo", name: "Aoi Todo", aliases: ["Todo"], tags: ["jjk", "protag", "dark_hair"] },
      { id: "jk-hakari", name: "Kinji Hakari", aliases: ["Hakari"], tags: ["jjk", "protag", "elite", "dark_hair"] },
      { id: "jk-choso", name: "Choso", tags: ["jjk", "protag", "villain", "dark_hair"] },
      { id: "jk-sukuna", name: "Ryomen Sukuna", aliases: ["Sukuna"], tags: ["jjk", "villain", "elite", "elemental"] },
      { id: "jk-geto", name: "Suguru Geto", aliases: ["Geto"], tags: ["jjk", "villain", "elite", "dark_hair"] },
      { id: "jk-toji", name: "Toji Fushiguro", aliases: ["Toji"], tags: ["jjk", "villain", "elite", "sword", "dark_hair"] },
      { id: "jk-mahito", name: "Mahito", tags: ["jjk", "villain", "elite", "light_hair"] },
      { id: "jk-jogo", name: "Jogo", tags: ["jjk", "villain", "elite", "elemental"] },
      { id: "jk-uraume", name: "Uraume", tags: ["jjk", "villain", "light_hair", "elemental"] },
      { id: "kn-tanjiro", name: "Tanjiro Kamado", aliases: ["Tanjiro"], tags: ["kny", "protag", "sword", "dark_hair", "elemental"] },
      { id: "kn-nezuko", name: "Nezuko Kamado", aliases: ["Nezuko"], tags: ["kny", "protag", "dark_hair", "elemental"] },
      { id: "kn-zenitsu", name: "Zenitsu Agatsuma", aliases: ["Zenitsu"], tags: ["kny", "protag", "sword", "light_hair", "elemental"] },
      { id: "kn-inosuke", name: "Inosuke Hashibira", aliases: ["Inosuke"], tags: ["kny", "protag", "sword", "dark_hair"] },
      { id: "kn-rengoku", name: "Kyojuro Rengoku", aliases: ["Rengoku"], tags: ["kny", "protag", "elite", "sword", "light_hair", "elemental"] },
      { id: "kn-giyu", name: "Giyu Tomioka", aliases: ["Giyu", "Tomioka"], tags: ["kny", "protag", "elite", "sword", "dark_hair", "elemental"] },
      { id: "kn-tengen", name: "Tengen Uzui", aliases: ["Tengen", "Uzui"], tags: ["kny", "protag", "elite", "sword", "light_hair"] },
      { id: "kn-shinobu", name: "Shinobu Kocho", aliases: ["Shinobu"], tags: ["kny", "protag", "elite", "sword", "dark_hair"] },
      { id: "kn-muichiro", name: "Muichiro Tokito", aliases: ["Muichiro", "Tokito"], tags: ["kny", "protag", "elite", "sword", "dark_hair"] },
      { id: "kn-mitsuri", name: "Mitsuri Kanroji", aliases: ["Mitsuri"], tags: ["kny", "protag", "elite", "sword", "light_hair"] },
      { id: "kn-sanemi", name: "Sanemi Shinazugawa", aliases: ["Sanemi"], tags: ["kny", "protag", "elite", "sword", "light_hair"] },
      { id: "kn-gyomei", name: "Gyomei Himejima", aliases: ["Gyomei"], tags: ["kny", "protag", "elite", "sword", "dark_hair"] },
      { id: "kn-yoriichi", name: "Yoriichi Tsugikuni", aliases: ["Yoriichi"], tags: ["kny", "protag", "elite", "sword", "dark_hair", "elemental"] },
      { id: "kn-muzan", name: "Muzan Kibutsuji", aliases: ["Muzan"], tags: ["kny", "villain", "elite", "dark_hair"] },
      { id: "kn-kokushibo", name: "Kokushibo", tags: ["kny", "villain", "elite", "sword", "dark_hair"] },
      { id: "kn-akaza", name: "Akaza", tags: ["kny", "villain", "elite"] },
      { id: "kn-doma", name: "Doma", aliases: ["Douma"], tags: ["kny", "villain", "elite", "light_hair", "elemental"] },
      { id: "kn-kaigaku", name: "Kaigaku", tags: ["kny", "villain", "elite", "sword", "dark_hair", "elemental"] },
      ...EXTRA_JJK_KNY_ENTITIES,
    ],
  },
  {
    id: "anime_multiverso",
    label: "Anime Multiverso (Los 30 Animes)",
    description: "Bleach, HxH, FMA, CSM, MHA, OPM, JoJo's, Solo Leveling, Death Note, SAO, Tokyo Ghoul, Mob Psycho, Haikyuu, Blue Lock, Yu-Gi-Oh y más (115 personajes).",
    incompatiblePairs: [
      ["big_classic", "new_gen"],
      ["big_classic", "tactical_cult"],
      ["new_gen", "tactical_cult"],
      ["dark_hair", "light_hair"],
      ["protag", "villain"],
    ],
    tags: [
      { id: "big_classic", label: "Bleach / HxH / FMA / Saint Seiya" },
      { id: "new_gen", label: "MHA / CSM / Solo Leveling / OPM / Black Clover" },
      { id: "tactical_cult", label: "JoJo's / Death Note / Evangelion / Code Geass" },
      { id: "protag", label: "Héroe / Aliado" },
      { id: "villain", label: "Villano / Antagonista" },
      { id: "weapon", label: "Usa Espada / Arma" },
      { id: "power_energy", label: "Energía / Magia / Stand" },
      { id: "dark_hair", label: "Pelo Oscuro" },
      { id: "light_hair", label: "Pelo Claro / Rubio / Blanco" },
    ],
    entities: [
      // big_classic
      { id: "am-ichigo", name: "Ichigo Kurosaki", aliases: ["Ichigo"], tags: ["big_classic", "protag", "weapon", "power_energy", "light_hair"] },
      { id: "am-rukia", name: "Rukia Kuchiki", aliases: ["Rukia"], tags: ["big_classic", "protag", "weapon", "power_energy", "dark_hair"] },
      { id: "am-kenpachi", name: "Kenpachi Zaraki", aliases: ["Kenpachi"], tags: ["big_classic", "protag", "weapon", "power_energy", "dark_hair"] },
      { id: "am-urahara", name: "Kisuke Urahara", aliases: ["Urahara"], tags: ["big_classic", "protag", "weapon", "power_energy", "light_hair"] },
      { id: "am-aizen", name: "Sosuke Aizen", aliases: ["Aizen"], tags: ["big_classic", "villain", "weapon", "power_energy", "dark_hair"] },
      { id: "am-ulquiorra", name: "Ulquiorra Cifer", aliases: ["Ulquiorra"], tags: ["big_classic", "villain", "weapon", "power_energy", "dark_hair"] },
      { id: "am-grimmjow", name: "Grimmjow Jaegerjaquez", aliases: ["Grimmjow"], tags: ["big_classic", "villain", "weapon", "power_energy", "light_hair"] },
      { id: "am-yhwach", name: "Yhwach", tags: ["big_classic", "villain", "weapon", "power_energy", "dark_hair"] },
      { id: "am-gon", name: "Gon Freecss", aliases: ["Gon"], tags: ["big_classic", "protag", "power_energy", "dark_hair"] },
      { id: "am-killua", name: "Killua Zoldyck", aliases: ["Killua"], tags: ["big_classic", "protag", "power_energy", "light_hair"] },
      { id: "am-kurapika", name: "Kurapika", tags: ["big_classic", "protag", "weapon", "power_energy", "light_hair"] },
      { id: "am-hisoka", name: "Hisoka Morow", aliases: ["Hisoka"], tags: ["big_classic", "villain", "weapon", "power_energy"] },
      { id: "am-chrollo", name: "Chrollo Lucilfer", aliases: ["Chrollo"], tags: ["big_classic", "villain", "power_energy", "dark_hair"] },
      { id: "am-meruem", name: "Meruem", tags: ["big_classic", "villain", "power_energy"] },
      { id: "am-edward", name: "Edward Elric", aliases: ["Ed", "Edward"], tags: ["big_classic", "protag", "weapon", "power_energy", "light_hair"] },
      { id: "am-alphonse", name: "Alphonse Elric", aliases: ["Al", "Alphonse"], tags: ["big_classic", "protag", "power_energy", "light_hair"] },
      { id: "am-mustang", name: "Roy Mustang", aliases: ["Mustang"], tags: ["big_classic", "protag", "weapon", "power_energy", "dark_hair"] },
      { id: "am-scar", name: "Scar", tags: ["big_classic", "villain", "power_energy", "light_hair"] },
      { id: "am-bradley", name: "King Bradley", aliases: ["Wrath", "Bradley"], tags: ["big_classic", "villain", "weapon", "dark_hair"] },
      { id: "am-father", name: "Father", tags: ["big_classic", "villain", "power_energy", "light_hair"] },
      { id: "am-seiya", name: "Seiya de Pegaso", aliases: ["Seiya"], tags: ["big_classic", "protag", "power_energy", "dark_hair"] },
      { id: "am-ikki", name: "Ikki de Fénix", aliases: ["Ikki"], tags: ["big_classic", "protag", "power_energy", "dark_hair"] },
      { id: "am-saga", name: "Saga de Géminis", aliases: ["Saga"], tags: ["big_classic", "villain", "power_energy", "light_hair"] },
      { id: "am-shaka", name: "Shaka de Virgo", aliases: ["Shaka"], tags: ["big_classic", "protag", "power_energy", "light_hair"] },
      { id: "am-inuyasha", name: "Inuyasha", tags: ["big_classic", "protag", "weapon", "power_energy", "light_hair"] },
      { id: "am-sesshomaru", name: "Sesshomaru", tags: ["big_classic", "protag", "weapon", "power_energy", "light_hair"] },
      { id: "am-naraku", name: "Naraku", tags: ["big_classic", "villain", "power_energy", "dark_hair"] },
      // new_gen
      { id: "am-deku", name: "Izuku Midoriya", aliases: ["Deku", "Midoriya"], tags: ["new_gen", "protag", "power_energy", "dark_hair"] },
      { id: "am-bakugo", name: "Katsuki Bakugo", aliases: ["Bakugo"], tags: ["new_gen", "protag", "power_energy", "light_hair"] },
      { id: "am-allmight", name: "All Might", tags: ["new_gen", "protag", "power_energy", "light_hair"] },
      { id: "am-shigaraki", name: "Tomura Shigaraki", aliases: ["Shigaraki"], tags: ["new_gen", "villain", "power_energy", "light_hair"] },
      { id: "am-dabi", name: "Dabi", tags: ["new_gen", "villain", "power_energy", "dark_hair"] },
      { id: "am-afo", name: "All For One", tags: ["new_gen", "villain", "power_energy", "light_hair"] },
      { id: "am-denji", name: "Denji", aliases: ["Chainsaw Man"], tags: ["new_gen", "protag", "weapon", "power_energy", "light_hair"] },
      { id: "am-aki", name: "Aki Hayakawa", aliases: ["Aki"], tags: ["new_gen", "protag", "weapon", "power_energy", "dark_hair"] },
      { id: "am-power", name: "Power", tags: ["new_gen", "protag", "weapon", "power_energy", "light_hair"] },
      { id: "am-makima", name: "Makima", tags: ["new_gen", "villain", "power_energy"] },
      { id: "am-reze", name: "Reze", tags: ["new_gen", "villain", "power_energy", "dark_hair"] },
      { id: "am-katanaman", name: "Katana Man", tags: ["new_gen", "villain", "weapon", "power_energy", "dark_hair"] },
      { id: "am-saitama", name: "Saitama", tags: ["new_gen", "protag", "power_energy"] },
      { id: "am-genos", name: "Genos", tags: ["new_gen", "protag", "weapon", "power_energy", "light_hair"] },
      { id: "am-garou", name: "Garou", tags: ["new_gen", "villain", "power_energy", "light_hair"] },
      { id: "am-boros", name: "Boros", tags: ["new_gen", "villain", "power_energy"] },
      { id: "am-jinwoo", name: "Sung Jinwoo", aliases: ["Jinwoo"], tags: ["new_gen", "protag", "weapon", "power_energy", "dark_hair"] },
      { id: "am-chahaein", name: "Cha Hae-In", tags: ["new_gen", "protag", "weapon", "power_energy", "light_hair"] },
      { id: "am-antares", name: "Antares", tags: ["new_gen", "villain", "power_energy"] },
      { id: "am-asta", name: "Asta", tags: ["new_gen", "protag", "weapon", "power_energy", "light_hair"] },
      { id: "am-yuno", name: "Yuno", tags: ["new_gen", "protag", "power_energy", "dark_hair"] },
      { id: "am-yami", name: "Yami Sukehiro", aliases: ["Yami"], tags: ["new_gen", "protag", "weapon", "power_energy", "dark_hair"] },
      { id: "am-lucius", name: "Lucius Zogratis", aliases: ["Julius", "Lucius"], tags: ["new_gen", "villain", "power_energy", "dark_hair"] },
      { id: "am-frieren", name: "Frieren", tags: ["new_gen", "protag", "weapon", "power_energy", "light_hair"] },
      { id: "am-aura", name: "Aura la Guillotina", aliases: ["Aura"], tags: ["new_gen", "villain", "weapon", "power_energy"] },
      // tactical_cult
      { id: "am-jotaro", name: "Jotaro Kujo", aliases: ["Jotaro"], tags: ["tactical_cult", "protag", "power_energy", "dark_hair"] },
      { id: "am-joseph", name: "Joseph Joestar", aliases: ["Joseph"], tags: ["tactical_cult", "protag", "weapon", "power_energy", "dark_hair"] },
      { id: "am-giorno", name: "Giorno Giovanna", aliases: ["Giorno"], tags: ["tactical_cult", "protag", "power_energy", "light_hair"] },
      { id: "am-polnareff", name: "Jean Pierre Polnareff", aliases: ["Polnareff"], tags: ["tactical_cult", "protag", "weapon", "power_energy", "light_hair"] },
      { id: "am-gyro", name: "Gyro Zeppeli", aliases: ["Gyro"], tags: ["tactical_cult", "protag", "weapon", "power_energy", "light_hair"] },
      { id: "am-dio", name: "Dio Brando", aliases: ["DIO", "Dio"], tags: ["tactical_cult", "villain", "weapon", "power_energy", "light_hair"] },
      { id: "am-kira", name: "Yoshikage Kira", aliases: ["Kira"], tags: ["tactical_cult", "villain", "power_energy", "light_hair"] },
      { id: "am-pucci", name: "Enrico Pucci", aliases: ["Pucci"], tags: ["tactical_cult", "villain", "power_energy", "light_hair"] },
      { id: "am-kars", name: "Kars", tags: ["tactical_cult", "villain", "weapon", "power_energy", "dark_hair"] },
      { id: "am-l", name: "L Lawliet", aliases: ["L"], tags: ["tactical_cult", "protag", "dark_hair"] },
      { id: "am-near", name: "Near", tags: ["tactical_cult", "protag", "light_hair"] },
      { id: "am-light", name: "Light Yagami", aliases: ["Light", "Kira"], tags: ["tactical_cult", "villain", "power_energy", "dark_hair"] },
      { id: "am-mikami", name: "Teru Mikami", aliases: ["Mikami"], tags: ["tactical_cult", "villain", "power_energy", "dark_hair"] },
      { id: "am-mello", name: "Mello", tags: ["tactical_cult", "protag", "weapon", "light_hair"] },
      { id: "am-shinji", name: "Shinji Ikari", aliases: ["Shinji"], tags: ["tactical_cult", "protag", "weapon", "dark_hair"] },
      { id: "am-rei", name: "Rei Ayanami", aliases: ["Rei"], tags: ["tactical_cult", "protag", "weapon", "light_hair"] },
      { id: "am-kaworu", name: "Kaworu Nagisa", aliases: ["Kaworu"], tags: ["tactical_cult", "villain", "power_energy", "light_hair"] },
      { id: "am-lelouch", name: "Lelouch vi Britannia", aliases: ["Lelouch", "Zero"], tags: ["tactical_cult", "protag", "weapon", "power_energy", "dark_hair"] },
      { id: "am-suzaku", name: "Suzaku Kururugi", aliases: ["Suzaku"], tags: ["tactical_cult", "protag", "weapon", "dark_hair"] },
      { id: "am-charles", name: "Charles zi Britannia", tags: ["tactical_cult", "villain", "power_energy", "light_hair"] },
      { id: "am-schneizel", name: "Schneizel el Britannia", aliases: ["Schneizel"], tags: ["tactical_cult", "villain", "weapon", "light_hair"] },
      { id: "am-vicious", name: "Vicious", tags: ["tactical_cult", "villain", "weapon", "light_hair"] },
      { id: "am-spike", name: "Spike Spiegel", aliases: ["Spike"], tags: ["tactical_cult", "protag", "weapon", "dark_hair"] },
      // Yu-Gi-Oh!, Pokemon Anime, Vinland Saga -> big_classic / tactical_cult
      { id: "am-yugi", name: "Yugi Muto", aliases: ["Yami Yugi", "Atem", "Yugi"], tags: ["big_classic", "protag", "power_energy", "dark_hair"] },
      { id: "am-kaiba", name: "Seto Kaiba", aliases: ["Kaiba"], tags: ["big_classic", "protag", "villain", "power_energy", "dark_hair"] },
      { id: "am-marik", name: "Marik Ishtar", aliases: ["Marik", "Yami Marik"], tags: ["big_classic", "villain", "power_energy", "light_hair"] },
      { id: "am-pegasus", name: "Maximillion Pegasus", aliases: ["Pegasus"], tags: ["big_classic", "villain", "power_energy", "light_hair"] },
      { id: "am-ash", name: "Ash Ketchum", aliases: ["Ash"], tags: ["big_classic", "protag", "dark_hair"] },
      { id: "am-cynthia-an", name: "Cynthia", tags: ["big_classic", "protag", "light_hair"] },
      { id: "am-giovanni-an", name: "Giovanni", tags: ["big_classic", "villain", "dark_hair"] },
      { id: "am-thorfinn", name: "Thorfinn", tags: ["tactical_cult", "protag", "weapon", "light_hair"] },
      { id: "am-askeladd", name: "Askeladd", tags: ["tactical_cult", "villain", "weapon", "light_hair"] },
      { id: "am-thorkell", name: "Thorkell", tags: ["tactical_cult", "protag", "weapon", "light_hair"] },
      // Tokyo Ghoul, SAO, Mob Psycho, Haikyuu, Blue Lock -> new_gen / tactical_cult
      { id: "am-kaneki", name: "Ken Kaneki", aliases: ["Kaneki"], tags: ["new_gen", "protag", "power_energy", "light_hair", "dark_hair"] },
      { id: "am-touka", name: "Touka Kirishima", aliases: ["Touka"], tags: ["new_gen", "protag", "power_energy", "dark_hair"] },
      { id: "am-arima", name: "Kishou Arima", aliases: ["Arima"], tags: ["new_gen", "villain", "weapon", "light_hair"] },
      { id: "am-furuta", name: "Nimura Furuta", aliases: ["Furuta"], tags: ["new_gen", "villain", "power_energy", "dark_hair"] },
      { id: "am-kirito", name: "Kirito", tags: ["new_gen", "protag", "weapon", "dark_hair"] },
      { id: "am-asuna", name: "Asuna Yuuki", aliases: ["Asuna"], tags: ["new_gen", "protag", "weapon", "light_hair"] },
      { id: "am-kayaba", name: "Heathcliff (Akihiko Kayaba)", aliases: ["Kayaba", "Heathcliff"], tags: ["new_gen", "villain", "weapon", "dark_hair"] },
      { id: "am-mob", name: "Shigeo Kageyama (Mob)", aliases: ["Mob", "Shigeo Kageyama"], tags: ["new_gen", "protag", "power_energy", "dark_hair"] },
      { id: "am-reigen", name: "Arataka Reigen", aliases: ["Reigen"], tags: ["new_gen", "protag", "light_hair"] },
      { id: "am-toichiro", name: "Toichiro Suzuki", aliases: ["Toichiro"], tags: ["new_gen", "villain", "power_energy", "dark_hair"] },
      { id: "am-hinata-hq", name: "Shoyo Hinata", aliases: ["Hinata"], tags: ["new_gen", "protag", "light_hair"] },
      { id: "am-kageyama", name: "Tobio Kageyama", aliases: ["Kageyama"], tags: ["new_gen", "protag", "dark_hair"] },
      { id: "am-oikawa", name: "Toru Oikawa", aliases: ["Oikawa"], tags: ["new_gen", "villain", "dark_hair"] },
      { id: "am-ushijima", name: "Wakatoshi Ushijima", aliases: ["Ushijima"], tags: ["new_gen", "villain", "dark_hair"] },
      { id: "am-isagi", name: "Yoichi Isagi", aliases: ["Isagi"], tags: ["new_gen", "protag", "dark_hair"] },
      { id: "am-rin-bl", name: "Rin Itoshi", aliases: ["Rin"], tags: ["new_gen", "villain", "dark_hair"] },
      { id: "am-kaiser", name: "Michael Kaiser", aliases: ["Kaiser"], tags: ["new_gen", "villain", "light_hair"] },
      { id: "am-nagi", name: "Seishiro Nagi", aliases: ["Nagi"], tags: ["new_gen", "protag", "light_hair"] },
      { id: "am-stark-fr", name: "Stark", tags: ["new_gen", "protag", "weapon"] },
      { id: "am-macht", name: "Macht", tags: ["new_gen", "villain", "power_energy", "light_hair"] },
      { id: "am-genos-2", name: "Tatsumaki", tags: ["new_gen", "protag", "power_energy"] },
      { id: "am-fubuki", name: "Fubuki", tags: ["new_gen", "protag", "power_energy", "dark_hair"] },
      { id: "am-alluka", name: "Alluka", tags: ["big_classic", "protag", "power_energy", "dark_hair"] },
      { id: "am-pitou", name: "Neferpitou", aliases: ["Pitou"], tags: ["big_classic", "villain", "power_energy", "light_hair"] },
      { id: "am-envy", name: "Envy", tags: ["big_classic", "villain", "power_energy", "dark_hair"] },
      { id: "am-lust", name: "Lust", tags: ["big_classic", "villain", "weapon", "power_energy", "dark_hair"] },
      { id: "am-kimblee", name: "Solf J. Kimblee", aliases: ["Kimblee"], tags: ["big_classic", "villain", "power_energy", "dark_hair"] },
      { id: "am-toga", name: "Himiko Toga", aliases: ["Toga"], tags: ["new_gen", "villain", "weapon", "light_hair"] },
      { id: "am-stain", name: "Stain", tags: ["new_gen", "villain", "weapon", "dark_hair"] },
      { id: "am-dante-bc", name: "Dante Zogratis", aliases: ["Dante"], tags: ["new_gen", "villain", "weapon", "power_energy", "dark_hair"] },
    ],
  },
  {
    id: "videojuegos",
    label: "Videojuegos (Las 30 Sagas Maestras)",
    description: "Nintendo, Souls/GoW/FF/Genshin/Persona, Lucha, LoL/Valorant/Halo, RE/GTA/TLOU/AC/Undertale (122 personajes).",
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
      { id: "weapon", label: "Usa Arma / Espada / Poder" },
      { id: "classic", label: "Era Clásica (Pre-2010)" },
      { id: "modern", label: "Era Moderna (2010+)" },
    ],
    entities: [
      // nintendo
      { id: "vg-mario", name: "Mario", tags: ["nintendo", "protag", "weapon", "classic"] },
      { id: "vg-luigi", name: "Luigi", tags: ["nintendo", "protag", "weapon", "classic"] },
      { id: "vg-peach", name: "Princesa Peach", aliases: ["Peach"], tags: ["nintendo", "protag", "classic"] },
      { id: "vg-link", name: "Link", tags: ["nintendo", "protag", "weapon", "classic", "modern"] },
      { id: "vg-zelda", name: "Princesa Zelda", aliases: ["Zelda"], tags: ["nintendo", "protag", "weapon", "classic"] },
      { id: "vg-sidon", name: "Sidon", tags: ["nintendo", "protag", "weapon", "modern"] },
      { id: "vg-urbosa", name: "Urbosa", tags: ["nintendo", "protag", "weapon", "modern"] },
      { id: "vg-red", name: "Red", tags: ["nintendo", "protag", "classic"] },
      { id: "vg-cynthia", name: "Cynthia", tags: ["nintendo", "protag", "classic"] },
      { id: "vg-nemona", name: "Nemona", tags: ["nintendo", "protag", "modern"] },
      { id: "vg-arven", name: "Arven", tags: ["nintendo", "protag", "modern"] },
      { id: "vg-sonic", name: "Sonic", tags: ["nintendo", "protag", "classic"] },
      { id: "vg-bowser", name: "Bowser", tags: ["nintendo", "villain", "weapon", "classic"] },
      { id: "vg-ganondorf", name: "Ganondorf", tags: ["nintendo", "villain", "weapon", "classic", "modern"] },
      { id: "vg-eggman", name: "Dr. Eggman", aliases: ["Eggman", "Robotnik"], tags: ["nintendo", "villain", "weapon", "classic"] },
      { id: "vg-giovanni", name: "Giovanni", tags: ["nintendo", "villain", "classic"] },
      { id: "vg-kohga", name: "Maestro Kohga", aliases: ["Kohga"], tags: ["nintendo", "villain", "weapon", "modern"] },
      { id: "vg-lusamine", name: "Lusamine", tags: ["nintendo", "villain", "modern"] },
      { id: "vg-volo", name: "Volo", tags: ["nintendo", "villain", "modern"] },
      { id: "vg-ghetsis", name: "Ghetsis", tags: ["nintendo", "villain", "weapon", "modern"] },
      // action_rpg
      { id: "vg-kratos", name: "Kratos", tags: ["action_rpg", "protag", "weapon", "classic", "modern"] },
      { id: "vg-atreus", name: "Atreus", tags: ["action_rpg", "protag", "weapon", "modern"] },
      { id: "vg-geralt", name: "Geralt de Rivia", aliases: ["Geralt"], tags: ["action_rpg", "protag", "weapon", "classic", "modern"] },
      { id: "vg-ciri", name: "Ciri", tags: ["action_rpg", "protag", "weapon", "modern"] },
      { id: "vg-cloud", name: "Cloud Strife", aliases: ["Cloud"], tags: ["action_rpg", "protag", "weapon", "classic"] },
      { id: "vg-dante", name: "Dante", tags: ["action_rpg", "protag", "weapon", "classic", "modern"] },
      { id: "vg-nero", name: "Nero", tags: ["action_rpg", "protag", "weapon", "classic", "modern"] },
      { id: "vg-solaire", name: "Solaire de Astora", aliases: ["Solaire"], tags: ["action_rpg", "protag", "weapon", "modern"] },
      { id: "vg-blaidd", name: "Blaidd", tags: ["action_rpg", "protag", "weapon", "modern"] },
      { id: "vg-hornet", name: "Hornet", tags: ["action_rpg", "protag", "weapon", "modern"] },
      { id: "vg-zeus", name: "Zeus", tags: ["action_rpg", "villain", "weapon", "classic"] },
      { id: "vg-sephiroth", name: "Sephiroth", tags: ["action_rpg", "villain", "weapon", "classic"] },
      { id: "vg-vergil", name: "Vergil", tags: ["action_rpg", "villain", "weapon", "classic", "modern"] },
      { id: "vg-kefka", name: "Kefka Palazzo", aliases: ["Kefka"], tags: ["action_rpg", "villain", "weapon", "classic"] },
      { id: "vg-mundus", name: "Mundus", tags: ["action_rpg", "villain", "weapon", "classic"] },
      { id: "vg-malenia", name: "Malenia", tags: ["action_rpg", "villain", "weapon", "modern"] },
      { id: "vg-radahn", name: "Radahn", tags: ["action_rpg", "villain", "weapon", "modern"] },
      { id: "vg-thor", name: "Thor", tags: ["action_rpg", "villain", "weapon", "modern"] },
      { id: "vg-eredin", name: "Eredin", tags: ["action_rpg", "villain", "weapon", "modern"] },
      // fighting
      { id: "vg-scorpion", name: "Scorpion", tags: ["fighting", "protag", "weapon", "classic", "modern"] },
      { id: "vg-subzero", name: "Sub-Zero", tags: ["fighting", "protag", "weapon", "classic", "modern"] },
      { id: "vg-liukang", name: "Liu Kang", tags: ["fighting", "protag", "classic", "modern"] },
      { id: "vg-ryu", name: "Ryu", tags: ["fighting", "protag", "classic", "modern"] },
      { id: "vg-chunli", name: "Chun-Li", tags: ["fighting", "protag", "classic", "modern"] },
      { id: "vg-jin", name: "Jin Kazama", aliases: ["Jin"], tags: ["fighting", "protag", "classic", "modern"] },
      { id: "vg-luke", name: "Luke", tags: ["fighting", "protag", "modern"] },
      { id: "vg-rashid", name: "Rashid", tags: ["fighting", "protag", "modern"] },
      { id: "vg-shaokahn", name: "Shao Kahn", tags: ["fighting", "villain", "weapon", "classic", "modern"] },
      { id: "vg-shangtsung", name: "Shang Tsung", tags: ["fighting", "villain", "weapon", "classic", "modern"] },
      { id: "vg-mbison", name: "M. Bison", aliases: ["Bison"], tags: ["fighting", "villain", "weapon", "classic"] },
      { id: "vg-akuma", name: "Akuma", tags: ["fighting", "villain", "weapon", "classic", "modern"] },
      { id: "vg-kazuya", name: "Kazuya Mishima", aliases: ["Kazuya"], tags: ["fighting", "villain", "classic", "modern"] },
      { id: "vg-heihachi", name: "Heihachi Mishima", aliases: ["Heihachi"], tags: ["fighting", "villain", "classic"] },
      { id: "vg-kronika", name: "Kronika", tags: ["fighting", "villain", "weapon", "modern"] },
      { id: "vg-jp", name: "JP", tags: ["fighting", "villain", "weapon", "modern"] },
      // shooter_moba
      { id: "vg-masterchief", name: "Master Chief", aliases: ["John-117"], tags: ["shooter_moba", "protag", "weapon", "classic", "modern"] },
      { id: "vg-cortana", name: "Cortana", tags: ["shooter_moba", "protag", "classic"] },
      { id: "vg-yasuo", name: "Yasuo", tags: ["shooter_moba", "protag", "weapon", "modern"] },
      { id: "vg-ahri", name: "Ahri", tags: ["shooter_moba", "protag", "weapon", "classic"] },
      { id: "vg-leesin", name: "Lee Sin", tags: ["shooter_moba", "protag", "classic"] },
      { id: "vg-jett", name: "Jett", tags: ["shooter_moba", "protag", "weapon", "modern"] },
      { id: "vg-tracer", name: "Tracer", tags: ["shooter_moba", "protag", "weapon", "modern"] },
      { id: "vg-wraith", name: "Wraith", tags: ["shooter_moba", "protag", "weapon", "modern"] },
      { id: "vg-truth", name: "Prophet of Truth", aliases: ["Truth"], tags: ["shooter_moba", "villain", "classic"] },
      { id: "vg-tartarus", name: "Tartarus", tags: ["shooter_moba", "villain", "weapon", "classic"] },
      { id: "vg-atriox", name: "Atriox", tags: ["shooter_moba", "villain", "weapon", "modern"] },
      { id: "vg-viego", name: "Viego", tags: ["shooter_moba", "villain", "weapon", "modern"] },
      { id: "vg-mordekaiser", name: "Mordekaiser", tags: ["shooter_moba", "villain", "weapon", "classic", "modern"] },
      { id: "vg-reaper", name: "Reaper", tags: ["shooter_moba", "villain", "weapon", "modern"] },
      { id: "vg-ramattra", name: "Ramattra", tags: ["shooter_moba", "villain", "weapon", "modern"] },
      { id: "vg-jhin", name: "Jhin", tags: ["shooter_moba", "villain", "weapon", "modern"] },
      { id: "vg-singed", name: "Singed", tags: ["shooter_moba", "villain", "weapon", "classic"] },
      // horror_narrative
      { id: "vg-leon", name: "Leon S. Kennedy", aliases: ["Leon", "Leon Kennedy"], tags: ["horror_narrative", "protag", "weapon", "classic", "modern"] },
      { id: "vg-jill", name: "Jill Valentine", aliases: ["Jill"], tags: ["horror_narrative", "protag", "weapon", "classic"] },
      { id: "vg-cj", name: "CJ", aliases: ["Carl Johnson"], tags: ["horror_narrative", "protag", "weapon", "classic"] },
      { id: "vg-tommy", name: "Tommy Vercetti", aliases: ["Tommy"], tags: ["horror_narrative", "protag", "weapon", "classic"] },
      { id: "vg-snake", name: "Solid Snake", aliases: ["Snake"], tags: ["horror_narrative", "protag", "weapon", "classic"] },
      { id: "vg-joel", name: "Joel Miller", aliases: ["Joel"], tags: ["horror_narrative", "protag", "weapon", "modern"] },
      { id: "vg-ellie", name: "Ellie Williams", aliases: ["Ellie"], tags: ["horror_narrative", "protag", "weapon", "modern"] },
      { id: "vg-arthur", name: "Arthur Morgan", aliases: ["Arthur"], tags: ["horror_narrative", "protag", "weapon", "modern"] },
      { id: "vg-wesker", name: "Albert Wesker", aliases: ["Wesker"], tags: ["horror_narrative", "villain", "weapon", "classic"] },
      { id: "vg-nemesis", name: "Nemesis", tags: ["horror_narrative", "villain", "weapon", "classic"] },
      { id: "vg-pyramidhead", name: "Pyramid Head", tags: ["horror_narrative", "villain", "weapon", "classic"] },
      { id: "vg-tenpenny", name: "Officer Tenpenny", aliases: ["Tenpenny"], tags: ["horror_narrative", "villain", "weapon", "classic"] },
      { id: "vg-dimitrescu", name: "Lady Dimitrescu", aliases: ["Dimitrescu"], tags: ["horror_narrative", "villain", "weapon", "modern"] },
      { id: "vg-micah", name: "Micah Bell", aliases: ["Micah"], tags: ["horror_narrative", "villain", "weapon", "modern"] },
      { id: "vg-abby", name: "Abby Anderson", aliases: ["Abby"], tags: ["horror_narrative", "villain", "weapon", "modern"] },
      { id: "vg-smasher", name: "Adam Smasher", tags: ["horror_narrative", "villain", "weapon", "modern"] },
      // Genshin Impact, Persona, Undertale, Assassin's Creed, Cyberpunk, Silent Hill, Hollow Knight
      { id: "vg-aether", name: "Aether", tags: ["action_rpg", "protag", "weapon", "modern"] },
      { id: "vg-zhongli", name: "Zhongli", tags: ["action_rpg", "protag", "weapon", "modern"] },
      { id: "vg-raidenshogun", name: "Raiden Shogun", tags: ["action_rpg", "protag", "villain", "weapon", "modern"] },
      { id: "vg-arlecchino", name: "Arlecchino", tags: ["action_rpg", "villain", "weapon", "modern"] },
      { id: "vg-scaramouche", name: "Scaramouche", aliases: ["Wanderer"], tags: ["action_rpg", "villain", "weapon", "modern"] },
      { id: "vg-joker", name: "Joker (Ren Amamiya)", aliases: ["Joker", "Ren Amamiya"], tags: ["action_rpg", "protag", "weapon", "modern"] },
      { id: "vg-yu", name: "Yu Narukami", tags: ["action_rpg", "protag", "weapon", "classic"] },
      { id: "vg-adachi", name: "Tohru Adachi", aliases: ["Adachi"], tags: ["action_rpg", "villain", "weapon", "classic"] },
      { id: "vg-akechi", name: "Goro Akechi", aliases: ["Akechi"], tags: ["action_rpg", "villain", "weapon", "modern"] },
      { id: "vg-sans", name: "Sans", tags: ["action_rpg", "protag", "weapon", "modern"] },
      { id: "vg-frisk", name: "Frisk", tags: ["action_rpg", "protag", "weapon", "modern"] },
      { id: "vg-flowey", name: "Flowey", aliases: ["Asriel"], tags: ["action_rpg", "villain", "weapon", "modern"] },
      { id: "vg-knight", name: "The Knight", tags: ["action_rpg", "protag", "weapon", "modern"] },
      { id: "vg-radiance", name: "Radiance", tags: ["action_rpg", "villain", "weapon", "modern"] },
      { id: "vg-ezio", name: "Ezio Auditore", aliases: ["Ezio"], tags: ["horror_narrative", "protag", "weapon", "classic"] },
      { id: "vg-altair", name: "Altaïr Ibn-La'Ahad", aliases: ["Altair"], tags: ["horror_narrative", "protag", "weapon", "classic"] },
      { id: "vg-kassandra", name: "Kassandra", tags: ["horror_narrative", "protag", "weapon", "modern"] },
      { id: "vg-cesare", name: "Cesare Borgia", aliases: ["Cesare"], tags: ["horror_narrative", "villain", "weapon", "classic"] },
      { id: "vg-almualim", name: "Al Mualim", tags: ["horror_narrative", "villain", "weapon", "classic"] },
      { id: "vg-v", name: "V", tags: ["horror_narrative", "protag", "weapon", "modern"] },
      { id: "vg-johnnysilverhand", name: "Johnny Silverhand", tags: ["horror_narrative", "protag", "weapon", "modern"] },
      { id: "vg-james", name: "James Sunderland", tags: ["horror_narrative", "protag", "weapon", "classic"] },
      { id: "vg-heather", name: "Heather Mason", tags: ["horror_narrative", "protag", "weapon", "classic"] },
      { id: "vg-claudia", name: "Claudia Wolf", tags: ["horror_narrative", "villain", "classic"] },
      { id: "vg-walter", name: "Walter Sullivan", tags: ["horror_narrative", "villain", "weapon", "classic"] },
      { id: "vg-reyna", name: "Reyna", tags: ["shooter_moba", "protag", "weapon", "modern"] },
      { id: "vg-omen", name: "Omen", tags: ["shooter_moba", "protag", "weapon", "modern"] },
      { id: "vg-dva", name: "D.Va", aliases: ["DVa"], tags: ["shooter_moba", "protag", "weapon", "modern"] },
      { id: "vg-doomfist", name: "Doomfist", tags: ["shooter_moba", "villain", "modern"] },
      { id: "vg-revenant", name: "Revenant", tags: ["shooter_moba", "villain", "weapon", "modern"] },
      { id: "vg-octane", name: "Octane", tags: ["shooter_moba", "protag", "weapon", "modern"] },
      { id: "vg-shadow", name: "Shadow", tags: ["nintendo", "protag", "classic", "modern"] },
      { id: "vg-tails", name: "Tails", tags: ["nintendo", "protag", "classic"] },
      { id: "vg-metalsonic", name: "Metal Sonic", tags: ["nintendo", "villain", "classic"] },
    ],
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
      { id: "sh-ironman", name: "Iron Man", aliases: ["Tony Stark"], tags: ["marvel", "team", "flies", "tech", "cape", "dark_hair"] },
      { id: "sh-thor", name: "Thor", tags: ["marvel", "team", "flies", "cape"] },
      { id: "sh-cap", name: "Capitán América", aliases: ["Steve Rogers"], tags: ["marvel", "team"] },
      { id: "sh-hulk", name: "Hulk", aliases: ["Bruce Banner"], tags: ["marvel", "team", "dark_hair"] },
      { id: "sh-spiderman", name: "Spider-Man", aliases: ["Peter Parker", "Spiderman"], tags: ["marvel", "team", "dark_hair"] },
      { id: "sh-blackwidow", name: "Black Widow", aliases: ["Natasha Romanoff", "Viuda Negra"], tags: ["marvel", "team", "tech"] },
      { id: "sh-hawkeye", name: "Hawkeye", aliases: ["Ojo de Halcón", "Clint Barton"], tags: ["marvel", "team", "tech"] },
      { id: "sh-strange", name: "Doctor Strange", aliases: ["Dr Strange"], tags: ["marvel", "team", "flies", "cape", "dark_hair"] },
      { id: "sh-vision", name: "Visión", aliases: ["Vision"], tags: ["marvel", "team", "flies", "cape"] },
      { id: "sh-scarlet", name: "Bruja Escarlata", aliases: ["Wanda Maximoff", "Scarlet Witch"], tags: ["marvel", "team", "villain", "flies"] },
      { id: "sh-falcon", name: "Falcon", aliases: ["Sam Wilson"], tags: ["marvel", "team", "flies", "tech", "cape"] },
      { id: "sh-warmachine", name: "War Machine", aliases: ["Máquina de Guerra"], tags: ["marvel", "team", "flies", "tech", "cape"] },
      { id: "sh-blackpanther", name: "Black Panther", aliases: ["T'Challa", "Pantera Negra"], tags: ["marvel", "team", "cape", "dark_hair"] },
      { id: "sh-capmarvel", name: "Capitana Marvel", aliases: ["Carol Danvers", "Captain Marvel"], tags: ["marvel", "team", "flies"] },
      { id: "sh-antman", name: "Ant-Man", aliases: ["Scott Lang"], tags: ["marvel", "team", "tech", "cape", "dark_hair"] },
      { id: "sh-wolverine", name: "Wolverine", aliases: ["Logan"], tags: ["marvel", "team", "dark_hair"] },
      { id: "sh-deadpool", name: "Deadpool", aliases: ["Wade Wilson"], tags: ["marvel", "villain", "tech"] },
      { id: "sh-thanos", name: "Thanos", tags: ["marvel", "villain", "cape"] },
      { id: "sh-ultron", name: "Ultrón", aliases: ["Ultron"], tags: ["marvel", "villain", "flies", "cape"] },
      { id: "sh-loki", name: "Loki", tags: ["marvel", "villain", "cape", "dark_hair"] },
      { id: "sh-venom", name: "Venom", aliases: ["Eddie Brock"], tags: ["marvel", "villain"] },
      { id: "sh-greengoblin", name: "Duende Verde", aliases: ["Green Goblin"], tags: ["marvel", "villain", "flies", "tech", "cape"] },
      { id: "sh-vulture", name: "Buitre", aliases: ["Vulture"], tags: ["marvel", "villain", "flies", "tech", "cape"] },
      { id: "sh-zemo", name: "Barón Zemo", aliases: ["Zemo"], tags: ["marvel", "villain", "tech", "dark_hair"] },
      { id: "sh-magneto", name: "Magneto", tags: ["marvel", "villain", "flies", "cape"] },
      { id: "sh-doom", name: "Doctor Doom", aliases: ["Victor Von Doom"], tags: ["marvel", "villain", "flies", "cape"] },
      { id: "sh-batman", name: "Batman", aliases: ["Bruce Wayne"], tags: ["dc", "team", "tech", "cape", "dark_hair"] },
      { id: "sh-superman", name: "Superman", aliases: ["Clark Kent"], tags: ["dc", "team", "flies", "cape", "dark_hair"] },
      { id: "sh-wonderwoman", name: "Wonder Woman", aliases: ["Mujer Maravilla", "Diana Prince"], tags: ["dc", "team", "flies", "cape", "dark_hair"] },
      { id: "sh-flash", name: "Flash", aliases: ["Barry Allen"], tags: ["dc", "team"] },
      { id: "sh-aquaman", name: "Aquaman", tags: ["dc", "team", "cape"] },
      { id: "sh-cyborg", name: "Cyborg", tags: ["dc", "team", "flies", "tech", "cape"] },
      { id: "sh-greenlantern", name: "Linterna Verde", aliases: ["Green Lantern", "Hal Jordan"], tags: ["dc", "team", "flies", "dark_hair"] },
      { id: "sh-shazam", name: "Shazam", tags: ["dc", "team", "flies", "cape", "dark_hair"] },
      { id: "sh-martian", name: "Detective Marciano", aliases: ["Martian Manhunter"], tags: ["dc", "team", "flies", "cape"] },
      { id: "sh-greenarrow", name: "Flecha Verde", aliases: ["Green Arrow", "Oliver Queen"], tags: ["dc", "team", "tech"] },
      { id: "sh-nightwing", name: "Nightwing", aliases: ["Dick Grayson"], tags: ["dc", "team", "tech", "dark_hair"] },
      { id: "sh-joker", name: "Joker", aliases: ["El Guasón"], tags: ["dc", "villain", "tech"] },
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
  rawAnswer: string
): GridEntity | null {
  const norm = normalizeGridText(rawAnswer);
  if (!norm) return null;

  for (const entity of universe.entities) {
    if (normalizeGridText(entity.name) === norm) return entity;
    if (entity.aliases) {
      for (const alias of entity.aliases) {
        if (normalizeGridText(alias) === norm) return entity;
      }
    }
  }
  return null;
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
