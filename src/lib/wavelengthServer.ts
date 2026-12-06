import crypto from "crypto";
import { getSpectrumPool } from "./wavelengthDatasets";
import { recordPartyMatchResult } from "./partyScoreboard";
import {
  WavelengthActionPayload,
  WavelengthConfig,
  WavelengthGuesserEntry,
  WavelengthPhase,
  WavelengthPlayerPublic,
  WavelengthPlayerView,
  WavelengthSpectrum,
  WavelengthTeamId,
  WavelengthTurnResult,
} from "./wavelengthTypes";

const MAX_WAVELENGTH_PLAYERS = 12;

interface ServerWavelengthPlayer {
  id: string;
  token: string;
  name: string;
  score: number;
  team: WavelengthTeamId;
  isCreator: boolean;
}

interface ServerWavelengthRoom {
  code: string;
  phase: WavelengthPhase;
  turnNumber: number;
  config: WavelengthConfig;
  customSpectrums: WavelengthSpectrum[];
  usedSpectrumIds: Set<string>;
  players: ServerWavelengthPlayer[];
  psychicIndex: number;
  currentSpectrum: WavelengthSpectrum | null;
  currentClue: string | null;
  targetPosition: number | null;
  guessPosition: number;
  playerGuesses: Record<string, number>;
  lockedPlayerIds: Set<string>;
  lastTurnResult: WavelengthTurnResult | null;
  coopScore: number;
  teamScores: { A: number; B: number };
  history: WavelengthTurnResult[];
  createdAt: number;
  updatedAt: number;
}

type RoomListener = (updatedAt: number) => void;

const globalStore = globalThis as typeof globalThis & {
  __jogoWavelengthRooms?: Map<string, ServerWavelengthRoom>;
  __jogoWavelengthListeners?: Map<string, Set<RoomListener>>;
};

const rooms: Map<string, ServerWavelengthRoom> =
  globalStore.__jogoWavelengthRooms ?? new Map<string, ServerWavelengthRoom>();
const listeners: Map<string, Set<RoomListener>> =
  globalStore.__jogoWavelengthListeners ?? new Map<string, Set<RoomListener>>();

globalStore.__jogoWavelengthRooms = rooms;
globalStore.__jogoWavelengthListeners = listeners;

const ROOM_TTL_MS = 2 * 60 * 60 * 1000;
const MAX_ROOMS = 250;
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export class WavelengthRoomError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export function normalizeWavelengthCode(rawCode: string): string {
  return rawCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
}

function generateCode(): string {
  for (let attempt = 0; attempt < 30; attempt++) {
    let code = "";
    for (let i = 0; i < 4; i++) {
      code += CODE_ALPHABET[crypto.randomInt(0, CODE_ALPHABET.length)];
    }
    if (!rooms.has(code)) return code;
  }
  throw new WavelengthRoomError("No se pudo generar un código de sala.", 503);
}

function generateToken(): string {
  return crypto.randomBytes(18).toString("hex");
}

function cleanupExpiredRooms() {
  const now = Date.now();
  for (const [code, room] of rooms.entries()) {
    if (now - room.updatedAt > ROOM_TTL_MS) {
      rooms.delete(code);
      listeners.delete(code);
    }
  }
  if (rooms.size >= MAX_ROOMS) {
    const oldest = [...rooms.values()].sort(
      (a, b) => a.updatedAt - b.updatedAt
    );
    const toRemove = rooms.size - MAX_ROOMS + 1;
    for (let i = 0; i < toRemove; i++) {
      const target = oldest[i];
      if (target) {
        rooms.delete(target.code);
        listeners.delete(target.code);
      }
    }
  }
}

function getRoomOrThrow(rawCode: string): ServerWavelengthRoom {
  cleanupExpiredRooms();
  const code = normalizeWavelengthCode(rawCode);
  const room = rooms.get(code);
  if (!room) {
    throw new WavelengthRoomError(
      "La sala no existe o expiró por inactividad.",
      404
    );
  }
  return room;
}

