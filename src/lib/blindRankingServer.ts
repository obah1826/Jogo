import crypto from "crypto";
import { recordPartyMatchResult } from "./partyScoreboard";
import {
  BlindRankingActionPayload,
  BlindRankingConfig,
  BlindRankingItem,
  BlindRankingPhase,
  BlindRankingPlayerView,
} from "./blindRankingTypes";

interface ServerBRPlayer {
  id: string;
  token: string;
  name: string;
  isCreator: boolean;
  sequence: BlindRankingItem[];
  slots: Array<BlindRankingItem | null>;
  placedCount: number;
  finished: boolean;
  votedDisasterForId: string | null;
}

interface ServerBRRoom {
  code: string;
  phase: BlindRankingPhase;
  themeLabel: string;
  wordPool: BlindRankingItem[];
  config: BlindRankingConfig;
  players: ServerBRPlayer[];
  createdAt: number;
  updatedAt: number;
}

type RoomListener = (updatedAt: number) => void;

const globalStore = globalThis as typeof globalThis & {
  __jogoBRRooms?: Map<string, ServerBRRoom>;
  __jogoBRListeners?: Map<string, Set<RoomListener>>;
};

const rooms: Map<string, ServerBRRoom> =
  globalStore.__jogoBRRooms ?? new Map<string, ServerBRRoom>();
const listeners: Map<string, Set<RoomListener>> =
  globalStore.__jogoBRListeners ?? new Map<string, Set<RoomListener>>();

globalStore.__jogoBRRooms = rooms;
globalStore.__jogoBRListeners = listeners;

