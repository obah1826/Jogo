import crypto from "crypto";
import { buildImpostorHints } from "./impostorHints";
import {
  HostActionPayload,
  HostRoomView,
  ImpostorDifficulty,
  ImpostorPhase,
  ImpostorRoomConfig,
  ImpostorSpeakerEntry,
  ImpostorWordItem,
  PlayerActionPayload,
  PlayerRoomView,
  PlayerSelfView,
  PublicPlayerInfo,
  RoundOutcome,
  VoteDetail,
  VoteTally,
} from "./impostorTypes";
import { recordPartyMatchResult } from "./partyScoreboard";

interface ServerPlayer {
  id: string;
  token: string;
  name: string;
  isAlive: boolean;
  isImpostor: boolean;
  hasSeenRole: boolean;
  voteTargetId: string | "skip" | null;
  joinedAt: number;
  eliminatedRound: number | null;
}

interface ServerRoom {
  code: string;
  hostToken: string;
  hostPlayerId: string | null;
  hostName: string;
  phase: ImpostorPhase;
  round: number;
  themeLabel: string;
  wordPool: ImpostorWordItem[];
  usedWordIds: Set<string>;
  secretWord: ImpostorWordItem | null;
  config: ImpostorRoomConfig;
  players: ServerPlayer[];
  startingPlayerId: string | null;
  speakingOrderIds: string[];
  currentSpeakerIndex: number;
  clueCycle: number;
  cycleCompleted: boolean;
  debateEndsAt: number | null;
  debatePausedRemainingMs: number | null;
  lastOutcome: RoundOutcome | null;
  history: RoundOutcome[];
  winner: "crew" | "impostor" | null;
  createdAt: number;
  updatedAt: number;
}

type RoomListener = (updatedAt: number) => void;

const globalStore = globalThis as typeof globalThis & {
  __jogoImpostorRooms?: Map<string, ServerRoom>;
  __jogoImpostorListeners?: Map<string, Set<RoomListener>>;
};

const rooms: Map<string, ServerRoom> =
  globalStore.__jogoImpostorRooms ?? new Map<string, ServerRoom>();
const listeners: Map<string, Set<RoomListener>> =
  globalStore.__jogoImpostorListeners ?? new Map<string, Set<RoomListener>>();

globalStore.__jogoImpostorRooms = rooms;
globalStore.__jogoImpostorListeners = listeners;

const ROOM_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours
const MAX_ROOMS = 250;
const MAX_PLAYERS = 12;
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const VALID_DIFFICULTIES = new Set<ImpostorDifficulty>([
  "facil",
  "normal",
  "dificil",
  "extrema",
]);

export class RoomError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