function notifyRoom(room: ServerWavelengthRoom) {
  room.updatedAt = Date.now();
  const subs = listeners.get(room.code);
  if (!subs) return;
  for (const cb of subs) {
    try {
      cb(room.updatedAt);
    } catch {
      // Ignore closed subscriber errors
    }
  }
}

export function subscribeToWavelengthRoom(
  rawCode: string,
  cb: RoomListener
): () => void {
  const room = getRoomOrThrow(rawCode);
  let set = listeners.get(room.code);
  if (!set) {
    set = new Set<RoomListener>();
    listeners.set(room.code, set);
  }
  set.add(cb);

  return () => {
    const current = listeners.get(room.code);
    if (!current) return;
    current.delete(cb);
    if (current.size === 0) {
      listeners.delete(room.code);
    }
  };
}

function pickNextSpectrum(room: ServerWavelengthRoom): WavelengthSpectrum {
  const fullPool = getSpectrumPool(
    room.config.selectedPacks,
    room.customSpectrums
  );
  if (fullPool.length === 0) {
    throw new WavelengthRoomError(
      "Selecciona al menos un paquete de espectros o agrega pares personalizados.",
      400
    );
  }
  let available = fullPool.filter((s) => !room.usedSpectrumIds.has(s.id));
  if (available.length === 0) {
    room.usedSpectrumIds.clear();
    available = fullPool;
  }
  const chosen = available[crypto.randomInt(0, available.length)];
  room.usedSpectrumIds.add(chosen.id);
  return chosen;
}

export function scoreWavelengthGuess(
  target: number,
  guess: number
): 0 | 2 | 3 | 4 {
  const diff = Math.abs(target - guess);
  if (diff <= 3.5) return 4;
  if (diff <= 9.5) return 3;
  if (diff <= 16.5) return 2;
  return 0;
}

function setupTurn(room: ServerWavelengthRoom, turnNumber: number) {
  room.turnNumber = turnNumber;
  room.currentSpectrum = pickNextSpectrum(room);
  room.currentClue = null;
  room.targetPosition = crypto.randomInt(8, 93);
  room.guessPosition = 50;
  room.playerGuesses = {};
  room.lockedPlayerIds = new Set<string>();
  room.phase = "giving_clue";
}

