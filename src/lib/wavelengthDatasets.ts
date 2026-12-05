import { WavelengthSpectrum } from "./wavelengthTypes";

export interface WavelengthPack {
  id: string;
  label: string;
  description: string;
  spectrums: WavelengthSpectrum[];
}

function makePack(
  prefix: string,
  category: string,
  pairs: Array<[string, string]>
): WavelengthSpectrum[] {
  return pairs.map(([leftLabel, rightLabel], idx) => ({
    id: `${prefix}-${idx + 1}`,
    leftLabel,
    rightLabel,
    category,
  }));
}

export const WAVELENGTH_PACKS: WavelengthPack[] = [
  {
    id: "wl_clasicos",
    label: "Clásicos y Vida Diaria",
    description: "Frío vs Caliente, Barato vs Caro, Fácil vs Imposible…",
    spectrums: makePack("wl-cls", "Clásicos", [
      ["Frío", "Caliente"],
      ["Barato", "Caro"],
      ["Normal", "Raro"],
      ["Bueno para ti", "Malo para ti"],
      ["Fácil de hacer", "Imposible de hacer"],
      ["Silencioso", "Ruidoso"],
      ["Suave", "Áspero"],
      ["Temporal", "Para siempre"],
      ["Inútil", "Indispensable"],
      ["Agradable", "Incómodo"],
      ["Sano", "Chatarra"],
      ["Olvidable", "Inolvidable"],
      ["Lento", "Rápido"],
      ["Limpio", "Sucio"],
      ["Ligero", "Pesado"],
      ["Simple", "Complejo"],
      ["Aburrido", "Adrenalina pura"],
      ["Natural", "Artificial"],
      ["Común", "Legendario"],
      ["De día", "De madrugada"],
      ["Necesidad básica", "Lujo innecesario"],
      ["De abuelos", "De Gen Z"],
      ["Pequeño", "Gigante"],
      ["Seco", "Empapado"],
    ]),
  },
  {
    id: "wl_cultura_pop",
    label: "Cine, Anime y Gaming",
    description: "Infravalorado vs Sobrevalorado, Héroe vs Villano, Débil vs Roto…",
    spectrums: makePack("wl-pop", "Cultura Pop", [
      ["Película infravalorada", "Película sobrevalorada"],
      ["Héroe puro", "Villano absoluto"],
      ["Para niños", "Solo para adultos"],
      ["Clásico atemporal", "Moda pasajera"],
      ["Personaje débil", "Roto / Overpowered"],
      ["Final feliz", "Final trágico"],
      ["Realista", "Fantasía absurda"],
      ["Secuela innecesaria", "Mejor que la original"],
      ["Juego relajante", "Juego que da rabia"],
      ["Fácil de explicar", "Necesitas una wiki"],
      ["Relleno", "Arco inolvidable"],
      ["Protagonista plano", "Protagonista icónico"],
      ["Banda sonora olvidable", "Obra maestra musical"],
      ["Efectos baratos", "Visualmente increíble"],
      ["Serie para ver de fondo", "No puedes parpadear"],
      ["Hype cumplido", "Decepción total"],
      ["Personaje querido", "Personaje odiado"],
      ["Sin poderes", "Nivel dios"],
      ["Comedia absurda", "Drama oscuro"],
      ["Pay-to-win", "Pura habilidad"],
    ]),
  },
  {
    id: "wl_debate",
    label: "Debate y Polémica",
    description: "Inofensivo vs Peligroso, Cita ideal vs Cita desastre…",
    spectrums: makePack("wl-deb", "Debate", [
      ["Inofensivo", "Peligroso"],
      ["Ética dudosa", "Moralmente impecable"],
      ["Mentira blanca", "Traición imperdonable"],
      ["Regalo increíble", "Regalo terrible"],
      ["Cita ideal", "Cita desastre"],
      ["Trabajo aburrido", "Trabajo soñado"],
      ["Superpoder inútil", "Superpoder definitivo"],
      ["Red flag", "Green flag"],
      ["Plan tranquilo", "Fiesta descontrolada"],
      ["Buena excusa", "Excusa malísima"],
      ["Suerte pura", "Puro talento"],
      ["Vergüenza ajena", "Momento épico"],
      ["Comida de dioses", "Crimen culinario"],
      ["Amigo confiable", "Mala influencia"],
      ["Decisión sabia", "Impulso terrible"],
      ["Hobby sano", "Obsesión preocupante"],
      ["Consejo útil", "Consejo terrible"],
      ["Peligro bajo", "Muerte segura"],
      ["Ahorro inteligente", "Tacañería extrema"],
      ["Chisme sano", "Escándalo nacional"],
    ]),
  },
];

export function getSpectrumPool(
  packIds: string[],
  customSpectrums: WavelengthSpectrum[] = []
): WavelengthSpectrum[] {
  const pool: WavelengthSpectrum[] = [...customSpectrums];
  for (const id of packIds) {
    const found = WAVELENGTH_PACKS.find((p) => p.id === id);
    if (found) {
      pool.push(...found.spectrums);
    }
  }
  return pool;
}

export function parseCustomSpectrums(rawText: string): WavelengthSpectrum[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const items: WavelengthSpectrum[] = [];
  lines.forEach((line, idx) => {
    const parts = line.split(/\s*(?:\||vs\.?|↔|<->|\/)\s*/i);
    if (parts.length >= 2 && parts[0].trim() && parts[1].trim()) {
      items.push({
        id: `wl-custom-${idx + 1}`,
        leftLabel: parts[0].trim().slice(0, 40),
        rightLabel: parts[1].trim().slice(0, 40),
        category: "Personalizado",
      });
    }
  });
  return items;
}
