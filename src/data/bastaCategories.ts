export type BastaPackId =
  | "clasicas"
  | "anime_gaming"
  | "cultura_pop"
  | "fiesta_picante"
  | "dificil";

export interface BastaCategory {
  id: string;
  pack: BastaPackId;
  label: string;
}

export interface BastaCategoryPack {
  id: BastaPackId;
  label: string;
  shortLabel: string;
  description: string;
  categories: string[];
}

export const ALL_SPANISH_LETTERS: string[] = [
  "A",
  "B",
  "C",
  "D",
  "E",
  "F",
  "G",
  "H",
  "I",
  "J",
  "K",
  "L",
  "M",
  "N",
  "Ñ",
  "O",
  "P",
  "Q",
  "R",
  "S",
  "T",
  "U",
  "V",
  "W",
  "X",
  "Y",
  "Z",
];

export const DIFFICULT_LETTERS = new Set(["Ñ", "Q", "W", "X", "Y", "Z"]);

export function getActiveBastaLetters(excludeDifficult: boolean): string[] {
  if (!excludeDifficult) return ALL_SPANISH_LETTERS;
  return ALL_SPANISH_LETTERS.filter((l) => !DIFFICULT_LETTERS.has(l));
}

const CLASICAS_LABELS: string[] = [
  "Frutas o verduras",
  "Países del mundo",
  "Animales terrestres",
  "Animales marinos o acuáticos",
  "Profesiones u oficios",
  "Marcas de carros",
  "Marcas de ropa o calzado",
  "Comidas típicas o platos famosos",
  "Bebidas (con o sin alcohol)",
  "Postres o dulces",
  "Colores o tonalidades",
  "Partes del cuerpo humano",
  "Objetos que hay en una cocina",
  "Objetos que hay en un baño",
  "Cosas que llevas a la playa",
  "Cosas que hay en una oficina o colegio",
  "Deportes",
  "Instrumentos musicales",
  "Medios de transporte",
  "Ciudades famosas del mundo",
  "Nombres de hombre",
  "Nombres de mujer",
  "Apellidos comunes",
  "Prendas de vestir o accesorios",
  "Electrodomésticos o aparatos electrónicos",
  "Herramientas de ferretería",
  "Flores, plantas o árboles",
  "Insectos o bichos",
  "Aves",
  "Ingredientes para una pizza o hamburguesa",
  "Cosas redondas",
  "Cosas que son frías",
  "Cosas que son calientes",
  "Cosas que caben en un bolsillo",
  "Cosas que encuentras en un supermercado",
  "Aplicaciones o redes sociales",
  "Marcas de tecnología",
  "Verbos o acciones",
  "Emociones o sentimientos",
  "Lugares a donde ir un fin de semana",
  "Juegos de mesa o infantiles",
  "Sabores de helado o malteada",
  "Cosas que dan miedo o fobia",
  "Cosas que brillan o producen luz",
  "Regalos típicos de cumpleaños",
];

const ANIME_GAMING_LABELS: string[] = [
  "Personajes de anime",
  "Títulos de anime o manga",
  "Videojuegos famosos",
  "Pokémon (de cualquier generación)",
  "Personajes de Dragon Ball",
  "Personajes de Naruto",
  "Personajes de One Piece",
  "Campeones de League of Legends",
  "Agentes, mapas o armas de Valorant",
  "Personajes de videojuegos",
  "Villanos de anime o videojuegos",
  "Poderes, jutsus o habilidades especiales",
  "Armas icónicas de anime o videojuegos",
  "Personajes de Super Mario o Nintendo",
  "Personajes de Resident Evil o juegos de terror",
  "Personajes de Street Fighter, Mortal Kombat o Tekken",
  "Jefes finales (Bosses) memorables",
  "Consolas o dispositivos gamer",
  "Estudios desarrolladores de videojuegos",
  "Géneros de videojuegos o anime",
  "Personajes con cabello rubio o blanco en el anime",
  "Personajes con espada o katana",
  "Mundos, reinos o aldeas ficticias",
  "Mascotas o criaturas acompañantes (ej. Pikachu, Pochita)",
  "Personajes de Jujutsu Kaisen o Demon Slayer",
  "Personajes de Attack on Titan o Death Note",
  "Personajes de Grand Theft Auto o Red Dead",
  "Personajes de Elden Ring o Dark Souls",
  "Personajes de Final Fantasy o Persona",
  "Personajes de Genshin Impact u Overwatch",
  "Frases o gritos famosos de ataque",
  "Objetos curativos o ítems de videojuegos",
  "Mapas, escenarios o biomas de videojuegos",
  "Clanes, gremios u organizaciones ficticias",
  "Transformaciones o power-ups",
  "Juegos multijugador u online famosos",
  "Juegos indie populares",
  "Personajes que usan magia o hechizos",
  "Personajes que son robots, androides o ciborgs",
  "Personajes de anime deportivo (Haikyuu, Blue Lock, etc.)",
  "Canciones, openings o bandas sonoras famosas",
  "Tipos de enemigos comunes (slimes, zombis, etc.)",
  "Términos gamer o jerga de internet (ej. GG, Nerf)",
  "Streamers o creadores de contenido gaming",
  "Personajes que murieron y dolió",
];