function generateCode(): string {
  for (let attempt = 0; attempt < 30; attempt++) {
    let code = "";
    for (let i = 0; i < 4; i++) {
      code += CODE_ALPHABET[crypto.randomInt(0, CODE_ALPHABET.length)];
    }
    if (!rooms.has(code)) return code;
  }
  throw new RoomError("No se pudo generar un código de sala disponible", 503);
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

export function normalizeRoomCode(rawCode: string): string {
  return rawCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
}

function getRoomOrThrow(rawCode: string): ServerRoom {
  cleanupExpiredRooms();
  const code = normalizeRoomCode(rawCode);
  const room = rooms.get(code);
  if (!room) {
    throw new RoomError("La sala no existe o expiró por inactividad.", 404);
  }
  return room;
}

function notifyRoom(room: ServerRoom) {
  room.updatedAt = Date.now();
  const roomListeners = listeners.get(room.code);
  if (!roomListeners) return;
  for (const cb of roomListeners) {
    try {
      cb(room.updatedAt);
    } catch {
      // Ignore closed subscriber errors
    }
  }
}

export function subscribeToRoom(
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

function sanitizeConfigPatch(
  current: ImpostorRoomConfig,
  patch?: Partial<ImpostorRoomConfig>
): ImpostorRoomConfig {
  const next: ImpostorRoomConfig = {
    impostorCount: current.impostorCount,
    difficulty: current.difficulty ?? "normal",
    hintMode: current.hintMode ?? "category",
    debateSeconds: current.debateSeconds,
    showVoterNames: current.showVoterNames,
  };
  if (!patch) return next;

  if (patch.impostorCount === 1 || patch.impostorCount === 2) {
    next.impostorCount = patch.impostorCount;
  }
  if (
    patch.debateSeconds === 0 ||
    patch.debateSeconds === 60 ||
    patch.debateSeconds === 120 ||
    patch.debateSeconds === 180
  ) {
    next.debateSeconds = patch.debateSeconds;
  }
  if (typeof patch.showVoterNames === "boolean") {
    next.showVoterNames = patch.showVoterNames;
  }

  if (patch.difficulty && VALID_DIFFICULTIES.has(patch.difficulty)) {
    next.difficulty = patch.difficulty;
    next.hintMode = patch.difficulty === "extrema" ? "none" : "category";
  } else if (patch.hintMode === "none" || patch.hintMode === "category") {
    next.hintMode = patch.hintMode;
    next.difficulty =
      patch.hintMode === "none"
        ? "extrema"
        : next.difficulty === "extrema"
          ? "normal"
          : next.difficulty;
  }

  return next;
}

function getNormalizedSpeakingOrder(room: ServerRoom): ServerPlayer[] {
  if (room.phase !== "debate") return [];
  const aliveById = new Map(
    room.players.filter((p) => p.isAlive).map((p) => [p.id, p])
  );
  const order: ServerPlayer[] = [];
  const seen = new Set<string>();

  for (const id of room.speakingOrderIds) {
    const p = aliveById.get(id);
    if (p && !seen.has(id)) {
      seen.add(id);
      order.push(p);
    }
  }
  for (const [id, p] of aliveById.entries()) {
    if (!seen.has(id)) {
      order.push(p);
    }
  }
  return order;
}

function buildSpeakingState(room: ServerRoom): {
  speakingOrder: ImpostorSpeakerEntry[];
  currentSpeakerId: string | null;
  currentSpeakerName: string | null;
  clueCycle: number;
  cycleCompleted: boolean;
} {
  if (room.phase !== "debate") {
    return {
      speakingOrder: [],
      currentSpeakerId: null,
      currentSpeakerName: null,
      clueCycle: room.clueCycle || 1,
      cycleCompleted: false,
    };
  }

  const order = getNormalizedSpeakingOrder(room);
  if (order.length === 0) {
    return {
      speakingOrder: [],
      currentSpeakerId: null,
      currentSpeakerName: null,
      clueCycle: room.clueCycle || 1,
      cycleCompleted: false,
    };
  }

  const safeIdx = Math.min(
    Math.max(0, room.currentSpeakerIndex),
    order.length - 1
  );
  const completed = Boolean(room.cycleCompleted);

  const speakingOrder: ImpostorSpeakerEntry[] = order.map((p, idx) => ({
    id: p.id,
    name: p.name,
    status: completed
      ? "spoken"
      : idx < safeIdx
        ? "spoken"
        : idx === safeIdx
          ? "speaking"
          : "waiting",
  }));

  const currentSpeaker = completed ? null : order[safeIdx] ?? null;

  return {
    speakingOrder,
    currentSpeakerId: currentSpeaker?.id ?? null,
    currentSpeakerName: currentSpeaker?.name ?? null,
    clueCycle: Math.max(1, room.clueCycle || 1),
    cycleCompleted: completed,
  };
}

function advanceSpeaker(room: ServerRoom) {
  const order = getNormalizedSpeakingOrder(room);
  if (order.length === 0) return;
  room.speakingOrderIds = order.map((p) => p.id);

  if (room.cycleCompleted) {
    // Start a fresh lap of clues
    room.clueCycle = Math.max(1, room.clueCycle || 1) + 1;
    room.currentSpeakerIndex = 0;
    room.cycleCompleted = false;
    return;
  }

  if (room.currentSpeakerIndex < order.length - 1) {
    room.currentSpeakerIndex += 1;
  } else {
    room.cycleCompleted = true;
  }
}

function rewindSpeaker(room: ServerRoom) {
  const order = getNormalizedSpeakingOrder(room);
  if (order.length === 0) return;
  room.speakingOrderIds = order.map((p) => p.id);

  if (room.cycleCompleted) {
    room.cycleCompleted = false;
    room.currentSpeakerIndex = order.length - 1;
    return;
  }
  if (room.currentSpeakerIndex > 0) {
    room.currentSpeakerIndex -= 1;
    return;
  }
  if ((room.clueCycle || 1) > 1) {
    room.clueCycle -= 1;
    room.currentSpeakerIndex = order.length - 1;
  }
}

function syncSpeakingOrderAfterRemoval(room: ServerRoom, removedId: string) {
  if (room.phase !== "debate") return;
  const oldIdx = room.speakingOrderIds.indexOf(removedId);
  room.speakingOrderIds = room.speakingOrderIds.filter((id) => id !== removedId);
  if (room.speakingOrderIds.length === 0) {
    room.currentSpeakerIndex = 0;
    room.cycleCompleted = true;
    return;
  }
  if (oldIdx !== -1 && oldIdx < room.currentSpeakerIndex) {
    room.currentSpeakerIndex = Math.max(0, room.currentSpeakerIndex - 1);
  }
  if (room.currentSpeakerIndex >= room.speakingOrderIds.length) {
    room.currentSpeakerIndex = room.speakingOrderIds.length - 1;
    room.cycleCompleted = true;
  }
}

function mapPublicPlayers(room: ServerRoom): PublicPlayerInfo[] {
  const revealAllRoles = room.phase === "game_over";
  return room.players.map((p) => ({
    id: p.id,
    name: p.name,
    isAlive: p.isAlive,
    isHost: room.hostPlayerId === p.id,
    hasSeenRole: p.hasSeenRole,
    hasVoted: p.voteTargetId !== null,
    joinedAt: p.joinedAt,
    eliminatedRound: p.eliminatedRound,
    wasImpostor: revealAllRoles || !p.isAlive ? p.isImpostor : null,
  }));
}

function buildSelfView(
  room: ServerRoom,
  player: ServerPlayer
): PlayerSelfView {
  const isMatchActive = room.phase !== "lobby";
  const hints =
    isMatchActive && player.isImpostor
      ? buildImpostorHints(
          room.secretWord,
          room.themeLabel,
          room.config.difficulty ?? "normal"
        )
      : [];
  const categoryEntry = hints.find((h) => h.label === "Categoría");

  return {
    id: player.id,
    name: player.name,
    isAlive: player.isAlive,
    hasSeenRole: player.hasSeenRole,
    myVote: player.voteTargetId,
    isImpostor: isMatchActive ? player.isImpostor : null,
    secretWord: isMatchActive && !player.isImpostor ? room.secretWord : null,
    categoryHint: categoryEntry?.value ?? null,
    impostorHints: hints,
  };
}

function getStartingPlayerName(room: ServerRoom): string | null {
  if (!room.startingPlayerId) return null;
  return (
    room.players.find((p) => p.id === room.startingPlayerId)?.name ?? null
  );
}

function makeUniqueName(
  room: ServerRoom,
  rawName: string,
  ignorePlayerId?: string | null
): string {
  const base = rawName.trim().replace(/\s+/g, " ").slice(0, 20) || "Anfitrión";
  const safeBase = base.length < 2 ? `${base}1` : base;
  let candidate = safeBase;
  let suffix = 2;
  while (
    room.players.some(
      (p) =>
        p.id !== ignorePlayerId &&
        p.name.toLowerCase() === candidate.toLowerCase()
    )
  ) {
    candidate = `${safeBase.slice(0, 17)}${suffix}`;
    suffix += 1;
  }
  return candidate;
}

function ensureHostPlayer(room: ServerRoom, rawName?: string): ServerPlayer {
  const existing = room.hostPlayerId
    ? room.players.find((p) => p.id === room.hostPlayerId)
    : undefined;
  if (existing) {
    if (rawName && rawName.trim().length >= 2) {
      const nextName = makeUniqueName(room, rawName, existing.id);
      existing.name = nextName;
      room.hostName = nextName;
    }
    return existing;
  }

  if (room.players.length >= MAX_PLAYERS) {
    throw new RoomError(
      `La sala está llena (máximo ${MAX_PLAYERS} jugadores).`,
      409
    );
  }

  const chosenName = makeUniqueName(room, rawName || room.hostName || "Anfitrión");
  const hostPlayer: ServerPlayer = {
    id: crypto.randomUUID(),
    token: generateToken(),
    name: chosenName,
    isAlive: true,
    isImpostor: false,
    hasSeenRole: false,
    voteTargetId: null,
    joinedAt: Date.now(),
    eliminatedRound: null,
  };
  room.players.unshift(hostPlayer);
  room.hostPlayerId = hostPlayer.id;
  room.hostName = chosenName;
  return hostPlayer;
}

export function createRoom(options?: {
  hostName?: string;
  hostJoinsAsPlayer?: boolean;
}): { code: string; hostToken: string } {
  cleanupExpiredRooms();
  const code = generateCode();
  const hostToken = generateToken();
  const now = Date.now();
  const cleanHostName =
    options?.hostName?.trim().replace(/\s+/g, " ").slice(0, 20) || "Anfitrión";

  const room: ServerRoom = {
    code,
    hostToken,
    hostPlayerId: null,
    hostName: cleanHostName,
    phase: "lobby",
    round: 0,
    themeLabel: "Sin tema seleccionado",
    wordPool: [],
    usedWordIds: new Set<string>(),
    secretWord: null,
    config: {
      impostorCount: 1,
      difficulty: "normal",
      hintMode: "category",
      debateSeconds: 120,
      showVoterNames: true,
    },
    players: [],
    startingPlayerId: null,
    speakingOrderIds: [],
    currentSpeakerIndex: 0,
    clueCycle: 1,
    cycleCompleted: false,
    debateEndsAt: null,
    debatePausedRemainingMs: null,
    lastOutcome: null,
    history: [],
    winner: null,
    createdAt: now,
    updatedAt: now,
  };

  if (options?.hostJoinsAsPlayer !== false) {
    ensureHostPlayer(room, cleanHostName);
  }

  rooms.set(code, room);
  return { code, hostToken };
}

export function joinRoom(
  rawCode: string,
  rawName: string,
  existingToken?: string
): { playerToken: string; playerId: string; code: string } {
  const room = getRoomOrThrow(rawCode);

  if (existingToken) {
    const existing = room.players.find((p) => p.token === existingToken);
    if (existing) {
      return {
        playerToken: existing.token,
        playerId: existing.id,
        code: room.code,
      };
    }
  }

  if (room.phase !== "lobby") {
    throw new RoomError(
      "La partida ya comenzó. Espera a que el anfitrión vuelva al lobby.",
      409
    );
  }

  if (room.players.length >= MAX_PLAYERS) {
    throw new RoomError(
      `La sala está llena (máximo ${MAX_PLAYERS} jugadores).`,
      409
    );
  }

  const cleanName = rawName.trim().replace(/\s+/g, " ").slice(0, 20);
  if (cleanName.length < 2) {
    throw new RoomError("Ingresa un nombre de al menos 2 caracteres.", 400);
  }

  const duplicate = room.players.some(
    (p) => p.name.toLowerCase() === cleanName.toLowerCase()
  );
  if (duplicate) {
    throw new RoomError(
      `Ya hay un jugador llamado "${cleanName}" en esta sala.`,
      409
    );
  }

  const player: ServerPlayer = {
    id: crypto.randomUUID(),
    token: generateToken(),
    name: cleanName,
    isAlive: true,
    isImpostor: false,
    hasSeenRole: false,
    voteTargetId: null,
    joinedAt: Date.now(),
    eliminatedRound: null,
  };

  room.players.push(player);
  notifyRoom(room);

  return {
    playerToken: player.token,
    playerId: player.id,
    code: room.code,
  };
}

export function getHostView(rawCode: string, hostToken: string): HostRoomView {
  const room = getRoomOrThrow(rawCode);
  if (!hostToken || room.hostToken !== hostToken) {
    throw new RoomError("Credenciales de anfitrión inválidas.", 403);
  }

  const isGameOver = room.phase === "game_over";
  const hostPlayer = room.hostPlayerId
    ? room.players.find((p) => p.id === room.hostPlayerId) ?? null
    : null;
  const speakingState = buildSpeakingState(room);

  return {
    code: room.code,
    phase: room.phase,
    round: room.round,
    themeLabel: room.themeLabel,
    wordPoolCount: room.wordPool.length,
    config: {
      ...room.config,
      difficulty: room.config.difficulty ?? "normal",
    },
    players: mapPublicPlayers(room),
    hostPlaysAsPlayer: Boolean(hostPlayer),
    hostPlayerName: hostPlayer?.name ?? room.hostName,
    selfPlayer: hostPlayer ? buildSelfView(room, hostPlayer) : null,
    startingPlayerName: getStartingPlayerName(room),
    ...speakingState,
    debateEndsAt: room.debateEndsAt,
    debatePausedRemainingMs: room.debatePausedRemainingMs,
    lastOutcome: room.lastOutcome,
    history: room.history,
    winner: room.winner,
    secretWord: isGameOver ? room.secretWord : null,
    impostorNames: isGameOver
      ? room.players.filter((p) => p.isImpostor).map((p) => p.name)
      : [],
    updatedAt: room.updatedAt,
  };
}

export function getPlayerView(
  rawCode: string,
  playerToken: string
): PlayerRoomView {
  const room = getRoomOrThrow(rawCode);
  const player = room.players.find((p) => p.token === playerToken);
  if (!player) {
    throw new RoomError("Tu sesión en esta sala no es válida.", 403);
  }

  const isGameOver = room.phase === "game_over";
  const speakingState = buildSpeakingState(room);

  return {
    code: room.code,
    phase: room.phase,
    round: room.round,
    themeLabel: room.themeLabel,
    config: {
      ...room.config,
      difficulty: room.config.difficulty ?? "normal",
    },
    me: buildSelfView(room, player),
    players: mapPublicPlayers(room),
    startingPlayerName: getStartingPlayerName(room),
    ...speakingState,
    debateEndsAt: room.debateEndsAt,
    debatePausedRemainingMs: room.debatePausedRemainingMs,
    lastOutcome: room.lastOutcome,
    winner: room.winner,
    revealedWord: isGameOver ? room.secretWord : null,
    impostorNames: isGameOver
      ? room.players.filter((p) => p.isImpostor).map((p) => p.name)
      : [],
    updatedAt: room.updatedAt,
  };
}

function checkWinCondition(room: ServerRoom): "crew" | "impostor" | null {
  const alivePlayers = room.players.filter((p) => p.isAlive);
  const aliveImpostors = alivePlayers.filter((p) => p.isImpostor).length;
  const aliveCrew = alivePlayers.length - aliveImpostors;

  if (aliveImpostors === 0) return "crew";
  if (aliveImpostors >= aliveCrew) return "impostor";
  return null;
}

function resolveVoting(room: ServerRoom) {
  const alivePlayers = room.players.filter((p) => p.isAlive);
  const voteCounts = new Map<string, number>();
  const voteDetails: VoteDetail[] = [];

  for (const voter of alivePlayers) {
    const targetId = voter.voteTargetId ?? "skip";
    voteCounts.set(targetId, (voteCounts.get(targetId) ?? 0) + 1);
    const targetName =
      targetId === "skip"
        ? "Omitir voto"
        : room.players.find((p) => p.id === targetId)?.name ?? "Desconocido";
    voteDetails.push({
      voterId: voter.id,
      voterName: voter.name,
      targetId,
      targetName,
    });
  }

  const tallies: VoteTally[] = [...voteCounts.entries()]
    .map(([targetId, votes]) => ({
      targetId,
      targetName:
        targetId === "skip"
          ? "Omitir voto"
          : room.players.find((p) => p.id === targetId)?.name ?? "Desconocido",
      votes,
    }))
    .sort((a, b) => b.votes - a.votes);

  let eliminatedPlayer: ServerPlayer | null = null;
  let reason: RoundOutcome["reason"] = "tie";

  if (tallies.length > 0) {
    const topVotes = tallies[0]!.votes;
    const leaders = tallies.filter((t) => t.votes === topVotes);
    if (leaders.length === 1) {
      if (leaders[0]!.targetId === "skip") {
        reason = "skipped";
      } else {
        eliminatedPlayer =
          alivePlayers.find((p) => p.id === leaders[0]!.targetId) ?? null;
        if (eliminatedPlayer) {
          reason = "majority";
          eliminatedPlayer.isAlive = false;
          eliminatedPlayer.eliminatedRound = room.round;
        }
      }
    } else {
      reason = "tie";
    }
  }

  const outcome: RoundOutcome = {
    round: room.round,
    eliminatedPlayerId: eliminatedPlayer?.id ?? null,
    eliminatedPlayerName: eliminatedPlayer?.name ?? null,
    eliminatedWasImpostor: eliminatedPlayer ? eliminatedPlayer.isImpostor : null,
    reason,
    tallies,
    voteDetails: room.config.showVoterNames ? voteDetails : [],
  };

  room.lastOutcome = outcome;
  room.history.push(outcome);

  const winner = checkWinCondition(room);
  if (winner) {
    room.winner = winner;
    room.phase = "game_over";
    const winnerNames = room.players
      .filter((p) => (winner === "impostor" ? p.isImpostor : !p.isImpostor))
      .map((p) => p.name);
    recordPartyMatchResult(
      "impostor",
      room.code,
      `r${room.round}-${room.history.length}-${winner}`,
      winnerNames
    );
  } else {
    room.phase = "round_result";
  }
}

function pickRandomWord(room: ServerRoom): ImpostorWordItem {
  if (room.wordPool.length === 0) {
    throw new RoomError(
      "Selecciona al menos una temática con palabras antes de iniciar.",
      400
    );
  }

  const diff = room.config.difficulty ?? "normal";
  // In Fácil / Normal, prioritize recognizable non-deep-cut items when available
  let difficultyFiltered = room.wordPool;
  if (diff === "facil") {
    const mainPool = room.wordPool.filter(
      (w) =>
        w.roleTag === "Protagonista" ||
        w.roleTag === "Antagonista" ||
        w.roleTag === "Héroe" ||
        w.roleTag === "Villano"
    );
    const nonDeepPool = room.wordPool.filter((w) => w.roleTag !== "Modo Friki");
    if (mainPool.length >= 6) {
      difficultyFiltered = mainPool;
    } else if (nonDeepPool.length >= 6) {
      difficultyFiltered = nonDeepPool;
    }
  } else if (diff === "normal") {
    const nonDeepPool = room.wordPool.filter((w) => w.roleTag !== "Modo Friki");
    if (nonDeepPool.length >= 6) {
      difficultyFiltered = nonDeepPool;
    }
  }

  let available = difficultyFiltered.filter((w) => !room.usedWordIds.has(w.id));
  if (available.length === 0) {
    room.usedWordIds.clear();
    available = difficultyFiltered;
  }
  const chosen = available[crypto.randomInt(0, available.length)]!;
  room.usedWordIds.add(chosen.id);
  return chosen;
}

function shuffleIds(ids: string[]): string[] {
  const copy = [...ids];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

function enterDebatePhase(room: ServerRoom) {
  const alive = room.players.filter((p) => p.isAlive);
  const shuffledOrder = shuffleIds(alive.map((p) => p.id));
  room.speakingOrderIds = shuffledOrder;
  room.currentSpeakerIndex = 0;
  room.clueCycle = 1;
  room.cycleCompleted = false;
  room.startingPlayerId = shuffledOrder[0] ?? null;
  room.phase = "debate";
  room.debatePausedRemainingMs = null;
  room.debateEndsAt =
    room.config.debateSeconds > 0
      ? Date.now() + room.config.debateSeconds * 1000
      : null;
}

function performPlayerVote(
  room: ServerRoom,
  player: ServerPlayer,
  targetId: string | "skip"
) {
  if (room.phase !== "voting") {
    throw new RoomError("La votación no está abierta.", 409);
  }
  if (!player.isAlive) {
    throw new RoomError("Los jugadores eliminados no pueden votar.", 403);
  }
  if (player.voteTargetId !== null) {
    throw new RoomError("Ya registraste tu voto en esta ronda.", 409);
  }

  if (targetId !== "skip") {
    const target = room.players.find((p) => p.id === targetId && p.isAlive);
    if (!target) {
      throw new RoomError("El jugador seleccionado no es válido.", 400);
    }
  }

  player.voteTargetId = targetId;

  const allVoted = room.players
    .filter((p) => p.isAlive)
    .every((p) => p.voteTargetId !== null);
  if (allVoted) {
    resolveVoting(room);
  }
}

export type { HostActionPayload, PlayerActionPayload };

export function handleHostAction(
  rawCode: string,
  hostToken: string,
  action: HostActionPayload
): HostRoomView {
  const room = getRoomOrThrow(rawCode);
  if (!hostToken || room.hostToken !== hostToken) {
    throw new RoomError("Solo el anfitrión puede realizar esta acción.", 403);
  }

  switch (action.type) {
    case "update_config": {
      if (room.phase !== "lobby") {
        throw new RoomError(
          "Solo puedes cambiar la configuración desde el lobby.",
          409
        );
      }
      if (action.config) {
        room.config = sanitizeConfigPatch(room.config, action.config);
      }
      if (typeof action.themeLabel === "string" && action.themeLabel.trim()) {
        room.themeLabel = action.themeLabel.trim();
      }
      if (Array.isArray(action.wordPool)) {
        room.wordPool = action.wordPool;
        room.usedWordIds.clear();
      }
      break;
    }

    case "toggle_host_player": {
      if (room.phase !== "lobby") {
        throw new RoomError(
          "Solo puedes activar o desactivar tu rol de jugador desde el lobby.",
          409
        );
      }
      if (action.enabled) {
        ensureHostPlayer(room, action.name);
      } else if (room.hostPlayerId) {
        room.players = room.players.filter((p) => p.id !== room.hostPlayerId);
        room.hostPlayerId = null;
        if (action.name && action.name.trim().length >= 2) {
          room.hostName = action.name.trim().slice(0, 20);
        }
      }
      break;
    }

    case "start_match": {
      if (room.phase !== "lobby" && room.phase !== "game_over") {
        throw new RoomError("Ya hay una partida en curso.", 409);
      }
      if (action.config) {
        room.config = sanitizeConfigPatch(room.config, action.config);
      }
      if (typeof action.themeLabel === "string" && action.themeLabel.trim()) {
        room.themeLabel = action.themeLabel.trim();
      }
      if (Array.isArray(action.wordPool) && action.wordPool.length > 0) {
        room.wordPool = action.wordPool;
      }

      if (room.players.length < 3) {
        throw new RoomError(
          "Se necesitan al menos 3 jugadores en la partida para empezar.",
          400
        );
      }
      if (room.config.impostorCount === 2 && room.players.length < 5) {
        throw new RoomError(
          "Se necesitan al menos 5 jugadores para jugar con 2 impostores.",
          400
        );
      }

      const word = pickRandomWord(room);
      room.secretWord = word;
      room.round = 1;
      room.winner = null;
      room.lastOutcome = null;
      room.history = [];
      room.speakingOrderIds = [];
      room.currentSpeakerIndex = 0;
      room.clueCycle = 1;
      room.cycleCompleted = false;
      room.debateEndsAt = null;
      room.debatePausedRemainingMs = null;

      // Reset players and pick impostors uniformly
      const indices = room.players.map((_, idx) => idx);
      for (let i = indices.length - 1; i > 0; i--) {
        const j = crypto.randomInt(0, i + 1);
        [indices[i], indices[j]] = [indices[j]!, indices[i]!];
      }
      const impostorIndices = new Set(
        indices.slice(0, room.config.impostorCount)
      );

      room.players.forEach((p, idx) => {
        p.isAlive = true;
        p.isImpostor = impostorIndices.has(idx);
        p.hasSeenRole = false;
        p.voteTargetId = null;
        p.eliminatedRound = null;
      });

      room.phase = "reveal";
      room.startingPlayerId = null;
      break;
    }

    case "host_mark_seen": {
      if (room.phase !== "reveal") {
        throw new RoomError("La fase de revelación ya terminó.", 409);
      }
      const hostPlayer = room.hostPlayerId
        ? room.players.find((p) => p.id === room.hostPlayerId)
        : undefined;
      if (!hostPlayer) {
        throw new RoomError("No estás participando como jugador.", 400);
      }
      hostPlayer.hasSeenRole = true;
      const allSeen = room.players
        .filter((p) => p.isAlive)
        .every((p) => p.hasSeenRole);
      if (allSeen) {
        enterDebatePhase(room);
      }
      break;
    }

    case "host_cast_vote": {
      const hostPlayer = room.hostPlayerId
        ? room.players.find((p) => p.id === room.hostPlayerId)
        : undefined;
      if (!hostPlayer) {
        throw new RoomError("No estás participando como jugador.", 400);
      }
      performPlayerVote(room, hostPlayer, action.targetId);
      break;
    }

    case "start_debate": {
      if (room.phase !== "reveal") {
        throw new RoomError("No estás en fase de revelación.", 409);
      }
      enterDebatePhase(room);
      break;
    }

    case "next_speaker": {
      if (room.phase !== "debate") {
        throw new RoomError("No hay un debate activo.", 409);
      }
      advanceSpeaker(room);
      break;
    }

    case "prev_speaker": {
      if (room.phase !== "debate") {
        throw new RoomError("No hay un debate activo.", 409);
      }
      rewindSpeaker(room);
      break;
    }

    case "toggle_pause_debate": {
      if (room.phase !== "debate") {
        throw new RoomError("No hay un debate activo.", 409);
      }
      if (room.config.debateSeconds === 0) break;
      const now = Date.now();
      if (room.debatePausedRemainingMs !== null) {
        room.debateEndsAt = now + room.debatePausedRemainingMs;
        room.debatePausedRemainingMs = null;
      } else if (room.debateEndsAt !== null) {
        room.debatePausedRemainingMs = Math.max(0, room.debateEndsAt - now);
        room.debateEndsAt = null;
      }
      break;
    }

    case "open_voting": {
      if (room.phase !== "debate" && room.phase !== "reveal") {
        throw new RoomError("No se puede abrir votación en esta fase.", 409);
      }
      for (const p of room.players) {
        p.voteTargetId = null;
      }
      room.debateEndsAt = null;
      room.debatePausedRemainingMs = null;
      room.phase = "voting";
      break;
    }

    case "close_voting": {
      if (room.phase !== "voting") {
        throw new RoomError("No hay una votación activa.", 409);
      }
      resolveVoting(room);
      break;
    }

    case "next_round": {
      if (room.phase !== "round_result") {
        throw new RoomError("No hay un resultado de ronda pendiente.", 409);
      }
      const winner = checkWinCondition(room);
      if (winner) {
        room.winner = winner;
        room.phase = "game_over";
        const winnerNames = room.players
          .filter((p) =>
            winner === "impostor" ? p.isImpostor : !p.isImpostor
          )
          .map((p) => p.name);
        recordPartyMatchResult(
          "impostor",
          room.code,
          `r${room.round}-${room.history.length}-${winner}`,
          winnerNames
        );
      } else {
        room.round += 1;
        for (const p of room.players) {
          p.voteTargetId = null;
        }
        enterDebatePhase(room);
      }
      break;
    }

    case "reset_to_lobby": {
      room.phase = "lobby";
      room.round = 0;
      room.secretWord = null;
      room.startingPlayerId = null;
      room.speakingOrderIds = [];
      room.currentSpeakerIndex = 0;
      room.clueCycle = 1;
      room.cycleCompleted = false;
      room.debateEndsAt = null;
      room.debatePausedRemainingMs = null;
      room.lastOutcome = null;
      room.history = [];
      room.winner = null;
      for (const p of room.players) {
        p.isAlive = true;
        p.isImpostor = false;
        p.hasSeenRole = false;
        p.voteTargetId = null;
        p.eliminatedRound = null;
      }
      break;
    }

    case "kick_player": {
      const targetIdx = room.players.findIndex((p) => p.id === action.playerId);
      if (targetIdx === -1) {
        throw new RoomError("Jugador no encontrado.", 404);
      }
      if (room.hostPlayerId === action.playerId && room.phase === "lobby") {
        room.players.splice(targetIdx, 1);
        room.hostPlayerId = null;
        break;
      }
      if (room.phase === "lobby") {
        room.players.splice(targetIdx, 1);
      } else {
        const target = room.players[targetIdx]!;
        target.isAlive = false;
        target.eliminatedRound = room.round;
        target.voteTargetId = null;
        syncSpeakingOrderAfterRemoval(room, target.id);
        // Clear votes pointing to removed player
        for (const p of room.players) {
          if (p.voteTargetId === target.id) {
            p.voteTargetId = null;
          }
        }
        const winner = checkWinCondition(room);
        if (winner) {
          room.winner = winner;
          room.phase = "game_over";
        } else if (room.phase === "voting") {
          const allVoted = room.players
            .filter((p) => p.isAlive)
            .every((p) => p.voteTargetId !== null);
          if (allVoted) {
            resolveVoting(room);
          }
        } else if (room.phase === "reveal") {
          const allSeen = room.players
            .filter((p) => p.isAlive)
            .every((p) => p.hasSeenRole);
          if (allSeen) {
            enterDebatePhase(room);
          }
        }
      }
      break;
    }
  }

  notifyRoom(room);
  return getHostView(room.code, hostToken);
}

export function handlePlayerAction(
  rawCode: string,
  playerToken: string,
  action: PlayerActionPayload
): PlayerRoomView | { left: true } {
  const room = getRoomOrThrow(rawCode);
  const idx = room.players.findIndex((p) => p.token === playerToken);
  if (idx === -1) {
    throw new RoomError("Jugador no encontrado en la sala.", 403);
  }
  const player = room.players[idx]!;

  switch (action.type) {
    case "mark_seen": {
      if (room.phase !== "reveal") {
        throw new RoomError("La fase de revelación ya terminó.", 409);
      }
      player.hasSeenRole = true;
      const allSeen = room.players
        .filter((p) => p.isAlive)
        .every((p) => p.hasSeenRole);
      if (allSeen) {
        enterDebatePhase(room);
      }
      break;
    }

    case "finish_clue_turn": {
      if (room.phase !== "debate") {
        throw new RoomError("No hay un debate activo.", 409);
      }
      const speakingState = buildSpeakingState(room);
      if (speakingState.currentSpeakerId !== player.id) {
        throw new RoomError("No es tu turno de hablar en este momento.", 409);
      }
      advanceSpeaker(room);
      break;
    }

    case "cast_vote": {
      performPlayerVote(room, player, action.targetId);
      break;
    }

    case "leave": {
      if (room.phase === "lobby") {
        if (room.hostPlayerId === player.id) {
          room.hostPlayerId = null;
        }
        room.players.splice(idx, 1);
      } else {
        player.isAlive = false;
        player.eliminatedRound = room.round;
        syncSpeakingOrderAfterRemoval(room, player.id);
        const winner = checkWinCondition(room);
        if (winner) {
          room.winner = winner;
          room.phase = "game_over";
        } else if (room.phase === "voting") {
          const allVoted = room.players
            .filter((p) => p.isAlive)
            .every((p) => p.voteTargetId !== null);
          if (allVoted) {
            resolveVoting(room);
          }
        }
      }
      notifyRoom(room);
      return { left: true };
    }
  }

  notifyRoom(room);
  return getPlayerView(room.code, playerToken);
}
