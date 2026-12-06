import crypto from "crypto";
import { recordPartyMatchResult } from "./partyScoreboard";
import {
  buildMixedMatchPairs,
  getItemsForCategory,
} from "./higherLowerDatasets";
import {
  HigherLowerActionPayload,
  HigherLowerConfig,
  HigherLowerItem,
  HigherLowerLastAnswer,
  HigherLowerPair,
  HigherLowerPhase,
  HigherLowerPlayerView,
  HigherLowerPublicItem,
  HigherLowerTeamId,
} from "./higherLowerTypes";

const MAX_HL_PLAYERS = 12;

interface ServerHLPlayer {
  id: string;
  token: string;
  name: string;
  isCreator: boolean;
  team: HigherLowerTeamId;
  currentIndex: number;
  currentStreak: number;
  bestStreak: number;
  correctCount: number;
  livesLeft: number;
  finished: boolean;
  lastAnswer: HigherLowerLastAnswer | null;
}

interface ServerHLRoom {
  code: string;
  phase: HigherLowerPhase;
  config: HigherLowerConfig;
  deck: HigherLowerItem[];
  mixedPairs: HigherLowerPair[];
  players: ServerHLPlayer[];
  createdAt: number;
  updatedAt: number;
}

type RoomListener = (updatedAt: number) => void;

const globalStore = globalThis as typeof globalThis & {
  __jogoHLRooms?: Map<string, ServerHLRoom>;
  __jogoHLListeners?: Map<string, Set<RoomListener>>;
};

const rooms: Map<string, ServerHLRoom> =
  globalStore.__jogoHLRooms ?? new Map<string, ServerHLRoom>();
const listeners: Map<string, Set<RoomListener>> =
  globalStore.__jogoHLListeners ?? new Map<string, Set<RoomListener>>();

globalStore.__jogoHLRooms = rooms;
globalStore.__jogoHLListeners = listeners;