function resolveTurnGuesses(room: ServerWavelengthRoom) {
  const psychic = room.players[room.psychicIndex];
  if (!psychic || room.targetPosition === null || !room.currentSpectrum) {
    throw new WavelengthRoomError("Estado de turno inválido.", 500);
  }

  const guessers = room.players.filter((p) => p.id !== psychic.id);
  const guesses: WavelengthGuesserEntry[] = guessers.map((g) => {
    const pos = Math.max(
      0,
      Math.min(100, Math.round(room.playerGuesses[g.id] ?? room.guessPosition ?? 50))
    );
    const pts = scoreWavelengthGuess(room.targetPosition!, pos);
    return {
      playerId: g.id,
      name: g.name,
      team: g.team,
      position: pos,
      pointsAwarded: pts,
    };
  });

  const bestPoints = guesses.reduce<0 | 2 | 3 | 4>(
    (max, g) => (g.pointsAwarded > max ? g.pointsAwarded : max),
    0
  );
  const primaryGuess = guesses[0] ?? null;
  const avgRoundPoints =
    guesses.length > 0
      ? Math.round(
          guesses.reduce((s, g) => s + g.pointsAwarded, 0) / guesses.length
        )
      : 0;

  let psychicBonus = 0;

  if (room.config.scoreMode === "coop") {
    room.coopScore +=
      guesses.length === 1 && primaryGuess
        ? primaryGuess.pointsAwarded
        : avgRoundPoints;
    for (const g of guessers) {
      const entry = guesses.find((e) => e.playerId === g.id);
      g.score += entry?.pointsAwarded ?? 0;
    }
    psychic.score += bestPoints;
  } else if (room.config.scoreMode === "teams") {
    for (const g of guessers) {
      const entry = guesses.find((e) => e.playerId === g.id);
      g.score += entry?.pointsAwarded ?? 0;
    }
    const teamAGuesses = guesses.filter((g) => g.team === "A");
    const teamBGuesses = guesses.filter((g) => g.team === "B");
    if (teamAGuesses.length > 0) {
      room.teamScores.A += Math.round(
        teamAGuesses.reduce((s, g) => s + g.pointsAwarded, 0) /
          teamAGuesses.length
      );
    }
    if (teamBGuesses.length > 0) {
      room.teamScores.B += Math.round(
        teamBGuesses.reduce((s, g) => s + g.pointsAwarded, 0) /
          teamBGuesses.length
      );
    }
    psychicBonus = bestPoints === 4 ? 2 : bestPoints >= 2 ? 1 : 0;
    psychic.score += psychicBonus;
    room.teamScores[psychic.team] += psychicBonus;
  } else {
    for (const g of guessers) {
      const entry = guesses.find((e) => e.playerId === g.id);
      g.score += entry?.pointsAwarded ?? 0;
    }
    psychicBonus = bestPoints === 4 ? 2 : bestPoints >= 2 ? 1 : 0;
    psychic.score += psychicBonus;
  }

  const guesserLabel =
    guesses.length === 1 && primaryGuess
      ? primaryGuess.name
      : `${guesses.length} jugadores`;
  const displayPos =
    guesses.length === 1 && primaryGuess
      ? primaryGuess.position
      : guesses.length > 0
        ? Math.round(guesses.reduce((s, g) => s + g.position, 0) / guesses.length)
        : 50;

  const result: WavelengthTurnResult = {
    turnNumber: room.turnNumber,
    spectrum: room.currentSpectrum,
    clue: room.currentClue ?? "",
    psychicName: psychic.name,
    guesserName: guesserLabel,
    targetPosition: room.targetPosition,
    guessPosition: displayPos,
    pointsAwarded: guesses.length === 1 && primaryGuess ? primaryGuess.pointsAwarded : bestPoints,
    psychicBonus,
    guesses,
  };

  room.guessPosition = displayPos;
  room.lastTurnResult = result;
  room.history.push(result);
  room.phase = "reveal";
}

function computeWavelengthWinner(room: ServerWavelengthRoom): {
  winnerId: string | null;
  winnerTeam: WavelengthTeamId | null;
  winnerName: string | null;
  isTie: boolean;
} {
  if (room.phase !== "game_over" || room.players.length < 2) {
    return { winnerId: null, winnerTeam: null, winnerName: null, isTie: false };
  }
  if (room.config.scoreMode === "coop") {
    return { winnerId: null, winnerTeam: null, winnerName: null, isTie: false };
  }
  if (room.config.scoreMode === "teams") {
    if (room.teamScores.A === room.teamScores.B) {
      return { winnerId: null, winnerTeam: null, winnerName: null, isTie: true };
    }
    const winnerTeam: WavelengthTeamId =
      room.teamScores.A > room.teamScores.B ? "A" : "B";
    return {
      winnerId: null,
      winnerTeam,
      winnerName: winnerTeam === "A" ? "Equipo A" : "Equipo B",
      isTie: false,
    };
  }
  const sorted = [...room.players].sort((a, b) => b.score - a.score);
  if (sorted.length >= 2 && sorted[0].score === sorted[1].score) {
    return { winnerId: null, winnerTeam: null, winnerName: null, isTie: true };
  }
  return {
    winnerId: sorted[0]?.id ?? null,
    winnerTeam: null,
    winnerName: sorted[0]?.name ?? null,
    isTie: false,
  };
}

