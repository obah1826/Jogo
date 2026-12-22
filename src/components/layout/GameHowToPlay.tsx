"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, HelpCircle } from "lucide-react";

export type GameGuideId =
  | "torneos"
  | "impostor"
  | "duelo"
  | "charadas"
  | "wavelength"
  | "silueta"
  | "higher_lower"
  | "grid"
  | "subasta"
  | "bomba"
  | "blind_ranking"
  | "tier_list"
  | "sincronia"
  | "cifra"
  | "ruleta_beber"
  | "basta"
  | "veintiuno";

interface GameGuideEntry {
  title: string;
  summary: string;
  steps: string[];
}

const GAME_GUIDES: Record<GameGuideId, GameGuideEntry> = {
  torneos: {
    title: "Torneos & Draft",
    summary:
      "Elijan una franquicia o temática, armen sus equipos por turnos o en llaves 1v1 y debatan quién gana cada enfrentamiento.",
    steps: [
      "Elige Modo Draft (por puntos) o Bracket 1v1 eliminatorio.",
      "Selecciona uno o más universos del catálogo maestro.",
      "Voten por el mejor equipo o ganador de cada duelo hasta coronar campeón.",
    ],
  },
  impostor: {
    title: "Impostor",
    summary:
      "Todos reciben la misma palabra secreta menos el Impostor, quien recibe pistas según la dificultad elegida. Den pistas por turnos y voten quién miente.",
    steps: [
      "El anfitrión puede jugar también (Host jugador) o proyectar solo como TV; elijan temática y dificultad (Fácil a Extrema).",
      "En el debate sigan el orden de turnos: cada jugador da su pista y avanza al siguiente (o den otra vuelta si quieren).",
      "Al abrir votación, todos eligen en privado a quién expulsar para descubrir al Impostor.",
    ],
  },
  duelo: {
    title: "Duelo de Preguntas",
    summary:
      "Cada participante recibe un personaje oculto. Hagan preguntas de Sí o No por turnos para descartar opciones y adivinar antes que el rival.",
    steps: [
      "Elige Todos contra Todos o Equipos y una temática de personajes.",
      "Haz preguntas directas por voz para deducir quién te tocó o quién es tu rival.",
      "Arriesga el nombre exacto cuando estés seguro para ganar la ronda.",
    ],
  },
  charadas: {
    title: "Charadas",
    summary:
      "Un jugador actúa o da mímica del personaje/palabra que sale en pantalla mientras su equipo intenta adivinar antes de que termine el tiempo.",
    steps: [
      "Elige la temática y configura el reloj por turno.",
      "Quien actúa no puede decir palabras ni sonidos directos de la tarjeta.",
      "Marca Acierto o Pasar rápidamente para sumar más puntos en la ronda.",
    ],
  },
  wavelength: {
    title: "Wavelength (El Dial)",
    summary:
      "El Guía ve un punto oculto entre dos extremos opuestos y da una sola pista; el grupo mueve el dial para acercarse lo máximo posible.",
    steps: [
      "Mira los dos extremos de la escala (ej. Villano — Héroe) y el objetivo secreto.",
      "El Guía dice un ejemplo o concepto que represente ese punto exacto.",
      "El equipo ajusta la aguja entre 0% y 100% para sumar hasta 4 puntos.",
    ],
  },
  silueta: {
    title: "Silueta & Zoom Out",
    summary:
      "Adivina el personaje o póster a partir de una imagen pixelada o silueta oculta. Mientras antes aciertes (en menos pistas), más puntos ganas.",
    steps: [
      "Selecciona categorías visuales con imágenes reales verificadas.",
      "En el intento 1 la imagen es muy cerrada/pixelada (+3 pts); se va aclarando en los siguientes.",
      "Escribe el nombre exacto o uno de sus alias para sumar antes que los demás.",
    ],
  },
  higher_lower: {
    title: "Higher or Lower",
    summary:
      "Compara dos cartas y decide si la siguiente tiene un valor MAYOR o MENOR (nivel de poder, ventas, búsquedas, taquilla o seguidores).",
    steps: [
      "Observa la carta de referencia y su valor real o nivel de poder.",
      "Presiona Mayor o Menor según creas que supera o queda por debajo.",
      "Acumula la racha más larga sin fallar (desempate por aciertos totales).",
    ],
  },
  grid: {
    title: "Grid 3×3 Temático",
    summary:
      "Triqui de conocimiento: para marcar una casilla debes escribir un personaje que cumpla al mismo tiempo la condición de su fila y su columna.",
    steps: [
      "Elige un universo (ej. Naruto, Dragon Ball, Anime Multiverso, Videojuegos o Pokémon).",
      "En tu turno toca una casilla vacía y escribe un personaje válido sin repetir.",
      "Gana quien logre 3 en línea (o más casillas en duelo) antes de llenar el tablero.",
    ],
  },
  subasta: {
    title: "Subasta Secreta",
    summary:
      "Compite pujando monedas por el lote o personaje en pantalla. Quien ofrezca más se queda la carta o gana el round según su presupuesto.",
    steps: [
      "Todos inician con el mismo presupuesto inicial para toda la partida.",
      "Envía tu oferta secreta o rápida antes de que cierre la puja.",
      "Administra tus monedas para llevarte los mejores picks sin quedarte en ceros.",
    ],
  },
  bomba: {
    title: "Bomba de Palabras",
    summary:
      "El reloj está oculto y avanza rápido. Cuando tengas la bomba, di o escribe algo válido de la categoría y pásala antes de que explote en tus manos.",
    steps: [
      "Si el recuadro se pone rojo («¡TIENES LA BOMBA!»), responde ya y pulsa Pasar la Bomba.",
      "No se pueden repetir palabras ni usar respuestas inventadas; los rivales pueden impugnar con «No aplica».",
      "Quien sostenga la bomba cuando estalle pierde 1 corazón. Sobrevive al último.",
    ],
  },
  blind_ranking: {
    title: "Blind Ranking",
    summary:
      "Te salen cartas una por una sin saber cuáles vendrán después. Debes ubicar cada una en un puesto del Top (1 al 5 o 10) sin poder moverla luego.",
    steps: [
      "Elige cuántos puestos tendrá el Top y si todos juegan con las mismas cartas.",
      "Cada turno aparece 1 carta nueva: asígnala en un puesto vacío del ranking.",
      "Al terminar todos los tableros, comparen y voten por el peor desastre.",
    ],
  },
  tier_list: {
    title: "Tier List Battles",
    summary:
      "Cada jugador clasifica en secreto los mismos ítems en niveles S, A, B, C y D según un criterio; luego presentan sus tableros y votan por el mejor.",
    steps: [
      "Fase 1 (Armar): asigna todos los elementos de S (mejor) a D (peor) y pulsa Confirmar y Bloquear.",
      "Fase 2 (Presentar): se muestra 1 tablero por turno para defender sus elecciones antes de votar.",
      "Fase 3 (Votar): elijan el mejor Tier List. En empate decide voto externo, quién confirmó primero o sorteo.",
    ],
  },
  sincronia: {
    title: "Sincronía",
    summary:
      "Juego cooperativo o por equipos: todos escriben o eligen lo primero que asocian con el concepto secreto intentando coincidir exactamente.",
    steps: [
      "Lee el tema o carta actual sin coordinar en voz alta la respuesta exacta.",
      "Cada jugador envía su respuesta de forma simultánea.",
      "Mientras más jugadores coincidan en la misma respuesta, más puntos suman.",
    ],
  },
  cifra: {
    title: "Adivina la Cifra (Wits & Wagers)",
    summary:
      "Responde preguntas numéricas en secreto, ordena todas las estimaciones de menor a mayor y apuesta tus fichas al valor más cercano sin pasarse.",
    steps: [
      "Escribe tu mejor estimación numérica en secreto antes de que acabe el reloj.",
      "Todas las cifras se ordenan de menor a mayor: el centro paga ×2 por ficha, los extremos hasta ×5 y «Menor que todas» paga ×6 (solo gana si todos se pasaron).",
      "Pon tus 2 fichas gratis (sin riesgo si fallas) y, opcionalmente, arriesga hasta 5 de tus puntos para multiplicar más tus ganancias.",
    ],
  },
  ruleta_beber: {
    title: "Ruleta de Beber",
    summary:
      "Gira la ruleta en una sola pantalla con 180 cartas curadas entre Verdades, Retos, Votaciones, Yo Nunca, Bombas con reloj y Maldiciones temporales.",
    steps: [
      "Agrega de 2 a 12 jugadores, elige los niveles de picante (1 a 3), las categorías y si prefieren Modo Sentados.",
      "Gira la ruleta en cada turno: el juego reemplaza automáticamente el jugador en turno y un rival aleatorio.",
      "Las Maldiciones quedan fijas en la barra superior descontando turnos automáticamente (incluyendo Doble o Nada y Juicio Final).",
    ],
  },
  basta: {
    title: "Basta! (Tablero de Letras)",
    summary:
      "Di en voz alta o escribe una palabra válida para la categoría actual, bloquea su letra inicial antes de que acabe el reloj y pasa el turno. Juega en 1 pantalla o en salas online con cada jugador en su celular.",
    steps: [
      "Elige packs de categorías, tiempo por turno (8s, 10s o 15s) y modalidad: Vidas o Modo Fiesta (tragos).",
      "En tu turno di una palabra válida (u opcionalmente escríbela en online) y presiona su letra inicial en pantalla o teclado A–Z para bloquearla y reiniciar el reloj.",
      "Si alguien dice una respuesta inválida, usa «¡Impugnar última!» para anular esa letra y descontar 1 vida o sumar 1 penitencia.",
    ],
  },
  veintiuno: {
    title: "21 (Blackjack)",
    summary:
      "Suma lo más cerca posible de 21 sin pasarte usando un mazo de 4 barajas en salas online o en solitario. Compite contra la Banca o por el Pozo Común con cartas ocultas.",
    steps: [
      "Elige Contra la Banca (se planta en 17+) o Pozo Común (tus cartas son secretas para los rivales hasta liquidar).",
      "En tu turno pide carta (H), plántate (S), dobla (D) y elige tú mismo si cada As (A) de tu mano vale 1 u 11.",
      "Victoria normal paga 1:1, Blackjack Natural paga 3:2 (redondeado a enteros) y quien llegue a 0 créditos queda eliminado.",
    ],
  },
};

interface GameHowToPlayProps {
  gameId: GameGuideId;
  defaultOpen?: boolean;
  className?: string;
}

export function GameHowToPlay({
  gameId,
  defaultOpen = false,
  className = "",
}: GameHowToPlayProps) {
  const [open, setOpen] = useState(defaultOpen);
  const guide = GAME_GUIDES[gameId];

  return (
    <div
      className={`rounded-xl border border-zinc-200 bg-white px-4 py-3 shadow-sm ${className}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#2563EB]" />
          <div>
            <p className="text-xs font-bold text-[#09090B]">
              ¿Cómo se juega {guide.title}?
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-[#71717A]">
              {guide.summary}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-zinc-200 bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-semibold text-[#09090B] hover:bg-zinc-100"
        >
          <span>{open ? "Ocultar" : "Pasos"}</span>
          {open ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </button>
      </div>

      {open ? (
        <ol className="mt-2.5 space-y-1 border-t border-zinc-100 pt-2.5 pl-4 text-xs text-[#71717A] list-decimal">
          {guide.steps.map((step, i) => (
            <li key={i} className="leading-relaxed">
              {step}
            </li>
          ))}
        </ol>
      ) : null}
    </div>
  );
}
