import crypto from "crypto";
import { collectBombaPrompts, BOMBA_CATEGORY_PACKS } from "./bombaDatasets";
import { recordPartyMatchResult } from "./partyScoreboard";
import {
  BombaActionPayload,
  BombaConfig,
  BombaLastPass,
  BombaPace,
  BombaPhase,
  BombaPlayerPublic,
  BombaPlayerView,
} from "./bombaTypes";

interface ServerBombaPlayer {
  id: string;
  token: string;
  name: string;
  isCreator: boolean;
  lives: number;
  eliminated: boolean;
  passesCount: number;
  explosionsCount: number;
}

interface ServerBombaRoom {
  code: string;
  phase: BombaPhase;
  round: number;
  config: BombaConfig;
  promptDeck: string[];
  promptCursor: number;
  currentPrompt: string;
  holderPlayerId: string | null;
  usedWords: string[];
  rejectedWords: string[];
  lastPass: BombaLastPass | null;
  challengeVotes: string[];
  lastEvent: string | null;
  lastVictimName: string | null;
  lastSurvivorName: string | null;
  roundStartedAt: number | null;
  explosionAt: number | null;
  players: ServerBombaPlayer[];
  createdAt: number;
  updatedAt: number;
}

type RoomListener = (updatedAt: number) => void;

const globalStore = globalThis as typeof globalThis & {
  __jogoBombaRooms?: Map<string, ServerBombaRoom>;
  __jogoBombaListeners?: Map<string, Set<RoomListener>>;
};

const rooms: Map<string, ServerBombaRoom> =
  globalStore.__jogoBombaRooms ?? new Map<string, ServerBombaRoom>();
const listeners: Map<string, Set<RoomListener>> =
  globalStore.__jogoBombaListeners ?? new Map<string, Set<RoomListener>>();

globalStore.__jogoBombaRooms = rooms;
globalStore.__jogoBombaListeners = listeners;

const ROOM_TTL_MS = 2 * 60 * 60 * 1000;
const MAX_ROOMS = 250;
const MAX_PLAYERS = 10;
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export class BombaRoomError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export function normalizeBombaCode(rawCode: string): string {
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
  throw new BombaRoomError("No se pudo generar un código de sala.", 503);
}

function generateToken(): string {
  return crypto.randomBytes(18).toString("hex");
}

