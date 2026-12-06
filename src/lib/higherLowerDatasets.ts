import {
  HigherLowerCategoryId,
  HigherLowerItem,
  HigherLowerPair,
} from "./higherLowerTypes";

export interface HigherLowerCategoryMeta {
  id: HigherLowerCategoryId;
  label: string;
  description: string;
  unitLabel: string;
}

export const HIGHER_LOWER_CATEGORIES: HigherLowerCategoryMeta[] = [
  {
    id: "mixto",
    label: "Mixto (Todas por Pares)",
    description:
      "Cada ronda enfrenta 2 tarjetas de la misma categoría elegida al azar.",
    unitLabel: "variado",
  },
  {
    id: "google_searches",
    label: "Búsquedas en Google",
    description: "Volumen estimado de búsquedas mensuales globales.",
    unitLabel: "búsquedas / mes",
  },
  {
    id: "game_sales",
    label: "Ventas de Videojuegos",
    description: "Copias vendidas en la historia por cada título.",
    unitLabel: "copias vendidas",
  },
  {
    id: "followers",
    label: "Seguidores y Creadores",
    description: "Suscriptores de YouTube o seguidores principales en redes.",
    unitLabel: "seguidores / subs",
  },
  {
    id: "box_office",
    label: "Taquilla Mundial de Cine",
    description: "Recaudación global en cines (USD).",
    unitLabel: "USD en taquilla",
  },
  {
    id: "power_level",
    label: "Nivel de Poder (Ficción)",
    description: "Índice comparativo Jogo de personajes de anime, cómics y juegos.",
    unitLabel: "pts de poder",
  },
  {
    id: "population",
    label: "Población de Países",
    description: "Habitantes aproximados por país.",
    unitLabel: "habitantes",
  },
];

function formatMillions(millions: number): string {
  if (millions >= 1000) {
    const b = millions / 1000;
    return `${Number.isInteger(b) ? b : b.toFixed(2)} B`;
  }
  return `${Number.isInteger(millions) ? millions : millions.toFixed(1)} M`;
}

function formatUsdMillions(millions: number): string {
  if (millions >= 1000) {
    return `$${(millions / 1000).toFixed(2)} B`;
  }
  return `$${Math.round(millions)} M`;
}

function buildItems(
  categoryId: HigherLowerCategoryId,
  categoryLabel: string,
  unitLabel: string,
  entries: Array<{
    id: string;
    name: string;
    subtitle: string;
    value: number;
    displayValue: string;
  }>
): HigherLowerItem[] {
  return entries.map((e) => ({
    ...e,
    categoryId,
    categoryLabel,
    unitLabel,
  }));
}

