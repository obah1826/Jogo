import { SincroniaPenaltyLevel } from "./sincroniaTypes";

export const PENALTIES_BY_LEVEL: Record<SincroniaPenaltyLevel, string[]> = {
  suave: [
    "Hagan 10 sentadillas al mismo tiempo sin perder el ritmo.",
    "Cada uno debe elogiar con total seriedad la mejor cualidad del otro durante 20 segundos.",
    "Tomen un vaso completo de agua o bebida de un solo trago.",
    "Hablen el resto del siguiente juego usando solo susurros dramáticos.",
    "Canten juntos el coro de una canción infantil elegida por el grupo.",
    "Intercambien lugares y adopten la postura corporal del otro durante 2 minutos.",
    "Cuenten un dato vergonzoso de su infancia en menos de 15 segundos.",
    "Hagan un choque de manos coreografiado de al menos 4 movimientos.",
    "Digan el abecedario al revés turnándose letra por letra sin equivocarse.",
    "Mantengan contacto visual serio durante 30 segundos sin reírse.",
    "Mandan un sticker aleatorio a su último chat de familia sin dar contexto.",
    "Imiten al presentador de un noticiero anunciando su derrota en este juego.",
  ],
  picante: [
    "Muestren la última foto de su galería (sin hacer trampa ni borrar nada).",
    "Dejen que el rival publique un estado o nota de texto de máximo 5 palabras en su WhatsApp/Instagram.",
    "Confiesen cuál fue su peor cita o el mayor oso romántico que han hecho.",
    "Dejen que el otro jugador lea en voz alta el penúltimo mensaje enviado en su chat más reciente.",
    "Llamen por teléfono a un amigo al azar y díganle 'No te puedo explicar por qué, pero confío en ti' y cuelguen.",
    "Respondan con total honestidad a una pregunta incómoda elegida por la mesa.",
    "Envíen un audio de 5 segundos cantando una balada romántica a la última persona con la que chatearon.",
    "Muestren su tiempo de pantalla semanal y expliquen en qué app pierden más horas.",
    "Digan qué persona del grupo sobreviviría menos tiempo en un apocalipsis y por qué.",
    "Dejen que el ganador elija su foto de perfil durante las próximas 2 horas.",
    "Lean en voz alta las últimas 3 búsquedas de su navegador o YouTube.",
    "Confiesen cuál es la opinión más impopular que defienden en secreto.",
  ],
  absurda: [
    "Actúen como si fueran dos comentaristas deportivos narrando cómo alguien se ata los cordones durante 30 segundos.",
    "Caminen en cámara lenta extrema cada vez que vayan por algo durante los próximos 5 minutos.",
    "Hablen durante la siguiente ronda fingiendo que son robots con batería al 2%.",
    "Inventen y vendan en 30 segundos un producto completamente inútil (ej. paraguas para peces).",
    "Tienen que terminar cada frase durante 3 minutos diciendo '...según la profecía'.",
    "Hagan una pasarela de alta moda cruzando la sala con música imaginaria.",
    "Pidan disculpas formalmente a una silla o mesa de la habitación por haberla ignorado hoy.",
    "Improvisen un rap de 4 versos explicando por qué sus cerebros no conectaron a tiempo.",
    "Imiten el sonido de dos animales peleando por el último pedazo de pan.",
    "Hablen sin usar la letra 'A' durante 45 segundos (si fallan, empiezan de cero).",
    "Actúen una escena dramática de telenovela donde ambos descubren que son clones.",
    "Sostengan un objeto común como si fuera el trofeo más valioso del universo y den un discurso de agradecimiento.",
  ],
};

export function pickRandomPenalty(
  level: SincroniaPenaltyLevel,
  exclude?: string | null
): string {
  const list = PENALTIES_BY_LEVEL[level] ?? PENALTIES_BY_LEVEL.suave;
  const filtered = exclude ? list.filter((p) => p !== exclude) : list;
  const pool = filtered.length > 0 ? filtered : list;
  return pool[Math.floor(Math.random() * pool.length)];
}

export function normalizeSyncWord(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/^(el|la|los|las|un|una|unos|unas)\s+/i, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function areWordsConverged(rawA: string, rawB: string): boolean {
  const a = normalizeSyncWord(rawA);
  const b = normalizeSyncWord(rawB);
  if (!a || !b) return false;
  if (a === b) return true;
  if (a.replace(/\s+/g, "") === b.replace(/\s+/g, "")) return true;
  return false;
}
