/**
 * Central Latin American Spanish (Español Latino) localization dictionary and helpers
 * for character names, superhero codenames, anime/game characters, and TV/movie titles.
 *
 * Ensures players in Latin America always recognize characters whether they know the
 * Latino dub name, translated Spanish title, or original English/Japanese name.
 */

function normLookup(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Strips trailing Roman numeral comic variants from Akabab Superhero API
 * (e.g. "Flash II" -> "Flash", "Batgirl IV" -> "Batgirl", "Blue Beetle III" -> "Blue Beetle"),
 * preserving names where a number/numeral is genuinely part of the identity (e.g. "X-23", "T-800").
 */
export function stripSuperheroVariantNumeral(rawName: string): string {
  return rawName.replace(/\s+(II|III|IV|V|VI|VII)$/i, "").trim();
}

function appendLatamParen(original: string, latam: string): string {
  const cleanOrig = original.trim();
  const cleanLatam = latam.trim();
  if (!cleanLatam) return cleanOrig;
  if (normLookup(cleanOrig) === normLookup(cleanLatam)) return cleanOrig;
  if (cleanOrig.includes("(")) return cleanOrig;
  return `${cleanOrig} (${cleanLatam})`;
}

// ============================================================================
// 1. SUPERHEROES & COMICS (Marvel, DC, Dark Horse, Image, Pop Icons — 563 API entries)
// ============================================================================

const SUPERHERO_LATAM_MAP: Record<string, string> = {
  "a-bomb": "Bomba-A",
  "abomination": "Abominación",
  "absorbing man": "Hombre Absorbente",
  "agent bob": "Agente Bob",
  "agent zero": "Agente Cero",
  "air-walker": "Caminante Aéreo",
  "alien": "Xenomorfo / Alien",
  "angel": "Ángel",
  "angel dust": "Polvo de Ángel",
  "animal man": "Hombre Animal",
  "ant-man": "Hombre Hormiga",
  "anti-monitor": "Antimonitor",
  "apocalypse": "Apocalipsis",
  "aquababy": "Aquabebé",
  "archangel": "Arcángel",
  "armor": "Armadura",
  "atom": "Átomo",
  "atom girl": "Chica Átomo",
  "batgirl": "Batichica",
  "batman": "El Caballero de la Noche",
  "batwoman": "Batimujer",
  "beast": "Bestia",
  "beast boy": "Chico Bestia",
  "beyonder": "El Todopoderoso",
  "big barda": "Gran Barda",
  "big daddy": "Big Daddy / Papá Grande",
  "big man": "Hombre Grande",
  "bionic woman": "La Mujer Biónica",
  "bird-brain": "Cerebro de Pájaro",
  "black bolt": "Rayo Negro",
  "black canary": "Canario Negro",
  "black cat": "Gata Negra",
  "black flash": "Flash Negro",
  "black knight": "Caballero Negro",
  "black lightning": "Relámpago Negro",
  "black mamba": "Mamba Negra",
  "black manta": "Manta Negra",
  "black panther": "Pantera Negra",
  "black widow": "Viuda Negra",
  "blackout": "Apagón",
  "blackwing": "Ala Negra",
  "blizzard": "Ventisca",
  "blob": "La Mole / Masa",
  "bloodaxe": "Hacha Sangrienta",
  "bloodhawk": "Halcón Sangriento",
  "blue beetle": "Escarabajo Azul",
  "brundlefly": "La Mosca",
  "buffy": "Buffy, la Cazavampiros",
  "bumblebee": "Abejorro / Bumblebee",
  "cannonball": "Bala de Cañón",
  "captain america": "Capitán América",
  "captain atom": "Capitán Átomo",
  "captain britain": "Capitán Britania",
  "captain cold": "Capitán Frío",
  "captain hindsight": "Capitán Retrospectiva",
  "captain marvel": "Capitana Marvel",
  "captain planet": "Capitán Planeta",
  "carnage": "Matanza / Carnage",
  "catwoman": "Gatúbela",
  "century": "Centuria",
  "chamber": "Cámara",
  "chameleon": "El Camaleón",
  "changeling": "Cambiante / Chico Bestia",
  "cheetah": "Chita",
  "citizen steel": "Ciudadano Acero",
  "cloak": "Capa",
  "clock king": "Rey Reloj",
  "colossus": "Coloso",
  "copycat": "Imitadora",
  "cottonmouth": "Boca de Algodón",
  "cyborg": "Cíborg",
  "cyborg superman": "Superman Cíborg",
  "cyclops": "Cíclope",
  "dagger": "Daga",
  "daredevil": "El Hombre sin Miedo",
  "darkhawk": "Halcón Oscuro",
  "darkstar": "Estrella Oscura",
  "deadman": "Hombre Muerto",
  "demogoblin": "Demoduende",
  "destroyer": "El Destructor",
  "diamondback": "Crótalo",
  "doc samson": "Doctor Sansón",
  "doctor doom": "Doctor Muerte / Dr. Doom",
  "doctor fate": "Doctor Destino",
  "doctor octopus": "Dr. Octopus",
  "doctor strange": "Dr. Extraño / Doctor Strange",
  "doomsday": "Juicio Final / Doomsday",
  "dr manhattan": "Doctor Manhattan",
  "drax the destroyer": "Drax el Destructor",
  "elastigirl": "Mujer Elástica / Elastigirl",
  "elongated man": "Hombre Elástico",
  "enchantress": "Encantadora",
  "evil deadpool": "Deadpool Malvado",
  "evilhawk": "Halcón Malvado",
  "exodus": "Éxodo",
  "falcon": "Halcón / Falcon",
  "fallen one": "El Caído",
  "feral": "Salvaje",
  "firebird": "Pájaro de Fuego",
  "firelord": "Señor del Fuego",
  "firestar": "Estrella de Fuego",
  "firestorm": "Tormenta de Fuego",
  "forge": "Forja",
  "frenzy": "Frenesí",
  "gambit": "Gambito",
  "ghost rider": "El Vengador Fantasma",
  "gladiator": "Gladiador",
  "goblin queen": "Reina Duende",
  "gorilla grodd": "Gorila Grodd",
  "gravity": "Gravedad",
  "green arrow": "Flecha Verde",
  "green goblin": "Duende Verde",
  "hawkeye": "Ojo de Halcón",
  "hawkgirl": "Chica Halcón",
  "hawk": "Halcón",
  "heat wave": "Ola de Calor",
  "hellcat": "Gata Infernal",
  "hercules": "Hércules",
  "hit-girl": "Hit-Girl",
  "human torch": "Antorcha Humana",
  "huntress": "La Cazadora",
  "husk": "Vaina",
  "hybrid": "Híbrido",
  "hydro-man": "Hombre Hidro",
  "hyperion": "Hiperión",
  "iceman": "Hombre de Hielo",
  "impulse": "Impulso",
  "invisible woman": "Mujer Invisible",
  "iron fist": "Puño de Hierro",
  "iron man": "Hombre de Hierro",
  "iron monger": "Monje de Hierro",
  "jack of hearts": "Sota de Corazones",
  "joker": "El Guasón",
  "jubilee": "Júbilo",
  "judge dredd": "Juez Dredd",
  "justice": "Justicia",
  "killer croc": "Cocodrilo Asesino",
  "killer frost": "Escarcha Asesina",
  "king shark": "Rey Tiburón",
  "kraven the hunter": "Kraven el Cazador",
  "kraven": "Kraven el Cazador",
  "lady deathstrike": "Dama Mortal",
  "leader": "El Líder",
  "leech": "Sanguijuela",
  "legion": "Legión",
  "light lass": "Chica Luz",
  "lightning lad": "Chico Relámpago",
  "lightning lord": "Señor Relámpago",
  "living brain": "Cerebro Viviente",
  "living tribunal": "Tribunal Viviente",
  "lizard": "El Lagarto",
  "machine man": "Hombre Máquina",
  "man of miracles": "Hombre de los Milagros",
  "man-bat": "Hombre Murciélago",
  "man-thing": "Hombre Cosa",
  "man-wolf": "Hombre Lobo",
  "mandarin": "El Mandarín",
  "martian manhunter": "Detective Marciano",
  "marvel girl": "Chica Marvel",
  "master chief": "Jefe Maestro",
  "mephisto": "Mefisto",
  "michelangelo": "Miguel Ángel - Tortugas Ninja",
  "donatello": "Donatello - Tortugas Ninja",
  "leonardo": "Leonardo - Tortugas Ninja",
  "raphael": "Rafael - Tortugas Ninja",
  "micro lad": "Chico Micro",
  "mimic": "Mímico",
  "misfit": "Inadaptada",
  "miss martian": "Señorita Marciana",
  "mister fantastic": "Sr. Fantástico",
  "mister freeze": "Sr. Frío",
  "mister knife": "Sr. Cuchillo",
  "mister mxyzptlk": "Sr. Mxyzptlk",
  "mister sinister": "Sr. Siniestro",
  "mister zsasz": "Victor Zsasz",
  "mockingbird": "Pájaro Burlón",
  "molten man": "Hombre Ígneo",
  "moon knight": "Caballero Luna",
  "moonstone": "Piedra Lunar",
  "mr immortal": "Sr. Inmortal",
  "mr incredible": "Sr. Increíble",
  "ms marvel": "Ms. Marvel",
  "multiple man": "Hombre Múltiple",
  "mystique": "Mística",
  "negasonic teenage warhead": "Negasonic",
  "nightcrawler": "Nocturno / Merodeador",
  "nightwing": "Ala Nocturna",
  "northstar": "Estrella del Norte",
  "odin": "Odín",
  "offspring": "Vástago",
  "one punch man": "Saitama",
  "one-above-all": "El Uno por Encima de Todo",
  "oracle": "Oráculo",
  "parademon": "Parademonio",
  "paul blart": "Héroe de Centro Comercial",
  "penguin": "El Pingüino",
  "phantom girl": "Chica Fantasma",
  "phoenix": "Fénix",
  "plantman": "Hombre Planta",
  "plastic man": "Hombre Plástico",
  "poison ivy": "Hiedra Venenosa",
  "power girl": "Chica Poder",
  "predator": "Depredador",
  "professor x": "Profesor X",
  "professor zoom": "Profesor Zoom / Flash Reverso",
  "punisher": "El Castigador",
  "purple man": "Hombre Púrpura / Kilgrave",
  "question": "La Pregunta",
  "quicksilver": "Mercurio / Quicksilver",
  "red arrow": "Flecha Roja",
  "red hood": "Capucha Roja",
  "red hulk": "Hulk Rojo",
  "red mist": "Niebla Roja",
  "red robin": "Robin Rojo",
  "red skull": "Cráneo Rojo",
  "red tornado": "Tornado Rojo",
  "rhino": "Rino",
  "riddler": "El Acertijo",
  "rip hunter": "Rip Hunter",
  "rocket raccoon": "Rocket Mapache",
  "rogue": "Titania / Pícara",
  "sabretooth": "Dientes de Sable",
  "sage": "Sabia",
  "sandman": "Hombre de Arena",
  "savage dragon": "Dragón Salvaje",
  "scarecrow": "El Espantapájaros",
  "scarlet spider": "Araña Escarlata",
  "scarlet witch": "Bruja Escarlata",
  "scorpion": "Escorpión",
  "sentry": "El Vigía / Sentry",
  "shadow king": "Rey Sombra",
  "shadow lass": "Chica Sombra",
  "shadowcat": "Gata Sombra / Kitty Pryde",
  "shatterstar": "Estrella Rota",
  "she-hulk": "Hulka / She-Hulk",
  "she-thing": "Mujer Mole",
  "shriek": "Alarido",
  "silk": "Seda / Silk",
  "silver surfer": "Deslizador de Plata",
  "silverclaw": "Garra Plateada",
  "siren": "Sirena",
  "snowbird": "Ave Nevada",
  "songbird": "Pájaro Cantor",
  "space ghost": "Fantasma del Espacio",
  "spectre": "El Espectro",
  "speedy": "Veloz",
  "spider-girl": "Chica Araña",
  "spider-gwen": "Ghost-Spider / Gwen Araña",
  "spider-man": "El Hombre Araña",
  "spider-woman": "Mujer Araña",
  "stardust": "Polvo Estelar",
  "steel": "Acero",
  "storm": "Tormenta",
  "stormtrooper": "Soldado Imperial",
  "sunspot": "Mancha Solar",
  "supergirl": "Superchica",
  "swamp thing": "La Cosa del Pantano",
  "swarm": "Enjambre",
  "synch": "Sincro",
  "t-800": "Terminator / Exterminador T-800",
  "t-850": "Terminator / Exterminador T-850",
  "t-1000": "Terminator T-1000",
  "t-x": "Terminator T-X",
  "tempest": "Tempestad",
  "the cape": "La Capa",
  "the comedian": "El Comediante",
  "thing": "La Mole",
  "thor girl": "Chica Thor",
  "thunderbird": "Ave de Trueno",
  "tiger shark": "Tiburón Tigre",
  "tinkerer": "El Chapucero",
  "toad": "Sapo",
  "toxin": "Toxina",
  "triplicate girl": "Chica Triplicada",
  "triton": "Tritón",
  "two-face": "Dos Caras",
  "ultragirl": "Ultrachica",
  "ultron": "Ultrón",
  "vanisher": "El Desvanecedor",
  "violet parr": "Violeta Parr - Los Increíbles",
  "dash": "Dash Parr - Los Increíbles",
  "jack-jack": "Jack-Jack Parr - Los Increíbles",
  "vision": "Visión",
  "vulture": "El Buitre",
  "walrus": "La Morsa",
  "war machine": "Máquina de Guerra",
  "warpath": "Sendero de Guerra",
  "wasp": "La Avispa",
  "watcher": "El Vigilante",
  "white canary": "Canario Blanco",
  "wildfire": "Fuego Salvaje",
  "winter soldier": "Soldado del Invierno",
  "wolfsbane": "Loba Venenosa",
  "wolverine": "Guepardo / Lobezno",
  "wonder girl": "Chica Maravilla",
  "wonder man": "Hombre Maravilla",
  "wonder woman": "Mujer Maravilla",
  "yellowjacket": "Chaqueta Amarilla",
  "green lantern": "Linterna Verde",
  "hal jordan": "Linterna Verde / Hal Jordan",
  "john stewart": "Linterna Verde / John Stewart",
  "guy gardner": "Linterna Verde / Guy Gardner",
  "kyle rayner": "Linterna Verde / Kyle Rayner",
  "jessica cruz": "Linterna Verde / Jessica Cruz",
  "simon baz": "Linterna Verde / Simon Baz",
};

export function localizeSuperheroName(rawName: string): string {
  const base = stripSuperheroVariantNumeral(rawName);
  const key = normLookup(base);
  const latam = SUPERHERO_LATAM_MAP[key];
  if (latam) {
    return appendLatamParen(base, latam);
  }
  return base;
}

// ============================================================================
// 2. CINE & SERIES (Star Wars, Harry Potter, Rick & Morty, TVMaze Series & Genres)
// ============================================================================

const STAR_WARS_LATAM_MAP: Record<string, string> = {
  "leia organa": "Princesa Leia Organa",
  "palpatine": "Emperador Palpatine (Darth Sidious)",
  "jabba desilijic tiure": "Jabba el Hutt",
  "wilhuff tarkin": "Gran Moff Tarkin",
  "dooku": "Conde Dooku",
  "grievous": "General Grievous",
  "ackbar": "Almirante Ackbar",
  "wicket systri warrick": "Wicket (Ewok)",
  "poggle the lesser": "Poggle el Menor",
  "captain phasma": "Capitana Phasma",
  "beru whitesun lars": "Tía Beru Lars",
  "owen lars": "Tío Owen Lars",
  "bail prestor organa": "Senador Bail Organa",
  "BB8": "BB-8",
};

export function localizeStarWarsName(rawName: string): string {
  const key = normLookup(rawName);
  return STAR_WARS_LATAM_MAP[key] ?? rawName.trim();
}

const HARRY_POTTER_LATAM_MAP: Record<string, string> = {
  "mrs norris": "Sra. Norris (Gata de Filch)",
  "alastor moody": "Alastor \"Ojoloco\" Moody",
  "mad-eye moody": "Alastor \"Ojoloco\" Moody",
  "nearly headless nick": "Nick Casi Decapitado",
  "moaning myrtle": "Myrtle la Llorona",
  "lord voldemort": "Lord Voldemort (Tom Riddle)",
  "peter pettigrew": "Peter Pettigrew (Colagusano)",
};

export function localizeHarryPotterName(rawName: string): string {
  const key = normLookup(rawName);
  return HARRY_POTTER_LATAM_MAP[key] ?? rawName.trim();
}

const RICK_MORTY_LATAM_MAP: Record<string, string> = {
  "rick sanchez": "Rick Sánchez",
  "birdperson": "Birdperson (Persona Pájaro)",
  "phoenixperson": "Phoenixperson (Persona Fénix)",
  "mr meeseeks": "Mr. Meeseeks (Sr. Meeseeks)",
  "mr poopybutthole": "Mr. Poopybutthole (Sr. Pantalones de Popó)",
  "pickle rick": "Pickle Rick (Rick Pepinillo)",
  "evil morty": "Evil Morty (Morty Malvado)",
  "evil rick": "Evil Rick (Rick Malvado)",
  "scary terry": "Scary Terry (Terry Aterrador)",
  "snuffles": "Snuffles (Bola de Nieve)",
  "snowball": "Snowball (Bola de Nieve)",
  "president": "El Presidente (President)",
  "the president": "El Presidente",
  "principal vagina": "Director Vagina (Principal Vagina)",
  "mr goldenfold": "Sr. Goldenfold",
  "unity": "Unity (Unidad)",
  "gearhead": "Gearhead (Cabeza de Engranaje)",
  "space beth": "Space Beth (Beth Espacial)",
  "ants in my eyes johnson": "Johnson Hormigas en los Ojos",
  "noob-noob": "Noob-Noob (Novato)",
  "dr wong": "Dra. Wong",
  "mr nimbus": "Sr. Nimbus",
  "sleepy gary": "Gary Dormilón (Sleepy Gary)",
  "tiny rick": "Mini Rick (Tiny Rick)",
  "doofus rick": "Rick Tonto (Doofus Rick)",
  "toxic rick": "Rick Tóxico (Toxic Rick)",
  "toxic morty": "Morty Tóxico (Toxic Morty)",
};

export function localizeRickAndMortyName(rawName: string): string {
  const key = normLookup(rawName);
  return RICK_MORTY_LATAM_MAP[key] ?? rawName.trim();
}

const TV_SHOW_LATAM_MAP: Record<string, string> = {
  "game of thrones": "Juego de Tronos",
  "the simpsons": "Los Simpson",
  "the big bang theory": "La Teoría del Big Bang",
  "criminal minds": "Mentes Criminales",
  "law order special victims unit": "La Ley y el Orden: UVE",
  "law and order": "La Ley y el Orden",
  "the mentalist": "El Mentalista",
  "lost": "Perdidos",
  "the x-files": "Los Expedientes Secretos X",
  "modern family": "Familia Moderna",
  "the good wife": "La Buena Esposa",
  "house": "Dr. House",
  "grey s anatomy": "Anatomía según Grey",
  "how i met your mother": "Cómo Conocí a tu Madre",
  "adventure time": "Hora de Aventura",
  "regular show": "Un Show Más",
  "avatar the last airbender": "Avatar: La Leyenda de Aang",
  "the legend of korra": "La Leyenda de Korra",
  "buffy the vampire slayer": "Buffy, la Cazavampiros",
  "band of brothers": "Hermanos de Sangre",
  "married with children": "Matrimonio con Hijos",
  "mythbusters": "Cazadores de Mitos",
  "the vampire diaries": "El Diario de los Vampiros",
  "the originals": "Los Originales",
  "the blacklist": "La Lista Negra",
  "blue bloods": "Sangre Azul",
  "bob s burgers": "Hamburguesas Bob",
  "the sopranos": "Los Soprano",
  "family guy": "Padre de Familia",
  "american dad": "Un Agente de Familia",
  "spongebob squarepants": "Bob Esponja",
  "the fairly oddparents": "Los Padrinos Mágicos",
  "the powerpuff girls": "Las Chicas Superpoderosas",
  "dexter s laboratory": "El Laboratorio de Dexter",
  "courage the cowardly dog": "Coraje, el Perro Cobarde",
  "teen titans": "Los Jóvenes Titanes",
  "gravity falls": "Un Verano de Misterios",
  "desperate housewives": "Esposas Desesperadas",
  "prison break": "Prison Break",
  "once upon a time": "Érase una Vez",
  "the twilight zone": "La Dimensión Desconocida",
  "the fresh prince of bel-air": "El Príncipe del Rap",
  "full house": "Tres por Tres",
  "charmed": "Hechiceras",
  "sabrina the teenage witch": "Sabrina, la Bruja Adolescente",
  "malcolm in the middle": "Malcolm el de en Medio",
  "drake josh": "Drake y Josh",
  "knight rider": "El Auto Fantástico",
  "the a-team": "Los Magníficos",
  "little house on the prairie": "La Familia Ingalls",
  "gilligan s island": "La Isla de Gilligan",
  "bewitched": "Hechizada",
  "i dream of jeannie": "Mi Bella Genio",
  "white collar": "Cuello Blanco",
  "bones": "Huesos",
  "the nanny": "La Niñera",
  "two and a half men": "Dos Hombres y Medio",
  "seinfeld": "Seinfeld",
  "friends": "Amigos / Friends",
  "the office": "La Oficina / The Office",
  "the walking dead": "The Walking Dead",
  "stranger things": "Stranger Things",
  "squid game": "El Juego del Calamar",
  "money heist": "La Casa de Papel",
  "dark": "Dark",
  "the boys": "The Boys",
  "invincible": "Invencible",
  "the mandalorian": "El Mandaloriano",
  "the last of us": "The Last of Us",
  "house of the dragon": "La Casa del Dragón",
  "the crown": "La Corona",
  "peaky blinders": "Peaky Blinders",
  "wednesday": "Merlina",
  "the witcher": "The Witcher",
  "cobra kai": "Cobra Kai",
  "better call saul": "Better Call Saul",
  "breaking bad": "Breaking Bad",
  "attack on titan": "Ataque a los Titanes",
  "demon slayer": "Kimetsu no Yaiba / Cazador de Demonios",
  "fullmetal alchemist brotherhood": "El Alquimista de Acero",
  "saint seiya": "Los Caballeros del Zodiaco",
  "captain tsubasa": "Súper Campeones",
  "sailor moon": "Sailor Moon",
};

const GENRE_LATAM_MAP: Record<string, string> = {
  "Drama": "Drama",
  "Comedy": "Comedia",
  "Action": "Acción",
  "Adventure": "Aventura",
  "Crime": "Crimen",
  "Science-Fiction": "Ciencia Ficción",
  "Fantasy": "Fantasía",
  "Thriller": "Suspenso",
  "Horror": "Terror",
  "Mystery": "Misterio",
  "Romance": "Romance",
  "Anime": "Anime",
  "Animation": "Animación",
  "Family": "Familiar",
  "Supernatural": "Sobrenatural",
  "History": "Historia",
  "War": "Bélica",
  "Medical": "Médica",
  "Legal": "Legal",
  "Music": "Música",
  "Sports": "Deportes",
  "Western": "Viejo Oeste",
  "Espionage": "Espionaje",
};

export function localizeTvShowTitle(rawTitle: string): string {
  const key = normLookup(rawTitle);
  const latam = TV_SHOW_LATAM_MAP[key];
  if (!latam) return rawTitle.trim();
  return appendLatamParen(rawTitle, latam);
}

export function localizeGenre(rawGenre?: string | null): string {
  if (!rawGenre) return "Serie";
  return GENRE_LATAM_MAP[rawGenre] ?? rawGenre;
}

// ============================================================================
// 3. POKÉMON SPECIES (Gen 9 Paradox & Official Spanish Differences)
// ============================================================================

const POKEMON_SPECIES_LATAM_MAP: Record<string, string> = {
  "type null": "Código Cero (Type: Null)",
  "mr mime": "Mr. Mime",
  "mr rime": "Mr. Rime",
  "mime jr": "Mime Jr.",
  "ho oh": "Ho-Oh",
  "porygon z": "Porygon-Z",
  "jangmo o": "Jangmo-o",
  "hakamo o": "Hakamo-o",
  "kommo o": "Kommo-o",
  "tapu koko": "Tapu Koko",
  "tapu lele": "Tapu Lele",
  "tapu bulu": "Tapu Bulu",
  "tapu fini": "Tapu Fini",
  "great tusk": "Great Tusk (Colmilargo)",
  "scream tail": "Scream Tail (Colagrito)",
  "brute bonnet": "Brute Bonnet (Furioseta)",
  "flutter mane": "Flutter Mane (Melenaleteo)",
  "slither wing": "Slither Wing (Reptalada)",
  "sandy shocks": "Sandy Shocks (Pelarena)",
  "roaring moon": "Roaring Moon (Bramaluna)",
  "walking wake": "Walking Wake (Ondulagua)",
  "gouging fire": "Gouging Fire (Flamariete)",
  "raging bolt": "Raging Bolt (Electrofuria)",
  "iron treads": "Iron Treads (Ferrodada)",
  "iron bundle": "Iron Bundle (Ferrosaco)",
  "iron hands": "Iron Hands (Ferropalmas)",
  "iron jugulis": "Iron Jugulis (Ferrocuello)",
  "iron moth": "Iron Moth (Ferropolilla)",
  "iron thorns": "Iron Thorns (Ferropúas)",
  "iron valiant": "Iron Valiant (Ferropaladín)",
  "iron leaves": "Iron Leaves (Ferroverdor)",
  "iron boulder": "Iron Boulder (Ferromole)",
  "iron crown": "Iron Crown (Ferrotesta)",
};

export function localizePokemonSpeciesName(formattedName: string): string {
  const key = normLookup(formattedName);
  return POKEMON_SPECIES_LATAM_MAP[key] ?? formattedName;
}

// ============================================================================
// 4. ANIME & VIDEOGAMES (LatAm Dub Names & English Title Translations)
// ============================================================================

export const ANIME_GAME_LATAM_MAP: Record<string, string> = {
  // Dragon Ball
  "krillin": "Krillin (Krilin)",
  "kuririn": "Krilin (Krillin)",
  "tenshinhan": "Ten Shin Han",
  "tien shinhan": "Ten Shin Han",
  "chaoz": "Chaos (Chaoz)",
  "chiaotzu": "Chaos (Chiaotzu)",
  "chi-chi": "Milk (Chi-Chi)",
  "chichi": "Milk (Chi-Chi)",
  "frieza": "Freezer (Frieza)",
  "beerus": "Bills (Beerus)",
  "master roshi": "Maestro Roshi",
  "muten roshi": "Maestro Roshi",
  "kame sennin": "Maestro Roshi",
  "king kai": "Kaiosama",
  "supreme kai": "Supremo Kaiosama",
  "mr satan": "Mr. Satán",
  "hercule": "Mr. Satán (Hércules)",
  "goku black": "Goku Black (Goku Oscuro)",
  "future trunks": "Trunks del Futuro",
  "android 18": "Androide 18",
  "android 17": "Androide 17",
  "android 16": "Androide 16",
  "piccolo daimaoh": "Piccolo Daimaku",
  "omega shenron": "Omega Shenron (Dragón de Una Estrella)",

  // Naruto
  "might guy": "Might Guy (Maito Gai)",
  "maito gai": "Maito Gai (Might Guy)",
  "killer bee": "Killer Bee (Ocho Colas)",

  // One Piece
  "whitebeard": "Barbablanca (Edward Newgate)",
  "edward newgate": "Edward Newgate (Barbablanca)",
  "blackbeard": "Barbanegra (Marshall D. Teach)",
  "marshall d teach": "Marshall D. Teach (Barbanegra)",
  "sir crocodile": "Crocodile (Cocodrilo)",
  "queen": "Queen (La Plaga)",
  "saint jaygarcia saturn": "San Jaygarcia Saturn",

  // Inuyasha / Yu-Gi-Oh! / Saint Seiya / Classic LatAm Anime
  "kagome higurashi": "Kagome Higurashi (Aome)",
  "tea gardner": "Téa Gardner",
  "weevil underwood": "Weevil Underwood (Insector Haga)",
  "bandit keith": "Bandit Keith (Keith el Bandido)",
  "priest seto": "Sacerdote Seto",
  "pegasus seiya": "Seiya de Pegaso",
  "dragon shiryu": "Shiryu de Dragón",
  "cygnus hyoga": "Hyoga de Cisne",
  "andromeda shun": "Shun de Andrómeda",
  "phoenix ikki": "Ikki de Fénix",
  "gemini saga": "Saga de Géminis",
  "virgo shaka": "Shaka de Virgo",
  "aries mu": "Mu de Aries",

  // Fullmetal Alchemist
  "scar": "Scar (Cicatriz)",
  "king bradley": "King Bradley (Ira / Wrath)",
  "greed": "Greed (Codicia)",
  "envy": "Envy (Envidia)",
  "lust": "Lust (Lujuria)",
  "gluttony": "Gluttony (Gula)",
  "pride": "Pride (Orgullo)",
  "sloth": "Sloth (Pereza)",
  "father": "Father (Padre)",
  "barry the chopper": "Barry el Carnicero (Barry the Chopper)",
  "truth": "La Verdad (Truth)",

  // Chainsaw Man
  "angel devil": "Angel Devil (Demonio Ángel)",
  "violence fiend": "Violence Fiend (Hombre Violencia)",
  "katana man": "Katana Man (Hombre Katana)",
  "darkness devil": "Darkness Devil (Demonio de la Oscuridad)",
  "gun devil": "Gun Devil (Demonio Pistola)",
  "eternity devil": "Eternity Devil (Demonio de la Eternidad)",
  "bat devil": "Bat Devil (Demonio Murciélago)",
  "leech devil": "Leech Devil (Demonio Sanguijuela)",
  "fox devil": "Fox Devil (Demonio Zorro)",
  "future devil": "Future Devil (Demonio del Futuro)",
  "falling devil": "Falling Devil (Demonio de la Caída)",
  "whip hybrid": "Híbrido Látigo (Whip Hybrid)",
  "spear hybrid": "Híbrido Lanza (Spear Hybrid)",
  "flamethrower hybrid": "Híbrido Lanzallamas (Flamethrower Hybrid)",

  // One Punch Man
  "speed-o -sound sonic": "Sonic Velocidad del Sonido",
  "mumen rider": "Mumen Rider (Ciclista sin Licencia)",
  "atomic samurai": "Atomic Samurai (Samurái Atómico)",
  "child emperor": "Child Emperor (Niño Emperador)",
  "metal knight": "Metal Knight (Caballero Metálico)",
  "zombieman": "Zombieman (Hombre Zombi)",
  "drive knight": "Drive Knight (Caballero Impulso)",
  "pig god": "Pig God (Dios Cerdo)",
  "superalloy darkshine": "Superalloy Darkshine (Brillo Oscuro)",
  "watchdog man": "Watchdog Man (Hombre Perro Guardián)",
  "flashy flash": "Flashy Flash (Flash Relampagueante)",
  "tanktop master": "Tanktop Master (Maestro Camiseta)",
  "metal bat": "Metal Bat (Bate Metálico)",
  "puri-puri prisoner": "Puri-Puri Prisoner (Prisionero Lindo-Lindo)",
  "sweet mask": "Sweet Mask (Máscara Dulce)",
  "black sperm": "Black Sperm (Esperma Negro)",
  "homeless emperor": "Homeless Emperor (Emperador Vagabundo)",
  "evil natural water": "Evil Natural Water (Agua Natural Malvada)",
  "carnage kabuto": "Carnage Kabuto (Kabuto Carnicería)",
  "mountain ape": "Mountain Ape (Simio de Montaña)",
  "eyelashes": "Eyelashes (Pestañas)",
  "lightning max": "Lightning Max (Max Relámpago)",
  "spring mustachio": "Spring Mustachio (Mostacho Primaveral)",
  "golden ball": "Golden Ball (Bola Dorada)",
  "blue fire": "Blue Fire (Fuego Azul)",
  "tanktop vegetarian": "Tanktop Vegetarian (Camiseta Vegetariano)",
  "mosquito girl": "Mosquito Girl (Chica Mosquito)",
  "deep sea king": "Deep Sea King (Rey del Mar Profundo)",
  "vaccine man": "Vaccine Man (Hombre Vacuna)",
  "phoenix man": "Phoenix Man (Hombre Fénix)",
  "gums": "Gums (Encías)",
  "overgrown rover": "Overgrown Rover (Rover Gigante)",

  // My Hero Academia / Mob Psycho / Others
  "izuku midoriya": "Izuku Midoriya (Deku)",
  "shota aizawa": "Shota Aizawa (Eraser Head)",
  "gentle criminal": "Gentle Criminal (Criminal Gentil)",
  "star and stripe": "Star and Stripe (Estrella y Franja)",
  "dimple": "Dimple (Hoyuelo)",
  "dash granny": "Dash Granny (Abuela Veloz)",
  "mass production evas": "EVAs de Producción en Masa",
  "mad pierrot": "Mad Pierrot (Pierrot el Loco)",
  "laughing bull": "Laughing Bull (Toro que Ríe)",
  "chessmaster hex": "Maestro de Ajedrez Hex",
  "teddy bomber": "Teddy el Bombardero",
  "death gun": "Death Gun (Pistola de la Muerte)",
  "titan s hand": "Mano del Titán (Titan's Hand)",
  "thinker": "Thinker (Pensador)",
  "jack the ripper": "Jack el Destripador (Jack the Ripper)",
  "witch queen": "Reina de las Brujas (Witch Queen)",
  "tusk": "Tusk (Colmillo)",
  "tank": "Tank (Tanque)",
  "iron": "Iron (Hierro)",
  "bug-eyes": "Bug-Eyes (Ojos de Bicho)",
  "vagn s guard": "Guardia de Vagn",

  // Videojuegos (LoL, Valorant, RE, Witcher, Elden Ring, Souls, Halo, Mario, Sonic, Hollow Knight, etc.)
  "master yi": "Maestro Yi (Master Yi)",
  "wingman": "Wingman (Carnalito)",
  "boom bot": "Bot Explosivo (Boom Bot)",
  "kingdom corp ceo": "CEO de Kingdom Corp",
  "scions of hourglass": "Vástagos del Reloj de Arena",
  "mother miranda": "Madre Miranda (Mother Miranda)",
  "the duke": "El Duque (The Duke)",
  "chief brian irons": "Jefe Brian Irons",
  "officer tenpenny": "Oficial Tenpenny (Officer Tenpenny)",
  "the truth": "The Truth (La Verdad)",
  "bloody baron": "El Barón Sanguinario (Bloody Baron)",
  "whoreson junior": "Bastardo Hijo (Whoreson Junior)",
  "tarnished": "Sinluz (Tarnished)",
  "dung eater": "Comeheces (Dung Eater)",
  "goldmask": "Máscara Dorada (Goldmask)",
  "hornsent": "Cornamentado (Hornsent)",
  "uncle": "Tío (Uncle)",
  "reverend swanson": "Reverendo Swanson",
  "rains fall": "Lluvia que Cae (Rains Fall)",
  "eagle flies": "Águila que Vuela (Eagle Flies)",
  "sister calderon": "Hermana Calderón",
  "gavin s friend": "Amigo de Gavin",
  "strange man": "El Hombre Extraño (Strange Man)",
  "king daphnes": "Rey Daphnes (Mascarón Rojo)",
  "happy mask salesman": "Vendedor de Máscaras Felices",
  "beedle": "Terry (Beedle)",
  "rosalina": "Rosalina (Estela)",
  "daisy": "Princesa Daisy",
  "king boo": "Rey Boo (King Boo)",
  "professor e gadd": "Profesor Fesor (E. Gadd)",
  "petey piranha": "Floro Piraña (Petey Piranha)",
  "dry bones": "Huesitos (Dry Bones)",
  "chain chomp": "Chomp Cadenas (Chain Chomp)",
  "luma": "Destello (Luma)",
  "count bleck": "Conde Cenizo (Count Bleck)",
  "admiral bobbery": "Almirante Bobbery",
  "king k rool": "Rey K. Rool (King K. Rool)",
  "nabbit": "Caco Gazapo (Nabbit)",
  "monty mole": "Topo Monty (Monty Mole)",
  "bob-omb": "Bob-omba (Bob-omb)",
  "king bob-omb": "Rey Bob-omba (King Bob-omb)",
  "soldier 76": "Soldado: 76 (Soldier: 76)",
  "junker queen": "Reina Junker (Junker Queen)",
  "wrecking ball": "Wrecking Ball (Hammond)",
  "snowball": "Bola de Nieve (Snowball)",
  "mr hands": "Sr. Manos (Mr. Hands)",
  "fingers": "Dedos (Fingers)",
  "warrior of light": "Guerrero de la Luz (Warrior of Light)",
  "master chief": "Jefe Maestro (Master Chief)",
  "master chief john-117": "Jefe Maestro (Master Chief / John-117)",
  "the arbiter": "El Árbitro (The Arbiter)",
  "the arbiter thel vadam": "El Árbitro (The Arbiter / Thel 'Vadam)",
  "sgt avery johnson": "Sargento Avery Johnson",
  "noble six": "Noble Seis (Noble Six)",
  "prophet of truth": "Profeta de la Verdad (Prophet of Truth)",
  "prophet of regret": "Profeta del Pesar (Prophet of Regret)",
  "prophet of mercy": "Profeta de la Piedad (Prophet of Mercy)",
  "343 guilty spark": "343 Chispa Culpable (343 Guilty Spark)",
  "the weapon": "El Arma (The Weapon)",
  "didact": "El Didacta (Didact)",
  "warden eternal": "Guardián Eterno (Warden Eternal)",
  "rookie": "El Novato (Rookie)",
  "harbinger": "La Heraldo (Harbinger)",
  "captain cutter": "Capitán Cutter",
  "big boss": "Big Boss (Gran Jefe)",
  "the boss": "The Boss (La Jefa)",
  "the end": "The End (El Fin)",
  "the sorrow": "The Sorrow (El Dolor)",
  "the fear": "The Fear (El Miedo)",
  "the fury": "The Fury (La Furia)",
  "the pain": "The Pain (La Pena)",
  "senator armstrong": "Senador Armstrong",
  "major zero": "Mayor Zero",
  "skull face": "Cara Calavera (Skull Face)",
  "fat geralt": "Geralt Gordo (Fat Geralt)",
  "prophet": "La Profeta (Prophet)",
  "runner": "Corredor (Runner)",
  "stalker": "Acechador (Stalker)",
  "clicker": "Chasqueador (Clicker)",
  "bloater": "Gordinflón (Bloater)",
  "shambler": "Tambaleante (Shambler)",
  "rat king": "Rey Rata (Rat King)",
  "fedra officer": "Oficial de FEDRA",
  "firefly soldier": "Soldado Luciérnaga (Firefly)",
  "wlf soldier": "Soldado de los Lobos (WLF)",
  "big sister": "Gran Hermana (Big Sister)",
  "king cerberus": "Rey Cerbero (King Cerberus)",
  "elder geryon": "Viejo Gerión (Elder Geryon)",
  "empusa queen": "Reina Empusa (Empusa Queen)",
  "pyramid head": "Cabeza Pirámide (Pyramid Head)",
  "bubble head nurse": "Enfermera de Silent Hill (Bubble Head Nurse)",
  "robbie the rabbit": "Robbie el Conejo (Robbie the Rabbit)",
  "judge holloway": "Jueza Holloway",
  "bogeyman": "El Verdugo (Bogeyman)",
  "abstract daddy": "Papá Abstracto (Abstract Daddy)",
  "flesh lips": "Labios de Carne (Flesh Lips)",
  "missionary": "El Misionero (Missionary)",
  "split head": "Cabeza Partida (Split Head)",
  "incubus": "Íncubo (Incubus)",
  "chosen undead": "No Muerto Elegido (Chosen Undead)",
  "ashen one": "Ser de la Ceniza (Ashen One)",
  "fire keeper": "Guardiana del Fuego (Fire Keeper)",
  "slave knight gael": "Caballero Esclavo Gael",
  "nameless king": "Rey Sin Nombre (Nameless King)",
  "darkeater midir": "Midir, Devorador de Oscuridad",
  "sister friede": "Hermana Friede (Sister Friede)",
  "pontiff sulyvahn": "Pontífice Sulyvahn",
  "abyss watchers": "Vigilantes del Abismo (Abyss Watchers)",
  "big hat logan": "Logan Sombrero Grande (Big Hat Logan)",
  "crestfallen warrior": "Guerrero Cabizbajo",
  "emerald herald": "Heraldo Esmeralda (Emerald Herald)",
  "fume knight": "Caballero del Humo (Fume Knight)",
  "ivory king": "Rey de Marfil (Ivory King)",
  "looking glass knight": "Caballero del Espejo (Looking Glass Knight)",
  "pursuer": "El Perseguidor (Pursuer)",
  "giant blacksmith": "Herrero Gigante",
  "professor oak": "Profesor Oak",
  "professor sycamore": "Profesor Ciprés (Sycamore)",
  "professor kukui": "Profesor Kukui",
  "chairman rose": "Presidente Rose",
  "professor sada": "Profesora Albora (Sada)",
  "professor turo": "Profesor Turo",
  "ball guy": "Bolifacio (Ball Guy)",
  "looker": "Handsome (Looker)",
  "colress": "Acromio (Colress)",
  "steven stone": "Máximo Peñas (Steven Stone)",
  "tails": "Tails (Colitas)",
  "miles tails prower": "Miles \"Tails\" Prower (Colitas)",
  "knuckles": "Knuckles (Nudillos)",
  "knuckles the echidna": "Knuckles el Equidna (Nudillos)",
  "sonic the hedgehog": "Sonic el Erizo (Sonic the Hedgehog)",
  "shadow the hedgehog": "Shadow el Erizo (Sombra)",
  "silver the hedgehog": "Silver el Erizo",
  "dr eggman": "Dr. Eggman (Dr. Robotnik)",
  "rouge the bat": "Rouge la Murciélago (Rouge the Bat)",
  "blaze the cat": "Blaze la Gata (Blaze the Cat)",
  "cream the rabbit": "Cream la Coneja (Cream the Rabbit)",
  "big the cat": "Big el Gato (Big the Cat)",
  "jet the hawk": "Jet el Halcón (Jet the Hawk)",
  "marine the raccoon": "Marine la Mapache",
  "dark gaia": "Gaia Oscura (Dark Gaia)",
  "mephiles the dark": "Mephiles el Oscuro",
  "fang the hunter": "Fang el Cazador",
  "the knight": "El Caballero (The Knight)",
  "the hollow knight": "El Caballero Vacío (The Hollow Knight)",
  "radiance": "El Destello (Radiance)",
  "pale king": "Rey Pálido (Pale King)",
  "white lady": "Dama Blanca (White Lady)",
  "mantis lords": "Señores Mantis (Mantis Lords)",
  "the collector": "El Coleccionista (The Collector)",
  "godseeker": "Buscadora de Dioses (Godseeker)",
  "pure vessel": "Vasija Pura (Pure Vessel)",
  "nightmare king grimm": "Rey Pesadilla Grimm",
  "elderbug": "Viejo Insecto (Elderbug)",
  "nailsmith": "Forjador de Aguijones (Nailsmith)",
  "leg eater": "Comepiernas (Leg Eater)",
  "seer": "La Vidente (Seer)",
  "snail shaman": "Chamán Caracol (Snail Shaman)",
  "confessor jiji": "Confesora Jiji",
  "steel soul jinn": "Alma de Acero Jinn",
  "mask maker": "Fabricante de Máscaras",
  "midwife": "La Partera (Midwife)",
  "traitor lord": "Señor Traidor (Traitor Lord)",
  "monster kid": "Niño Monstruo (Monster Kid)",
  "mad dummy": "Maniquí Loco (Mad Dummy)",
  "tasque manager": "Jefa de Tareas (Tasque Manager)",
  "mayor holiday": "Alcaldesa Holiday",
  "annoying dog": "Perro Molesto (Annoying Dog)",
  "lesser dog": "Perro Menor (Lesser Dog)",
  "greater dog": "Perro Mayor (Greater Dog)",
};

export function localizeAnimeOrGameCharacterName(
  rawName: string,
  franchiseContext?: string
): string {
  const clean = rawName.trim();
  const key = normLookup(clean);

  // Franchise-specific disambiguations for short single-word names
  const fran = normLookup(franchiseContext ?? "");
  if (fran.includes("pokemon") && fran.includes("juego")) {
    if (key === "red") return "Rojo (Red)";
    if (key === "blue") return "Azul (Blue)";
    if (key === "silver") return "Plata (Silver)";
    if (key === "leaf") return "Hoja (Leaf)";
  }
  if (fran.includes("silent hill") && key === "god") {
    return "Dios de la Orden (God)";
  }
  if (fran.includes("undertale")) {
    if (key === "king") return "El Rey del Caos (King)";
    if (key === "queen") return "La Reina (Queen)";
  }

  return ANIME_GAME_LATAM_MAP[key] ?? clean;
}

// ============================================================================
// 5. SHARED GUESS-MATCHING VARIANTS (Silueta, Charadas, Duelo, Grid 3x3)
// ============================================================================

/**
 * Splits a display name like `"Spider-Man (El Hombre Araña)"` or `"Wolverine (Guepardo / Lobezno)"`
 * into all distinct matchable target strings so players can type EITHER the original name OR
 * any of the Latin American Spanish names in parentheses and get a 100% valid match.
 */
export function extractTargetNameVariants(targetName: string): string[] {
  const variants = new Set<string>();
  const trimmed = targetName.trim();
  if (!trimmed) return [];
  variants.add(trimmed);

  // Outside parentheses
  const outside = trimmed.replace(/\([^)]*\)/g, " ").replace(/\s+/g, " ").trim();
  if (outside) {
    variants.add(outside);
    if (outside.includes("/")) {
      for (const part of outside.split("/")) {
        const p = part.trim();
        if (p) variants.add(p);
      }
    }
    if (outside.includes(" - ")) {
      const firstPart = outside.split(" - ")[0]?.trim();
      if (firstPart) variants.add(firstPart);
    }
  }

  // Inside parentheses (split by "/" or ",")
  const matches = trimmed.matchAll(/\(([^)]+)\)/g);
  for (const m of matches) {
    const inner = m[1]?.trim();
    if (!inner) continue;
    variants.add(inner);
    for (const piece of inner.split(/[\/,]/)) {
      const cleanPiece = piece.split(" - ")[0]?.trim();
      if (cleanPiece) variants.add(cleanPiece);
    }
  }

  return [...variants];
}