export const HIGHER_LOWER_ITEMS: HigherLowerItem[] = [
  // 1. Google Searches (monthly global millions)
  ...buildItems("google_searches", "Búsquedas en Google", "búsquedas / mes", [
    { id: "gs-youtube", name: "YouTube", subtitle: "Plataforma de video", value: 1200, displayValue: formatMillions(1200) },
    { id: "gs-facebook", name: "Facebook", subtitle: "Red social", value: 650, displayValue: formatMillions(650) },
    { id: "gs-whatsapp", name: "WhatsApp Web", subtitle: "Mensajería", value: 510, displayValue: formatMillions(510) },
    { id: "gs-chatgpt", name: "ChatGPT", subtitle: "Inteligencia Artificial", value: 420, displayValue: formatMillions(420) },
    { id: "gs-instagram", name: "Instagram", subtitle: "Red social", value: 380, displayValue: formatMillions(380) },
    { id: "gs-amazon", name: "Amazon", subtitle: "Comercio electrónico", value: 340, displayValue: formatMillions(340) },
    { id: "gs-netflix", name: "Netflix", subtitle: "Streaming", value: 210, displayValue: formatMillions(210) },
    { id: "gs-tiktok", name: "TikTok", subtitle: "Videos cortos", value: 185, displayValue: formatMillions(185) },
    { id: "gs-spotify", name: "Spotify", subtitle: "Música en streaming", value: 135, displayValue: formatMillions(135) },
    { id: "gs-roblox", name: "Roblox", subtitle: "Videojuego / plataforma", value: 98, displayValue: formatMillions(98) },
    { id: "gs-minecraft", name: "Minecraft", subtitle: "Videojuego", value: 82, displayValue: formatMillions(82) },
    { id: "gs-messi", name: "Lionel Messi", subtitle: "Futbolista", value: 64, displayValue: formatMillions(64) },
    { id: "gs-cristiano", name: "Cristiano Ronaldo", subtitle: "Futbolista", value: 61, displayValue: formatMillions(61) },
    { id: "gs-taylor", name: "Taylor Swift", subtitle: "Cantante", value: 54, displayValue: formatMillions(54) },
    { id: "gs-fortnite", name: "Fortnite", subtitle: "Battle Royale", value: 46, displayValue: formatMillions(46) },
    { id: "gs-pokemon", name: "Pokémon", subtitle: "Franquicia", value: 39, displayValue: formatMillions(39) },
    { id: "gs-bitcoin", name: "Bitcoin", subtitle: "Criptomoneda", value: 35, displayValue: formatMillions(35) },
    { id: "gs-realmadrid", name: "Real Madrid", subtitle: "Club de fútbol", value: 31, displayValue: formatMillions(31) },
    { id: "gs-elon", name: "Elon Musk", subtitle: "Empresario", value: 27, displayValue: formatMillions(27) },
    { id: "gs-dragonball", name: "Dragon Ball", subtitle: "Anime / Manga", value: 22, displayValue: formatMillions(22) },
    { id: "gs-shakira", name: "Shakira", subtitle: "Cantante", value: 18.5, displayValue: formatMillions(18.5) },
    { id: "gs-nasa", name: "NASA", subtitle: "Agencia espacial", value: 16.2, displayValue: formatMillions(16.2) },
    { id: "gs-onepiece", name: "One Piece", subtitle: "Anime / Manga", value: 14.8, displayValue: formatMillions(14.8) },
    { id: "gs-harrypotter", name: "Harry Potter", subtitle: "Saga literaria y cine", value: 13.4, displayValue: formatMillions(13.4) },
    { id: "gs-karolg", name: "Karol G", subtitle: "Cantante", value: 11.2, displayValue: formatMillions(11.2) },
  ]),

  // 2. Video Game Sales (millions of copies)
  ...buildItems("game_sales", "Ventas de Videojuegos", "copias vendidas", [
    { id: "gm-tetris", name: "Tetris", subtitle: "Puzzle clásico (todas versiones)", value: 520, displayValue: formatMillions(520) },
    { id: "gm-minecraft", name: "Minecraft", subtitle: "Mojang (2011)", value: 300, displayValue: formatMillions(300) },
    { id: "gm-gtav", name: "Grand Theft Auto V", subtitle: "Rockstar Games (2013)", value: 205, displayValue: formatMillions(205) },
    { id: "gm-wiisports", name: "Wii Sports", subtitle: "Nintendo (2006)", value: 82.9, displayValue: formatMillions(82.9) },
    { id: "gm-pubg", name: "PUBG: Battlegrounds", subtitle: "Krafton (2017)", value: 75, displayValue: formatMillions(75) },
    { id: "gm-mk8", name: "Mario Kart 8 + Deluxe", subtitle: "Nintendo (2014/2017)", value: 72.7, displayValue: formatMillions(72.7) },
    { id: "gm-rdr2", name: "Red Dead Redemption 2", subtitle: "Rockstar Games (2018)", value: 67, displayValue: formatMillions(67) },
    { id: "gm-skyrim", name: "The Elder Scrolls V: Skyrim", subtitle: "Bethesda (2011)", value: 60, displayValue: formatMillions(60) },
    { id: "gm-terraria", name: "Terraria", subtitle: "Re-Logic (2011)", value: 58.7, displayValue: formatMillions(58.7) },
    { id: "gm-witcher3", name: "The Witcher 3: Wild Hunt", subtitle: "CD Projekt Red (2015)", value: 50, displayValue: formatMillions(50) },
    { id: "gm-pkmn-rb", name: "Pokémon Rojo / Azul / Verde", subtitle: "Game Boy (1996)", value: 47.5, displayValue: formatMillions(47.5) },
    { id: "gm-acnh", name: "Animal Crossing: New Horizons", subtitle: "Nintendo Switch (2020)", value: 46.4, displayValue: formatMillions(46.4) },
    { id: "gm-smash", name: "Super Smash Bros. Ultimate", subtitle: "Nintendo Switch (2018)", value: 35.1, displayValue: formatMillions(35.1) },
    { id: "gm-botw", name: "Zelda: Breath of the Wild", subtitle: "Nintendo (2017)", value: 33.9, displayValue: formatMillions(33.9) },
    { id: "gm-hogwarts", name: "Hogwarts Legacy", subtitle: "Avalanche / WB (2023)", value: 30.5, displayValue: formatMillions(30.5) },
    { id: "gm-cyberpunk", name: "Cyberpunk 2077", subtitle: "CD Projekt Red (2020)", value: 30, displayValue: formatMillions(30) },
    { id: "gm-elden", name: "Elden Ring", subtitle: "FromSoftware (2022)", value: 28.6, displayValue: formatMillions(28.6) },
    { id: "gm-gtasa", name: "GTA: San Andreas", subtitle: "Rockstar Games (2004)", value: 27.5, displayValue: formatMillions(27.5) },
    { id: "gm-gow", name: "God of War (2018)", subtitle: "Santa Monica Studio", value: 23, displayValue: formatMillions(23) },
    { id: "gm-tlou", name: "The Last of Us (Original)", subtitle: "Naughty Dog (2013)", value: 20, displayValue: formatMillions(20) },
    { id: "gm-re2", name: "Resident Evil 2 Remake", subtitle: "Capcom (2019)", value: 14.5, displayValue: formatMillions(14.5) },
    { id: "gm-hollow", name: "Hollow Knight", subtitle: "Team Cherry (2017)", value: 10, displayValue: formatMillions(10) },
    { id: "gm-smo", name: "Super Mario Odyssey", subtitle: "Nintendo (2017)", value: 28.5, displayValue: formatMillions(28.5) },
    { id: "gm-ds3", name: "Dark Souls III", subtitle: "FromSoftware (2016)", value: 10.5, displayValue: formatMillions(10.5) },
    { id: "gm-tekken7", name: "Tekken 7", subtitle: "Bandai Namco (2015)", value: 12, displayValue: formatMillions(12) },
    { id: "gm-mk11", name: "Mortal Kombat 11", subtitle: "NetherRealm (2019)", value: 15, displayValue: formatMillions(15) },
    { id: "gm-persona5", name: "Persona 5 (+ Royal)", subtitle: "Atlus (2016/2019)", value: 10.2, displayValue: formatMillions(10.2) },
    { id: "gm-halo3", name: "Halo 3", subtitle: "Bungie (2007)", value: 14.5, displayValue: formatMillions(14.5) },
    { id: "gm-undertale", name: "Undertale", subtitle: "Toby Fox (2015)", value: 5.5, displayValue: formatMillions(5.5) },
    { id: "gm-ff7", name: "Final Fantasy VII (Original)", subtitle: "Square (1997)", value: 14.4, displayValue: formatMillions(14.4) },
  ]),

  // 3. Followers / Subscribers (millions)
  ...buildItems("followers", "Seguidores y Creadores", "seguidores / subs", [
    { id: "fl-cr7", name: "Cristiano Ronaldo (Instagram)", subtitle: "Cuenta personal", value: 645, displayValue: formatMillions(645) },
    { id: "fl-messi", name: "Lionel Messi (Instagram)", subtitle: "Cuenta personal", value: 504, displayValue: formatMillions(504) },
    { id: "fl-selena", name: "Selena Gomez (Instagram)", subtitle: "Cantante y actriz", value: 423, displayValue: formatMillions(423) },
    { id: "fl-rock", name: "Dwayne Johnson (Instagram)", subtitle: "Actor / The Rock", value: 394, displayValue: formatMillions(394) },
    { id: "fl-mrbeast", name: "MrBeast (YouTube)", subtitle: "Canal principal", value: 340, displayValue: formatMillions(340) },
    { id: "fl-tseries", name: "T-Series (YouTube)", subtitle: "Sello musical", value: 282, displayValue: formatMillions(282) },
    { id: "fl-taylor", name: "Taylor Swift (Instagram)", subtitle: "Cantante", value: 283, displayValue: formatMillions(283) },
    { id: "fl-khabylame", name: "Khaby Lame (TikTok)", subtitle: "Creador de contenido", value: 162, displayValue: formatMillions(162) },
    { id: "fl-pewdiepie", name: "PewDiePie (YouTube)", subtitle: "Creador de contenido", value: 110, displayValue: formatMillions(110) },
    { id: "fl-nasa", name: "NASA (Instagram)", subtitle: "Agencia espacial", value: 97, displayValue: formatMillions(97) },
    { id: "fl-luisito", name: "Luisito Comunica (YouTube)", subtitle: "Viajes y blogs", value: 43.8, displayValue: formatMillions(43.8) },
    { id: "fl-fernanfloo", name: "Fernanfloo (YouTube)", subtitle: "Gaming / Entretenimiento", value: 48.1, displayValue: formatMillions(48.1) },
    { id: "fl-rubius", name: "elrubiusOMG (YouTube)", subtitle: "Creador español", value: 40.5, displayValue: formatMillions(40.5) },
    { id: "fl-auron", name: "AuronPlay (YouTube)", subtitle: "Canal principal", value: 29.3, displayValue: formatMillions(29.3) },
    { id: "fl-ibai", name: "Ibai Llanos (Twitch)", subtitle: "Streamer", value: 17.2, displayValue: formatMillions(17.2) },
    { id: "fl-vegetta", name: "VEGETTA777 (YouTube)", subtitle: "Gaming", value: 34.4, displayValue: formatMillions(34.4) },
    { id: "fl-bizarrap", name: "Bizarrap (YouTube)", subtitle: "Productor musical", value: 22.9, displayValue: formatMillions(22.9) },
    { id: "fl-shakira-ig", name: "Shakira (Instagram)", subtitle: "Cantante colombiana", value: 90.8, displayValue: formatMillions(90.8) },
  ]),

  // 4. Worldwide Box Office (USD millions)
  ...buildItems("box_office", "Taquilla Mundial de Cine", "USD en taquilla", [
    { id: "bo-avatar", name: "Avatar (2009)", subtitle: "James Cameron", value: 2923, displayValue: formatUsdMillions(2923) },
    { id: "bo-endgame", name: "Avengers: Endgame (2019)", subtitle: "Marvel Studios", value: 2799, displayValue: formatUsdMillions(2799) },
    { id: "bo-avatar2", name: "Avatar: El Camino del Agua (2022)", subtitle: "James Cameron", value: 2320, displayValue: formatUsdMillions(2320) },
    { id: "bo-titanic", name: "Titanic (1997)", subtitle: "James Cameron", value: 2264, displayValue: formatUsdMillions(2264) },
    { id: "bo-sw7", name: "Star Wars: El Despertar de la Fuerza", subtitle: "Lucasfilm (2015)", value: 2071, displayValue: formatUsdMillions(2071) },
    { id: "bo-nwh", name: "Spider-Man: No Way Home (2021)", subtitle: "Sony / Marvel", value: 1922, displayValue: formatUsdMillions(1922) },
    { id: "bo-insideout2", name: "Intensamente 2 (2024)", subtitle: "Pixar", value: 1698, displayValue: formatUsdMillions(1698) },
    { id: "bo-jurassic", name: "Jurassic World (2015)", subtitle: "Universal", value: 1671, displayValue: formatUsdMillions(1671) },
    { id: "bo-lionking19", name: "El Rey León (2019)", subtitle: "Disney", value: 1663, displayValue: formatUsdMillions(1663) },
    { id: "bo-topgun", name: "Top Gun: Maverick (2022)", subtitle: "Paramount", value: 1495, displayValue: formatUsdMillions(1495) },
    { id: "bo-frozen2", name: "Frozen II (2019)", subtitle: "Disney", value: 1453, displayValue: formatUsdMillions(1453) },
    { id: "bo-barbie", name: "Barbie (2023)", subtitle: "Warner Bros", value: 1446, displayValue: formatUsdMillions(1446) },
    { id: "bo-mario", name: "Super Mario Bros: La Película (2023)", subtitle: "Illumination / Nintendo", value: 1362, displayValue: formatUsdMillions(1362) },
    { id: "bo-deadpool3", name: "Deadpool & Wolverine (2024)", subtitle: "Marvel Studios", value: 1338, displayValue: formatUsdMillions(1338) },
    { id: "bo-joker", name: "Joker (2019)", subtitle: "DC / Warner Bros", value: 1078, displayValue: formatUsdMillions(1078) },
    { id: "bo-toystory4", name: "Toy Story 4 (2019)", subtitle: "Pixar", value: 1073, displayValue: formatUsdMillions(1073) },
    { id: "bo-darkknight", name: "El Caballero de la Noche (2008)", subtitle: "Christopher Nolan", value: 1008, displayValue: formatUsdMillions(1008) },
    { id: "bo-oppenheimer", name: "Oppenheimer (2023)", subtitle: "Christopher Nolan", value: 976, displayValue: formatUsdMillions(976) },
    { id: "bo-shrek2", name: "Shrek 2 (2004)", subtitle: "DreamWorks", value: 935, displayValue: formatUsdMillions(935) },
    { id: "bo-coco", name: "Coco (2017)", subtitle: "Pixar", value: 814, displayValue: formatUsdMillions(814) },
  ]),

  // 5. Fictional Power Level (Jogo comparative index)
  ...buildItems("power_level", "Nivel de Poder (Ficción)", "pts de poder", [
    { id: "pw-zeno", name: "Zeno-Sama", subtitle: "Dragon Ball Super", value: 10000, displayValue: "10,000 pts" },
    { id: "pw-whis", name: "Whis", subtitle: "Dragon Ball Super (Ángel)", value: 9600, displayValue: "9,600 pts" },
    { id: "pw-beerus", name: "Beerus (Bills)", subtitle: "Dios de la Destrucción", value: 9350, displayValue: "9,350 pts" },
    { id: "pw-arceus", name: "Arceus", subtitle: "Pokémon (Creador)", value: 9200, displayValue: "9,200 pts" },
    { id: "pw-vegito", name: "Vegito Blue", subtitle: "Dragon Ball Super", value: 9050, displayValue: "9,050 pts" },
    { id: "pw-freezer-black", name: "Black Freezer", subtitle: "Dragon Ball Super", value: 8900, displayValue: "8,900 pts" },
    { id: "pw-gohan-beast", name: "Gohan Beast", subtitle: "Dragon Ball Super", value: 8750, displayValue: "8,750 pts" },
    { id: "pw-goku", name: "Goku (Ultra Instinto)", subtitle: "Dragon Ball Super", value: 8600, displayValue: "8,600 pts" },
    { id: "pw-vegeta", name: "Vegeta (Ultra Ego)", subtitle: "Dragon Ball Super", value: 8450, displayValue: "8,450 pts" },
    { id: "pw-broly", name: "Broly (Super Saiyajin Full Power)", subtitle: "Dragon Ball Super", value: 8300, displayValue: "8,300 pts" },
    { id: "pw-saitama", name: "Saitama", subtitle: "One Punch Man", value: 8200, displayValue: "8,200 pts" },
    { id: "pw-piccolo-orange", name: "Orange Piccolo", subtitle: "Dragon Ball Super", value: 7950, displayValue: "7,950 pts" },
    { id: "pw-superman", name: "Superman", subtitle: "DC Comics", value: 7800, displayValue: "7,800 pts" },
    { id: "pw-thanos", name: "Thanos (con Guantelete)", subtitle: "Marvel Comics", value: 7500, displayValue: "7,500 pts" },
    { id: "pw-sungjinwoo", name: "Sung Jinwoo (Monarca)", subtitle: "Solo Leveling", value: 6900, displayValue: "6,900 pts" },
    { id: "pw-thor", name: "Thor (Stormbreaker)", subtitle: "Marvel Comics", value: 6400, displayValue: "6,400 pts" },
    { id: "pw-aizen", name: "Sosuke Aizen (Hōgyoku)", subtitle: "Bleach", value: 6150, displayValue: "6,150 pts" },
    { id: "pw-kratos", name: "Kratos", subtitle: "God of War", value: 5900, displayValue: "5,900 pts" },
    { id: "pw-ichigo", name: "Ichigo Kurosaki (Bankai)", subtitle: "Bleach", value: 5400, displayValue: "5,400 pts" },
    { id: "pw-naruto", name: "Naruto (Modo Barión)", subtitle: "Naruto Shippuden", value: 5100, displayValue: "5,100 pts" },
    { id: "pw-sasuke", name: "Sasuke Uchiha (Rinnegan)", subtitle: "Naruto Shippuden", value: 4900, displayValue: "4,900 pts" },
    { id: "pw-madara", name: "Madara Uchiha (Sabio)", subtitle: "Naruto Shippuden", value: 4700, displayValue: "4,700 pts" },
    { id: "pw-hashirama", name: "Hashirama Senju", subtitle: "Naruto (Primer Hokage)", value: 4550, displayValue: "4,550 pts" },
    { id: "pw-gojo", name: "Satoru Gojo", subtitle: "Jujutsu Kaisen", value: 4400, displayValue: "4,400 pts" },
    { id: "pw-sukuna", name: "Ryomen Sukuna (20 Dedos)", subtitle: "Jujutsu Kaisen", value: 4300, displayValue: "4,300 pts" },
    { id: "pw-nagato", name: "Nagato / Pain", subtitle: "Naruto Shippuden (Akatsuki)", value: 4200, displayValue: "4,200 pts" },
    { id: "pw-luffy", name: "Monkey D. Luffy (Gear 5)", subtitle: "One Piece", value: 4100, displayValue: "4,100 pts" },
    { id: "pw-kaido", name: "Kaido", subtitle: "One Piece (Yonko)", value: 4000, displayValue: "4,000 pts" },
    { id: "pw-shanks", name: "Shanks", subtitle: "One Piece (Yonko)", value: 3950, displayValue: "3,950 pts" },
    { id: "pw-itachi", name: "Itachi Uchiha", subtitle: "Naruto Shippuden (Akatsuki)", value: 3800, displayValue: "3,800 pts" },
    { id: "pw-minato", name: "Minato Namikaze", subtitle: "Naruto (Cuarto Hokage)", value: 3700, displayValue: "3,700 pts" },
    { id: "pw-mewtwo", name: "Mewtwo", subtitle: "Pokémon", value: 3600, displayValue: "3,600 pts" },
    { id: "pw-meruem", name: "Meruem", subtitle: "Hunter x Hunter", value: 3350, displayValue: "3,350 pts" },
    { id: "pw-zoro", name: "Roronoa Zoro (Rey del Infierno)", subtitle: "One Piece", value: 3150, displayValue: "3,150 pts" },
    { id: "pw-yuta", name: "Yuta Okkotsu", subtitle: "Jujutsu Kaisen", value: 3000, displayValue: "3,000 pts" },
    { id: "pw-ironman", name: "Iron Man (Bleeding Edge)", subtitle: "Marvel", value: 2900, displayValue: "2,900 pts" },
    { id: "pw-kakashi", name: "Kakashi Hatake", subtitle: "Naruto Shippuden", value: 2700, displayValue: "2,700 pts" },
    { id: "pw-deku", name: "Izuku Midoriya (Deku)", subtitle: "My Hero Academia", value: 2500, displayValue: "2,500 pts" },
    { id: "pw-eren", name: "Eren Yeager (Titán)", subtitle: "Attack on Titan", value: 2100, displayValue: "2,100 pts" },
    { id: "pw-kokushibo", name: "Kokushibo (Luna 1)", subtitle: "Demon Slayer", value: 1900, displayValue: "1,900 pts" },
    { id: "pw-muzan", name: "Muzan Kibutsuji", subtitle: "Demon Slayer", value: 1850, displayValue: "1,850 pts" },
    { id: "pw-spiderman", name: "Spider-Man", subtitle: "Marvel", value: 1650, displayValue: "1,650 pts" },
    { id: "pw-killua", name: "Killua Zoldyck", subtitle: "Hunter x Hunter", value: 1450, displayValue: "1,450 pts" },
    { id: "pw-rengoku", name: "Kyojuro Rengoku", subtitle: "Demon Slayer", value: 1300, displayValue: "1,300 pts" },
    { id: "pw-tanjiro", name: "Tanjiro Kamado", subtitle: "Demon Slayer", value: 1200, displayValue: "1,200 pts" },
    { id: "pw-levi", name: "Levi Ackerman", subtitle: "Attack on Titan", value: 950, displayValue: "950 pts" },
    { id: "pw-batman", name: "Batman (sin prep)", subtitle: "DC Comics", value: 620, displayValue: "620 pts" },
    { id: "pw-pikachu", name: "Pikachu", subtitle: "Pokémon", value: 480, displayValue: "480 pts" },
    { id: "pw-giorno", name: "Giorno Giovanna (GER)", subtitle: "JoJo's Bizarre Adventure", value: 8800, displayValue: "8,800 pts" },
    { id: "pw-dante", name: "Dante (Sin Devil Trigger)", subtitle: "Devil May Cry", value: 5700, displayValue: "5,700 pts" },
    { id: "pw-malenia", name: "Malenia (Diosa Putrefacción)", subtitle: "Elden Ring", value: 4650, displayValue: "4,650 pts" },
    { id: "pw-sephiroth", name: "Sephiroth", subtitle: "Final Fantasy VII", value: 5300, displayValue: "5,300 pts" },
    { id: "pw-mob", name: "Shigeo Kageyama (Mob 100%)", subtitle: "Mob Psycho 100", value: 4800, displayValue: "4,800 pts" },
    { id: "pw-yhwach", name: "Yhwach (The Almighty)", subtitle: "Bleach", value: 7200, displayValue: "7,200 pts" },
    { id: "pw-netero", name: "Isaac Netero", subtitle: "Hunter x Hunter", value: 2800, displayValue: "2,800 pts" },
    { id: "pw-makima", name: "Makima", subtitle: "Chainsaw Man", value: 3500, displayValue: "3,500 pts" },
    { id: "pw-frieren", name: "Frieren", subtitle: "Frieren: Beyond Journey's End", value: 3250, displayValue: "3,250 pts" },
    { id: "pw-raiden-shogun", name: "Raiden Shogun", subtitle: "Genshin Impact", value: 4150, displayValue: "4,150 pts" },
    { id: "pw-doomslayer", name: "Doom Slayer", subtitle: "DOOM", value: 5600, displayValue: "5,600 pts" },
    { id: "pw-link", name: "Link (Tears of the Kingdom)", subtitle: "The Legend of Zelda", value: 2350, displayValue: "2,350 pts" },
    { id: "pw-sans", name: "Sans", subtitle: "Undertale", value: 1750, displayValue: "1,750 pts" },
    { id: "pw-leon", name: "Leon S. Kennedy", subtitle: "Resident Evil", value: 540, displayValue: "540 pts" },
    { id: "pw-arthur", name: "Arthur Morgan", subtitle: "Red Dead Redemption 2", value: 320, displayValue: "320 pts" },
    { id: "pw-edward", name: "Edward Elric", subtitle: "Fullmetal Alchemist", value: 1100, displayValue: "1,100 pts" },
    { id: "pw-lelouch", name: "Lelouch vi Britannia", subtitle: "Code Geass (Geass)", value: 1350, displayValue: "1,350 pts" },
    { id: "pw-asta", name: "Asta", subtitle: "Black Clover (Antimagia)", value: 3400, displayValue: "3,400 pts" },
    { id: "pw-seiya", name: "Seiya de Pegaso", subtitle: "Saint Seiya (Armadura Divina)", value: 6600, displayValue: "6,600 pts" },
    { id: "pw-kirito", name: "Kirito (Star King)", subtitle: "Sword Art Online", value: 1800, displayValue: "1,800 pts" },
    { id: "pw-kaneki", name: "Ken Kaneki (Rey de un Ojo)", subtitle: "Tokyo Ghoul", value: 1550, displayValue: "1,550 pts" },
    { id: "pw-sonic", name: "Super Sonic", subtitle: "Sonic the Hedgehog", value: 5500, displayValue: "5,500 pts" },
    { id: "pw-mario", name: "Mario (Estrella)", subtitle: "Super Mario", value: 1400, displayValue: "1,400 pts" },
    { id: "pw-masterchief", name: "Master Chief", subtitle: "Halo", value: 850, displayValue: "850 pts" },
    { id: "pw-geralt", name: "Geralt de Rivia", subtitle: "The Witcher", value: 1050, displayValue: "1,050 pts" },
    { id: "pw-joker-p5", name: "Joker (Satanael)", subtitle: "Persona 5", value: 4950, displayValue: "4,950 pts" },
    { id: "pw-hornet", name: "Hornet", subtitle: "Hollow Knight", value: 780, displayValue: "780 pts" },
    { id: "pw-scorpion", name: "Scorpion", subtitle: "Mortal Kombat", value: 1600, displayValue: "1,600 pts" },
    { id: "pw-akuma", name: "Akuma (Oni)", subtitle: "Street Fighter", value: 2200, displayValue: "2,200 pts" },
    { id: "pw-aurelion", name: "Aurelion Sol", subtitle: "League of Legends", value: 8950, displayValue: "8,950 pts" },
  ]),

  // 6. Country Population (millions)
  ...buildItems("population", "Población de Países", "habitantes", [
    { id: "pop-india", name: "India", subtitle: "Asia", value: 1441, displayValue: formatMillions(1441) },
    { id: "pop-china", name: "China", subtitle: "Asia", value: 1410, displayValue: formatMillions(1410) },
    { id: "pop-usa", name: "Estados Unidos", subtitle: "América del Norte", value: 336, displayValue: formatMillions(336) },
    { id: "pop-indonesia", name: "Indonesia", subtitle: "Sudeste Asiático", value: 279, displayValue: formatMillions(279) },
    { id: "pop-brasil", name: "Brasil", subtitle: "Sudamérica", value: 217, displayValue: formatMillions(217) },
    { id: "pop-mexico", name: "México", subtitle: "Norteamérica", value: 129, displayValue: formatMillions(129) },
    { id: "pop-japon", name: "Japón", subtitle: "Asia", value: 123, displayValue: formatMillions(123) },
    { id: "pop-egipto", name: "Egipto", subtitle: "África", value: 114, displayValue: formatMillions(114) },
    { id: "pop-alemania", name: "Alemania", subtitle: "Europa", value: 84, displayValue: formatMillions(84) },
    { id: "pop-uk", name: "Reino Unido", subtitle: "Europa", value: 68, displayValue: formatMillions(68) },
    { id: "pop-francia", name: "Francia", subtitle: "Europa", value: 66, displayValue: formatMillions(66) },
    { id: "pop-italia", name: "Italia", subtitle: "Europa", value: 58.8, displayValue: formatMillions(58.8) },
    { id: "pop-colombia", name: "Colombia", subtitle: "Sudamérica", value: 52.6, displayValue: formatMillions(52.6) },
    { id: "pop-corea", name: "Corea del Sur", subtitle: "Asia", value: 51.7, displayValue: formatMillions(51.7) },
    { id: "pop-espana", name: "España", subtitle: "Europa", value: 48.6, displayValue: formatMillions(48.6) },
    { id: "pop-argentina", name: "Argentina", subtitle: "Sudamérica", value: 46.8, displayValue: formatMillions(46.8) },
    { id: "pop-canada", name: "Canadá", subtitle: "Norteamérica", value: 40.5, displayValue: formatMillions(40.5) },
    { id: "pop-peru", name: "Perú", subtitle: "Sudamérica", value: 34.4, displayValue: formatMillions(34.4) },
    { id: "pop-australia", name: "Australia", subtitle: "Oceanía", value: 26.7, displayValue: formatMillions(26.7) },
    { id: "pop-chile", name: "Chile", subtitle: "Sudamérica", value: 19.7, displayValue: formatMillions(19.7) },
    { id: "pop-uruguay", name: "Uruguay", subtitle: "Sudamérica", value: 3.4, displayValue: formatMillions(3.4) },
  ]),
];