export function createWavelengthRoom(rawName: string): {
  code: string;
  playerToken: string;
  playerId: string;
} {
  cleanupExpiredRooms();
  const cleanName = rawName.trim().replace(/\s+/g, " ").slice(0, 20);
  if (cleanName.length < 2) {
    throw new WavelengthRoomError(
      "Ingresa tu nombre (mínimo 2 caracteres).",
      400
    );
  }

  const code = generateCode();
  const now = Date.now();
  const creator: ServerWavelengthPlayer = {
    id: crypto.randomUUID(),
    token: generateToken(),
    name: cleanName,
    score: 0,
    team: "A",
    isCreator: true,
  };

  const room: ServerWavelengthRoom = {
    code,
    phase: "lobby",
    turnNumber: 0,
    config: {
      scoreMode: "versus",
      totalTurns: 6,
      selectedPacks: [],
    },
    customSpectrums: [],
    usedSpectrumIds: new Set<string>(),
    players: [creator],
    psychicIndex: 0,
    currentSpectrum: null,
    currentClue: null,
    targetPosition: null,
    guessPosition: 50,
    playerGuesses: {},
    lockedPlayerIds: new Set<string>(),
    lastTurnResult: null,
    coopScore: 0,
    teamScores: { A: 0, B: 0 },
    history: [],
    createdAt: now,
    updatedAt: now,
  };

  rooms.set(code, room);
  return {
    code,
    playerToken: creator.token,
    playerId: creator.id,
  };
}

export function joinWavelengthRoom(
  rawCode: string,
  rawName: string,
  existingToken?: string
): { code: string; playerToken: string; playerId: string } {
  const room = getRoomOrThrow(rawCode);

  if (existingToken) {
    const existing = room.players.find((p) => p.token === existingToken);
    if (existing) {
      return {
        code: room.code,
        playerToken: existing.token,
        playerId: existing.id,
      };
    }
  }

  if (room.phase !== "lobby") {
    throw new WavelengthRoomError("La partida ya está en curso.", 409);
  }

  if (room.players.length >= MAX_WAVELENGTH_PLAYERS) {
    throw new WavelengthRoomError(
      `Esta sala ya alcanzó el máximo de ${MAX_WAVELENGTH_PLAYERS} jugadores.`,
      409
    );
  }

  const cleanName = rawName.trim().replace(/\s+/g, " ").slice(0, 20);
  if (cleanName.length < 2) {
    throw new WavelengthRoomError("Ingresa un nombre de al menos 2 caracteres.", 400);
  }

  if (
    room.players.some(
      (p) => p.name.toLowerCase() === cleanName.toLowerCase()
    )
  ) {
    throw new WavelengthRoomError(
      `Ya hay un jugador llamado "${cleanName}" en la sala.`,
      409
    );
  }

  const countA = room.players.filter((p) => p.team === "A").length;
  const countB = room.players.filter((p) => p.team === "B").length;

  const player: ServerWavelengthPlayer = {
    id: crypto.randomUUID(),
    token: generateToken(),
    name: cleanName,
    score: 0,
    team: countA <= countB ? "A" : "B",
    isCreator: false,
  };

  room.players.push(player);
  notifyRoom(room);

  return {
    code: room.code,
    playerToken: player.token,
    playerId: player.id,
  };
}

