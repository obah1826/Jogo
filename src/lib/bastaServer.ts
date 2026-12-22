import crypto from "crypto";
import {
  BASTA_CATEGORY_PACKS,
  BastaPackId,
  collectBastaCategories,
  getActiveBastaLetters,
} from "@/data/bastaCategories";
import {
  BastaActionPayload,
  BastaFiestaRoundsOption,
  BastaLastMove,
  BastaLivesOption,
  BastaLongestRound,
  BastaPlayerPublic,
  BastaPlayerView,
  BastaRoomConfig,
  BastaRoomPhase,
  BastaRoundEndInfo,
  BastaTurnSeconds,
} from "./bastaTypes";
import { recordPartyMatchResult } from "./partyScoreboard";

interface ServerBastaPlayer {
  id: string;
  token: string;
  name: string;
  isCreator: boolean;
  lives: number;
  penalties: number;
  wordsCount: number;
  eliminated: boolean;
}

interface ServerBastaRoom {
  code: string;
  phase: BastaRoomPhase;
  roundNumber: number;
  config: BastaRoomConfig;
  categoryDeck: string[];
  categoryCursor: number;
  usedLetters: string[];
  currentPlayerId: string | null;
  lastMove: BastaLastMove | null;
  challengeVotes: string[];
  isPaused: boolean;
  pausedByName: string | null;
  turnEndsAt: number | null;
  pausedRemainingMs: number | null;
  roundEnd: BastaRoundEndInfo | null;
  totalWords: number;
  letterUsage: Record<string, number>;
  longestRound: BastaLongestRound;
  players: ServerBastaPlayer[];
  createdAt: number;
  updatedAt: number;
}

type RoomListener = (updatedAt: number) => void;

const globalStore = globalThis as typeof globalThis & {
  __jogoBastaRooms?: Map<string, ServerBastaRoom>;
  __jogoBastaListeners?: Map<string, Set<RoomListener>>;
};

const rooms: Map<string, ServerBastaRoom> =
  globalStore.__jogoBastaRooms ?? new Map<string, ServerBastaRoom>();
const listeners: Map<string, Set<RoomListener>> =
  globalStore.__jogoBastaListeners ?? new Map<string, Set<RoomListener>>();

globalStore.__jogoBastaRooms = rooms;
globalStore.__jogoBastaListeners = listeners;

const ROOM_TTL_MS = 2 * 60 * 60 * 1000;
const MAX_ROOMS = 250;
const MAX_PLAYERS = 12;
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const VALID_PACK_IDS = new Set<BastaPackId>(
  BASTA_CATEGORY_PACKS.map((p) => p.id)
);

