import crypto from "crypto";
import { areWordsConverged, pickRandomPenalty } from "./sincroniaDatasets";
import { recordPartyMatchResult } from "./partyScoreboard";
import {
  SincroniaActionPayload,
  SincroniaConfig,
  SincroniaPhase,
  SincroniaPlayerPublic,
  SincroniaPlayerView,
  SincroniaWordPair,
} from "./sincroniaTypes";

interface ServerSincroniaPlayer {
  id: string;
  token: string;
  name: string;
  isCreator: boolean;
  pendingWord: string | null;
  acceptedManualSync: boolean;
  score: number;
  syncCount: number;
  missCount: number;
  missesThisWord: number;
}

interface ServerSincroniaRoom {
  code: string;
  phase: SincroniaPhase;
  round: number;
  roundsWon: number;
  config: SincroniaConfig;
  players: ServerSincroniaPlayer[];
  creditsAtAnchor: number;
  anchorTimestamp: number;
  countdownEndsAt: number | null;
  teamsEndsAt: number | null;
  graceEndsAt: number | null;
  manualSyncEndsAt: number | null;
  activeDrainPerSecond: number;
  pairStep: number;
  pairHistory: SincroniaWordPair[];
  lastSyncedWord: string | null;
  assignedPenalty: string | null;
  createdAt: number;
  updatedAt: number;
}

type RoomListener = (updatedAt: number) => void;

const globalStore = globalThis as typeof globalThis & {
  __jogoSincroniaRooms?: Map<string, ServerSincroniaRoom>;
  __jogoSincroniaListeners?: Map<string, Set<RoomListener>>;
};

const rooms: Map<string, ServerSincroniaRoom> =
  globalStore.__jogoSincroniaRooms ?? new Map<string, ServerSincroniaRoom>();
const listeners: Map<string, Set<RoomListener>> =
  globalStore.__jogoSincroniaListeners ??
  new Map<string, Set<RoomListener>>();

globalStore.__jogoSincroniaRooms = rooms;
globalStore.__jogoSincroniaListeners = listeners;

