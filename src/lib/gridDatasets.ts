import {
  GridBoardData,
  GridEntity,
  GridTagDef,
  GridUniverseConfig,
  GridUniverseId,
} from "./gridTypes";

export const GRID_UNIVERSES: GridUniverseConfig[] = [
  {
    id: "pokemon",
    label: "Pokémon",
    description: "Tipos elementales, generaciones (Kanto–Sinnoh), iniciales y legendarios.",
    tags: [
      { id: "fire", label: "Tipo Fuego" },
      { id: "water", label: "Tipo Agua" },
      { id: "grass", label: "Tipo Planta" },
      { id: "electric", label: "Tipo Eléctrico" },
      { id: "psychic", label: "Tipo Psíquico" },
      { id: "flying", label: "Tipo Volador" },
      { id: "gen1", label: "1ª Gen (Kanto)" },
      { id: "gen2", label: "2ª Gen (Johto)" },
      { id: "gen3", label: "3ª Gen (Hoenn)" },
      { id: "gen4", label: "4ª Gen (Sinnoh)" },
      { id: "starter", label: "Inicial / Evolución" },
      { id: "legendary", label: "Legendario / Singular" },
    ],
    entities: [
      { id: "pk-charizard", name: "Charizard", tags: ["fire", "flying", "gen1", "starter"] },
      { id: "pk-charmander", name: "Charmander", tags: ["fire", "gen1", "starter"] },
      { id: "pk-arcanine", name: "Arcanine", tags: ["fire", "gen1"] },
      { id: "pk-ninetales", name: "Ninetales", tags: ["fire", "gen1"] },
      { id: "pk-moltres", name: "Moltres", tags: ["fire", "flying", "gen1", "legendary"] },
      { id: "pk-flareon", name: "Flareon", tags: ["fire", "gen1"] },
      { id: "pk-blastoise", name: "Blastoise", tags: ["water", "gen1", "starter"] },
      { id: "pk-squirtle", name: "Squirtle", tags: ["water", "gen1", "starter"] },
      { id: "pk-gyarados", name: "Gyarados", tags: ["water", "flying", "gen1"] },
      { id: "pk-lapras", name: "Lapras", tags: ["water", "gen1"] },
      { id: "pk-vaporeon", name: "Vaporeon", tags: ["water", "gen1"] },
      { id: "pk-venusaur", name: "Venusaur", tags: ["grass", "gen1", "starter"] },
      { id: "pk-bulbasaur", name: "Bulbasaur", tags: ["grass", "gen1", "starter"] },
      { id: "pk-pikachu", name: "Pikachu", tags: ["electric", "gen1", "starter"] },
      { id: "pk-raichu", name: "Raichu", tags: ["electric", "gen1"] },
      { id: "pk-zapdos", name: "Zapdos", tags: ["electric", "flying", "gen1", "legendary"] },
      { id: "pk-jolteon", name: "Jolteon", tags: ["electric", "gen1"] },
      { id: "pk-mewtwo", name: "Mewtwo", tags: ["psychic", "gen1", "legendary"] },
      { id: "pk-mew", name: "Mew", tags: ["psychic", "gen1", "legendary"] },
      { id: "pk-alakazam", name: "Alakazam", tags: ["psychic", "gen1"] },
      { id: "pk-articuno", name: "Articuno", tags: ["flying", "gen1", "legendary"] },
      { id: "pk-dragonite", name: "Dragonite", tags: ["flying", "gen1"] },
      { id: "pk-typhlosion", name: "Typhlosion", tags: ["fire", "gen2", "starter"] },
      { id: "pk-cyndaquil", name: "Cyndaquil", tags: ["fire", "gen2", "starter"] },
      { id: "pk-hooh", name: "Ho-Oh", aliases: ["Ho Oh"], tags: ["fire", "flying", "gen2", "legendary"] },
      { id: "pk-entei", name: "Entei", tags: ["fire", "gen2", "legendary"] },
      { id: "pk-feraligatr", name: "Feraligatr", tags: ["water", "gen2", "starter"] },
      { id: "pk-suicune", name: "Suicune", tags: ["water", "gen2", "legendary"] },
      { id: "pk-lugia", name: "Lugia", tags: ["psychic", "flying", "gen2", "legendary"] },
      { id: "pk-meganium", name: "Meganium", tags: ["grass", "gen2", "starter"] },
      { id: "pk-celebi", name: "Celebi", tags: ["grass", "psychic", "gen2", "legendary"] },
      { id: "pk-ampharos", name: "Ampharos", tags: ["electric", "gen2"] },
      { id: "pk-raikou", name: "Raikou", tags: ["electric", "gen2", "legendary"] },
      { id: "pk-espeon", name: "Espeon", tags: ["psychic", "gen2"] },
      { id: "pk-blaziken", name: "Blaziken", tags: ["fire", "gen3", "starter"] },
      { id: "pk-torchic", name: "Torchic", tags: ["fire", "gen3", "starter"] },
      { id: "pk-swampert", name: "Swampert", tags: ["water", "gen3", "starter"] },
      { id: "pk-kyogre", name: "Kyogre", tags: ["water", "gen3", "legendary"] },
      { id: "pk-sceptile", name: "Sceptile", tags: ["grass", "gen3", "starter"] },
      { id: "pk-rayquaza", name: "Rayquaza", tags: ["flying", "gen3", "legendary"] },
      { id: "pk-gardevoir", name: "Gardevoir", tags: ["psychic", "gen3"] },
      { id: "pk-jirachi", name: "Jirachi", tags: ["psychic", "gen3", "legendary"] },
      { id: "pk-deoxys", name: "Deoxys", tags: ["psychic", "gen3", "legendary"] },
      { id: "pk-latios", name: "Latios", tags: ["psychic", "gen3", "legendary"] },
      { id: "pk-manectric", name: "Manectric", tags: ["electric", "gen3"] },
      { id: "pk-infernape", name: "Infernape", tags: ["fire", "gen4", "starter"] },
      { id: "pk-heatran", name: "Heatran", tags: ["fire", "gen4", "legendary"] },
      { id: "pk-empoleon", name: "Empoleon", tags: ["water", "gen4", "starter"] },
      { id: "pk-palkia", name: "Palkia", tags: ["water", "gen4", "legendary"] },
      { id: "pk-torterra", name: "Torterra", tags: ["grass", "gen4", "starter"] },
      { id: "pk-shaymin", name: "Shaymin", tags: ["grass", "flying", "gen4", "legendary"] },
      { id: "pk-luxray", name: "Luxray", tags: ["electric", "gen4"] },
      { id: "pk-rotom", name: "Rotom", tags: ["electric", "gen4"] },
      { id: "pk-gallade", name: "Gallade", tags: ["psychic", "gen4"] },
      { id: "pk-cresselia", name: "Cresselia", tags: ["psychic", "gen4", "legendary"] },
      { id: "pk-togekiss", name: "Togekiss", tags: ["flying", "gen4"] },
    ],
  },
  {
    id: "anime",
    label: "Anime Shōnen",
    description: "Naruto, Dragon Ball, One Piece, Jujutsu Kaisen, Demon Slayer y rasgos.",
    tags: [
      { id: "naruto", label: "Naruto" },
      { id: "db", label: "Dragon Ball" },
      { id: "onepiece", label: "One Piece" },
      { id: "jjk", label: "Jujutsu Kaisen" },
      { id: "kny", label: "Demon Slayer" },
      { id: "protag", label: "Protagonista / Aliado" },
      { id: "villain", label: "Villano / Antagonista" },
      { id: "sword", label: "Usa Espada / Arma" },
      { id: "dark_hair", label: "Pelo Oscuro" },
      { id: "light_hair", label: "Pelo Claro / Rubio / Blanco" },
      { id: "fire_energy", label: "Poder de Fuego / Rayo" },
    ],
    entities: [
      { id: "an-naruto", name: "Naruto Uzumaki", aliases: ["Naruto"], tags: ["naruto", "protag", "light_hair"] },
      { id: "an-sasuke", name: "Sasuke Uchiha", aliases: ["Sasuke"], tags: ["naruto", "protag", "sword", "dark_hair", "fire_energy"] },
      { id: "an-kakashi", name: "Kakashi Hatake", aliases: ["Kakashi"], tags: ["naruto", "protag", "light_hair", "fire_energy"] },
      { id: "an-itachi", name: "Itachi Uchiha", aliases: ["Itachi"], tags: ["naruto", "villain", "dark_hair", "fire_energy"] },
      { id: "an-madara", name: "Madara Uchiha", aliases: ["Madara"], tags: ["naruto", "villain", "sword", "dark_hair", "fire_energy"] },
      { id: "an-minato", name: "Minato Namikaze", aliases: ["Minato"], tags: ["naruto", "protag", "light_hair", "sword"] },
      { id: "an-obito", name: "Obito Uchiha", aliases: ["Obito", "Tobi"], tags: ["naruto", "villain", "dark_hair", "fire_energy"] },
      { id: "an-goku", name: "Son Goku", aliases: ["Goku"], tags: ["db", "protag", "dark_hair", "light_hair", "fire_energy"] },
      { id: "an-vegeta", name: "Vegeta", tags: ["db", "protag", "villain", "dark_hair", "fire_energy"] },
      { id: "an-trunks", name: "Trunks", aliases: ["Trunks del Futuro"], tags: ["db", "protag", "sword", "light_hair"] },
      { id: "an-freezer", name: "Freezer", aliases: ["Frieza"], tags: ["db", "villain", "light_hair", "fire_energy"] },
      { id: "an-broly", name: "Broly", tags: ["db", "villain", "dark_hair", "fire_energy"] },
      { id: "an-gohan", name: "Gohan", tags: ["db", "protag", "dark_hair"] },
      { id: "an-gokublack", name: "Goku Black", aliases: ["Zamasu"], tags: ["db", "villain", "sword", "dark_hair"] },
      { id: "an-luffy", name: "Monkey D. Luffy", aliases: ["Luffy"], tags: ["onepiece", "protag", "dark_hair", "fire_energy"] },
      { id: "an-zoro", name: "Roronoa Zoro", aliases: ["Zoro"], tags: ["onepiece", "protag", "sword"] },
      { id: "an-sanji", name: "Sanji", tags: ["onepiece", "protag", "light_hair", "fire_energy"] },
      { id: "an-shanks", name: "Shanks", tags: ["onepiece", "protag", "sword"] },
      { id: "an-ace", name: "Portgas D. Ace", aliases: ["Ace"], tags: ["onepiece", "protag", "dark_hair", "fire_energy"] },
      { id: "an-doflamingo", name: "Doflamingo", aliases: ["Donquixote Doflamingo"], tags: ["onepiece", "villain", "light_hair"] },
      { id: "an-kaido", name: "Kaido", tags: ["onepiece", "villain", "sword", "dark_hair", "fire_energy"] },
      { id: "an-mihawk", name: "Dracule Mihawk", aliases: ["Mihawk"], tags: ["onepiece", "villain", "sword", "dark_hair"] },
      { id: "an-itadori", name: "Yuji Itadori", aliases: ["Itadori", "Yuji"], tags: ["jjk", "protag"] },
      { id: "an-gojo", name: "Satoru Gojo", aliases: ["Gojo"], tags: ["jjk", "protag", "light_hair"] },
      { id: "an-megumi", name: "Megumi Fushiguro", aliases: ["Megumi"], tags: ["jjk", "protag", "dark_hair"] },
      { id: "an-yuta", name: "Yuta Okkotsu", aliases: ["Yuta"], tags: ["jjk", "protag", "sword", "dark_hair"] },
      { id: "an-sukuna", name: "Ryomen Sukuna", aliases: ["Sukuna"], tags: ["jjk", "villain", "fire_energy"] },
      { id: "an-geto", name: "Suguru Geto", aliases: ["Geto"], tags: ["jjk", "villain", "dark_hair"] },
      { id: "an-toji", name: "Toji Fushiguro", aliases: ["Toji"], tags: ["jjk", "villain", "sword", "dark_hair"] },
      { id: "an-nanami", name: "Kento Nanami", aliases: ["Nanami"], tags: ["jjk", "protag", "sword", "light_hair"] },
      { id: "an-tanjiro", name: "Tanjiro Kamado", aliases: ["Tanjiro"], tags: ["kny", "protag", "sword", "dark_hair", "fire_energy"] },
      { id: "an-zenitsu", name: "Zenitsu Agatsuma", aliases: ["Zenitsu"], tags: ["kny", "protag", "sword", "light_hair", "fire_energy"] },
      { id: "an-rengoku", name: "Kyojuro Rengoku", aliases: ["Rengoku"], tags: ["kny", "protag", "sword", "light_hair", "fire_energy"] },
      { id: "an-giyu", name: "Giyu Tomioka", aliases: ["Giyu", "Tomioka"], tags: ["kny", "protag", "sword", "dark_hair"] },
      { id: "an-tengen", name: "Tengen Uzui", aliases: ["Tengen", "Uzui"], tags: ["kny", "protag", "sword", "light_hair"] },
      { id: "an-muzan", name: "Muzan Kibutsuji", aliases: ["Muzan"], tags: ["kny", "villain", "dark_hair"] },
      { id: "an-kokushibo", name: "Kokushibo", tags: ["kny", "villain", "sword", "dark_hair"] },
      { id: "an-kaigaku", name: "Kaigaku", tags: ["kny", "villain", "sword", "dark_hair", "fire_energy"] },
    ],
  },
  {
    id: "futbol",
    label: "Fútbol Mundial",
    description: "Clubes gigantes, selecciones, posiciones y campeones del mundo.",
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
      { id: "fb-ronaldo", name: "Ronaldo Nazário", aliases: ["Ronaldo", "Fenomeno"], tags: ["realmadrid", "barca", "bra", "fwd", "wc_winner"] },
      { id: "fb-ronaldinho", name: "Ronaldinho", tags: ["barca", "bra", "fwd", "mid", "wc_winner"] },
      { id: "fb-neymar", name: "Neymar Jr", aliases: ["Neymar"], tags: ["barca", "bra", "fwd"] },
      { id: "fb-vinicius", name: "Vinícius Jr", aliases: ["Vinicius"], tags: ["realmadrid", "bra", "fwd"] },
      { id: "fb-rodrygo", name: "Rodrygo", tags: ["realmadrid", "bra", "fwd"] },
      { id: "fb-roberto-carlos", name: "Roberto Carlos", tags: ["realmadrid", "bra", "def_gk", "wc_winner"] },
      { id: "fb-kaka", name: "Kaká", aliases: ["Kaka"], tags: ["realmadrid", "bra", "mid", "wc_winner"] },
      { id: "fb-casemiro", name: "Casemiro", tags: ["realmadrid", "premier", "bra", "mid"] },
      { id: "fb-alisson", name: "Alisson Becker", aliases: ["Alisson"], tags: ["premier", "bra", "def_gk"] },
      { id: "fb-gabriel-jesus", name: "Gabriel Jesus", tags: ["premier", "bra", "fwd"] },
      { id: "fb-james", name: "James Rodríguez", aliases: ["James"], tags: ["realmadrid", "premier", "col", "mid"] },
      { id: "fb-luisdiaz", name: "Luis Díaz", aliases: ["Luis Diaz", "Lucho Diaz"], tags: ["premier", "col", "fwd"] },
      { id: "fb-falcao", name: "Radamel Falcao", aliases: ["Falcao"], tags: ["premier", "col", "fwd"] },
      { id: "fb-mina", name: "Yerry Mina", tags: ["barca", "premier", "col", "def_gk"] },
      { id: "fb-ospina", name: "David Ospina", aliases: ["Ospina"], tags: ["premier", "col", "def_gk"] },
      { id: "fb-cuadrado", name: "Juan Guillermo Cuadrado", aliases: ["Cuadrado"], tags: ["premier", "col", "mid", "def_gk"] },
      { id: "fb-davinson", name: "Davinson Sánchez", aliases: ["Davinson Sanchez"], tags: ["premier", "col", "def_gk"] },
      { id: "fb-cr7", name: "Cristiano Ronaldo", aliases: ["CR7", "Cristiano"], tags: ["realmadrid", "premier", "eur", "fwd"] },
      { id: "fb-zidane", name: "Zinedine Zidane", aliases: ["Zidane"], tags: ["realmadrid", "eur", "mid", "wc_winner"] },
      { id: "fb-ramos", name: "Sergio Ramos", aliases: ["Ramos"], tags: ["realmadrid", "eur", "def_gk", "wc_winner"] },
      { id: "fb-casillas", name: "Iker Casillas", aliases: ["Casillas"], tags: ["realmadrid", "eur", "def_gk", "wc_winner"] },
      { id: "fb-kroos", name: "Toni Kroos", aliases: ["Kroos"], tags: ["realmadrid", "eur", "mid", "wc_winner"] },
      { id: "fb-modric", name: "Luka Modrić", aliases: ["Modric"], tags: ["realmadrid", "premier", "eur", "mid"] },
      { id: "fb-mbappe", name: "Kylian Mbappé", aliases: ["Mbappe"], tags: ["realmadrid", "eur", "fwd", "wc_winner"] },
      { id: "fb-henry", name: "Thierry Henry", aliases: ["Henry"], tags: ["barca", "premier", "eur", "fwd", "wc_winner"] },
      { id: "fb-pique", name: "Gerard Piqué", aliases: ["Pique"], tags: ["barca", "premier", "eur", "def_gk", "wc_winner"] },
      { id: "fb-fabregas", name: "Cesc Fàbregas", aliases: ["Fabregas"], tags: ["barca", "premier", "eur", "mid", "wc_winner"] },
      { id: "fb-iniesta", name: "Andrés Iniesta", aliases: ["Iniesta"], tags: ["barca", "eur", "mid", "wc_winner"] },
      { id: "fb-xavi", name: "Xavi Hernández", aliases: ["Xavi"], tags: ["barca", "eur", "mid", "wc_winner"] },
      { id: "fb-puyol", name: "Carles Puyol", aliases: ["Puyol"], tags: ["barca", "eur", "def_gk", "wc_winner"] },
      { id: "fb-alonso", name: "Xabi Alonso", tags: ["realmadrid", "premier", "eur", "mid", "wc_winner"] },
      { id: "fb-ozil", name: "Mesut Özil", aliases: ["Ozil"], tags: ["realmadrid", "premier", "eur", "mid", "wc_winner"] },
    ],
  },
  {
    id: "superheroes",
    label: "Superhéroes y Villanos",
    description: "Marvel, DC Comics, Vengadores, Liga de la Justicia, vuelo y poderes.",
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
      { id: "sh-spiderman", name: "Spider-Man", aliases: ["Peter Parker", "Spiderman"], tags: ["marvel", "team", "dark_hair"] },
      { id: "sh-blackwidow", name: "Black Widow", aliases: ["Natasha Romanoff", "Viuda Negra"], tags: ["marvel", "team", "tech"] },
      { id: "sh-hawkeye", name: "Hawkeye", aliases: ["Ojo de Halcón", "Clint Barton"], tags: ["marvel", "team", "tech"] },
      { id: "sh-strange", name: "Doctor Strange", aliases: ["Dr Strange"], tags: ["marvel", "team", "flies", "cape", "dark_hair"] },
      { id: "sh-vision", name: "Visión", aliases: ["Vision"], tags: ["marvel", "team", "flies", "cape"] },
      { id: "sh-scarlet", name: "Bruja Escarlata", aliases: ["Wanda Maximoff", "Scarlet Witch"], tags: ["marvel", "team", "villain", "flies"] },
      { id: "sh-falcon", name: "Falcon", aliases: ["Sam Wilson"], tags: ["marvel", "team", "flies", "tech", "cape"] },
      { id: "sh-warmachine", name: "War Machine", aliases: ["Máquina de Guerra"], tags: ["marvel", "team", "flies", "tech", "cape"] },
      { id: "sh-thanos", name: "Thanos", tags: ["marvel", "villain", "cape"] },
      { id: "sh-ultron", name: "Ultrón", aliases: ["Ultron"], tags: ["marvel", "villain", "flies", "cape"] },
      { id: "sh-loki", name: "Loki", tags: ["marvel", "villain", "cape", "dark_hair"] },
      { id: "sh-greengoblin", name: "Duende Verde", aliases: ["Green Goblin"], tags: ["marvel", "villain", "flies", "tech", "cape"] },
      { id: "sh-vulture", name: "Buitre", aliases: ["Vulture"], tags: ["marvel", "villain", "flies", "tech", "cape"] },
      { id: "sh-zemo", name: "Barón Zemo", aliases: ["Zemo"], tags: ["marvel", "villain", "tech", "dark_hair"] },
      { id: "sh-magneto", name: "Magneto", tags: ["marvel", "villain", "flies", "cape"] },
      { id: "sh-batman", name: "Batman", aliases: ["Bruce Wayne"], tags: ["dc", "team", "tech", "cape", "dark_hair"] },
      { id: "sh-superman", name: "Superman", aliases: ["Clark Kent"], tags: ["dc", "team", "flies", "cape", "dark_hair"] },
      { id: "sh-wonderwoman", name: "Wonder Woman", aliases: ["Mujer Maravilla", "Diana Prince"], tags: ["dc", "team", "flies", "cape", "dark_hair"] },
      { id: "sh-flash", name: "Flash", aliases: ["Barry Allen"], tags: ["dc", "team"] },
      { id: "sh-aquaman", name: "Aquaman", tags: ["dc", "team", "cape"] },
      { id: "sh-cyborg", name: "Cyborg", tags: ["dc", "team", "flies", "tech", "cape"] },
      { id: "sh-greenlantern", name: "Linterna Verde", aliases: ["Green Lantern", "Hal Jordan"], tags: ["dc", "team", "flies", "dark_hair"] },
      { id: "sh-shazam", name: "Shazam", tags: ["dc", "team", "flies", "cape", "dark_hair"] },
      { id: "sh-joker", name: "Joker", aliases: ["El Guasón"], tags: ["dc", "villain", "tech"] },
      { id: "sh-lex", name: "Lex Luthor", tags: ["dc", "villain", "tech", "cape"] },
      { id: "sh-darkseid", name: "Darkseid", tags: ["dc", "villain", "flies", "cape"] },
      { id: "sh-zod", name: "General Zod", aliases: ["Zod"], tags: ["dc", "villain", "flies", "cape", "dark_hair"] },
      { id: "sh-blackadam", name: "Black Adam", tags: ["dc", "villain", "flies", "cape", "dark_hair"] },
      { id: "sh-deathstroke", name: "Deathstroke", aliases: ["Slade Wilson"], tags: ["dc", "villain", "tech", "cape"] },
      { id: "sh-sinestro", name: "Sinestro", tags: ["dc", "villain", "flies", "dark_hair"] },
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

export function generateValidGridBoard(
  universeId: GridUniverseId
): GridBoardData {
  const universe = getGridUniverse(universeId);

  for (let attempt = 0; attempt < 350; attempt++) {
    const shuffled = shuffleTags(universe.tags);
    const rows = shuffled.slice(0, 3);
    const cols = shuffled.slice(3, 6);

    const cellOptions: GridEntity[][] = [];
    let allNonEmpty = true;

    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const valid = getValidEntitiesForCell(universe, rows[r].id, cols[c].id);
        if (valid.length === 0) {
          allNonEmpty = false;
          break;
        }
        cellOptions.push(valid);
      }
      if (!allNonEmpty) break;
    }

    if (allNonEmpty && hasDistinctNineCover(cellOptions)) {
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
  }

  // Fallback deterministic search if random sampling missed
  const all = universe.tags;
  for (let r1 = 0; r1 < all.length; r1++) {
    for (let r2 = r1 + 1; r2 < all.length; r2++) {
      for (let r3 = r2 + 1; r3 < all.length; r3++) {
        const rows = [all[r1], all[r2], all[r3]];
        const rem = all.filter((_, idx) => idx !== r1 && idx !== r2 && idx !== r3);
        for (let c1 = 0; c1 < rem.length; c1++) {
          for (let c2 = c1 + 1; c2 < rem.length; c2++) {
            for (let c3 = c2 + 1; c3 < rem.length; c3++) {
              const cols = [rem[c1], rem[c2], rem[c3]];
              const cellOptions: GridEntity[][] = [];
              let ok = true;
              for (let r = 0; r < 3; r++) {
                for (let c = 0; c < 3; c++) {
                  const valid = getValidEntitiesForCell(universe, rows[r].id, cols[c].id);
                  if (valid.length === 0) {
                    ok = false;
                    break;
                  }
                  cellOptions.push(valid);
                }
                if (!ok) break;
              }
              if (ok && hasDistinctNineCover(cellOptions)) {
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
  winnerMark: "X" | "O" | "DRAW" | null;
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