export class BastaRoomError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export function normalizeBastaCode(rawCode: string): string {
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
  throw new BastaRoomError("No se pudo generar un código de sala.", 503);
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

function getRoomOrThrow(rawCode: string): ServerBastaRoom {
  cleanupExpiredRooms();
  const code = normalizeBastaCode(rawCode);
  const room = rooms.get(code);
  if (!room) {
    throw new BastaRoomError(
      "La sala no existe o expiró por inactividad.",
      404
    );
  }
  return room;
}

function notifyRoom(room: ServerBastaRoom) {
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

export function subscribeToBastaRoom(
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

function getAlivePlayers(room: ServerBastaRoom): ServerBastaPlayer[] {
  if (room.config.mode === "fiesta") {
    return room.players;
  }
  return room.players.filter((p) => !p.eliminated && p.lives > 0);
}

function getCurrentCategory(room: ServerBastaRoom): string {
  if (room.categoryDeck.length === 0) return "Categoría libre";
  return (
    room.categoryDeck[room.categoryCursor % room.categoryDeck.length] ??
    "Categoría libre"
  );
}

function findNextAlivePlayer(
  room: ServerBastaRoom,
  fromPlayerId: string | null
): ServerBastaPlayer | null {
  if (room.players.length === 0) return null;
  const startIdx = fromPlayerId
    ? room.players.findIndex((p) => p.id === fromPlayerId)
    : -1;
  for (let step = 1; step <= room.players.length; step++) {
    const candidate = room.players[(startIdx + step) % room.players.length];
    if (
      candidate &&
      (room.config.mode === "fiesta" ||
        (!candidate.eliminated && candidate.lives > 0))
    ) {
      return candidate;
    }
  }
  return null;
}

function checkMatchWillEnd(room: ServerBastaRoom): boolean {
  if (room.config.mode === "lives") {
    if (room.players.length <= 1) return false;
    return getAlivePlayers(room).length <= 1;
  }
  return room.roundNumber >= room.config.fiestaRounds;
}

function getRankedWinners(room: ServerBastaRoom): string[] {
  if (room.players.length === 0) return [];
  const sorted = [...room.players].sort((a, b) => {
    if (room.config.mode === "lives") {
      if (b.lives !== a.lives) return b.lives - a.lives;
      return b.wordsCount - a.wordsCount;
    }
    if (a.penalties !== b.penalties) return a.penalties - b.penalties;
    return b.wordsCount - a.wordsCount;
  });
  const top = sorted[0];
  if (!top) return [];
  if (room.config.mode === "lives") {
    return sorted
      .filter((p) => p.lives === top.lives && p.wordsCount === top.wordsCount)
      .map((p) => p.name);
  }
  return sorted
    .filter(
      (p) => p.penalties === top.penalties && p.wordsCount === top.wordsCount
    )
    .map((p) => p.name);
}

function applyPenalty(
  room: ServerBastaRoom,
  target: ServerBastaPlayer
): boolean {
  if (room.config.mode === "lives") {
    target.lives = Math.max(0, target.lives - 1);
    target.penalties += 1;
    if (target.lives <= 0) {
      target.eliminated = true;
    }
  } else {
    target.penalties += 1;
  }
  return checkMatchWillEnd(room);
}

function finishMatch(room: ServerBastaRoom) {
  room.phase = "results";
  room.roundEnd = null;
  room.isPaused = false;
  room.pausedByName = null;
  room.turnEndsAt = null;
  room.pausedRemainingMs = null;

  const winners = getRankedWinners(room);
  recordPartyMatchResult(
    "basta",
    room.code,
    `r${room.roundNumber}-w${room.totalWords}`,
    winners
  );
}

function ensureValidCurrentPlayer(room: ServerBastaRoom) {
  const alive = getAlivePlayers(room);
  if (alive.length === 0) {
    room.currentPlayerId = null;
    return;
  }
  if (
    !room.currentPlayerId ||
    !alive.some((p) => p.id === room.currentPlayerId)
  ) {
    room.currentPlayerId = alive[0].id;
  }
}

function syncRoomClock(room: ServerBastaRoom): boolean {
  if (
    room.phase !== "playing" ||
    room.isPaused ||
    room.turnEndsAt === null ||
    Date.now() < room.turnEndsAt
  ) {
    return false;
  }

  ensureValidCurrentPlayer(room);
  const loser =
    room.players.find((p) => p.id === room.currentPlayerId) ??
    getAlivePlayers(room)[0];

  room.turnEndsAt = null;
  room.pausedRemainingMs = null;
  room.isPaused = false;
  room.pausedByName = null;
  room.challengeVotes = [];

  if (!loser) {
    room.phase = "round_end";
    room.roundEnd = {
      kind: "board_cleared",
      wordsInRound: room.usedLetters.length,
    };
    return true;
  }

  const matchWillEnd = applyPenalty(room, loser);
  room.phase = "round_end";
  room.roundEnd = {
    kind: "timeout",
    loserId: loser.id,
    loserName: loser.name,
    matchWillEnd,
  };
  return true;
}

function getAuthenticatedPlayer(
  room: ServerBastaRoom,
  token: string
): ServerBastaPlayer {
  const player = room.players.find((p) => p.token === token);
  if (!player) {
    throw new BastaRoomError(
      "Tu sesión no pertenece a esta sala o fue cerrada.",
      403
    );
  }
  return player;
}

function buildPlayerView(
  room: ServerBastaRoom,
  player: ServerBastaPlayer
): BastaPlayerView {
  const current =
    room.players.find((p) => p.id === room.currentPlayerId) ?? null;
  const availableCategories = collectBastaCategories(
    room.config.selectedPacks,
    room.config.customCategories
  );
  const activeLetters = getActiveBastaLetters(room.config.excludeDifficult);

  const aliveNonOffenders = room.lastMove
    ? getAlivePlayers(room).filter((p) => p.id !== room.lastMove!.playerId)
    : [];
  const challengeRequiredCount = Math.max(
    1,
    Math.min(2, aliveNonOffenders.length)
  );

  const toPublic = (p: ServerBastaPlayer): BastaPlayerPublic => ({
    id: p.id,
    name: p.name,
    isCreator: p.isCreator,
    lives: p.lives,
    penalties: p.penalties,
    wordsCount: p.wordsCount,
    eliminated: p.eliminated,
  });

  return {
    code: room.code,
    phase: room.phase,
    roundNumber: room.roundNumber,
    config: {
      selectedPacks: [...room.config.selectedPacks],
      customCategories: [...room.config.customCategories],
      turnSeconds: room.config.turnSeconds,
      mode: room.config.mode,
      livesCount: room.config.livesCount,
      fiestaRounds: room.config.fiestaRounds,
      excludeDifficult: room.config.excludeDifficult,
    },
    availableCategoriesCount: availableCategories.length,
    activeLetters,
    currentCategory: getCurrentCategory(room),
    usedLetters: [...room.usedLetters],
    currentPlayerId: room.currentPlayerId,
    currentPlayerName: current?.name ?? null,
    lastMove: room.lastMove ? { ...room.lastMove } : null,
    challengeVoteCount: room.challengeVotes.length,
    challengeRequiredCount,
    hasChallengedLastMove: room.challengeVotes.includes(player.id),
    isPaused: room.isPaused,
    pausedByName: room.pausedByName,
    turnEndsAt: room.turnEndsAt,
    pausedRemainingMs: room.pausedRemainingMs,
    roundEnd: room.roundEnd ? { ...room.roundEnd } : null,
    totalWords: room.totalWords,
    letterUsage: { ...room.letterUsage },
    longestRound: { ...room.longestRound },
    serverNow: Date.now(),
    me: {
      id: player.id,
      name: player.name,
      isCreator: player.isCreator,
      lives: player.lives,
      penalties: player.penalties,
      eliminated: player.eliminated,
      isMyTurn:
        room.phase === "playing" && room.currentPlayerId === player.id,
    },
    players: room.players.map(toPublic),
    updatedAt: room.updatedAt,
  };
}

function defaultConfig(): BastaRoomConfig {
  return {
    selectedPacks: ["clasicas", "anime_gaming", "cultura_pop"],
    customCategories: [],
    turnSeconds: 10,
    mode: "lives",
    livesCount: 3,
    fiestaRounds: 10,
    excludeDifficult: true,
  };
}

function applyConfig(room: ServerBastaRoom, partial?: Partial<BastaRoomConfig>) {
  if (!partial) return;
  if (Array.isArray(partial.selectedPacks)) {
    room.config.selectedPacks = [
      ...new Set(
        partial.selectedPacks.filter((id): id is BastaPackId =>
          VALID_PACK_IDS.has(id)
        )
      ),
    ];
  }
  if (Array.isArray(partial.customCategories)) {
    const seen = new Set<string>();
    const cleaned: string[] = [];
    for (const raw of partial.customCategories) {
      if (typeof raw !== "string") continue;
      const trimmed = raw.trim().slice(0, 60);
      if (!trimmed) continue;
      const lower = trimmed.toLowerCase();
      if (seen.has(lower)) continue;
      seen.add(lower);
      cleaned.push(trimmed);
      if (cleaned.length >= 25) break;
    }
    room.config.customCategories = cleaned;
  }
  if (
    partial.turnSeconds === 8 ||
    partial.turnSeconds === 10 ||
    partial.turnSeconds === 15
  ) {
    room.config.turnSeconds = partial.turnSeconds as BastaTurnSeconds;
  }
  if (partial.mode === "lives" || partial.mode === "fiesta") {
    room.config.mode = partial.mode;
  }
  if (
    partial.livesCount === 1 ||
    partial.livesCount === 3 ||
    partial.livesCount === 5
  ) {
    room.config.livesCount = partial.livesCount as BastaLivesOption;
  }
  if (
    partial.fiestaRounds === 5 ||
    partial.fiestaRounds === 10 ||
    partial.fiestaRounds === 15
  ) {
    room.config.fiestaRounds = partial.fiestaRounds as BastaFiestaRoundsOption;
  }
  if (typeof partial.excludeDifficult === "boolean") {
    room.config.excludeDifficult = partial.excludeDifficult;
  }
}

export function createBastaRoom(rawName: string): {
  code: string;
  playerToken: string;
  view: BastaPlayerView;
} {
  cleanupExpiredRooms();
  const name = rawName.trim().slice(0, 20);
  if (name.length < 2) {
    throw new BastaRoomError(
      "Escribe un nombre de al menos 2 caracteres.",
      400
    );
  }

  const code = generateCode();
  const token = generateToken();
  const config = defaultConfig();
  const player: ServerBastaPlayer = {
    id: crypto.randomUUID(),
    token,
    name,
    isCreator: true,
    lives: config.livesCount,
    penalties: 0,
    wordsCount: 0,
    eliminated: false,
  };

  const now = Date.now();
  const room: ServerBastaRoom = {
    code,
    phase: "lobby",
    roundNumber: 0,
    config,
    categoryDeck: [],
    categoryCursor: 0,
    usedLetters: [],
    currentPlayerId: null,
    lastMove: null,
    challengeVotes: [],
    isPaused: false,
    pausedByName: null,
    turnEndsAt: null,
    pausedRemainingMs: null,
    roundEnd: null,
    totalWords: 0,
    letterUsage: {},
    longestRound: { count: 0, category: "" },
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

export function joinBastaRoom(
  rawCode: string,
  rawName: string,
  existingToken?: string
): { code: string; playerToken: string; view: BastaPlayerView } {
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
    throw new BastaRoomError(
      "La partida ya comenzó. Espera a que terminen.",
      409
    );
  }

  if (room.players.length >= MAX_PLAYERS) {
    throw new BastaRoomError(
      `La sala ya alcanzó el máximo de ${MAX_PLAYERS} jugadores.`,
      409
    );
  }

  const name = rawName.trim().slice(0, 20);
  if (name.length < 2) {
    throw new BastaRoomError(
      "Escribe un nombre de al menos 2 caracteres.",
      400
    );
  }

  const lower = name.toLowerCase();
  if (room.players.some((p) => p.name.toLowerCase() === lower)) {
    throw new BastaRoomError(
      "Ya existe un jugador con ese nombre en la sala.",
      409
    );
  }

  const token = generateToken();
  const player: ServerBastaPlayer = {
    id: crypto.randomUUID(),
    token,
    name,
    isCreator: false,
    lives: room.config.mode === "lives" ? room.config.livesCount : 0,
    penalties: 0,
    wordsCount: 0,
    eliminated: false,
  };

  room.players.push(player);
  notifyRoom(room);

  return {
    code: room.code,
    playerToken: token,
    view: buildPlayerView(room, player),
  };
}

export function getBastaPlayerView(
  rawCode: string,
  token: string
): BastaPlayerView {
  const room = getRoomOrThrow(rawCode);
  const player = getAuthenticatedPlayer(room, token);
  if (syncRoomClock(room)) {
    notifyRoom(room);
  }
  return buildPlayerView(room, player);
}

function normalizeLetterInput(raw: string): string {
  const trimmed = raw.trim().toUpperCase();
  if (!trimmed) return "";
  const first = trimmed[0];
  if (first === "Ñ") return "Ñ";
  return first.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

export function handleBastaAction(
  rawCode: string,
  token: string,
  action: BastaActionPayload
): BastaPlayerView {
  const room = getRoomOrThrow(rawCode);
  const player = getAuthenticatedPlayer(room, token);
  const clockChanged = syncRoomClock(room);

  switch (action.type) {
    case "update_config": {
      if (!player.isCreator) {
        throw new BastaRoomError(
          "Solo el anfitrión puede editar la configuración.",
          403
        );
      }
      if (room.phase !== "lobby") {
        throw new BastaRoomError("Vuelve al lobby para cambiar reglas.", 400);
      }
      applyConfig(room, action.config);
      notifyRoom(room);
      return buildPlayerView(room, player);
    }

    case "start_match": {
      if (!player.isCreator) {
        throw new BastaRoomError("Solo el anfitrión puede iniciar.", 403);
      }
      applyConfig(room, action.config);
      const available = collectBastaCategories(
        room.config.selectedPacks,
        room.config.customCategories
      );
      if (available.length === 0) {
        throw new BastaRoomError(
          "Selecciona al menos un pack o agrega una categoría personalizada.",
          400
        );
      }

      for (const p of room.players) {
        p.lives = room.config.mode === "lives" ? room.config.livesCount : 0;
        p.penalties = 0;
        p.wordsCount = 0;
        p.eliminated = false;
      }

      room.categoryDeck = shuffleStrings(available);
      room.categoryCursor = 0;
      room.roundNumber = 1;
      room.usedLetters = [];
      room.currentPlayerId = room.players[0]?.id ?? null;
      room.lastMove = null;
      room.challengeVotes = [];
      room.isPaused = false;
      room.pausedByName = null;
      room.pausedRemainingMs = null;
      room.turnEndsAt = Date.now() + room.config.turnSeconds * 1000;
      room.roundEnd = null;
      room.totalWords = 0;
      room.letterUsage = {};
      room.longestRound = { count: 0, category: "" };
      room.phase = "playing";

      notifyRoom(room);
      return buildPlayerView(room, player);
    }

    case "press_letter": {
      if (clockChanged) {
        notifyRoom(room);
        return buildPlayerView(room, player);
      }
      if (room.phase !== "playing") {
        throw new BastaRoomError("La ronda no está activa.", 400);
      }
      if (room.isPaused) {
        throw new BastaRoomError("El reloj está en pausa.", 400);
      }
      if (room.currentPlayerId !== player.id) {
        throw new BastaRoomError("No es tu turno en este momento.", 400);
      }

      const activeLetters = getActiveBastaLetters(room.config.excludeDifficult);
      const letter = normalizeLetterInput(action.letter ?? "");
      if (!activeLetters.includes(letter)) {
        throw new BastaRoomError("Esa letra no está activa en el tablero.", 400);
      }
      if (room.usedLetters.includes(letter)) {
        throw new BastaRoomError(`La letra ${letter} ya fue usada.`, 400);
      }

      const cleanWord = (action.word ?? "").trim().slice(0, 48);
      if (cleanWord) {
        const wordStart = normalizeLetterInput(cleanWord);
        if (wordStart !== letter) {
          throw new BastaRoomError(
            `La palabra debe empezar con la letra ${letter}.`,
            400
          );
        }
      }

      room.usedLetters.push(letter);
      room.lastMove = {
        playerId: player.id,
        playerName: player.name,
        letter,
        word: cleanWord || null,
      };
      room.challengeVotes = [];
      player.wordsCount += 1;
      room.totalWords += 1;
      room.letterUsage[letter] = (room.letterUsage[letter] ?? 0) + 1;

      if (room.usedLetters.length > room.longestRound.count) {
        room.longestRound = {
          count: room.usedLetters.length,
          category: getCurrentCategory(room),
        };
      }

      if (room.usedLetters.length >= activeLetters.length) {
        room.phase = "round_end";
        room.isPaused = false;
        room.pausedByName = null;
        room.turnEndsAt = null;
        room.pausedRemainingMs = null;
        room.roundEnd = {
          kind: "board_cleared",
          wordsInRound: room.usedLetters.length,
        };
        notifyRoom(room);
        return buildPlayerView(room, player);
      }

      const nextPlayer = findNextAlivePlayer(room, player.id);
      room.currentPlayerId = nextPlayer?.id ?? player.id;
      room.turnEndsAt = Date.now() + room.config.turnSeconds * 1000;
      room.pausedRemainingMs = null;

      notifyRoom(room);
      return buildPlayerView(room, player);
    }

    case "skip_category": {
      if (clockChanged) {
        notifyRoom(room);
        return buildPlayerView(room, player);
      }
      if (room.phase !== "playing") {
        throw new BastaRoomError("No hay ronda activa.", 400);
      }
      if (!player.isCreator && room.currentPlayerId !== player.id) {
        throw new BastaRoomError(
          "Solo el anfitrión o el jugador en turno puede saltar la categoría.",
          403
        );
      }
      if (room.usedLetters.length > 0) {
        throw new BastaRoomError(
          "Solo puedes saltar la categoría antes de usar la primera letra.",
          400
        );
      }

      room.categoryCursor += 1;
      if (room.isPaused) {
        room.pausedRemainingMs = room.config.turnSeconds * 1000;
      } else {
        room.turnEndsAt = Date.now() + room.config.turnSeconds * 1000;
      }
      notifyRoom(room);
      return buildPlayerView(room, player);
    }

    case "toggle_pause": {
      if (clockChanged) {
        notifyRoom(room);
        return buildPlayerView(room, player);
      }
      if (room.phase !== "playing") {
        throw new BastaRoomError("No hay reloj activo para pausar.", 400);
      }
      if (room.config.mode === "lives" && player.eliminated && !player.isCreator) {
        throw new BastaRoomError(
          "Los jugadores eliminados no pueden pausar el reloj.",
          403
        );
      }

      if (room.isPaused) {
        const remaining = Math.max(
          1500,
          room.pausedRemainingMs ?? room.config.turnSeconds * 1000
        );
        room.isPaused = false;
        room.pausedByName = null;
        room.pausedRemainingMs = null;
        room.turnEndsAt = Date.now() + remaining;
      } else {
        const remaining =
          room.turnEndsAt !== null
            ? Math.max(1000, room.turnEndsAt - Date.now())
            : room.config.turnSeconds * 1000;
        room.isPaused = true;
        room.pausedByName = player.name;
        room.pausedRemainingMs = remaining;
        room.turnEndsAt = null;
      }

      notifyRoom(room);
      return buildPlayerView(room, player);
    }

    case "challenge_last_move": {
      if (clockChanged) {
        notifyRoom(room);
        return buildPlayerView(room, player);
      }
      if (room.phase !== "playing" || !room.lastMove) {
        throw new BastaRoomError(
          "No hay ninguna jugada reciente para impugnar.",
          400
        );
      }
      if (room.config.mode === "lives" && (player.eliminated || player.lives <= 0)) {
        throw new BastaRoomError(
          "Los jugadores eliminados no pueden impugnar.",
          403
        );
      }
      if (player.id === room.lastMove.playerId) {
        throw new BastaRoomError(
          "No puedes impugnar tu propia jugada.",
          400
        );
      }

      if (!room.challengeVotes.includes(player.id)) {
        room.challengeVotes.push(player.id);
      }

      const aliveNonOffenders = getAlivePlayers(room).filter(
        (p) => p.id !== room.lastMove!.playerId
      );
      const needed = Math.max(1, Math.min(2, aliveNonOffenders.length));
      const approved =
        player.isCreator || room.challengeVotes.length >= needed;

      if (approved) {
        const move = room.lastMove;
        room.usedLetters = room.usedLetters.filter((l) => l !== move.letter);
        room.totalWords = Math.max(0, room.totalWords - 1);
        room.letterUsage[move.letter] = Math.max(
          0,
          (room.letterUsage[move.letter] ?? 1) - 1
        );

        const offender = room.players.find((p) => p.id === move.playerId);
        let matchWillEnd = false;
        if (offender) {
          offender.wordsCount = Math.max(0, offender.wordsCount - 1);
          matchWillEnd = applyPenalty(room, offender);
        }

        room.lastMove = null;
        room.challengeVotes = [];
        room.isPaused = false;
        room.pausedByName = null;
        room.turnEndsAt = null;
        room.pausedRemainingMs = null;
        room.phase = "round_end";
        room.roundEnd = {
          kind: "challenge",
          offenderId: move.playerId,
          offenderName: move.playerName,
          letter: move.letter,
          word: move.word,
          matchWillEnd,
        };
      }

      notifyRoom(room);
      return buildPlayerView(room, player);
    }

    case "next_round": {
      if (!player.isCreator) {
        throw new BastaRoomError(
          "Solo el anfitrión puede avanzar a la siguiente ronda.",
          403
        );
      }
      if (room.phase !== "round_end" || !room.roundEnd) {
        throw new BastaRoomError("La ronda actual aún no ha terminado.", 400);
      }

      const incrementRound = room.roundEnd.kind !== "board_cleared";
      const shouldFinish =
        incrementRound &&
        ((room.roundEnd.kind === "timeout" && room.roundEnd.matchWillEnd) ||
          (room.roundEnd.kind === "challenge" && room.roundEnd.matchWillEnd) ||
          checkMatchWillEnd(room));

      if (shouldFinish) {
        finishMatch(room);
        notifyRoom(room);
        return buildPlayerView(room, player);
      }

      const nextPlayer = findNextAlivePlayer(room, room.currentPlayerId);
      room.roundNumber = incrementRound
        ? room.roundNumber + 1
        : room.roundNumber;
      room.categoryCursor += 1;
      room.usedLetters = [];
      room.lastMove = null;
      room.challengeVotes = [];
      room.currentPlayerId = nextPlayer?.id ?? room.players[0]?.id ?? null;
      room.isPaused = false;
      room.pausedByName = null;
      room.pausedRemainingMs = null;
      room.turnEndsAt = Date.now() + room.config.turnSeconds * 1000;
      room.roundEnd = null;
      room.phase = "playing";

      notifyRoom(room);
      return buildPlayerView(room, player);
    }

    case "check_clock": {
      if (clockChanged) {
        notifyRoom(room);
      }
      return buildPlayerView(room, player);
    }

    case "reset_to_lobby": {
      if (!player.isCreator) {
        throw new BastaRoomError(
          "Solo el anfitrión puede volver al lobby.",
          403
        );
      }
      room.phase = "lobby";
      room.roundNumber = 0;
      room.categoryDeck = [];
      room.categoryCursor = 0;
      room.usedLetters = [];
      room.currentPlayerId = null;
      room.lastMove = null;
      room.challengeVotes = [];
      room.isPaused = false;
      room.pausedByName = null;
      room.turnEndsAt = null;
      room.pausedRemainingMs = null;
      room.roundEnd = null;
      room.totalWords = 0;
      room.letterUsage = {};
      room.longestRound = { count: 0, category: "" };
      for (const p of room.players) {
        p.lives = room.config.mode === "lives" ? room.config.livesCount : 0;
        p.penalties = 0;
        p.wordsCount = 0;
        p.eliminated = false;
      }
      notifyRoom(room);
      return buildPlayerView(room, player);
    }

    case "kick_player": {
      if (!player.isCreator) {
        throw new BastaRoomError(
          "Solo el anfitrión puede expulsar jugadores.",
          403
        );
      }
      if (action.playerId === player.id) {
        throw new BastaRoomError("Usa Salir si deseas abandonar la sala.", 400);
      }
      const idx = room.players.findIndex((p) => p.id === action.playerId);
      if (idx >= 0) {
        const removed = room.players[idx];
        const wasCurrent = room.currentPlayerId === removed.id;
        room.players.splice(idx, 1);
        room.challengeVotes = room.challengeVotes.filter(
          (id) => id !== removed.id
        );
        if (wasCurrent && room.phase === "playing") {
          const alive = getAlivePlayers(room);
          room.currentPlayerId = alive[0]?.id ?? null;
          if (!room.isPaused) {
            room.turnEndsAt = Date.now() + room.config.turnSeconds * 1000;
          }
        }
        if (room.phase === "playing" && checkMatchWillEnd(room)) {
          finishMatch(room);
        }
        notifyRoom(room);
      }
      return buildPlayerView(room, player);
    }

    case "leave": {
      const idx = room.players.findIndex((p) => p.id === player.id);
      if (idx >= 0) {
        const wasCreator = player.isCreator;
        const wasCurrent = room.currentPlayerId === player.id;
        room.players.splice(idx, 1);
        room.challengeVotes = room.challengeVotes.filter(
          (id) => id !== player.id
        );
        if (room.players.length === 0) {
          rooms.delete(room.code);
          listeners.delete(room.code);
          return buildPlayerView(room, player);
        }
        if (wasCreator) {
          room.players[0].isCreator = true;
        }
        if (wasCurrent && room.phase === "playing") {
          const alive = getAlivePlayers(room);
          room.currentPlayerId = alive[0]?.id ?? null;
          if (!room.isPaused) {
            room.turnEndsAt = Date.now() + room.config.turnSeconds * 1000;
          }
        }
        if (room.phase === "playing" && checkMatchWillEnd(room)) {
          finishMatch(room);
        }
        notifyRoom(room);
      }
      return buildPlayerView(room, player);
    }

    default:
      throw new BastaRoomError("Acción no reconocida.", 400);
  }
}