function shuffleStrings(items: string[]): string[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function randomFuseMs(pace: BombaPace): number {
  if (pace === "fast") return crypto.randomInt(12000, 23000);
  if (pace === "long") return crypto.randomInt(26000, 46000);
  return crypto.randomInt(18000, 36000);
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

function getRoomOrThrow(rawCode: string): ServerBombaRoom {
  cleanupExpiredRooms();
  const code = normalizeBombaCode(rawCode);
  const room = rooms.get(code);
  if (!room) {
    throw new BombaRoomError(
      "La sala no existe o expiró por inactividad.",
      404
    );
  }
  return room;
}

function notifyRoom(room: ServerBombaRoom) {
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

export function subscribeToBombaRoom(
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

function getAlivePlayers(room: ServerBombaRoom): ServerBombaPlayer[] {
  return room.players.filter((p) => !p.eliminated && p.lives > 0);
}

function nextPromptForRoom(room: ServerBombaRoom): string {
  if (room.promptDeck.length === 0 || room.promptCursor >= room.promptDeck.length) {
    const allPrompts = collectBombaPrompts(room.config.categoryIds);
    room.promptDeck = shuffleStrings(allPrompts);
    room.promptCursor = 0;
  }
  const picked = room.promptDeck[room.promptCursor] ?? "Palabra libre";
  room.promptCursor += 1;
  return picked;
}

function startNewRound(room: ServerBombaRoom, roundNum: number) {
  const alive = getAlivePlayers(room);
  if (alive.length <= 1 && room.players.length > 1) {
    room.phase = "finished";
    room.lastSurvivorName = alive[0]?.name ?? room.lastSurvivorName;
    const totalExplosions = room.players.reduce(
      (sum, p) => sum + p.explosionsCount,
      0
    );
    recordPartyMatchResult(
      "bomba",
      room.code,
      `r${room.round}-e${totalExplosions}`,
      alive[0] ? [alive[0].name] : []
    );
    return;
  }

  const startIndex = crypto.randomInt(0, alive.length);
  const starter = alive[startIndex];
  const now = Date.now();

  room.round = roundNum;
  room.phase = "active";
  room.currentPrompt = nextPromptForRoom(room);
  room.holderPlayerId = starter ? starter.id : null;
  room.usedWords = [];
  room.rejectedWords = [];
  room.lastPass = null;
  room.challengeVotes = [];
  room.lastEvent = null;
  room.lastVictimName = null;
  room.roundStartedAt = now;
  room.explosionAt = now + randomFuseMs(room.config.pace);
}

function syncRoomClock(room: ServerBombaRoom): boolean {
  if (
    room.phase !== "active" ||
    room.explosionAt === null ||
    Date.now() < room.explosionAt
  ) {
    return false;
  }

  const holder =
    room.players.find((p) => p.id === room.holderPlayerId) ??
    getAlivePlayers(room)[0];

  if (holder) {
    holder.lives = Math.max(0, holder.lives - 1);
    holder.explosionsCount += 1;
    if (holder.lives <= 0) {
      holder.eliminated = true;
    }
    room.lastVictimName = holder.name;
  }

  room.explosionAt = null;
  const alive = getAlivePlayers(room);
  if (room.players.length > 1 && alive.length <= 1) {
    room.phase = "finished";
    room.lastSurvivorName = alive[0]?.name ?? null;
    const totalExplosions = room.players.reduce(
      (sum, p) => sum + p.explosionsCount,
      0
    );
    recordPartyMatchResult(
      "bomba",
      room.code,
      `r${room.round}-e${totalExplosions}`,
      alive[0] ? [alive[0].name] : []
    );
  } else {
    room.phase = "exploded";
  }

  return true;
}

function computeFuseStage(room: ServerBombaRoom): 0 | 1 | 2 | 3 {
  if (
    room.phase !== "active" ||
    room.roundStartedAt === null ||
    room.explosionAt === null
  ) {
    return 0;
  }
  const total = Math.max(1, room.explosionAt - room.roundStartedAt);
  const elapsed = Math.max(0, Date.now() - room.roundStartedAt);
  const progress = elapsed / total;
  if (progress >= 0.78) return 3;
  if (progress >= 0.5) return 2;
  if (progress >= 0.25) return 1;
  return 0;
}

function getAuthenticatedPlayer(
  room: ServerBombaRoom,
  token: string
): ServerBombaPlayer {
  const player = room.players.find((p) => p.token === token);
  if (!player) {
    throw new BombaRoomError(
      "Tu sesión no pertenece a esta sala o fue cerrada.",
      403
    );
  }
  return player;
}

function buildPlayerView(
  room: ServerBombaRoom,
  player: ServerBombaPlayer
): BombaPlayerView {
  const holder = room.players.find((p) => p.id === room.holderPlayerId) ?? null;

  const toPublic = (p: ServerBombaPlayer): BombaPlayerPublic => ({
    id: p.id,
    name: p.name,
    isCreator: p.isCreator,
    lives: p.lives,
    eliminated: p.eliminated,
    passesCount: p.passesCount,
    explosionsCount: p.explosionsCount,
  });

  const aliveNonPassers = room.lastPass
    ? getAlivePlayers(room).filter((p) => p.id !== room.lastPass!.byPlayerId)
    : [];
  const challengeRequiredCount = Math.max(
    1,
    Math.min(2, aliveNonPassers.length)
  );

  return {
    code: room.code,
    phase: room.phase,
    round: room.round,
    config: {
      livesPerPlayer: room.config.livesPerPlayer,
      pace: room.config.pace,
      categoryIds: [...room.config.categoryIds],
    },
    currentPrompt: room.currentPrompt,
    holderPlayerId: room.holderPlayerId,
    holderName: holder?.name ?? null,
    usedWords: [...room.usedWords],
    rejectedWords: [...room.rejectedWords],
    lastPass: room.lastPass ? { ...room.lastPass } : null,
    challengeVoteCount: room.challengeVotes.length,
    challengeRequiredCount,
    hasChallengedLastPass: room.challengeVotes.includes(player.id),
    lastEvent: room.lastEvent,
    lastVictimName: room.lastVictimName,
    lastSurvivorName: room.lastSurvivorName,
    roundStartedAt: room.roundStartedAt,
    fuseStage: computeFuseStage(room),
    me: {
      id: player.id,
      name: player.name,
      isCreator: player.isCreator,
      lives: player.lives,
      eliminated: player.eliminated,
      isHolder: room.holderPlayerId === player.id,
    },
    players: room.players.map(toPublic),
    updatedAt: room.updatedAt,
  };
}

export function createBombaRoom(rawName: string): {
  code: string;
  playerToken: string;
  view: BombaPlayerView;
} {
  cleanupExpiredRooms();
  const name = rawName.trim().slice(0, 20);
  if (name.length < 2) {
    throw new BombaRoomError(
      "Escribe un nombre de al menos 2 caracteres.",
      400
    );
  }

  const code = generateCode();
  const token = generateToken();
  const player: ServerBombaPlayer = {
    id: crypto.randomUUID(),
    token,
    name,
    isCreator: true,
    lives: 3,
    eliminated: false,
    passesCount: 0,
    explosionsCount: 0,
  };

  const now = Date.now();
  const room: ServerBombaRoom = {
    code,
    phase: "lobby",
    round: 0,
    config: {
      livesPerPlayer: 3,
      pace: "normal",
      categoryIds: [],
    },
    promptDeck: [],
    promptCursor: 0,
    currentPrompt: "",
    holderPlayerId: null,
    usedWords: [],
    rejectedWords: [],
    lastPass: null,
    challengeVotes: [],
    lastEvent: null,
    lastVictimName: null,
    lastSurvivorName: null,
    roundStartedAt: null,
    explosionAt: null,
    players: [player],
    createdAt: now,
    updatedAt: now,
  };

  rooms.set(code, room);
  return {
    code,
    playerToken: token,
    view: buildPlayerView(room, player),
  };
}

export function joinBombaRoom(
  rawCode: string,
  rawName: string,
  existingToken?: string
): { code: string; playerToken: string; view: BombaPlayerView } {
  const room = getRoomOrThrow(rawCode);

  if (existingToken) {
    const existing = room.players.find((p) => p.token === existingToken);
    if (existing) {
      if (syncRoomClock(room)) {
        notifyRoom(room);
      }
      return {
        code: room.code,
        playerToken: existing.token,
        view: buildPlayerView(room, existing),
      };
    }
  }

  if (room.phase !== "lobby") {
    throw new BombaRoomError(
      "La partida ya comenzó. Espera a que terminen.",
      409
    );
  }

  if (room.players.length >= MAX_PLAYERS) {
    throw new BombaRoomError(
      `La sala ya alcanzó el máximo de ${MAX_PLAYERS} jugadores.`,
      409
    );
  }

  const name = rawName.trim().slice(0, 20);
  if (name.length < 2) {
    throw new BombaRoomError(
      "Escribe un nombre de al menos 2 caracteres.",
      400
    );
  }

  const lower = name.toLowerCase();
  if (room.players.some((p) => p.name.toLowerCase() === lower)) {
    throw new BombaRoomError(
      "Ya existe un jugador con ese nombre en la sala.",
      409
    );
  }

  const token = generateToken();
  const player: ServerBombaPlayer = {
    id: crypto.randomUUID(),
    token,
    name,
    isCreator: false,
    lives: room.config.livesPerPlayer,
    eliminated: false,
    passesCount: 0,
    explosionsCount: 0,
  };

  room.players.push(player);
  notifyRoom(room);

  return {
    code: room.code,
    playerToken: token,
    view: buildPlayerView(room, player),
  };
}

export function getBombaPlayerView(
  rawCode: string,
  token: string
): BombaPlayerView {
  const room = getRoomOrThrow(rawCode);
  const player = getAuthenticatedPlayer(room, token);
  if (syncRoomClock(room)) {
    notifyRoom(room);
  }
  return buildPlayerView(room, player);
}

function applyConfig(room: ServerBombaRoom, partial?: Partial<BombaConfig>) {
  if (!partial) return;
  if (partial.livesPerPlayer === 1 || partial.livesPerPlayer === 3) {
    room.config.livesPerPlayer = partial.livesPerPlayer;
  }
  if (
    partial.pace === "fast" ||
    partial.pace === "normal" ||
    partial.pace === "long"
  ) {
    room.config.pace = partial.pace;
  }
  if (Array.isArray(partial.categoryIds)) {
    const validIds = new Set(BOMBA_CATEGORY_PACKS.map((p) => p.id));
    room.config.categoryIds = [
      ...new Set(partial.categoryIds.filter((id) => validIds.has(id))),
    ];
  }
}

export function handleBombaAction(
  rawCode: string,
  token: string,
  action: BombaActionPayload
): BombaPlayerView {
  const room = getRoomOrThrow(rawCode);
  const player = getAuthenticatedPlayer(room, token);
  const clockChanged = syncRoomClock(room);

  switch (action.type) {
    case "update_config": {
      if (!player.isCreator) {
        throw new BombaRoomError(
          "Solo el anfitrión puede editar la configuración.",
          403
        );
      }
      if (room.phase !== "lobby") {
        throw new BombaRoomError("Vuelve al lobby para cambiar reglas.", 400);
      }
      applyConfig(room, action.config);
      notifyRoom(room);
      return buildPlayerView(room, player);
    }

    case "start_match": {
      if (!player.isCreator) {
        throw new BombaRoomError("Solo el anfitrión puede iniciar.", 403);
      }
      applyConfig(room, action.config);
      if (room.config.categoryIds.length === 0) {
        throw new BombaRoomError(
          "Selecciona al menos una categoría o pulsa Aleatorio antes de iniciar.",
          400
        );
      }
      for (const p of room.players) {
        p.lives = room.config.livesPerPlayer;
        p.eliminated = false;
        p.passesCount = 0;
        p.explosionsCount = 0;
      }
      room.promptDeck = [];
      room.promptCursor = 0;
      room.lastSurvivorName = null;
      startNewRound(room, 1);
      notifyRoom(room);
      return buildPlayerView(room, player);
    }

    case "next_round": {
      if (!player.isCreator) {
        throw new BombaRoomError(
          "Solo el anfitrión puede iniciar la siguiente ronda.",
          403
        );
      }
      if (room.phase !== "exploded") {
        throw new BombaRoomError("La ronda actual aún no termina.", 400);
      }
      startNewRound(room, room.round + 1);
      notifyRoom(room);
      return buildPlayerView(room, player);
    }

    case "pass_bomb": {
      if (clockChanged) {
        notifyRoom(room);
        return buildPlayerView(room, player);
      }
      if (room.phase !== "active") {
        throw new BombaRoomError("La bomba no está encendida.", 400);
      }
      if (room.holderPlayerId !== player.id) {
        throw new BombaRoomError("No tienes la bomba en este momento.", 400);
      }

      const cleanWord = (action.word ?? "").trim().slice(0, 40);
      if (cleanWord) {
        const lower = cleanWord.toLowerCase();
        if (room.rejectedWords.some((w) => w.toLowerCase() === lower)) {
          throw new BombaRoomError(
            "Esa respuesta ya fue rechazada en esta ronda.",
            400
          );
        }
        if (room.usedWords.some((w) => w.toLowerCase() === lower)) {
          throw new BombaRoomError(
            "Esa palabra ya se usó en esta ronda.",
            400
          );
        }
        room.usedWords.push(cleanWord);
      }

      player.passesCount += 1;
      room.lastPass = {
        word: cleanWord || "(respuesta por voz)",
        byPlayerId: player.id,
        byPlayerName: player.name,
      };
      room.challengeVotes = [];
      room.lastEvent = null;

      const alive = getAlivePlayers(room);
      if (alive.length > 1) {
        const curIdx = alive.findIndex((p) => p.id === player.id);
        const nextPlayer = alive[(curIdx + 1) % alive.length];
        if (nextPlayer) {
          room.holderPlayerId = nextPlayer.id;
        }
      }

      notifyRoom(room);
      return buildPlayerView(room, player);
    }

    case "challenge_last_pass": {
      if (clockChanged) {
        notifyRoom(room);
        return buildPlayerView(room, player);
      }
      if (room.phase !== "active" || !room.lastPass) {
        throw new BombaRoomError(
          "No hay ninguna respuesta reciente para impugnar.",
          400
        );
      }
      if (player.eliminated || player.lives <= 0) {
        throw new BombaRoomError(
          "Los jugadores eliminados no pueden impugnar.",
          403
        );
      }
      if (player.id === room.lastPass.byPlayerId) {
        throw new BombaRoomError(
          "No puedes impugnar tu propia respuesta.",
          400
        );
      }

      if (!room.challengeVotes.includes(player.id)) {
        room.challengeVotes.push(player.id);
      }

      const aliveNonPassers = getAlivePlayers(room).filter(
        (p) => p.id !== room.lastPass!.byPlayerId
      );
      const needed = Math.max(1, Math.min(2, aliveNonPassers.length));
      const approved =
        player.isCreator || room.challengeVotes.length >= needed;

      if (approved) {
        const rejected = room.lastPass;
        if (rejected.word !== "(respuesta por voz)") {
          const lower = rejected.word.toLowerCase();
          room.usedWords = room.usedWords.filter(
            (w) => w.toLowerCase() !== lower
          );
          if (!room.rejectedWords.some((w) => w.toLowerCase() === lower)) {
            room.rejectedWords.push(rejected.word);
          }
        }

        const passer = room.players.find((p) => p.id === rejected.byPlayerId);
        if (passer) {
          passer.passesCount = Math.max(0, passer.passesCount - 1);
          if (!passer.eliminated && passer.lives > 0) {
            room.holderPlayerId = passer.id;
          }
        }

        if (room.explosionAt !== null && room.explosionAt - Date.now() < 3000) {
          room.explosionAt = Date.now() + 3000;
        }

        room.lastEvent = `"${rejected.word}" no aplica — ¡la bomba regresa a ${rejected.byPlayerName}!`;
        room.lastPass = null;
        room.challengeVotes = [];
      }

      notifyRoom(room);
      return buildPlayerView(room, player);
    }

    case "check_fuse": {
      if (clockChanged) {
        notifyRoom(room);
      }
      return buildPlayerView(room, player);
    }

    case "reset_to_lobby": {
      if (!player.isCreator) {
        throw new BombaRoomError(
          "Solo el anfitrión puede volver al lobby.",
          403
        );
      }
      room.phase = "lobby";
      room.round = 0;
      room.currentPrompt = "";
      room.holderPlayerId = null;
      room.usedWords = [];
      room.rejectedWords = [];
      room.lastPass = null;
      room.challengeVotes = [];
      room.lastEvent = null;
      room.lastVictimName = null;
      room.lastSurvivorName = null;
      room.roundStartedAt = null;
      room.explosionAt = null;
      for (const p of room.players) {
        p.lives = room.config.livesPerPlayer;
        p.eliminated = false;
        p.passesCount = 0;
        p.explosionsCount = 0;
      }
      notifyRoom(room);
      return buildPlayerView(room, player);
    }

    case "kick_player": {
      if (!player.isCreator) {
        throw new BombaRoomError(
          "Solo el anfitrión puede expulsar jugadores.",
          403
        );
      }
      if (action.playerId === player.id) {
        throw new BombaRoomError("Usa Salir si deseas abandonar la sala.", 400);
      }
      const idx = room.players.findIndex((p) => p.id === action.playerId);
      if (idx >= 0) {
        const removed = room.players[idx];
        room.players.splice(idx, 1);
        if (room.holderPlayerId === removed.id) {
          const alive = getAlivePlayers(room);
          room.holderPlayerId = alive[0]?.id ?? null;
        }
        notifyRoom(room);
      }
      return buildPlayerView(room, player);
    }

    case "leave": {
      const idx = room.players.findIndex((p) => p.id === player.id);
      if (idx >= 0) {
        const wasCreator = player.isCreator;
        const wasHolder = room.holderPlayerId === player.id;
        room.players.splice(idx, 1);
        if (room.players.length === 0) {
          rooms.delete(room.code);
          listeners.delete(room.code);
          return buildPlayerView(room, player);
        }
        if (wasCreator) {
          room.players[0].isCreator = true;
        }
        if (wasHolder) {
          const alive = getAlivePlayers(room);
          room.holderPlayerId = alive[0]?.id ?? null;
        }
        notifyRoom(room);
      }
      return buildPlayerView(room, player);
    }
  }
}