export function getWavelengthPlayerView(
  rawCode: string,
  playerToken: string
): WavelengthPlayerView {
  const room = getRoomOrThrow(rawCode);
  const me = room.players.find((p) => p.token === playerToken);
  if (!me) {
    throw new WavelengthRoomError("Tu sesión en esta sala no es válida.", 403);
  }

  const creator = room.players.find((p) => p.isCreator) ?? room.players[0];
  const opponent = room.players.find((p) => p.id !== me.id) ?? null;
  const psychic = room.players[room.psychicIndex] ?? null;
  const guessers = room.players.filter((p) => psychic && p.id !== psychic.id);
  const guesser = guessers[0] ?? null;

  const isActiveGame = room.phase !== "lobby";
  const myRole: "psychic" | "guesser" | null = !isActiveGame
    ? null
    : psychic?.id === me.id
      ? "psychic"
      : "guesser";

  const canSeeTarget =
    room.phase === "reveal" ||
    room.phase === "game_over" ||
    (isActiveGame && myRole === "psychic");

  const myGuessPosition = room.playerGuesses[me.id] ?? room.guessPosition;
  const hasLockedGuess = room.lockedPlayerIds.has(me.id);

  const playersPublic: WavelengthPlayerPublic[] = [...room.players]
    .map((p) => ({
      id: p.id,
      name: p.name,
      score: p.score,
      isCreator: p.isCreator,
      isMe: p.id === me.id,
      team: p.team,
      hasLockedGuess: room.lockedPlayerIds.has(p.id),
    }))
    .sort((a, b) =>
      room.phase === "lobby" ? 0 : b.score - a.score
    );

  const winnerInfo = computeWavelengthWinner(room);

  return {
    code: room.code,
    phase: room.phase,
    turnNumber: room.turnNumber,
    config: { ...room.config },
    customSpectrumsCount: room.customSpectrums.length,
    creatorName: creator?.name ?? me.name,
    me: {
      id: me.id,
      name: me.name,
      score: me.score,
      isCreator: me.isCreator,
      team: me.team,
      role: myRole,
      myGuessPosition,
      hasLockedGuess,
    },
    players: playersPublic,
    opponent: opponent
      ? {
          id: opponent.id,
          name: opponent.name,
          score: opponent.score,
          isCreator: opponent.isCreator,
          isMe: false,
          team: opponent.team,
          hasLockedGuess: room.lockedPlayerIds.has(opponent.id),
        }
      : null,
    psychicId: psychic?.id ?? null,
    psychicName: psychic?.name ?? null,
    guesserId: guesser?.id ?? null,
    guesserName:
      guessers.length > 1
        ? `${guessers.length} adivinadores`
        : (guesser?.name ?? null),
    currentSpectrum: room.currentSpectrum,
    currentClue: room.currentClue,
    targetPosition: canSeeTarget ? room.targetPosition : null,
    guessPosition:
      myRole === "guesser" && room.phase === "guessing"
        ? myGuessPosition
        : room.guessPosition,
    lockedCount: room.lockedPlayerIds.size,
    totalGuessersCount: guessers.length,
    lastTurnResult: room.lastTurnResult,
    coopScore: room.coopScore,
    teamScores:
      room.config.scoreMode === "teams" ? { ...room.teamScores } : null,
    winnerId: winnerInfo.winnerId,
    winnerTeam: winnerInfo.winnerTeam,
    winnerName: winnerInfo.winnerName,
    isTie: winnerInfo.isTie,
    history: room.history,
    updatedAt: room.updatedAt,
  };
}

