import { DraftItem, ThemeCategoryId } from "@/services/themes";
import { shuffleArray } from "@/services/themes/http";

export type PoolSize = 8 | 16 | 32;
export type PlayerCount = 1 | 2 | 3 | 4;
export type TableCardCount = 2 | 3 | 4;
export type GameMode = "draft" | "bracket";
export type DraftOrderMode = "snake" | "alternating";
export type CriteriaMode = "single" | "per_slot";

export const CRITERIA_PRESETS = [
  "Libre",
  "Más poderoso",
  "Más guapo / atractivo",
  "Más popular",
  "Más inteligente",
  "Mejor diseño",
  "Más carismático",
  "Mejor villano",
] as const;

export interface ContextualCriteriaConfig {
  presets: string[];
  recommendedSingle: string;
  recommendedSlots: string[];
  preferPerSlot: boolean;
  hint?: string;
}

const FUTBOL_POSITION_SLOTS = [
  "Mejor Arquero",
  "Mejor Defensa",
  "Mejor Mediocampista",
  "Mejor Delantero",
];

export function getContextualCriteriaConfig(
  category: ThemeCategoryId,
  selectedSubThemes: string[]
): ContextualCriteriaConfig {
  const subs = new Set(selectedSubThemes);

  if (category === "futbol") {
    const hasOnlyTeams =
      subs.size > 0 && [...subs].every((id) => id === "futbol_equipos");
    const hasOnlyLeagues =
      subs.size > 0 && [...subs].every((id) => id === "futbol_ligas");

    if (hasOnlyTeams) {
      const presets = [
        "Más grande históricamente",
        "Mejor afición / estadio",
        "Rey de copas / mística",
        "Más temido de visitante",
        "Mejor plantilla de época",
        "Más pecho frío en finales",
        "Mejor cantera",
        "Libre",
      ];
      return {
        presets,
        recommendedSingle: "Más grande históricamente",
        recommendedSlots: presets.filter((p) => p !== "Libre"),
        preferPerSlot: false,
      };
    }

    if (hasOnlyLeagues) {
      const presets = [
        "Más competitiva",
        "Mejor nivel táctico",
        "Más entretenida de ver",
        "Ambiente más picante",
        "Mejor vitrina de cracks",
        "Más impredecible",
        "Libre",
      ];
      return {
        presets,
        recommendedSingle: "Más competitiva",
        recommendedSlots: presets.filter((p) => p !== "Libre"),
        preferPerSlot: false,
      };
    }

    // Specific single-position subthemes
    if (subs.size === 1 && subs.has("futbol_arqueros")) {
      const presets = [
        "Mejor Arquero",
        "Mejor atajada imposible",
        "Más seguro en penales",
        "Mejor juego con los pies",
        "Líder desde el arco",
        "Libre",
      ];
      return {
        presets,
        recommendedSingle: "Mejor Arquero",
        recommendedSlots: presets.filter((p) => p !== "Libre"),
        preferPerSlot: false,
      };
    }

    if (subs.size === 1 && subs.has("futbol_defensas")) {
      const presets = [
        "Mejor Defensa",
        "Mejor en el 1 contra 1",
        "Más duro al corte",
        "Mejor salida con balón",
        "Gol de cabeza al 90'",
        "Libre",
      ];
      return {
        presets,
        recommendedSingle: "Mejor Defensa",
        recommendedSlots: presets.filter((p) => p !== "Libre"),
        preferPerSlot: false,
      };
    }

    if (subs.size === 1 && subs.has("futbol_medios")) {
      const presets = [
        "Mejor Mediocampista",
        "Mejor visión de juego",
        "Más magia / regate",
        "Mejor pase filtrado",
        "Motor del equipo",
        "Libre",
      ];
      return {
        presets,
        recommendedSingle: "Mejor Mediocampista",
        recommendedSlots: presets.filter((p) => p !== "Libre"),
        preferPerSlot: false,
      };
    }

    if (subs.size === 1 && subs.has("futbol_delanteros")) {
      const presets = [
        "Mejor Delantero",
        "Mejor definidor",
        "Más letal en finales",
        "Mejor tiro libre",
        "Más desequilibrante",
        "Libre",
      ];
      return {
        presets,
        recommendedSingle: "Mejor Delantero",
        recommendedSlots: presets.filter((p) => p !== "Libre"),
        preferPerSlot: false,
      };
    }

    // Mixed positions / futbol_todos: match position-by-position automatically!
    const hasMixedPositions =
      subs.has("futbol_todos") ||
      [
        subs.has("futbol_arqueros"),
        subs.has("futbol_defensas"),
        subs.has("futbol_medios"),
        subs.has("futbol_delanteros"),
      ].filter(Boolean).length >= 2;

    const presets = [
      ...FUTBOL_POSITION_SLOTS,
      "Más clutch en finales",
      "Mejor en su prime",
      "El que mete gol al 90+5'",
      "Más infravalorado",
      "Capitán de vestuario",
      "Más magia / técnico",
      ...(subs.has("futbol_equipos") ? ["Mejor Club"] : []),
      ...(subs.has("futbol_ligas") ? ["Mejor Liga"] : []),
      "Libre",
    ];

    const slotCycle = [...FUTBOL_POSITION_SLOTS];
    if (subs.has("futbol_equipos")) slotCycle.push("Mejor Club");
    if (subs.has("futbol_ligas")) slotCycle.push("Mejor Liga");

    return {
      presets,
      recommendedSingle: "Mejor en su prime",
      recommendedSlots: slotCycle,
      preferPerSlot: hasMixedPositions,
      hint: hasMixedPositions
        ? "Emparejamiento por posición activo: en cada ronda salen jugadores del mismo puesto."
        : undefined,
    };
  }

  if (category === "colombia") {
    const hasActors = subs.has("actores_colombia");
    const hasNovelas = subs.has("novelas_colombia");
    const both = hasActors && hasNovelas;

    const presets = [
      ...(both ? ["Mejor Actor / Actriz", "Mejor Novela"] : []),
      "Más icónico de la TV colombiana",
      "Mejor villano / antagonista de novela",
      "Frase o escena más memorable",
      "El que más te hizo llorar o reír",
      "Protagonista más sufrido",
      "Novela o papel que verías otra vez",
      "El que todo colombiano reconoce al instante",
      "Mejor cachetada o pelea de novela",
      "Libre",
    ];

    return {
      presets,
      recommendedSingle: "Más icónico de la TV colombiana",
      recommendedSlots: both
        ? ["Mejor Actor / Actriz", "Mejor Novela"]
        : presets.filter((p) => p !== "Libre"),
      preferPerSlot: both,
      hint: both
        ? "Puedes comparar Actores contra Actores y Novelas contra Novelas por turno."
        : undefined,
    };
  }

  if (category === "cine_series") {
    const hasSimpsons = subs.has("simpsons");
    const hasMedical = subs.has("dr_house") || subs.has("greys_anatomy");

    if (hasSimpsons && !hasMedical) {
      const presets = [
        "Más propenso a causar una catástrofe nuclear",
        "Peor consejo de vida",
        "Mejor frase icónica / meme",
        "El que invitarías a la taberna de Moe",
        "Más probable que termine preso por error",
        "El que sobrevive en Springfield sin dinero",
        "Mejor enemigo de Homero",
        "Más inteligente (aunque no parezca)",
        "El que arruina la cena familiar",
        "Libre",
      ];
      return {
        presets,
        recommendedSingle: "Mejor frase icónica / meme",
        recommendedSlots: presets.filter((p) => p !== "Libre"),
        preferPerSlot: false,
      };
    }

    if (hasMedical) {
      const presets = [
        "A quién le confiarías una cirugía de vida o muerte",
        "Mejor diagnóstico imposible",
        "Más probable que rompa protocolo médico",
        "Más dramático en sala de urgencias",
        "Peor ética profesional (pero te salva)",
        "Más chismoso del hospital",
        "Mejor romance de pasillo",
        "El que no quieres que te dé malas noticias",
        "Libre",
      ];
      return {
        presets,
        recommendedSingle: "A quién le confiarías una cirugía de vida o muerte",
        recommendedSlots: presets.filter((p) => p !== "Libre"),
        preferPerSlot: false,
      };
    }

    const presets = [
      "Más icónico",
      "Mejor villano",
      "Más gracioso",
      "Mejor diálogo / frase",
      "Sobrevive un apocalipsis zombie",
      "Más inteligente",
      "Peor compañero de piso",
      "Libre",
    ];
    return {
      presets,
      recommendedSingle: "Más icónico",
      recommendedSlots: presets.filter((p) => p !== "Libre"),
      preferPerSlot: false,
    };
  }

  const generic = [...CRITERIA_PRESETS, "Sobrevive un apocalipsis zombie"];
  return {
    presets: generic,
    recommendedSingle: "Libre",
    recommendedSlots: generic.filter((p) => p !== "Libre"),
    preferPerSlot: false,
  };
}