const ROOM_TTL_MS = 2 * 60 * 60 * 1000;
const MAX_ROOMS = 250;
const MAX_PLAYERS = 4;
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export class SincroniaRoomError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export function normalizeSincroniaCode(rawCode: string): string {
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
  throw new SincroniaRoomError("No se pudo generar un código de sala.", 503);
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

function getRoomOrThrow(rawCode: string): ServerSincroniaRoom {
  cleanupExpiredRooms();
  const code = normalizeSincroniaCode(rawCode);
  const room = rooms.get(code);
  if (!room) {
    throw new SincroniaRoomError(
      "La sala no existe o expiró por inactividad.",
      404
    );
  }
  return room;
}

function notifyRoom(room: ServerSincroniaRoom) {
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

export function subscribeToSincroniaRoom(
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

function computeLiveCredits(room: ServerSincroniaRoom, now = Date.now()): number {
  if (room.phase !== "active" || room.config.mode === "teams") {
    return room.creditsAtAnchor;
  }
  const elapsedSec = Math.max(0, (now - room.anchorTimestamp) / 1000);
  return Math.max(
    0,
    Math.round(room.creditsAtAnchor - elapsedSec * room.activeDrainPerSecond)
  );
}

function syncRoomClock(room: ServerSincroniaRoom): boolean {
  const now = Date.now();
  let changed = false;

  if (
    room.phase === "countdown" &&
    room.countdownEndsAt !== null &&
    now >= room.countdownEndsAt
  ) {
    room.phase = "active";
    room.anchorTimestamp = room.countdownEndsAt;
    room.countdownEndsAt = null;
    if (room.config.mode === "teams") {
      room.teamsEndsAt =
        room.anchorTimestamp + room.config.teamsDurationSeconds * 1000;
    }
    changed = true;
  }

  if (room.phase === "active") {
    if (room.config.mode === "teams") {
      if (room.teamsEndsAt !== null && now >= room.teamsEndsAt) {
        room.phase = "game_over";
        if (!room.assignedPenalty) {
          room.assignedPenalty = pickRandomPenalty(room.config.penaltyLevel);
        }
        changed = true;
      }
    } else {
      const live = computeLiveCredits(room, now);
      if (live <= 0) {
        room.creditsAtAnchor = 0;
        room.anchorTimestamp = now;
        room.phase = "game_over";
        if (!room.assignedPenalty) {
          room.assignedPenalty = pickRandomPenalty(room.config.penaltyLevel);
        }
        changed = true;
      }
    }
  }

  return changed;
}

function getDrainForRound(config: SincroniaConfig, roundNumber: number): number {
  if (!config.acceleratePerRound) return config.drainPerSecond;
  return config.drainPerSecond + (roundNumber - 1) * 5;
}

function startCountdownRound(
  room: ServerSincroniaRoom,
  roundNumber: number,
  startingCredits: number
) {
  const now = Date.now();
  room.round = roundNumber;
  room.phase = "countdown";
  room.creditsAtAnchor = startingCredits;
  room.anchorTimestamp = now;
  room.countdownEndsAt = now + 3200;
  room.teamsEndsAt = null;
  room.graceEndsAt = null;
  room.manualSyncEndsAt = null;
  room.activeDrainPerSecond = getDrainForRound(room.config, roundNumber);
  room.pairStep = 1;
  room.pairHistory = [];
  room.lastSyncedWord = null;
  room.assignedPenalty = null;

  for (const p of room.players) {
    p.pendingWord = null;
    p.acceptedManualSync = false;
    if (roundNumber === 1) {
      p.score = 0;
      p.syncCount = 0;
      p.missCount = 0;
      p.missesThisWord = 0;
    }
  }
}

function buildPlayerView(
  room: ServerSincroniaRoom,
  player: ServerSincroniaPlayer
): SincroniaPlayerView {
  const opponentRaw = room.players.find((p) => p.id !== player.id) ?? null;

  const toPublic = (p: ServerSincroniaPlayer): SincroniaPlayerPublic => ({
    id: p.id,
    name: p.name,
    isCreator: p.isCreator,
    hasSubmittedWord: p.pendingWord !== null,
    acceptedManualSync: p.acceptedManualSync,
    score: p.score,
    syncCount: p.syncCount,
    missCount: p.missCount,
  });

  return {
    code: room.code,
    phase: room.phase,
    round: room.round,
    roundsWon: room.roundsWon,
    config: { ...room.config },
    creditsAtAnchor: room.creditsAtAnchor,
    anchorTimestamp: room.anchorTimestamp,
    countdownEndsAt: room.countdownEndsAt,
    teamsEndsAt: room.teamsEndsAt,
    graceEndsAt: room.graceEndsAt,
    manualSyncEndsAt: room.manualSyncEndsAt,
    activeDrainPerSecond: room.activeDrainPerSecond,
    pairStep: room.pairStep,
    currentPairInputs: {
      myWord: player.pendingWord,
      opponentSubmitted: opponentRaw ? opponentRaw.pendingWord !== null : false,
    },
    pairHistory: [...room.pairHistory],
    me: {
      id: player.id,
      name: player.name,
      isCreator: player.isCreator,
      acceptedManualSync: player.acceptedManualSync,
      score: player.score,
      syncCount: player.syncCount,
      missCount: player.missCount,
      missesThisWord: player.missesThisWord,
    },
    opponent: opponentRaw ? toPublic(opponentRaw) : null,
    players: room.players.map(toPublic),
    lastSyncedWord: room.lastSyncedWord,
    assignedPenalty: room.assignedPenalty,
    updatedAt: room.updatedAt,
  };
}

function getAuthenticatedPlayer(
  room: ServerSincroniaRoom,
  token: string
): ServerSincroniaPlayer {
  const player = room.players.find((p) => p.token === token);
  if (!player) {
    throw new SincroniaRoomError(
      "Tu sesión no pertenece a esta sala o fue cerrada.",
      403
    );
  }
  return player;
}

export function createSincroniaRoom(rawName: string): {
  code: string;
  playerToken: string;
  view: SincroniaPlayerView;
} {
  cleanupExpiredRooms();
  const name = rawName.trim().slice(0, 20);
  if (name.length < 2) {
    throw new SincroniaRoomError(
      "Escribe un nombre de al menos 2 caracteres.",
      400
    );
  }

  const code = generateCode();
  const token = generateToken();
  const player: ServerSincroniaPlayer = {
    id: crypto.randomUUID(),
    token,
    name,
    isCreator: true,
    pendingWord: null,
    acceptedManualSync: false,
    score: 0,
    syncCount: 0,
    missCount: 0,
    missesThisWord: 0,
  };

  const now = Date.now();
  const room: ServerSincroniaRoom = {
    code,
    phase: "lobby",
    round: 0,
    roundsWon: 0,
    config: {
      mode: "coop",
      initialCredits: 2000,
      drainPerSecond: 15,
      missPenalty: 100,
      acceleratePerRound: true,
      penaltyLevel: "suave",
      teamsDurationSeconds: 90,
      teamsMissPenalty: 25,
    },
    players: [player],
    creditsAtAnchor: 2000,
    anchorTimestamp: now,
    countdownEndsAt: null,
    teamsEndsAt: null,
    graceEndsAt: null,
    manualSyncEndsAt: null,
    activeDrainPerSecond: 15,
    pairStep: 1,
    pairHistory: [],
    lastSyncedWord: null,
    assignedPenalty: null,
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

export function joinSincroniaRoom(
  rawCode: string,
  rawName: string,
  existingToken?: string
): { playerToken: string; view: SincroniaPlayerView } {
  const room = getRoomOrThrow(rawCode);

  if (existingToken) {
    const existing = room.players.find((p) => p.token === existingToken);
    if (existing) {
      return {
        playerToken: existing.token,
        view: buildPlayerView(room, existing),
      };
    }
  }

  const maxAllowed = room.config.mode === "teams" ? MAX_PLAYERS : 2;
  if (room.players.length >= maxAllowed) {
    throw new SincroniaRoomError(
      room.config.mode === "teams"
        ? `La sala ya alcanzó el máximo de ${MAX_PLAYERS} parejas.`
        : "La sala ya tiene 2 jugadores conectados (cambia a Liga de 4 Parejas para aceptar más).",
      409
    );
  }

  const name = rawName.trim().slice(0, 20);
  if (name.length < 2) {
    throw new SincroniaRoomError(
      "Escribe un nombre de al menos 2 caracteres.",
      400
    );
  }

  if (room.players.some((p) => p.name.toLowerCase() === name.toLowerCase())) {
    throw new SincroniaRoomError(
      "Ya existe un participante con ese nombre en la sala.",
      409
    );
  }

  const token = generateToken();
  const player: ServerSincroniaPlayer = {
    id: crypto.randomUUID(),
    token,
    name,
    isCreator: false,
    pendingWord: null,
    acceptedManualSync: false,
    score: 0,
    syncCount: 0,
    missCount: 0,
    missesThisWord: 0,
  };

  room.players.push(player);
  notifyRoom(room);

  return {
    playerToken: token,
    view: buildPlayerView(room, player),
  };
}

export function getSincroniaPlayerView(
  rawCode: string,
  token: string
): SincroniaPlayerView {
  const room = getRoomOrThrow(rawCode);
  const changed = syncRoomClock(room);
  if (changed) notifyRoom(room);
  const player = getAuthenticatedPlayer(room, token);
  return buildPlayerView(room, player);
}

function applyConfigUpdate(
  room: ServerSincroniaRoom,
  partial?: Partial<SincroniaConfig>
) {
  if (!partial) return;
  if (
    partial.mode === "coop" ||
    partial.mode === "quick" ||
    partial.mode === "teams"
  ) {
    room.config.mode = partial.mode;
  }
  if (
    partial.initialCredits === 1000 ||
    partial.initialCredits === 1500 ||
    partial.initialCredits === 2000
  ) {
    room.config.initialCredits = partial.initialCredits;
  }
  if (
    partial.drainPerSecond === 10 ||
    partial.drainPerSecond === 15 ||
    partial.drainPerSecond === 25
  ) {
    room.config.drainPerSecond = partial.drainPerSecond;
  }
  if (
    partial.missPenalty === 0 ||
    partial.missPenalty === 50 ||
    partial.missPenalty === 100 ||
    partial.missPenalty === 150
  ) {
    room.config.missPenalty = partial.missPenalty;
  }
  if (typeof partial.acceleratePerRound === "boolean") {
    room.config.acceleratePerRound = partial.acceleratePerRound;
  }
  if (
    partial.penaltyLevel === "suave" ||
    partial.penaltyLevel === "picante" ||
    partial.penaltyLevel === "absurda"
  ) {
    room.config.penaltyLevel = partial.penaltyLevel;
  }
  if (
    partial.teamsDurationSeconds === 60 ||
    partial.teamsDurationSeconds === 90 ||
    partial.teamsDurationSeconds === 120
  ) {
    room.config.teamsDurationSeconds = partial.teamsDurationSeconds;
  }
  if (
    partial.teamsMissPenalty === 0 ||
    partial.teamsMissPenalty === 25 ||
    partial.teamsMissPenalty === 50
  ) {
    room.config.teamsMissPenalty = partial.teamsMissPenalty;
  }
}

export function handleSincroniaAction(
  rawCode: string,
  token: string,
  action: SincroniaActionPayload
): SincroniaPlayerView | { left: true } {
  const room = getRoomOrThrow(rawCode);
  syncRoomClock(room);
  const player = getAuthenticatedPlayer(room, token);

  switch (action.type) {
    case "update_config": {
      if (!player.isCreator) {
        throw new SincroniaRoomError(
          "Solo el anfitrión puede cambiar la configuración.",
          403
        );
      }
      if (room.phase !== "lobby") {
        throw new SincroniaRoomError(
          "Solo puedes cambiar reglas en el lobby.",
          400
        );
      }
      applyConfigUpdate(room, action.config);
      room.creditsAtAnchor = room.config.initialCredits;
      notifyRoom(room);
      return buildPlayerView(room, player);
    }

    case "start_match": {
      if (!player.isCreator) {
        throw new SincroniaRoomError(
          "Solo el anfitrión puede iniciar la partida.",
          403
        );
      }
      applyConfigUpdate(room, action.config);

      if (room.config.mode === "teams") {
        if (room.players.length < 2 || room.players.length > MAX_PLAYERS) {
          throw new SincroniaRoomError(
            "Se necesitan entre 2 y 4 parejas conectadas.",
            400
          );
        }
      } else if (room.players.length !== 2) {
        throw new SincroniaRoomError(
          "El modo de palabras secretas requiere exactamente 2 jugadores.",
          400
        );
      }

      room.roundsWon = 0;
      startCountdownRound(room, 1, room.config.initialCredits);
      notifyRoom(room);
      return buildPlayerView(room, player);
    }

    case "begin_active_phase": {
      if (room.phase === "countdown") {
        const now = Date.now();
        room.phase = "active";
        room.anchorTimestamp = now;
        room.countdownEndsAt = null;
        if (room.config.mode === "teams") {
          room.teamsEndsAt = now + room.config.teamsDurationSeconds * 1000;
        }
        notifyRoom(room);
      }
      return buildPlayerView(room, player);
    }

    case "submit_word": {
      if (room.phase !== "active" || room.config.mode === "teams") {
        throw new SincroniaRoomError("La ronda no está activa.", 400);
      }
      const word = action.word.trim().slice(0, 40);
      if (!word) {
        throw new SincroniaRoomError("Escribe una palabra primero.", 400);
      }
      if (player.pendingWord !== null) {
        throw new SincroniaRoomError("Ya enviaste tu palabra en este turno.", 400);
      }

      player.pendingWord = word;
      for (const p of room.players) {
        p.acceptedManualSync = false;
      }

      const p1 = room.players[0];
      const p2 = room.players[1];
      if (p1 && p2 && p1.pendingWord !== null && p2.pendingWord !== null) {
        const now = Date.now();
        const currentCredits = computeLiveCredits(room, now);
        const w1 = p1.pendingWord;
        const w2 = p2.pendingWord;
        const matched = areWordsConverged(w1, w2);

        p1.pendingWord = null;
        p2.pendingWord = null;

        if (matched) {
          room.pairHistory.push({
            step: room.pairStep,
            wordA: w1,
            wordB: w2,
            playerAName: p1.name,
            playerBName: p2.name,
            matched: true,
            penaltyApplied: 0,
          });
          room.creditsAtAnchor = currentCredits;
          room.anchorTimestamp = now;
          room.graceEndsAt = null;
          room.manualSyncEndsAt = null;
          room.lastSyncedWord = w1;
          room.roundsWon += 1;
          room.phase = "round_won";
          recordPartyMatchResult(
            "sincronia",
            room.code,
            `won-r${room.round}-${room.roundsWon}`,
            room.players.map((p) => p.name)
          );
        } else {
          const penalty = room.pairStep === 1 ? 0 : room.config.missPenalty;
          const afterPenalty = Math.max(0, currentCredits - penalty);
          const wasStepOne = room.pairStep === 1;

          room.pairHistory.push({
            step: room.pairStep,
            wordA: w1,
            wordB: w2,
            playerAName: p1.name,
            playerBName: p2.name,
            matched: false,
            penaltyApplied: penalty,
          });

          room.creditsAtAnchor = afterPenalty;
          // 3s grace period on reveal so both players can read words without losing credits
          room.graceEndsAt = afterPenalty > 0 ? now + 3000 : null;
          room.manualSyncEndsAt = afterPenalty > 0 && !wasStepOne ? now + 4000 : null;
          room.anchorTimestamp = afterPenalty > 0 ? now + 3000 : now;
          room.pairStep += 1;

          if (afterPenalty <= 0) {
            room.phase = "game_over";
            room.assignedPenalty = pickRandomPenalty(room.config.penaltyLevel);
          }
        }
      }

      notifyRoom(room);
      return buildPlayerView(room, player);
    }

    case "accept_manual_sync": {
      if (
        room.phase !== "active" ||
        room.config.mode === "teams" ||
        room.pairHistory.length === 0
      ) {
        throw new SincroniaRoomError(
          "No hay una pareja reciente de palabras para validar.",
          400
        );
      }
      const lastPair = room.pairHistory[room.pairHistory.length - 1];
      if (lastPair.matched || lastPair.step <= 1) {
        throw new SincroniaRoomError(
          "La pareja inicial aleatoria no cuenta como sincronía.",
          400
        );
      }
      if (
        room.manualSyncEndsAt !== null &&
        Date.now() > room.manualSyncEndsAt + 400
      ) {
        throw new SincroniaRoomError(
          "La ventana de 4s para validar sincronía manual ya expiró.",
          400
        );
      }

      player.acceptedManualSync = true;
      const allAgreed = room.players.every((p) => p.acceptedManualSync);
      if (allAgreed) {
        const now = Date.now();
        const currentCredits = computeLiveCredits(room, now);
        const refunded = Math.min(
          room.config.initialCredits,
          currentCredits + lastPair.penaltyApplied
        );
        lastPair.matched = true;
        lastPair.penaltyApplied = 0;

        room.creditsAtAnchor = refunded;
        room.anchorTimestamp = now;
        room.graceEndsAt = null;
        room.manualSyncEndsAt = null;
        room.lastSyncedWord = `${lastPair.wordA} / ${lastPair.wordB}`;
        room.roundsWon += 1;
        room.phase = "round_won";
        recordPartyMatchResult(
          "sincronia",
          room.code,
          `won-r${room.round}-${room.roundsWon}`,
          room.players.map((p) => p.name)
        );
        for (const p of room.players) {
          p.pendingWord = null;
          p.acceptedManualSync = false;
        }
      }

      notifyRoom(room);
      return buildPlayerView(room, player);
    }

    case "team_sync_hit": {
      if (room.phase !== "active" || room.config.mode !== "teams") {
        throw new SincroniaRoomError("El modo por parejas no está activo.", 400);
      }
      const bonus = player.missesThisWord === 0 ? 25 : 0;
      player.score += 100 + bonus;
      player.syncCount += 1;
      player.missesThisWord = 0;
      notifyRoom(room);
      return buildPlayerView(room, player);
    }

    case "team_miss": {
      if (room.phase !== "active" || room.config.mode !== "teams") {
        throw new SincroniaRoomError("El modo por parejas no está activo.", 400);
      }
      player.missCount += 1;
      player.missesThisWord += 1;
      if (room.config.teamsMissPenalty > 0) {
        player.score = Math.max(0, player.score - room.config.teamsMissPenalty);
      }
      notifyRoom(room);
      return buildPlayerView(room, player);
    }

    case "teams_time_up": {
      if (
        room.phase === "active" &&
        room.config.mode === "teams" &&
        room.teamsEndsAt !== null &&
        Date.now() >= room.teamsEndsAt
      ) {
        room.phase = "game_over";
        if (!room.assignedPenalty) {
          room.assignedPenalty = pickRandomPenalty(room.config.penaltyLevel);
        }
        const topScore = Math.max(...room.players.map((p) => p.score), 0);
        const winnerNames =
          topScore > 0
            ? room.players
                .filter((p) => p.score === topScore)
                .map((p) => p.name)
            : [];
        recordPartyMatchResult(
          "sincronia",
          room.code,
          `teams-r${room.round}-${room.players.map((p) => p.score).join(",")}`,
          winnerNames,
          winnerNames.length === 0
        );
        notifyRoom(room);
      }
      return buildPlayerView(room, player);
    }

    case "next_round": {
      if (room.phase !== "round_won") {
        throw new SincroniaRoomError("La ronda actual aún no ha terminado.", 400);
      }
      const nextCredits =
        room.config.mode === "coop"
          ? room.creditsAtAnchor
          : room.config.initialCredits;
      startCountdownRound(room, room.round + 1, nextCredits);
      notifyRoom(room);
      return buildPlayerView(room, player);
    }

    case "timeout_zero": {
      if (
        room.phase === "active" &&
        room.config.mode !== "teams" &&
        computeLiveCredits(room) <= 0
      ) {
        room.creditsAtAnchor = 0;
        room.anchorTimestamp = Date.now();
        room.phase = "game_over";
        if (!room.assignedPenalty) {
          room.assignedPenalty = pickRandomPenalty(room.config.penaltyLevel);
        }
        const topScore = Math.max(...room.players.map((p) => p.score), 0);
        const winnerNames =
          topScore > 0
            ? room.players
                .filter((p) => p.score === topScore)
                .map((p) => p.name)
            : [];
        recordPartyMatchResult(
          "sincronia",
          room.code,
          `teams-r${room.round}-${room.players.map((p) => p.score).join(",")}`,
          winnerNames,
          winnerNames.length === 0
        );
        notifyRoom(room);
      }
      return buildPlayerView(room, player);
    }

    case "reroll_penalty": {
      if (room.phase !== "game_over") {
        throw new SincroniaRoomError("No hay penitencia activa.", 400);
      }
      room.assignedPenalty = pickRandomPenalty(
        room.config.penaltyLevel,
        room.assignedPenalty
      );
      notifyRoom(room);
      return buildPlayerView(room, player);
    }

    case "reset_to_lobby": {
      if (!player.isCreator) {
        throw new SincroniaRoomError(
          "Solo el anfitrión puede volver al lobby.",
          403
        );
      }
      room.phase = "lobby";
      room.round = 0;
      room.roundsWon = 0;
      room.creditsAtAnchor = room.config.initialCredits;
      room.countdownEndsAt = null;
      room.teamsEndsAt = null;
      room.graceEndsAt = null;
      room.manualSyncEndsAt = null;
      room.pairStep = 1;
      room.pairHistory = [];
      room.lastSyncedWord = null;
      room.assignedPenalty = null;
      for (const p of room.players) {
        p.pendingWord = null;
        p.acceptedManualSync = false;
        p.score = 0;
        p.syncCount = 0;
        p.missCount = 0;
        p.missesThisWord = 0;
      }
      notifyRoom(room);
      return buildPlayerView(room, player);
    }

    case "kick_player": {
      if (!player.isCreator) {
        throw new SincroniaRoomError(
          "Solo el anfitrión puede expulsar participantes.",
          403
        );
      }
      if (action.playerId === player.id) {
        throw new SincroniaRoomError("No puedes expulsarte a ti mismo.", 400);
      }
      room.players = room.players.filter((p) => p.id !== action.playerId);
      if (room.phase !== "lobby" && room.players.length < 2) {
        room.phase = "lobby";
        room.round = 0;
      }
      notifyRoom(room);
      return buildPlayerView(room, player);
    }

    case "kick_opponent": {
      if (!player.isCreator) {
        throw new SincroniaRoomError(
          "Solo el anfitrión puede expulsar al rival.",
          403
        );
      }
      room.players = room.players.filter((p) => p.id === player.id);
      room.phase = "lobby";
      room.round = 0;
      room.roundsWon = 0;
      notifyRoom(room);
      return buildPlayerView(room, player);
    }

    case "leave": {
      room.players = room.players.filter((p) => p.id !== player.id);
      if (room.players.length === 0) {
        rooms.delete(room.code);
        listeners.delete(room.code);
        return { left: true };
      }
      room.players[0].isCreator = true;
      if (room.players.length < 2) {
        room.phase = "lobby";
        room.round = 0;
        room.roundsWon = 0;
      }
      notifyRoom(room);
      return { left: true };
    }
  }
}