const CULTURA_POP_LABELS: string[] = [
  "Películas famosas",
  "Series de televisión o streaming",
  "Superhéroes o villanos de Marvel / DC",
  "Películas o personajes de Disney / Pixar",
  "Cantantes o bandas de rock / pop",
  "Cantantes de reguetón o música urbana",
  "Actores o actrices de Hollywood",
  "Directores de cine famosos",
  "Personajes de Harry Potter",
  "Personajes de Star Wars",
  "Personajes de Los Simpson o caricaturas clásicas",
  "Películas de terror",
  "Películas de comedia",
  "Películas de ciencia ficción o fantasía",
  "Canciones famosas en español",
  "Canciones famosas en inglés",
  "Géneros musicales",
  "Memes o tendencias virales famosas",
  "Personajes de memes o internet",
  "Youtubers o influencers conocidos",
  "Premios, festivales o eventos mundiales",
  "Libros o sagas literarias famosas",
  "Personajes de novelas o libros",
  "Cadenas de comida rápida o restaurantes",
  "Marcas de cerveza, licores o gaseosas",
  "Equipos de fútbol del mundo",
  "Futbolistas o deportistas famosos",
  "Reality shows o programas de concurso",
  "Caricaturas de la infancia (Cartoon Network, Nick, etc.)",
  "Parejas famosas (reales o ficticias)",
  "Villanos de películas",
  "Monstruos o criaturas mitológicas / de cine",
  "Frases icónicas de películas",
  "Plataformas de streaming o sitios web",
  "Personajes de El Señor de los Anillos o Juego de Tronos",
  "Personajes de Stranger Things o Breaking Bad",
  "Canciones para cantar en karaoke",
  "Disfraces típicos de Halloween",
  "Celebridades que caen mal o son polémicas",
  "Cosas que solo pasan en las películas",
];

const FIESTA_PICANTE_LABELS: string[] = [
  "Excusas malas para cancelar una salida",
  "Excusas para llegar tarde al trabajo o clase",
  "Red flags en una primera cita",
  "Cosas que solo haces cuando estás borracho",
  "Lugares pésimos para una primera cita",
  "Lugares pésimos para terminar con alguien",
  "Frases típicas de un ex queriendo volver",
  "Mentiras típicas que le dices a tus papás",
  "Mentiras típicas en una entrevista de trabajo",
  "Cosas que la gente presume en Instagram pero son falsas",
  "Apodos cursis de parejas",
  "Canciones obligatorias de despecho",
  "Cosas que arruinan el momento romántico",
  "Razones absurdas para bloquear a alguien",
  "Cosas que nunca deberías buscar en Google",
  "Cosas que nunca deberías decirle a un policía",
  "Cosas que nunca deberías decir en una cena familiar",
  "Sinónimos o palabras para referirse a estar borracho",
  "Cócteles, tragos o shots",
  "Cosas que pierdes en una fiesta",
  "Síntomas o remedios para la resaca (guayabo)",
  "Cosas que haces cuando nadie te está mirando",
  "Manías raras que tiene la gente",
  "Cosas que te dan vergüenza ajena (cringe)",
  "Regalos terribles para San Valentín",
  "Trabajos en los que nunca trabajarías",
  "Cosas que comprarías si ganaras la lotería hoy",
  "Razones para terminar una relación al instante",
  "Frases que se pueden decir en la mesa y en la cama",
  "Lugares arriesgados para un momento íntimo",
  "Cosas que te arrepientes de hacer después de las 2 a.m.",
  "Tipos de amigos que hay en todo grupo",
  "Señales de que alguien te está mintiendo",
  "Cosas que odias que haga la gente en el cine",
  "Cosas que te sacan de quicio en el tráfico",
  "Peores consejos de amor",
  "Cosas que jamás le prestarías a un amigo",
  "Tipos de borrachos en una fiesta",
  "Cosas que dirías si te encontraras a tu ex en la calle",
  "Prendas o cosas que encuentras en un cuarto desordenado",
];