export function mapCriterionToRoleTag(criterion: string): string | null {
  const norm = criterion.trim().toLowerCase();
  if (!norm || norm === "libre") return null;

  if (norm.includes("arquero") || norm.includes("portero")) return "Arquero";
  if (norm.includes("defensa") || norm.includes("lateral")) return "Defensa";
  if (norm.includes("mediocamp") || norm.includes("volante")) return "Mediocampista";
  if (norm.includes("delantero") || norm.includes("goleador")) return "Delantero";
  if (norm.includes("mejor club") || norm.includes("equipo")) return "Club";
  if (norm.includes("mejor liga")) return "Liga";
  if (norm.includes("mejor actor")) return "Actor";
  if (norm === "mejor novela") return "Novela";
  return null;
}

export function buildDefaultSlotCriteria(
  count: number,
  category: ThemeCategoryId = "videojuegos",
  selectedSubThemes: string[] = []
): string[] {
  const cfg = getContextualCriteriaConfig(category, selectedSubThemes);
  const pool = cfg.recommendedSlots.length > 0
    ? cfg.recommendedSlots
    : CRITERIA_PRESETS.filter((c) => c !== "Libre");

  return Array.from({ length: count }, (_, idx) => pool[idx % pool.length]);
}

export function getCriterionForSlot(
  criteriaMode: CriteriaMode,
  singleCriterion: string,
  slotCriteria: string[],
  slotIndex: number
): string {
  if (criteriaMode === "per_slot") {
    return slotCriteria[slotIndex]?.trim() || "Libre";
  }
  return singleCriterion.trim() || "Libre";
}