export function getItemsForCategory(
  categoryId: HigherLowerCategoryId
): HigherLowerItem[] {
  if (categoryId === "mixto") {
    return [...HIGHER_LOWER_ITEMS];
  }
  return HIGHER_LOWER_ITEMS.filter((i) => i.categoryId === categoryId);
}

export function buildMixedMatchPairs(count = 24): HigherLowerPair[] {
  const baseCats = HIGHER_LOWER_CATEGORIES.filter((c) => c.id !== "mixto").map(
    (c) => c.id
  );
  const pools = new Map<HigherLowerCategoryId, HigherLowerItem[]>();
  for (const catId of baseCats) {
    pools.set(
      catId,
      HIGHER_LOWER_ITEMS.filter((i) => i.categoryId === catId)
    );
  }

  const pairs: HigherLowerPair[] = [];
  const usedKeys = new Set<string>();

  for (let round = 0; round < count; round++) {
    const catId = baseCats[Math.floor(Math.random() * baseCats.length)];
    const catItems = pools.get(catId) ?? [];
    if (catItems.length < 2) continue;

    let chosenA = catItems[0];
    let chosenB = catItems[1];
    for (let attempt = 0; attempt < 20; attempt++) {
      const idxA = Math.floor(Math.random() * catItems.length);
      let idxB = Math.floor(Math.random() * catItems.length);
      if (idxB === idxA) idxB = (idxA + 1) % catItems.length;
      const a = catItems[idxA];
      const b = catItems[idxB];
      const key = `${a.id}|${b.id}`;
      if (!usedKeys.has(key)) {
        chosenA = a;
        chosenB = b;
        usedKeys.add(key);
        break;
      }
    }
    pairs.push({ a: chosenA, b: chosenB });
  }
  return pairs;
}

export function getCategoryMeta(
  categoryId: HigherLowerCategoryId
): HigherLowerCategoryMeta {
  return (
    HIGHER_LOWER_CATEGORIES.find((c) => c.id === categoryId) ??
    HIGHER_LOWER_CATEGORIES[0]
  );
}