const ROOM_TTL_MS = 2 * 60 * 60 * 1000;
const MAX_ROOMS = 250;
const MAX_PLAYERS = 12;
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export class BlindRankingRoomError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export function normalizeBRCode(rawCode: string): string {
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
  throw new BlindRankingRoomError(
    "No se pudo generar un código de sala.",
    503
  );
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

function getRoomOrThrow(rawCode: string): ServerBRRoom {
  cleanupExpiredRooms();
  const code = normalizeBRCode(rawCode);
  const room = rooms.get(code);
  if (!room) {
    throw new BlindRankingRoomError(
      "La sala no existe o expiró por inactividad.",
      404
    );
  }
  return room;
}

function notifyRoom(room: ServerBRRoom) {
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

export function subscribeToBRRoom(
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

function pickSequence(
  pool: BlindRankingItem[],
  count: number
): BlindRankingItem[] {
  const copy = [...pool];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, count);
}

export function createBRRoom(rawName: string): {
  code: string;
  playerToken: string;
  playerId: string;
} {
  cleanupExpiredRooms();
  const cleanName = rawName.trim().replace(/\s+/g, " ").slice(0, 20);
  if (cleanName.length < 2) {
    throw new BlindRankingRoomError(
      "Ingresa tu nombre (mínimo 2 caracteres).",
      400
    );
  }

  const code = generateCode();
  const now = Date.now();
  const creator: ServerBRPlayer = {
    id: crypto.randomUUID(),
    token: generateToken(),
    name: cleanName,
    isCreator: true,
    sequence: [],
    slots: Array(5).fill(null),
    placedCount: 0,
    finished: false,
    votedDisasterForId: null,
  };

  const room: ServerBRRoom = {
    code,
    phase: "lobby",
    themeLabel: "Sin tema seleccionado",
    wordPool: [],
    config: {
      slotsCount: 5,
      deckMode: "shared",
      criterion: "Favoritos / Nivel general",
    },
    players: [creator],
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

export function joinBRRoom(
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
    throw new BlindRankingRoomError(
      "La partida ya comenzó. Espera a que vuelvan al lobby.",
      409
    );
  }

  if (room.players.length >= MAX_PLAYERS) {
    throw new BlindRankingRoomError(
      `La sala está llena (máximo ${MAX_PLAYERS} jugadores).`,
      409
    );
  }

  const cleanName = rawName.trim().replace(/\s+/g, " ").slice(0, 20);
  if (cleanName.length < 2) {
    throw new BlindRankingRoomError(
      "Ingresa un nombre de al menos 2 caracteres.",
      400
    );
  }

  if (
    room.players.some(
      (p) => p.name.toLowerCase() === cleanName.toLowerCase()
    )
  ) {
    throw new BlindRankingRoomError(
      `Ya hay un jugador llamado "${cleanName}" en esta sala.`,
      409
    );
  }

  const player: ServerBRPlayer = {
    id: crypto.randomUUID(),
    token: generateToken(),
    name: cleanName,
    isCreator: false,
    sequence: [],
    slots: Array(room.config.slotsCount).fill(null),
    placedCount: 0,
    finished: false,
    votedDisasterForId: null,
  };

  room.players.push(player);
  notifyRoom(room);

  return {
    code: room.code,
    playerToken: player.token,
    playerId: player.id,
  };
}

export function getBRPlayerView(
  rawCode: string,
  playerToken: string
): BlindRankingPlayerView {
  const room = getRoomOrThrow(rawCode);
  const me = room.players.find((p) => p.token === playerToken);
  if (!me) {
    throw new BlindRankingRoomError("Tu sesión en esta sala no es válida.", 403);
  }

  const revealAll = room.phase === "finished";
  const voteCounts = new Map<string, number>();
  for (const p of room.players) {
    if (p.votedDisasterForId) {
      voteCounts.set(
        p.votedDisasterForId,
        (voteCounts.get(p.votedDisasterForId) ?? 0) + 1
      );
    }
  }

  return {
    code: room.code,
    phase: room.phase,
    themeLabel: room.themeLabel,
    wordPoolCount: room.wordPool.length,
    config: { ...room.config },
    me: {
      id: me.id,
      name: me.name,
      isCreator: me.isCreator,
      placedCount: me.placedCount,
      finished: me.finished,
      // Strict anti-spoiler: only expose the single current item to place
      currentItem:
        room.phase === "playing" && !me.finished
          ? me.sequence[me.placedCount] ?? null
          : null,
      slots: me.slots,
      votedDisasterForId: me.votedDisasterForId,
    },
    players: room.players.map((p) => ({
      id: p.id,
      name: p.name,
      isCreator: p.isCreator,
      placedCount: p.placedCount,
      finished: p.finished,
      slots: revealAll ? p.slots : null,
      disasterVotes: voteCounts.get(p.id) ?? 0,
    })),
    updatedAt: room.updatedAt,
  };
}

export function handleBRAction(
  rawCode: string,
  playerToken: string,
  action: BlindRankingActionPayload
): BlindRankingPlayerView | { left: true } {
  const room = getRoomOrThrow(rawCode);
  const playerIdx = room.players.findIndex((p) => p.token === playerToken);
  if (playerIdx === -1) {
    throw new BlindRankingRoomError("Tu sesión en esta sala no es válida.", 403);
  }
  const me = room.players[playerIdx];

  switch (action.type) {
    case "update_config": {
      if (!me.isCreator) {
        throw new BlindRankingRoomError(
          "Solo el anfitrión puede cambiar la configuración.",
          403
        );
      }
      if (room.phase !== "lobby") {
        throw new BlindRankingRoomError(
          "Solo puedes editar reglas desde el lobby.",
          409
        );
      }
      if (action.config) {
        const nextCriterion =
          typeof action.config.criterion === "string"
            ? action.config.criterion.slice(0, 50)
            : room.config.criterion;
        room.config = {
          ...room.config,
          ...action.config,
          criterion: nextCriterion,
        };
      }
      if (typeof action.themeLabel === "string" && action.themeLabel.trim()) {
        room.themeLabel = action.themeLabel.trim();
      }
      if (Array.isArray(action.wordPool)) {
        room.wordPool = action.wordPool;
      }
      break;
    }

    case "start_match": {
      if (!me.isCreator) {
        throw new BlindRankingRoomError(
          "Solo el anfitrión puede iniciar la partida.",
          403
        );
      }
      if (room.phase !== "lobby" && room.phase !== "finished") {
        throw new BlindRankingRoomError("Ya hay una partida en curso.", 409);
      }
      if (action.config) {
        room.config = { ...room.config, ...action.config };
      }
      if (typeof action.themeLabel === "string" && action.themeLabel.trim()) {
        room.themeLabel = action.themeLabel.trim();
      }
      if (Array.isArray(action.wordPool) && action.wordPool.length > 0) {
        room.wordPool = action.wordPool;
      }

      if (room.players.length < 2) {
        throw new BlindRankingRoomError(
          "Se necesitan al menos 2 jugadores conectados para el modo sala.",
          400
        );
      }

      const needed = room.config.slotsCount;
      if (room.wordPool.length < needed) {
        throw new BlindRankingRoomError(
          `Esta temática tiene ${room.wordPool.length} elementos y necesitas al menos ${needed} para un Top ${needed}.`,
          400
        );
      }

      const sharedSeq =
        room.config.deckMode === "shared"
          ? pickSequence(room.wordPool, needed)
          : null;

      for (const p of room.players) {
        p.sequence = sharedSeq
          ? [...sharedSeq]
          : pickSequence(room.wordPool, needed);
        p.slots = Array(needed).fill(null);
        p.placedCount = 0;
        p.finished = false;
        p.votedDisasterForId = null;
      }

      room.phase = "playing";
      break;
    }

    case "place_item": {
      if (room.phase !== "playing") {
        throw new BlindRankingRoomError("No hay una partida activa.", 409);
      }
      if (me.finished) {
        throw new BlindRankingRoomError("Ya completaste tu ranking.", 409);
      }
      const { slotIndex } = action;
      if (
        !Number.isInteger(slotIndex) ||
        slotIndex < 0 ||
        slotIndex >= room.config.slotsCount
      ) {
        throw new BlindRankingRoomError("Posición inválida.", 400);
      }
      if (me.slots[slotIndex] !== null) {
        throw new BlindRankingRoomError(
          "Esa posición ya está ocupada y no se puede cambiar.",
          409
        );
      }

      const currentItem = me.sequence[me.placedCount];
      if (!currentItem) {
        me.finished = true;
        break;
      }

      me.slots[slotIndex] = currentItem;
      me.placedCount += 1;
      if (me.placedCount >= room.config.slotsCount) {
        me.finished = true;
      }

      if (room.players.every((p) => p.finished)) {
        room.phase = "finished";
        const seqKey = room.players
          .map((p) => `${p.id}:${p.slots.map((s) => s?.id ?? "").join(",")}`)
          .join("|")
          .slice(0, 64);
        recordPartyMatchResult(
          "blind_ranking",
          room.code,
          `br-${seqKey}`,
          [],
          true
        );
      }
      break;
    }

    case "vote_disaster": {
      if (room.phase !== "finished") {
        throw new BlindRankingRoomError(
          "Solo puedes votar cuando todos terminen su ranking.",
          409
        );
      }
      const target = room.players.find((p) => p.id === action.targetPlayerId);
      if (!target) {
        throw new BlindRankingRoomError("Jugador no encontrado.", 404);
      }
      me.votedDisasterForId = target.id;
      break;
    }

    case "reset_to_lobby": {
      if (!me.isCreator) {
        throw new BlindRankingRoomError(
          "Solo el anfitrión puede volver al lobby.",
          403
        );
      }
      room.phase = "lobby";
      for (const p of room.players) {
        p.sequence = [];
        p.slots = Array(room.config.slotsCount).fill(null);
        p.placedCount = 0;
        p.finished = false;
        p.votedDisasterForId = null;
      }
      break;
    }

    case "kick_player": {
      if (!me.isCreator) {
        throw new BlindRankingRoomError(
          "Solo el anfitrión puede quitar jugadores.",
          403
        );
      }
      if (action.playerId === me.id) {
        throw new BlindRankingRoomError("No puedes quitarte a ti mismo.", 400);
      }
      room.players = room.players.filter((p) => p.id !== action.playerId);
      if (room.phase === "playing" && room.players.every((p) => p.finished)) {
        room.phase = "finished";
      }
      break;
    }

    case "leave": {
      if (room.players.length === 1) {
        rooms.delete(room.code);
        listeners.delete(room.code);
        return { left: true };
      }
      const wasCreator = me.isCreator;
      room.players.splice(playerIdx, 1);
      if (wasCreator && room.players.length > 0) {
        room.players[0].isCreator = true;
      }
      if (room.phase === "playing" && room.players.every((p) => p.finished)) {
        room.phase = "finished";
      }
      notifyRoom(room);
      return { left: true };
    }
  }

  notifyRoom(room);
  return getBRPlayerView(room.code, playerToken);
}