export interface DraftPlayer {
  id: string;
  name: string;
  picks: DraftItem[];
  rerollsLeft: number;
}

export interface BracketParticipant {
  item: DraftItem;
  ownerPlayerIndex?: number;
  ownerName?: string;
}

export interface BracketMatch {
  id: string;
  roundIndex: number;
  matchIndex: number;
  participantA: BracketParticipant | null;
  participantB: BracketParticipant | null;
  winner: "A" | "B" | null;
  isBye?: boolean;
}

export function buildTurnOrder(
  playerCount: number,
  poolSize: PoolSize,
  orderMode: DraftOrderMode
): number[] {
  const picksPerPlayer = Math.floor(poolSize / playerCount);
  const order: number[] = [];

  for (let round = 0; round < picksPerPlayer; round++) {
    const forward = orderMode === "alternating" || round % 2 === 0;
    if (forward) {
      for (let p = 0; p < playerCount; p++) {
        order.push(p);
      }
    } else {
      for (let p = playerCount - 1; p >= 0; p--) {
        order.push(p);
      }
    }
  }

  return order;
}

export function drawTableCards(
  deck: DraftItem[],
  usedIds: string[],
  seenOnTableIds: string[],
  excludeCurrentIds: string[] = [],
  count = 4,
  preferredRoleTag: string | null = null
): { cards: DraftItem[]; nextSeenIds: string[] } {
  const usedSet = new Set(usedIds);
  const excludeSet = new Set(excludeCurrentIds);
  const allRemaining = deck.filter((item) => !usedSet.has(item.id));

  if (allRemaining.length === 0) {
    return { cards: [], nextSeenIds: seenOnTableIds };
  }

  // If a role/position filter applies and there are enough items of that role in remaining, use them!
  const roleMatches = preferredRoleTag
    ? allRemaining.filter((item) => item.roleTag === preferredRoleTag)
    : [];
  const remaining = roleMatches.length >= Math.min(count, 2) ? roleMatches : allRemaining;

  const seenSet = new Set(seenOnTableIds);
  const unseen = remaining.filter(
    (item) => !seenSet.has(item.id) && !excludeSet.has(item.id)
  );

  let selected: DraftItem[] = [];
  let updatedSeen = [...seenOnTableIds];

  if (unseen.length >= count) {
    selected = shuffleArray(unseen).slice(0, count);
    updatedSeen = [...updatedSeen, ...selected.map((c) => c.id)];
  } else {
    selected = [...shuffleArray(unseen)];
    const selectedSet = new Set(selected.map((c) => c.id));
    const fallbackPool = remaining.filter(
      (item) => !selectedSet.has(item.id) && !excludeSet.has(item.id)
    );
    const needed = count - selected.length;
    const extra = shuffleArray(fallbackPool).slice(0, needed);
    selected.push(...extra);

    if (selected.length < Math.min(count, remaining.length)) {
      const stillSelected = new Set(selected.map((c) => c.id));
      const lastResort = remaining.filter((item) => !stillSelected.has(item.id));
      selected.push(
        ...shuffleArray(lastResort).slice(0, count - selected.length)
      );
    }

    updatedSeen = selected.map((c) => c.id);
  }

  return { cards: selected, nextSeenIds: updatedSeen };
}

