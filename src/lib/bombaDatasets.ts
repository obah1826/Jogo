export interface BombaCategoryPack {
  id: string;
  label: string;
  description: string;
  prompts: string[];
}

export const BOMBA_CATEGORY_PACKS: BombaCategoryPack[] = [
  {
    id: "cotidiano",
    label: "Cultura General y Vida Diaria",
    description: "Marcas, países, comidas, profesiones y cosas del día a día.",
    prompts: [
      "Marcas de autos",
      "Países de Europa",
      "Capitales del mundo",
      "Frutas",
      "Comidas rápidas",
      "Profesiones u oficios",
      "Deportes olímpicos",
      "Cosas que hay en un baño",
      "Cosas que llevas a la playa",
      "Marcas de ropa o tenis",
      "Instrumentos musicales",
      "Animales marinos",
      "Sabores de helado",
      "Aplicaciones del celular",
      "Redes o medios de transporte",
      "Cosas que encuentras en una cocina",
      "Marcas de tecnología",
      "Razas de perro",
    ],
  },
  {
    id: "entretenimiento",
    label: "Cine, Series y Música",
    description: "Películas famosas, plataformas, cantantes y villanos.",
    prompts: [
      "Películas de Pixar o Disney",
      "Series famosas de Netflix",
      "Villanos icónicos del cine",
      "Superhéroes de Marvel o DC",
      "Cantantes de pop o rock",
      "Películas de terror",
      "Películas ganadoras del Óscar",
      "Actores famosos de Hollywood",
      "Bandas musicales históricas",
      "Dibujos animados de la infancia",
      "Canciones famosas en español",
      "Películas de ciencia ficción",
      "Personajes de Harry Potter",
      "Personajes de Star Wars",
      "Comedias románticas famosas",
    ],
  },
  {
    id: "anime_gaming",
    label: "Anime y Videojuegos",
    description: "30 animes, shonen, Pokémon, sagas gamer y personajes icónicos.",
    prompts: [
      "Animes famosos",
      "Personajes de Dragon Ball",
      "Personajes de Naruto",
      "Personajes de One Piece",
      "Personajes de Bleach",
      "Personajes de Jujutsu Kaisen",
      "Personajes de Attack on Titan",
      "Personajes de Demon Slayer",
      "Personajes de Hunter x Hunter",
      "Personajes de Chainsaw Man o My Hero Academia",
      "Personajes de JoJo's Bizarre Adventure",
      "Animes Shōnen clásicos (pre-2010)",
      "Animes modernos (2015 en adelante)",
      "Pokémon de la 1ª generación",
      "Videojuegos de PlayStation",
      "Videojuegos multijugador online",
      "Personajes de Super Mario",
      "Personajes de The Legend of Zelda",
      "Personajes de Mortal Kombat",
      "Personajes de Street Fighter o Tekken",
      "Personajes de Resident Evil",
      "Personajes de Genshin Impact",
      "Jefes difíciles de Elden Ring o Dark Souls",
      "Personajes de God of War",
      "Personajes de GTA o Red Dead Redemption",
      "Personajes de Final Fantasy",
      "Personajes de Hollow Knight o Undertale",
      "Personajes de Fullmetal Alchemist o Death Note",
      "Personajes de One Punch Man o Mob Psycho",
      "Personajes de Solo Leveling o Frieren",
      "Personajes de Black Clover o Tokyo Ghoul",
      "Personajes de Haikyuu o Blue Lock",
      "Personajes de Saint Seiya, Inuyasha o Yu-Gi-Oh!",
      "Personajes de Evangelion, Cowboy Bebop o Code Geass",
      "Personajes de The Witcher o Cyberpunk 2077",
      "Personajes de Halo o Metal Gear Solid",
      "Personajes de Devil May Cry o Persona",
      "Personajes de Silent Hill o Assassin's Creed",
      "Personajes de Sonic, Overwatch o Apex Legends",
      "Juegos de Nintendo",
      "Campeones o agentes de LoL / Valorant",
      "Consolas de videojuegos",
      "Técnicas o poderes de anime",
      "Sagas de disparos (Shooters)",
      "Estudios desarrolladores de juegos",
    ],
  },
  {
    id: "latam",
    label: "Colombia y Latinoamérica",
    description: "Comida típica, ciudades, artistas y fútbol regional.",
    prompts: [
      "Comidas típicas colombianas",
      "Ciudades de Colombia",
      "Países de Latinoamérica",
      "Artistas de reggaetón o urbano",
      "Equipos de fútbol sudamericanos",
      "Cantantes colombianos",
      "Frutas tropicales",
      "Novelas o series latinas",
      "Lugares turísticos de Latinoamérica",
      "Bebidas típicas de la región",
      "Jugadores de fútbol latinos",
      "Festivales o carnavales",
      "Salsas o acompañamientos de mesa",
      "Palabras o jergas colombianas",
      "Artistas de salsa o vallenato",
    ],
  },
  {
    id: "fiesta",
    label: "Situaciones de Grupo",
    description: "Prompts creativos para pensar rápido bajo presión.",
    prompts: [
      "Excusas para llegar tarde",
      "Cosas que nunca harías en una primera cita",
      "Mentiras típicas que dice todo el mundo",
      "Regalos horribles de cumpleaños",
      "Cosas que haces cuando nadie te ve",
      "Lugares incómodos para quedarse sin batería",
      "Objetos que perderías en una fiesta",
      "Razones para cancelar un plan a última hora",
      "Trabajos que nunca aceptarías",
      "Cosas que compras aunque no necesitas",
      "Apodos graciosos",
      "Sabores de pizza cuestionables",
      "Excusas para no prestar plata",
      "Cosas que te dan miedo de niño",
      "Planes baratos para un domingo",
    ],
  },
];

export function collectBombaPrompts(packIds: string[]): string[] {
  const seen = new Set<string>();
  const prompts: string[] = [];
  for (const id of packIds) {
    const pack = BOMBA_CATEGORY_PACKS.find((p) => p.id === id);
    if (!pack) continue;
    for (const p of pack.prompts) {
      if (!seen.has(p)) {
        seen.add(p);
        prompts.push(p);
      }
    }
  }
  return prompts;
}