export function handleWavelengthAction(
  rawCode: string,
  playerToken: string,
  action: WavelengthActionPayload
): WavelengthPlayerView | { left: true } {
  const room = getRoomOrThrow(rawCode);
  const playerIdx = room.players.findIndex((p) => p.token === playerToken);
  if (playerIdx === -1) {
    throw new WavelengthRoomError("Tu sesión en esta sala no es válida.", 403);
  }
  const me = room.players[playerIdx];
  const psychic = room.players[room.psychicIndex] ?? null;

  switch (action.type) {
    case "update_config": {
      if (!me.isCreator) {
        throw new WavelengthRoomError(
          "Solo el anfitrión puede editar la configuración.",
          403
        );
      }
      if (room.phase !== "lobby") {
        throw new WavelengthRoomError(
          "Solo puedes cambiar reglas desde el lobby.",
          409
        );
      }
      if (action.config) {
        room.config = { ...room.config, ...action.config };
      }
      if (Array.isArray(action.customSpectrums)) {
        room.customSpectrums = action.customSpectrums;
      }
      break;
    }

    case "switch_team": {
      if (room.phase !== "lobby") {
        throw new WavelengthRoomError(
          "Solo puedes cambiar de equipo desde el lobby.",
          409
        );
      }
      me.team = action.team ?? (me.team === "A" ? "B" : "A");
      break;
    }

    case "start_match": {
      if (!me.isCreator) {
        throw new WavelengthRoomError(
          "Solo el anfitrión puede iniciar la partida.",
          403
        );
      }
      if (room.phase !== "lobby" && room.phase !== "game_over") {
        throw new WavelengthRoomError("Ya hay una partida en curso.", 409);
      }
      if (action.config) {
        room.config = { ...room.config, ...action.config };
      }
      if (Array.isArray(action.customSpectrums)) {
        room.customSpectrums = action.customSpectrums;
      }
      if (room.players.length < 2) {
        throw new WavelengthRoomError(
          "Esperando al menos 2 jugadores.",
          400
        );
      }
      if (room.config.scoreMode === "teams") {
        const hasA = room.players.some((p) => p.team === "A");
        const hasB = room.players.some((p) => p.team === "B");
        if (!hasA || !hasB) {
          throw new WavelengthRoomError(
            "Para jugar por equipos debe haber al menos 1 jugador en Equipo A y 1 en Equipo B.",
            400
          );
        }
      }
      const fullPool = getSpectrumPool(
        room.config.selectedPacks,
        room.customSpectrums
      );
      if (fullPool.length === 0) {
        throw new WavelengthRoomError(
          "Activa al menos una categoría de espectros.",
          400
        );
      }

      for (const p of room.players) {
        p.score = 0;
      }
      room.coopScore = 0;
      room.teamScores = { A: 0, B: 0 };
      room.history = [];
      room.lastTurnResult = null;
      for (let i = room.players.length - 1; i > 0; i--) {
        const j = crypto.randomInt(0, i + 1);
        [room.players[i], room.players[j]] = [room.players[j], room.players[i]];
      }
      room.psychicIndex = crypto.randomInt(0, room.players.length);
      setupTurn(room, 1);
      break;
    }

    case "reroll_spectrum": {
      if (room.phase !== "giving_clue" || psychic?.id !== me.id) {
        throw new WavelengthRoomError(
          "Solo el Guía puede cambiar el espectro antes de dar la pista.",
          403
        );
      }
      room.currentSpectrum = pickNextSpectrum(room);
      room.targetPosition = crypto.randomInt(8, 93);
      break;
    }

    case "submit_clue": {
      if (room.phase !== "giving_clue" || psychic?.id !== me.id) {
        throw new WavelengthRoomError(
          "Solo el Guía puede enviar la pista en este momento.",
          403
        );
      }
      const clue = action.clue.trim().slice(0, 60);
      if (clue.length < 1) {
        throw new WavelengthRoomError("Escribe una pista conceptual.", 400);
      }
      room.currentClue = clue;
      room.guessPosition = 50;
      room.playerGuesses = {};
      room.lockedPlayerIds = new Set<string>();
      for (const p of room.players) {
        if (p.id !== psychic.id) {
          room.playerGuesses[p.id] = 50;
        }
      }
      room.phase = "guessing";
      break;
    }

    case "move_needle": {
      if (room.phase !== "guessing" || !psychic || me.id === psychic.id) {
        throw new WavelengthRoomError(
          "Solo los Adivinadores pueden mover la aguja.",
          403
        );
      }
      if (room.lockedPlayerIds.has(me.id)) {
        throw new WavelengthRoomError("Ya fijaste tu aguja en este turno.", 409);
      }
      const clamped = Math.max(0, Math.min(100, Math.round(action.position)));
      room.playerGuesses[me.id] = clamped;
      room.guessPosition = clamped;
      break;
    }

    case "lock_guess": {
      if (room.phase !== "guessing" || !psychic || me.id === psychic.id) {
        throw new WavelengthRoomError(
          "Solo los Adivinadores pueden fijar la aguja.",
          403
        );
      }
      if (room.lockedPlayerIds.has(me.id)) {
        throw new WavelengthRoomError("Ya fijaste tu aguja.", 409);
      }

      const clamped = Math.max(0, Math.min(100, Math.round(action.position)));
      room.playerGuesses[me.id] = clamped;
      room.guessPosition = clamped;
      room.lockedPlayerIds.add(me.id);

      const guessers = room.players.filter((p) => p.id !== psychic.id);
      if (room.lockedPlayerIds.size >= guessers.length) {
        resolveTurnGuesses(room);
      }
      break;
    }

    case "reveal_now": {
      if (room.phase !== "guessing") {
        throw new WavelengthRoomError("No hay un turno esperando revelación.", 409);
      }
      if (!me.isCreator && psychic?.id !== me.id) {
        throw new WavelengthRoomError(
          "Solo el Guía o el anfitrión pueden revelar antes de tiempo.",
          403
        );
      }
      resolveTurnGuesses(room);
      break;
    }

    case "next_turn": {
      if (room.phase !== "reveal") {
        throw new WavelengthRoomError("No hay revelación pendiente.", 409);
      }
      if (room.turnNumber >= room.config.totalTurns) {
        room.phase = "game_over";
        let winnerNames: string[] = [];
        let isDraw = false;
        if (room.config.scoreMode === "teams") {
          if (room.teamScores.A > room.teamScores.B) {
            winnerNames = room.players
              .filter((p) => p.team === "A")
              .map((p) => p.name);
          } else if (room.teamScores.B > room.teamScores.A) {
            winnerNames = room.players
              .filter((p) => p.team === "B")
              .map((p) => p.name);
          } else {
            isDraw = true;
          }
        } else if (room.config.scoreMode === "versus") {
          const top = Math.max(...room.players.map((p) => p.score), 0);
          if (top > 0) {
            winnerNames = room.players
              .filter((p) => p.score === top)
              .map((p) => p.name);
          } else {
            isDraw = true;
          }
        } else {
          winnerNames =
            room.coopScore > 0 ? room.players.map((p) => p.name) : [];
          isDraw = winnerNames.length === 0;
        }
        const sig = `${room.coopScore}-${room.teamScores.A}-${room.teamScores.B}-${room.players.map((p) => p.score).join(",")}`;
        recordPartyMatchResult(
          "wavelength",
          room.code,
          `t${room.turnNumber}-${sig}`,
          winnerNames,
          isDraw
        );
      } else {
        room.psychicIndex =
          (room.psychicIndex + 1) % Math.max(1, room.players.length);
        setupTurn(room, room.turnNumber + 1);
      }
      break;
    }

    case "reset_to_lobby": {
      if (!me.isCreator) {
        throw new WavelengthRoomError(
          "Solo el anfitrión puede volver al lobby.",
          403
        );
      }
      room.phase = "lobby";
      room.turnNumber = 0;
      room.currentSpectrum = null;
      room.currentClue = null;
      room.targetPosition = null;
      room.guessPosition = 50;
      room.playerGuesses = {};
      room.lockedPlayerIds = new Set<string>();
      room.lastTurnResult = null;
      room.coopScore = 0;
      room.teamScores = { A: 0, B: 0 };
      room.history = [];
      for (const p of room.players) {
        p.score = 0;
      }
      break;
    }

    case "kick_player": {
      if (!me.isCreator) {
        throw new WavelengthRoomError(
          "Solo el anfitrión puede expulsar jugadores.",
          403
        );
      }
      if (action.targetId === me.id) {
        throw new WavelengthRoomError("No puedes expulsarte a ti mismo.", 400);
      }
      room.players = room.players.filter((p) => p.id !== action.targetId);
      if (room.players.length < 2) {
        room.phase = "lobby";
        room.turnNumber = 0;
        room.currentSpectrum = null;
        room.targetPosition = null;
      } else if (room.psychicIndex >= room.players.length) {
        room.psychicIndex = 0;
      }
      break;
    }

    case "kick_opponent": {
      if (!me.isCreator) {
        throw new WavelengthRoomError(
          "Solo el anfitrión puede quitar al rival.",
          403
        );
      }
      room.players = room.players.filter((p) => p.isCreator);
      room.phase = "lobby";
      room.turnNumber = 0;
      room.currentSpectrum = null;
      room.targetPosition = null;
      me.score = 0;
      break;
    }

    case "leave": {
      if (room.players.length === 1) {
        rooms.delete(room.code);
        listeners.delete(room.code);
        return { left: true };
      }
      room.players.splice(playerIdx, 1);
      if (!room.players.some((p) => p.isCreator) && room.players.length > 0) {
        room.players[0].isCreator = true;
      }
      if (room.players.length < 2) {
        room.phase = "lobby";
        room.turnNumber = 0;
        room.players.forEach((p) => {
          p.score = 0;
        });
      } else if (room.psychicIndex >= room.players.length) {
        room.psychicIndex = 0;
      }
      notifyRoom(room);
      return { left: true };
    }
  }

  notifyRoom(room);
  return getWavelengthPlayerView(room.code, playerToken);
}