export function nextPowerOfTwo(n: number): number {
  let p = 2;
  while (p < n) p *= 2;
  return p;
}

export function buildBracketFromParticipants(
  participants: BracketParticipant[]
): BracketMatch[][] {
  const bracketSize = nextPowerOfTwo(Math.max(2, participants.length));
  const totalRounds = Math.log2(bracketSize);
  const padded: (BracketParticipant | null)[] = [...participants];
  while (padded.length < bracketSize) {
    padded.push(null);
  }

  const round0: BracketMatch[] = [];
  const matchesInRound0 = bracketSize / 2;

  for (let m = 0; m < matchesInRound0; m++) {
    const pA = padded[m * 2] ?? null;
    const pB = padded[m * 2 + 1] ?? null;
    const isBye = (pA !== null && pB === null) || (pA === null && pB !== null);
    const winner: "A" | "B" | null =
      pA !== null && pB === null
        ? "A"
        : pA === null && pB !== null
        ? "B"
        : null;

    round0.push({
      id: `r0-m${m}`,
      roundIndex: 0,
      matchIndex: m,
      participantA: pA,
      participantB: pB,
      winner,
      isBye,
    });
  }

  const rounds: BracketMatch[][] = [round0];

  for (let r = 1; r < totalRounds; r++) {
    const prevRound = rounds[r - 1];
    const matchCount = prevRound.length / 2;
    const roundMatches: BracketMatch[] = [];

    for (let m = 0; m < matchCount; m++) {
      const sourceA = prevRound[m * 2];
      const sourceB = prevRound[m * 2 + 1];

      const pA =
        sourceA.winner === "A"
          ? sourceA.participantA
          : sourceA.winner === "B"
          ? sourceA.participantB
          : null;
      const pB =
        sourceB.winner === "A"
          ? sourceB.participantA
          : sourceB.winner === "B"
          ? sourceB.participantB
          : null;

      roundMatches.push({
        id: `r${r}-m${m}`,
        roundIndex: r,
        matchIndex: m,
        participantA: pA,
        participantB: pB,
        winner: null,
      });
    }

    rounds.push(roundMatches);
  }

  return rounds;
}