const ROOM_TTL_MS = 2 * 60 * 60 * 1000;
const MAX_ROOMS = 250;
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export class HigherLowerRoomError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export function normalizeHLCode(rawCode: string): string {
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
  throw new HigherLowerRoomError("No se pudo generar un código de sala.", 503);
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

function getRoomOrThrow(rawCode: string): ServerHLRoom {
  cleanupExpiredRooms();
  const code = normalizeHLCode(rawCode);
  const room = rooms.get(code);
  if (!room) {
    throw new HigherLowerRoomError(
      "La sala no existe o expiró por inactividad.",
      404
    );
  }
  return room;
}

function notifyRoom(room: ServerHLRoom) {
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

export function subscribeToHLRoom(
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

function shuffleItems(items: HigherLowerItem[]): HigherLowerItem[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function toPublicItem(
  item: HigherLowerItem | undefined,
  revealValue: boolean
): HigherLowerPublicItem | null {
  if (!item) return null;
  return {
    id: item.id,
    name: item.name,
    subtitle: item.subtitle,
    categoryId: item.categoryId,
    categoryLabel: item.categoryLabel,
    unitLabel: item.unitLabel,
    value: revealValue ? item.value : null,
    displayValue: revealValue ? item.displayValue : null,
  };
}

function computeTeamScores(room: ServerHLRoom) {
  const aPlayers = room.players.filter((p) => p.team === "A");
  const bPlayers = room.players.filter((p) => p.team === "B");
  return {
    A: {
      totalBestStreak: aPlayers.reduce((sum, p) => sum + p.bestStreak, 0),
      totalCorrect: aPlayers.reduce((sum, p) => sum + p.correctCount, 0),
      members: aPlayers.length,
    },
    B: {
      totalBestStreak: bPlayers.reduce((sum, p) => sum + p.bestStreak, 0),
      totalCorrect: bPlayers.reduce((sum, p) => sum + p.correctCount, 0),
      members: bPlayers.length,
    },
  };
}

function computeWinner(room: ServerHLRoom): {
  winnerId: string | null;
  winnerTeam: HigherLowerTeamId | null;
  winnerName: string | null;
  isTie: boolean;
} {
  if (room.phase !== "finished" || room.players.length < 2) {
    return { winnerId: null, winnerTeam: null, winnerName: null, isTie: false };
  }

  if (room.config.playMode === "teams") {
    const scores = computeTeamScores(room);
    if (scores.A.totalBestStreak !== scores.B.totalBestStreak) {
      const winnerTeam: HigherLowerTeamId =
        scores.A.totalBestStreak > scores.B.totalBestStreak ? "A" : "B";
      return {
        winnerId: null,
        winnerTeam,
        winnerName: winnerTeam === "A" ? "Equipo A" : "Equipo B",
        isTie: false,
      };
    }
    if (scores.A.totalCorrect !== scores.B.totalCorrect) {
      const winnerTeam: HigherLowerTeamId =
        scores.A.totalCorrect > scores.B.totalCorrect ? "A" : "B";
      return {
        winnerId: null,
        winnerTeam,
        winnerName: winnerTeam === "A" ? "Equipo A" : "Equipo B",
        isTie: false,
      };
    }
    return { winnerId: null, winnerTeam: null, winnerName: null, isTie: true };
  }

  const sorted = [...room.players].sort((a, b) => {
    if (b.bestStreak !== a.bestStreak) return b.bestStreak - a.bestStreak;
    return b.correctCount - a.correctCount;
  });
  const [first, second] = sorted;
  if (
    first &&
    second &&
    first.bestStreak === second.bestStreak &&
    first.correctCount === second.correctCount
  ) {
    return { winnerId: null, winnerTeam: null, winnerName: null, isTie: true };
  }
  return {
    winnerId: first?.id ?? null,
    winnerTeam: null,
    winnerName: first?.name ?? null,
    isTie: false,
  };
}

export function createHLRoom(rawName: string): {
  code: string;
  playerToken: string;
  playerId: string;
} {
  cleanupExpiredRooms();
  const cleanName = rawName.trim().replace(/\s+/g, " ").slice(0, 20);
  if (cleanName.length < 2) {
    throw new HigherLowerRoomError(
      "Ingresa tu nombre (mínimo 2 caracteres).",
      400
    );
  }

  const code = generateCode();
  const now = Date.now();
  const creator: ServerHLPlayer = {
    id: crypto.randomUUID(),
    token: generateToken(),
    name: cleanName,
    isCreator: true,
    team: "A",
    currentIndex: 0,
    currentStreak: 0,
    bestStreak: 0,
    correctCount: 0,
    livesLeft: 1,
    finished: false,
    lastAnswer: null,
  };

  const room: ServerHLRoom = {
    code,
    phase: "lobby",
    config: {
      categoryId: null,
      lives: 1,
      playMode: "ffa",
    },
    deck: [],
    mixedPairs: [],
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

export function joinHLRoom(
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
    throw new HigherLowerRoomError("La partida ya comenzó.", 409);
  }

  if (room.players.length >= MAX_HL_PLAYERS) {
    throw new HigherLowerRoomError(
      `Esta sala ya alcanzó el máximo de ${MAX_HL_PLAYERS} jugadores.`,
      409
    );
  }

  const cleanName = rawName.trim().replace(/\s+/g, " ").slice(0, 20);
  if (cleanName.length < 2) {
    throw new HigherLowerRoomError(
      "Ingresa un nombre de al menos 2 caracteres.",
      400
    );
  }

  if (
    room.players.some(
      (p) => p.name.toLowerCase() === cleanName.toLowerCase()
    )
  ) {
    throw new HigherLowerRoomError(
      `Ya hay un jugador llamado "${cleanName}" en la sala.`,
      409
    );
  }

  const teamACount = room.players.filter((p) => p.team === "A").length;
  const teamBCount = room.players.filter((p) => p.team === "B").length;
  const assignedTeam: HigherLowerTeamId = teamACount <= teamBCount ? "A" : "B";

  const player: ServerHLPlayer = {
    id: crypto.randomUUID(),
    token: generateToken(),
    name: cleanName,
    isCreator: false,
    team: assignedTeam,
    currentIndex: 0,
    currentStreak: 0,
    bestStreak: 0,
    correctCount: 0,
    livesLeft: room.config.lives,
    finished: false,
    lastAnswer: null,
  };

  room.players.push(player);
  notifyRoom(room);

  return {
    code: room.code,
    playerToken: player.token,
    playerId: player.id,
  };
}

export function getHLPlayerView(
  rawCode: string,
  playerToken: string
): HigherLowerPlayerView {
  const room = getRoomOrThrow(rawCode);
  const me = room.players.find((p) => p.token === playerToken);
  if (!me) {
    throw new HigherLowerRoomError("Tu sesión en esta sala no es válida.", 403);
  }

  const opponent = room.players.find((p) => p.id !== me.id) ?? null;
  const creator = room.players.find((p) => p.isCreator) ?? room.players[0];
  const winnerInfo = computeWinner(room);

  const publicPlayers = [...room.players]
    .map((p) => ({
      id: p.id,
      name: p.name,
      isCreator: p.isCreator,
      isMe: p.id === me.id,
      team: p.team,
      currentIndex: p.currentIndex,
      currentStreak: p.currentStreak,
      bestStreak: p.bestStreak,
      correctCount: p.correctCount,
      livesLeft: p.livesLeft,
      finished: p.finished,
    }))
    .sort((a, b) => {
      if (room.phase === "lobby") return 0;
      if (b.bestStreak !== a.bestStreak) return b.bestStreak - a.bestStreak;
      return b.correctCount - a.correctCount;
    });

  const isMixed = room.mixedPairs.length > 0;
  const currentSource = isMixed
    ? room.mixedPairs[me.currentIndex]?.a
    : room.deck[me.currentIndex];
  const nextSource = isMixed
    ? room.mixedPairs[me.currentIndex]?.b
    : room.deck[me.currentIndex + 1];

  const currentItem =
    room.phase === "playing" && !me.finished
      ? toPublicItem(currentSource, true)
      : null;
  const nextItem =
    room.phase === "playing" && !me.finished
      ? toPublicItem(nextSource, false)
      : null;

  return {
    code: room.code,
    phase: room.phase,
    config: { ...room.config },
    deckLength: isMixed ? room.mixedPairs.length + 1 : room.deck.length,
    creatorName: creator?.name ?? me.name,
    me: {
      id: me.id,
      name: me.name,
      isCreator: me.isCreator,
      team: me.team,
      currentIndex: me.currentIndex,
      currentStreak: me.currentStreak,
      bestStreak: me.bestStreak,
      correctCount: me.correctCount,
      livesLeft: me.livesLeft,
      finished: me.finished,
      currentItem,
      nextItem,
      lastAnswer: me.lastAnswer,
    },
    players: publicPlayers,
    opponent: opponent
      ? {
          id: opponent.id,
          name: opponent.name,
          isCreator: opponent.isCreator,
          isMe: false,
          team: opponent.team,
          currentIndex: opponent.currentIndex,
          currentStreak: opponent.currentStreak,
          bestStreak: opponent.bestStreak,
          correctCount: opponent.correctCount,
          livesLeft: opponent.livesLeft,
          finished: opponent.finished,
        }
      : null,
    teamScores:
      room.config.playMode === "teams" ? computeTeamScores(room) : null,
    winnerId: winnerInfo.winnerId,
    winnerTeam: winnerInfo.winnerTeam,
    winnerName: winnerInfo.winnerName,
    isTie: winnerInfo.isTie,
    updatedAt: room.updatedAt,
  };
}

export function handleHLAction(
  rawCode: string,
  playerToken: string,
  action: HigherLowerActionPayload
): HigherLowerPlayerView | { left: true } {
  const room = getRoomOrThrow(rawCode);
  const playerIdx = room.players.findIndex((p) => p.token === playerToken);
  if (playerIdx === -1) {
    throw new HigherLowerRoomError("Tu sesión en esta sala no es válida.", 403);
  }
  const me = room.players[playerIdx];

  switch (action.type) {
    case "update_config": {
      if (!me.isCreator) {
        throw new HigherLowerRoomError(
          "Solo el anfitrión puede cambiar la configuración.",
          403
        );
      }
      if (room.phase !== "lobby") {
        throw new HigherLowerRoomError(
          "Solo puedes editar reglas desde el lobby.",
          409
        );
      }
      room.config = { ...room.config, ...action.config };
      break;
    }

    case "switch_team": {
      if (room.phase !== "lobby") {
        throw new HigherLowerRoomError(
          "Solo puedes cambiar de equipo desde el lobby.",
          409
        );
      }
      me.team = action.team ?? (me.team === "A" ? "B" : "A");
      break;
    }

    case "start_match": {
      if (!me.isCreator) {
        throw new HigherLowerRoomError(
          "Solo el anfitrión puede iniciar la partida.",
          403
        );
      }
      if (room.phase !== "lobby" && room.phase !== "finished") {
        throw new HigherLowerRoomError("Ya hay una partida en curso.", 409);
      }
      if (action.config) {
        room.config = { ...room.config, ...action.config };
      }
      if (room.players.length < 2) {
        throw new HigherLowerRoomError(
          "Esperando a que se una al menos otro jugador.",
          400
        );
      }
      if (room.config.playMode === "teams") {
        const hasA = room.players.some((p) => p.team === "A");
        const hasB = room.players.some((p) => p.team === "B");
        if (!hasA || !hasB) {
          throw new HigherLowerRoomError(
            "Para jugar por equipos debe haber al menos 1 jugador en Equipo A y 1 en Equipo B.",
            400
          );
        }
      }

      if (!room.config.categoryId) {
        throw new HigherLowerRoomError(
          "Selecciona una categoría o usa Aleatorio antes de empezar.",
          400
        );
      }
      if (room.config.categoryId === "mixto") {
        room.mixedPairs = buildMixedMatchPairs(24);
        room.deck = [];
      } else {
        const items = getItemsForCategory(room.config.categoryId);
        room.deck = shuffleItems(items);
        room.mixedPairs = [];
      }
      room.phase = "playing";

      for (const p of room.players) {
        p.currentIndex = 0;
        p.currentStreak = 0;
        p.bestStreak = 0;
        p.correctCount = 0;
        p.livesLeft = room.config.lives;
        p.finished = false;
        p.lastAnswer = null;
      }
      break;
    }

    case "answer": {
      if (room.phase !== "playing") {
        throw new HigherLowerRoomError("No hay una partida activa.", 409);
      }
      if (me.finished) {
        throw new HigherLowerRoomError(
          "Ya terminaste tu recorrido en este mazo.",
          409
        );
      }

      const isMixed = room.mixedPairs.length > 0;
      const currentItem = isMixed
        ? room.mixedPairs[me.currentIndex]?.a
        : room.deck[me.currentIndex];
      const nextItem = isMixed
        ? room.mixedPairs[me.currentIndex]?.b
        : room.deck[me.currentIndex + 1];
      if (!currentItem || !nextItem) {
        me.finished = true;
        break;
      }

      const isCorrect =
        nextItem.value === currentItem.value ||
        (action.choice === "higher"
          ? nextItem.value > currentItem.value
          : nextItem.value < currentItem.value);

      me.lastAnswer = {
        itemName: nextItem.name,
        displayValue: nextItem.displayValue,
        correct: isCorrect,
        choice: action.choice,
      };

      if (isCorrect) {
        me.currentStreak += 1;
        me.correctCount += 1;
        if (me.currentStreak > me.bestStreak) {
          me.bestStreak = me.currentStreak;
        }
      } else {
        me.currentStreak = 0;
        me.livesLeft = Math.max(0, me.livesLeft - 1);
      }

      me.currentIndex += 1;
      const reachedEnd = isMixed
        ? me.currentIndex >= room.mixedPairs.length
        : me.currentIndex + 1 >= room.deck.length;
      if (me.livesLeft <= 0 || reachedEnd) {
        me.finished = true;
      }

      if (room.players.every((p) => p.finished)) {
        room.phase = "finished";
        const topStreak = Math.max(...room.players.map((p) => p.bestStreak), 0);
        const winnerNames =
          topStreak > 0
            ? room.players
                .filter((p) => p.bestStreak === topStreak)
                .map((p) => p.name)
            : [];
        const sig = room.players
          .map((p) => `${p.id}:${p.bestStreak}:${p.correctCount}`)
          .join("|");
        recordPartyMatchResult(
          "higher_lower",
          room.code,
          `${room.config.categoryId}-${sig}`,
          winnerNames,
          winnerNames.length === 0
        );
      }
      break;
    }

    case "reset_to_lobby": {
      if (!me.isCreator) {
        throw new HigherLowerRoomError(
          "Solo el anfitrión puede volver al lobby.",
          403
        );
      }
      room.phase = "lobby";
      room.deck = [];
      room.mixedPairs = [];
      for (const p of room.players) {
        p.currentIndex = 0;
        p.currentStreak = 0;
        p.bestStreak = 0;
        p.correctCount = 0;
        p.livesLeft = room.config.lives;
        p.finished = false;
        p.lastAnswer = null;
      }
      break;
    }

    case "kick_player": {
      if (!me.isCreator) {
        throw new HigherLowerRoomError(
          "Solo el anfitrión puede expulsar jugadores.",
          403
        );
      }
      if (action.targetId === me.id) {
        throw new HigherLowerRoomError("No puedes expulsarte a ti mismo.", 400);
      }
      room.players = room.players.filter((p) => p.id !== action.targetId);
      if (room.players.length < 2) {
        room.phase = "lobby";
        room.deck = [];
      }
      break;
    }

    case "kick_opponent": {
      if (!me.isCreator) {
        throw new HigherLowerRoomError(
          "Solo el anfitrión puede quitar al rival.",
          403
        );
      }
      room.players = room.players.filter((p) => p.isCreator);
      room.phase = "lobby";
      room.deck = [];
      room.mixedPairs = [];
      me.currentIndex = 0;
      me.currentStreak = 0;
      me.bestStreak = 0;
      me.correctCount = 0;
      me.livesLeft = room.config.lives;
      me.finished = false;
      me.lastAnswer = null;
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
        room.deck = [];
      } else if (
        room.phase === "playing" &&
        room.players.every((p) => p.finished)
      ) {
        room.phase = "finished";
      }
      notifyRoom(room);
      return { left: true };
    }
  }

  notifyRoom(room);
  return getHLPlayerView(room.code, playerToken);
}