const DIFICIL_LABELS: string[] = [
  "Capitales del mundo",
  "Elementos de la tabla periódica",
  "Científicos, inventores o filósofos",
  "Inventos que cambiaron la historia",
  "Escritores o poetas clásicos",
  "Pintores o artistas famosos",
  "Monumentos o maravillas del mundo",
  "Ríos, mares u océanos",
  "Montañas, volcanes o desiertos",
  "Civilizaciones o imperios antiguos",
  "Dioses de la mitología (griega, nórdica, egipcia)",
  "Planetas, lunas, estrellas o constelaciones",
  "Huesos, músculos u órganos del cuerpo",
  "Enfermedades o síntomas médicos",
  "Idiomas o lenguas del mundo",
  "Monedas o divisas de países",
  "Guerras o eventos históricos importantes",
  "Presidentes o líderes históricos",
  "Dinosaurios o animales extintos",
  "Piedras preciosas, minerales o metales",
  "Géneros literarios o figuras retóricas",
  "Estilos arquitectónicos o artísticos",
  "Fenómenos naturales o climáticos",
  "Universidades famosas del mundo",
  "Razas de perros",
  "Tipos de quesos o vinos",
  "Palabras esdrújulas",
  'Palabras que terminen en "ción"',
  'Sinónimos de "inteligente" o "rápido"',
  "Fobias reales (con su nombre o descripción)",
];

function buildPackEntries(
  prefix: string,
  pack: BastaPackId,
  labels: string[]
): BastaCategory[] {
  return labels.map((label, index) => ({
    id: `${prefix}-${String(index + 1).padStart(2, "0")}`,
    pack,
    label,
  }));
}

export const BASTA_CATEGORIES: BastaCategory[] = [
  ...buildPackEntries("clasica", "clasicas", CLASICAS_LABELS),
  ...buildPackEntries("anime-gaming", "anime_gaming", ANIME_GAMING_LABELS),
  ...buildPackEntries("cultura-pop", "cultura_pop", CULTURA_POP_LABELS),
  ...buildPackEntries("fiesta-picante", "fiesta_picante", FIESTA_PICANTE_LABELS),
  ...buildPackEntries("dificil", "dificil", DIFICIL_LABELS),
];

export const BASTA_CATEGORY_PACKS: BastaCategoryPack[] = [
  {
    id: "clasicas",
    label: "Clásicas",
    shortLabel: "Clásicas",
    description: "Frutas, países, animales, marcas, profesiones y vida diaria.",
    categories: CLASICAS_LABELS,
  },
  {
    id: "anime_gaming",
    label: "Anime & Videojuegos",
    shortLabel: "Anime & Juegos",
    description: "Personajes, títulos, poderes, villanos, Pokémon y sagas.",
    categories: ANIME_GAMING_LABELS,
  },
  {
    id: "cultura_pop",
    label: "Cultura Pop & Cine",
    shortLabel: "Cine & Pop",
    description: "Películas, series, superhéroes, cantantes y cultura viral.",
    categories: CULTURA_POP_LABELS,
  },
  {
    id: "fiesta_picante",
    label: "Fiesta / Picante",
    shortLabel: "Fiesta / Picante",
    description: "Excusas, red flags, citas, fiesta y situaciones incómodas.",
    categories: FIESTA_PICANTE_LABELS,
  },
  {
    id: "dificil",
    label: "Difícil / Cultura General",
    shortLabel: "Cultura General",
    description: "Capitales, ciencia, historia, inventos y literatura.",
    categories: DIFICIL_LABELS,
  },
];

export function collectBastaCategories(
  packIds: BastaPackId[],
  customCategories: string[]
): string[] {
  const allowed = new Set(packIds);
  const seen = new Set<string>();
  const result: string[] = [];

  for (const item of BASTA_CATEGORIES) {
    if (allowed.has(item.pack)) {
      const key = item.label.trim().toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        result.push(item.label);
      }
    }
  }

  for (const custom of customCategories) {
    const clean = custom.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(clean);
    }
  }

  return result;
}
