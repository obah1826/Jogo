import crypto from "crypto";
import { getSpectrumPool } from "./wavelengthDatasets";
import {
  WavelengthActionPayload,
  WavelengthConfig,
  WavelengthPhase,
  WavelengthPlayerView,
  WavelengthSpectrum,
  WavelengthTurnResult,
} from "./wavelengthTypes";

interface ServerWavelengthPlayer {
  id: string;
  token: string;
  name: string;
  score: number;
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
  lastTurnResult: WavelengthTurnResult | null;
  coopScore: number;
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
  room.phase = "giving_clue";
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
    isCreator: true,
  };

  const room: ServerWavelengthRoom = {
    code,
    phase: "lobby",
    turnNumber: 0,
    config: {
      scoreMode: "versus",
      totalTurns: 6,
      selectedPacks: ["wl_clasicos", "wl_cultura_pop", "wl_debate"],
    },
    customSpectrums: [],
    usedSpectrumIds: new Set<string>(),
    players: [creator],
    psychicIndex: 0,
    currentSpectrum: null,
    currentClue: null,
    targetPosition: null,
    guessPosition: 50,
    lastTurnResult: null,
    coopScore: 0,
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

  if (room.players.length >= 2) {
    throw new WavelengthRoomError(
      "Esta sala ya tiene 2 jugadores conectados.",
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

  const player: ServerWavelengthPlayer = {
    id: crypto.randomUUID(),
    token: generateToken(),
    name: cleanName,
    score: 0,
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

  const opponent = room.players.find((p) => p.id !== me.id) ?? null;
  const psychic = room.players[room.psychicIndex] ?? null;
  const guesser =
    room.players.find((p) => psychic && p.id !== psychic.id) ?? null;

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

  return {
    code: room.code,
    phase: room.phase,
    turnNumber: room.turnNumber,
    config: { ...room.config },
    customSpectrumsCount: room.customSpectrums.length,
    me: {
      id: me.id,
      name: me.name,
      score: me.score,
      isCreator: me.isCreator,
      role: myRole,
    },
    opponent: opponent
      ? {
          id: opponent.id,
          name: opponent.name,
          score: opponent.score,
          isCreator: opponent.isCreator,
        }
      : null,
    psychicId: psychic?.id ?? null,
    psychicName: psychic?.name ?? null,
    guesserId: guesser?.id ?? null,
    guesserName: guesser?.name ?? null,
    currentSpectrum: room.currentSpectrum,
    currentClue: room.currentClue,
    targetPosition: canSeeTarget ? room.targetPosition : null,
    guessPosition: room.guessPosition,
    lastTurnResult: room.lastTurnResult,
    coopScore: room.coopScore,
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
  const guesser =
    room.players.find((p) => psychic && p.id !== psychic.id) ?? null;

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
      if (room.players.length !== 2) {
        throw new WavelengthRoomError(
          "Esperando a que se una el segundo jugador.",
          400
        );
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
      room.history = [];
      room.lastTurnResult = null;
      room.psychicIndex = 0;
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
      room.phase = "guessing";
      break;
    }

    case "move_needle": {
      if (room.phase !== "guessing" || guesser?.id !== me.id) {
        throw new WavelengthRoomError(
          "Solo el Adivinador puede mover la aguja.",
          403
        );
      }
      const clamped = Math.max(0, Math.min(100, Math.round(action.position)));
      room.guessPosition = clamped;
      break;
    }

    case "lock_guess": {
      if (room.phase !== "guessing" || guesser?.id !== me.id) {
        throw new WavelengthRoomError(
          "Solo el Adivinador puede fijar la aguja.",
          403
        );
      }
      if (room.targetPosition === null || !room.currentSpectrum || !psychic) {
        throw new WavelengthRoomError("Estado de turno inválido.", 500);
      }

      const clamped = Math.max(0, Math.min(100, Math.round(action.position)));
      room.guessPosition = clamped;

      const points = scoreWavelengthGuess(room.targetPosition, clamped);
      let psychicBonus = 0;

      if (room.config.scoreMode === "coop") {
        room.coopScore += points;
        guesser.score += points;
        psychic.score += points;
      } else {
        guesser.score += points;
        // Reward the Psychic when their clue lands the guesser in the scoring zone
        psychicBonus = points === 4 ? 2 : points >= 2 ? 1 : 0;
        psychic.score += psychicBonus;
      }

      const result: WavelengthTurnResult = {
        turnNumber: room.turnNumber,
        spectrum: room.currentSpectrum,
        clue: room.currentClue ?? "",
        psychicName: psychic.name,
        guesserName: guesser.name,
        targetPosition: room.targetPosition,
        guessPosition: clamped,
        pointsAwarded: points,
        psychicBonus,
      };

      room.lastTurnResult = result;
      room.history.push(result);
      room.phase = "reveal";
      break;
    }

    case "next_turn": {
      if (room.phase !== "reveal") {
        throw new WavelengthRoomError("No hay revelación pendiente.", 409);
      }
      if (room.turnNumber >= room.config.totalTurns) {
        room.phase = "game_over";
      } else {
        room.psychicIndex = room.psychicIndex === 0 ? 1 : 0;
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
      room.lastTurnResult = null;
      room.coopScore = 0;
      room.history = [];
      for (const p of room.players) {
        p.score = 0;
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
      if (room.players.length === 1) {
        room.players[0].isCreator = true;
        room.players[0].score = 0;
      }
      room.phase = "lobby";
      room.turnNumber = 0;
      notifyRoom(room);
      return { left: true };
    }
  }

  notifyRoom(room);
  return getWavelengthPlayerView(room.code, playerToken);
}