export function seedDraftPlayersIntoBracket(
  players: DraftPlayer[],
  matchBySlot = false
): BracketMatch[][] {
  if (players.length === 0) return [];
  const maxPicks = Math.max(...players.map((p) => p.picks.length));
  const pairs: BracketParticipant[] = [];

  if (players.length === 2) {
    const p0 = players[0];
    const p1 = players[1];
    for (let i = 0; i < maxPicks; i++) {
      if (p0.picks[i]) {
        pairs.push({
          item: p0.picks[i],
          ownerPlayerIndex: 0,
          ownerName: p0.name,
        });
      }
      const opponentIdx = matchBySlot ? i : maxPicks - 1 - i;
      if (p1.picks[opponentIdx]) {
        pairs.push({
          item: p1.picks[opponentIdx],
          ownerPlayerIndex: 1,
          ownerName: p1.name,
        });
      }
    }
  } else {
    for (let i = 0; i < maxPicks; i++) {
      for (let pIdx = 0; pIdx < players.length; pIdx++) {
        const pick = players[pIdx].picks[i];
        if (pick) {
          pairs.push({
            item: pick,
            ownerPlayerIndex: pIdx,
            ownerName: players[pIdx].name,
          });
        }
      }
    }
  }

  return buildBracketFromParticipants(pairs);
}

export function advanceMatchWinner(
  rounds: BracketMatch[][],
  roundIndex: number,
  matchIndex: number,
  side: "A" | "B"
): BracketMatch[][] {
  const nextRounds = rounds.map((r) => r.map((m) => ({ ...m })));
  const currentMatch = nextRounds[roundIndex]?.[matchIndex];
  if (!currentMatch) return rounds;

  const chosenParticipant =
    side === "A" ? currentMatch.participantA : currentMatch.participantB;
  if (!chosenParticipant) return rounds;

  currentMatch.winner = side;

  let currRound = roundIndex;
  let currMatchIdx = matchIndex;
  let propagatedParticipant: BracketParticipant | null = chosenParticipant;

  while (currRound + 1 < nextRounds.length) {
    const nextRoundIdx = currRound + 1;
    const targetMatchIdx = Math.floor(currMatchIdx / 2);
    const slot: "participantA" | "participantB" =
      currMatchIdx % 2 === 0 ? "participantA" : "participantB";
    const targetMatch = nextRounds[nextRoundIdx][targetMatchIdx];

    const previousInSlot = targetMatch[slot];
    const changed = previousInSlot?.item.id !== propagatedParticipant?.item.id;

    targetMatch[slot] = propagatedParticipant;

    if (changed && targetMatch.winner !== null) {
      targetMatch.winner = null;
      propagatedParticipant = null;
    } else if (targetMatch.winner === "A") {
      propagatedParticipant = targetMatch.participantA;
    } else if (targetMatch.winner === "B") {
      propagatedParticipant = targetMatch.participantB;
    } else {
      break;
    }

    currRound = nextRoundIdx;
    currMatchIdx = targetMatchIdx;
  }

  return nextRounds;
}

export function getRoundTitle(
  roundIndex: number,
  totalRounds: number
): string {
  const remaining = totalRounds - roundIndex;
  if (remaining === 1) return "Final";
  if (remaining === 2) return "Semifinales";
  if (remaining === 3) return "Cuartos de Final";
  if (remaining === 4) return "Octavos de Final";
  if (remaining === 5) return "Dieciseisavos";
  return `Ronda ${roundIndex + 1}`;
}
