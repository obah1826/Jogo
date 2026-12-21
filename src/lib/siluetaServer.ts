import crypto from "crypto";
import { extractTargetNameVariants } from "./latamLocalization";
import { recordPartyMatchResult } from "./partyScoreboard";
import {
  SiluetaActionPayload,
  SiluetaCharacter,
  SiluetaConfig,
  SiluetaGuessEntry,
  SiluetaPhase,
  SiluetaPlayerPublic,
  SiluetaPlayerRoundStatus,
  SiluetaPlayerView,
  SiluetaRoundSummary,
  SiluetaRoundVisualMode,
  SiluetaVisualMode,
  SiluetaZoomAnchor,
} from "./siluetaTypes";

interface ServerPlayerRoundState {
  status: SiluetaPlayerRoundStatus;
  attemptsUsed: number;
  guesses: SiluetaGuessEntry[];
  pointsEarned: number;
}

interface ServerSiluetaPlayer {
  id: string;
  token: string;
  name: string;
  score: number;
  streak: number;
  bestStreak: number;
  correctCount: number;
  isCreator: boolean;
}

interface ServerSiluetaRoom {
  code: string;
  phase: SiluetaPhase;
  round: number;
  themeLabel: string;
  wordPool: SiluetaCharacter[];
  usedCharacterIds: Set<string>;
  config: SiluetaConfig;
  players: ServerSiluetaPlayer[];
  currentCharacter: SiluetaCharacter | null;
  roundVisualMode: SiluetaRoundVisualMode;
  zoomAnchor: SiluetaZoomAnchor;
  rerollNonce: number;
  playerStates: Map<string, ServerPlayerRoundState>;
  history: SiluetaRoundSummary[];
  createdAt: number;
  updatedAt: number;
}

type RoomListener = (updatedAt: number) => void;

const globalStore = globalThis as typeof globalThis & {
  __jogoSiluetaRooms?: Map<string, ServerSiluetaRoom>;
  __jogoSiluetaListeners?: Map<string, Set<RoomListener>>;
};

const rooms: Map<string, ServerSiluetaRoom> =
  globalStore.__jogoSiluetaRooms ?? new Map<string, ServerSiluetaRoom>();
const listeners: Map<string, Set<RoomListener>> =
  globalStore.__jogoSiluetaListeners ?? new Map<string, Set<RoomListener>>();

globalStore.__jogoSiluetaRooms = rooms;
globalStore.__jogoSiluetaListeners = listeners;

const ROOM_TTL_MS = 2 * 60 * 60 * 1000;
const MAX_ROOMS = 250;
const MAX_PLAYERS = 12;
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

const POINTS_BY_ATTEMPT: Record<number, 300 | 200 | 100 | 0> = {
  0: 300,
  1: 200,
  2: 100,
};

export class SiluetaRoomError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export function normalizeSiluetaCode(rawCode: string): string {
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
  throw new SiluetaRoomError("No se pudo generar un código de sala.", 503);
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

function getRoomOrThrow(rawCode: string): ServerSiluetaRoom {
  cleanupExpiredRooms();
  const code = normalizeSiluetaCode(rawCode);
  const room = rooms.get(code);
  if (!room) {
    throw new SiluetaRoomError(
      "La sala no existe o expiró por inactividad.",
      404
    );
  }
  return room;
}

function notifyRoom(room: ServerSiluetaRoom) {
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

export function subscribeToSiluetaRoom(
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

function normalizeGuessText(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[] = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      if (a[i - 1] === b[j - 1]) {
        dp[j] = prev;
      } else {
        dp[j] = 1 + Math.min(prev, dp[j - 1], dp[j]);
      }
      prev = temp;
    }
  }
  return dp[n];
}

function isSingleVariantMatch(guessRaw: string, targetVariantRaw: string): boolean {
  const guess = normalizeGuessText(guessRaw);
  const target = normalizeGuessText(targetVariantRaw);
  if (!guess || !target) return false;
  if (guess === target) return true;

  const compactGuess = guess.replace(/\s+/g, "");
  const compactTarget = target.replace(/\s+/g, "");
  if (compactGuess === compactTarget) return true;

  if (compactTarget.length >= 6 && levenshtein(compactGuess, compactTarget) <= 1) {
    return true;
  }

  const targetTokens = target.split(" ").filter((t) => t.length >= 2);
  const guessTokens = guess.split(" ").filter((t) => t.length >= 2);

  if (
    guessTokens.length > 0 &&
    guess.length >= 3 &&
    guessTokens.every((gt) =>
      targetTokens.some(
        (tt) => tt === gt || (gt.length >= 6 && tt.length >= 6 && levenshtein(gt, tt) <= 1)
      )
    )
  ) {
    return true;
  }

  return false;
}

function isGuessMatch(guessRaw: string, targetRaw: string): boolean {
  for (const variant of extractTargetNameVariants(targetRaw)) {
    if (isSingleVariantMatch(guessRaw, variant)) {
      return true;
    }
  }
  return false;
}

function sanitizeWordPool(rawPool?: SiluetaCharacter[]): SiluetaCharacter[] {
  if (!Array.isArray(rawPool)) return [];
  const seen = new Set<string>();
  const clean: SiluetaCharacter[] = [];

  for (const item of rawPool) {
    if (!item || typeof item.name !== "string" || typeof item.imageUrl !== "string") {
      continue;
    }
    const name = item.name.trim();
    const imageUrl = item.imageUrl.trim();
    if (
      !name ||
      !imageUrl ||
      !imageUrl.startsWith("https://") ||
      imageUrl.startsWith("data:")
    ) {
      continue;
    }
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    clean.push({
      id: typeof item.id === "string" && item.id ? item.id : `sil-${clean.length}`,
      name,
      imageUrl,
      franchise:
        typeof item.franchise === "string" && item.franchise.trim()
          ? item.franchise.trim()
          : "General",
      subtitle:
        typeof item.subtitle === "string" ? item.subtitle.trim() : undefined,
    });
  }

  return clean;
}

function pickRoundVisualMode(
  mode: SiluetaVisualMode,
  roundNumber: number
): SiluetaRoundVisualMode {
  if (mode === "mixto") {
    const cycle: SiluetaRoundVisualMode[] = ["pixelado", "zoom_out", "silueta"];
    return cycle[(roundNumber - 1) % cycle.length];
  }
  return mode;
}

function generateZoomAnchor(): SiluetaZoomAnchor {
  // Keep focus within central 28%-72% horizontally and 22%-62% vertically
  // (where faces, emblems, and distinctive details usually sit)
  const x = 0.28 + crypto.randomInt(0, 45) / 100;
  const y = 0.22 + crypto.randomInt(0, 41) / 100;
  return { x, y };
}

function pickCharacter(room: ServerSiluetaRoom): SiluetaCharacter {
  if (room.wordPool.length < 3) {
    throw new SiluetaRoomError(
      "Selecciona una temática con al menos 3 personajes con imagen.",
      400
    );
  }

  let available = room.wordPool.filter(
    (c) => !room.usedCharacterIds.has(c.id)
  );
  if (available.length === 0) {
    room.usedCharacterIds.clear();
    available = [...room.wordPool];
  }

  const idx = crypto.randomInt(0, available.length);
  const picked = available[idx];
  room.usedCharacterIds.add(picked.id);
  return picked;
}

function startRound(room: ServerSiluetaRoom, roundNumber: number) {
  const character = pickCharacter(room);
  room.round = roundNumber;
  room.phase = "playing";
  room.currentCharacter = character;
  room.roundVisualMode = pickRoundVisualMode(
    room.config.visualMode,
    roundNumber
  );
  room.zoomAnchor = generateZoomAnchor();
  room.rerollNonce += 1;
  room.playerStates = new Map();

  for (const player of room.players) {
    room.playerStates.set(player.id, {
      status: "guessing",
      attemptsUsed: 0,
      guesses: [],
      pointsEarned: 0,
    });
  }
}

function maybeFinishRound(room: ServerSiluetaRoom) {
  if (room.phase !== "playing") return;
  const allDone = room.players.every((p) => {
    const st = room.playerStates.get(p.id);
    return !st || st.status !== "guessing";
  });
  if (allDone) {
    finalizeCurrentRound(room);
  }
}

function finalizeCurrentRound(room: ServerSiluetaRoom) {
  if (room.phase !== "playing" || !room.currentCharacter) return;

  for (const player of room.players) {
    const st = room.playerStates.get(player.id);
    if (st && st.status === "guessing") {
      st.status = "failed";
      st.pointsEarned = 0;
      player.streak = 0;
    }
  }

  const alreadyRecorded = room.history.some((h) => h.round === room.round);
  if (!alreadyRecorded) {
    room.history.push({
      round: room.round,
      character: room.currentCharacter,
      roundVisualMode: room.roundVisualMode,
    });
  }

  room.phase =
    room.round >= room.config.totalRounds ? "game_over" : "round_over";
}

function buildPlayerView(
  room: ServerSiluetaRoom,
  player: ServerSiluetaPlayer
): SiluetaPlayerView {
  const myState = room.playerStates.get(player.id) ?? {
    status: "guessing" as SiluetaPlayerRoundStatus,
    attemptsUsed: 0,
    guesses: [] as SiluetaGuessEntry[],
    pointsEarned: 0,
  };

  const canRevealCharacter =
    room.phase === "round_over" ||
    room.phase === "game_over" ||
    (room.phase === "playing" && myState.status !== "guessing");

  const players: SiluetaPlayerPublic[] = room.players.map((p) => {
    const st = room.playerStates.get(p.id);
    return {
      id: p.id,
      name: p.name,
      score: p.score,
      streak: p.streak,
      bestStreak: p.bestStreak,
      correctCount: p.correctCount,
      isCreator: p.isCreator,
      roundStatus: st?.status ?? "guessing",
      attemptsUsed: st?.attemptsUsed ?? 0,
      pointsEarnedThisRound: st?.pointsEarned ?? 0,
    };
  });

  const availablePoints =
    myState.status === "guessing"
      ? (POINTS_BY_ATTEMPT[myState.attemptsUsed] ?? 0)
      : 0;

  const poolNames = room.wordPool
    .map((c) => c.name)
    .sort((a, b) => a.localeCompare(b, "es"));

  return {
    code: room.code,
    phase: room.phase,
    round: room.round,
    themeLabel: room.themeLabel,
    wordPoolCount: room.wordPool.length,
    poolNames,
    config: { ...room.config },
    me: {
      id: player.id,
      name: player.name,
      score: player.score,
      streak: player.streak,
      bestStreak: player.bestStreak,
      correctCount: player.correctCount,
      isCreator: player.isCreator,
      roundStatus: myState.status,
      attemptsUsed: myState.attemptsUsed,
      maxAttempts: 3,
      availablePoints,
      guesses: [...myState.guesses],
      pointsEarnedThisRound: myState.pointsEarned,
    },
    players,
    roundVisualMode: room.roundVisualMode,
    zoomAnchor: room.zoomAnchor,
    rerollNonce: room.rerollNonce,
    franchiseHint:
      room.config.showFranchiseHint && room.currentCharacter
        ? room.currentCharacter.franchise
        : null,
    revealedCharacter: canRevealCharacter ? room.currentCharacter : null,
    history: [...room.history],
    updatedAt: room.updatedAt,
  };
}

function getAuthenticatedPlayer(
  room: ServerSiluetaRoom,
  token: string
): ServerSiluetaPlayer {
  const player = room.players.find((p) => p.token === token);
  if (!player) {
    throw new SiluetaRoomError(
      "Tu sesión no pertenece a esta sala o fue cerrada.",
      403
    );
  }
  return player;
}

export function createSiluetaRoom(rawName: string): {
  code: string;
  playerToken: string;
  view: SiluetaPlayerView;
} {
  cleanupExpiredRooms();
  const name = rawName.trim().slice(0, 20);
  if (name.length < 2) {
    throw new SiluetaRoomError(
      "Escribe un nombre de al menos 2 caracteres.",
      400
    );
  }

  const code = generateCode();
  const token = generateToken();
  const player: ServerSiluetaPlayer = {
    id: crypto.randomUUID(),
    token,
    name,
    score: 0,
    streak: 0,
    bestStreak: 0,
    correctCount: 0,
    isCreator: true,
  };

  const now = Date.now();
  const room: ServerSiluetaRoom = {
    code,
    phase: "lobby",
    round: 0,
    themeLabel: "Sin tema seleccionado",
    wordPool: [],
    usedCharacterIds: new Set<string>(),
    config: {
      visualMode: "mixto",
      totalRounds: 8,
      autocompleteHints: true,
      showFranchiseHint: true,
    },
    players: [player],
    currentCharacter: null,
    roundVisualMode: "pixelado",
    zoomAnchor: { x: 0.5, y: 0.4 },
    rerollNonce: 0,
    playerStates: new Map(),
    history: [],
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

export function joinSiluetaRoom(
  rawCode: string,
  rawName: string,
  existingToken?: string
): { playerToken: string; view: SiluetaPlayerView } {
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

  const name = rawName.trim().slice(0, 20);
  if (name.length < 2) {
    throw new SiluetaRoomError(
      "Escribe un nombre de al menos 2 caracteres.",
      400
    );
  }

  if (room.players.length >= MAX_PLAYERS) {
    throw new SiluetaRoomError(
      `La sala ya alcanzó el máximo de ${MAX_PLAYERS} jugadores.`,
      409
    );
  }

  const duplicateName = room.players.some(
    (p) => p.name.toLowerCase() === name.toLowerCase()
  );
  if (duplicateName) {
    throw new SiluetaRoomError(
      "Ya existe un jugador con ese nombre en la sala.",
      409
    );
  }

  const token = generateToken();
  const player: ServerSiluetaPlayer = {
    id: crypto.randomUUID(),
    token,
    name,
    score: 0,
    streak: 0,
    bestStreak: 0,
    correctCount: 0,
    isCreator: false,
  };

  room.players.push(player);

  // If joining mid-round, initialize as guessing for current round
  if (room.phase === "playing") {
    room.playerStates.set(player.id, {
      status: "guessing",
      attemptsUsed: 0,
      guesses: [],
      pointsEarned: 0,
    });
  }

  notifyRoom(room);

  return {
    playerToken: token,
    view: buildPlayerView(room, player),
  };
}

export function getSiluetaPlayerView(
  rawCode: string,
  token: string
): SiluetaPlayerView {
  const room = getRoomOrThrow(rawCode);
  const player = getAuthenticatedPlayer(room, token);
  return buildPlayerView(room, player);
}

/**
 * Resolves the upstream imageUrl for a specific room and round on the server,
 * preventing character names/URLs from leaking in client network payloads.
 */
export function getSiluetaRoundImageUrl(
  rawCode: string,
  roundParam: number
): string {
  const room = getRoomOrThrow(rawCode);
  if (room.round === roundParam && room.currentCharacter) {
    return room.currentCharacter.imageUrl;
  }
  const historical = room.history.find((h) => h.round === roundParam);
  if (historical) {
    return historical.character.imageUrl;
  }
  throw new SiluetaRoomError("Imagen de ronda no encontrada.", 404);
}

function applyConfigUpdate(
  room: ServerSiluetaRoom,
  partial?: Partial<SiluetaConfig>,
  themeLabel?: string,
  wordPool?: SiluetaCharacter[]
) {
  if (partial) {
    if (
      partial.visualMode === "pixelado" ||
      partial.visualMode === "zoom_out" ||
      partial.visualMode === "silueta" ||
      partial.visualMode === "mixto"
    ) {
      room.config.visualMode = partial.visualMode;
    }
    if (
      partial.totalRounds === 5 ||
      partial.totalRounds === 8 ||
      partial.totalRounds === 10 ||
      partial.totalRounds === 15
    ) {
      room.config.totalRounds = partial.totalRounds;
    }
    if (typeof partial.autocompleteHints === "boolean") {
      room.config.autocompleteHints = partial.autocompleteHints;
    }
    if (typeof partial.showFranchiseHint === "boolean") {
      room.config.showFranchiseHint = partial.showFranchiseHint;
    }
  }

  if (typeof themeLabel === "string" && themeLabel.trim()) {
    room.themeLabel = themeLabel.trim().slice(0, 60);
  }

  if (Array.isArray(wordPool)) {
    const clean = sanitizeWordPool(wordPool);
    if (clean.length === 0) {
      room.wordPool = [];
      room.usedCharacterIds.clear();
      if (!themeLabel) {
        room.themeLabel = "Sin tema seleccionado";
      }
      return;
    }
    if (clean.length < 3) {
      throw new SiluetaRoomError(
        "Se necesitan al menos 3 personajes con imagen válida.",
        400
      );
    }
    room.wordPool = clean;
    room.usedCharacterIds.clear();
  }
}

export function handleSiluetaAction(
  rawCode: string,
  token: string,
  action: SiluetaActionPayload
): SiluetaPlayerView | { left: true } {
  const room = getRoomOrThrow(rawCode);
  const player = getAuthenticatedPlayer(room, token);

  switch (action.type) {
    case "update_config": {
      if (!player.isCreator) {
        throw new SiluetaRoomError(
          "Solo el creador puede configurar la sala.",
          403
        );
      }
      if (room.phase !== "lobby") {
        throw new SiluetaRoomError(
          "Solo puedes cambiar la configuración en el lobby.",
          400
        );
      }
      applyConfigUpdate(
        room,
        action.config,
        action.themeLabel,
        action.wordPool
      );
      notifyRoom(room);
      return buildPlayerView(room, player);
    }

    case "start_match": {
      if (!player.isCreator) {
        throw new SiluetaRoomError(
          "Solo el creador puede iniciar la partida.",
          403
        );
      }
      applyConfigUpdate(
        room,
        action.config,
        action.themeLabel,
        action.wordPool
      );

      for (const p of room.players) {
        p.score = 0;
        p.streak = 0;
        p.bestStreak = 0;
        p.correctCount = 0;
      }
      room.history = [];
      room.usedCharacterIds.clear();
      startRound(room, 1);
      notifyRoom(room);
      return buildPlayerView(room, player);
    }

    case "submit_guess": {
      if (room.phase !== "playing" || !room.currentCharacter) {
        throw new SiluetaRoomError("La ronda no está activa.", 400);
      }
      const st = room.playerStates.get(player.id);
      if (!st || st.status !== "guessing") {
        throw new SiluetaRoomError(
          "Ya completaste tus intentos en esta ronda.",
          400
        );
      }
      const guessText = action.guessText.trim().slice(0, 80);
      if (!guessText) {
        throw new SiluetaRoomError("Escribe el nombre del personaje.", 400);
      }

      const attemptNumber = (st.attemptsUsed + 1) as 1 | 2 | 3;
      const correct = isGuessMatch(guessText, room.currentCharacter.name);

      st.guesses.push({
        attemptNumber,
        text: guessText,
        correct,
      });

      if (correct) {
        const earned = POINTS_BY_ATTEMPT[st.attemptsUsed] ?? 100;
        st.attemptsUsed = attemptNumber;
        st.status = "guessed";
        st.pointsEarned = earned;
        player.score += earned;
        player.correctCount += 1;
        player.streak += 1;
        if (player.streak > player.bestStreak) {
          player.bestStreak = player.streak;
        }
      } else {
        st.attemptsUsed = attemptNumber;
        if (st.attemptsUsed >= 3) {
          st.status = "failed";
          st.pointsEarned = 0;
          player.streak = 0;
        }
      }

      maybeFinishRound(room);
      notifyRoom(room);
      return buildPlayerView(room, player);
    }

    case "skip_attempt": {
      if (room.phase !== "playing" || !room.currentCharacter) {
        throw new SiluetaRoomError("La ronda no está activa.", 400);
      }
      const st = room.playerStates.get(player.id);
      if (!st || st.status !== "guessing") {
        throw new SiluetaRoomError(
          "Ya completaste tus intentos en esta ronda.",
          400
        );
      }

      const attemptNumber = (st.attemptsUsed + 1) as 1 | 2 | 3;
      st.guesses.push({
        attemptNumber,
        text: "Pista revelada",
        correct: false,
        skipped: true,
      });
      st.attemptsUsed = attemptNumber;

      if (st.attemptsUsed >= 3) {
        st.status = "failed";
        st.pointsEarned = 0;
        player.streak = 0;
      }

      maybeFinishRound(room);
      notifyRoom(room);
      return buildPlayerView(room, player);
    }

    case "reroll_character": {
      if (!player.isCreator) {
        throw new SiluetaRoomError(
          "Solo el creador puede cambiar el personaje.",
          403
        );
      }
      if (room.phase !== "playing") {
        throw new SiluetaRoomError("No hay una ronda activa.", 400);
      }
      startRound(room, room.round);
      notifyRoom(room);
      return buildPlayerView(room, player);
    }

    case "force_end_round": {
      if (!player.isCreator) {
        throw new SiluetaRoomError(
          "Solo el creador puede cerrar la ronda.",
          403
        );
      }
      if (room.phase !== "playing") {
        throw new SiluetaRoomError("La ronda no está en curso.", 400);
      }
      finalizeCurrentRound(room);
      notifyRoom(room);
      return buildPlayerView(room, player);
    }

    case "next_round": {
      if (!player.isCreator) {
        throw new SiluetaRoomError(
          "Solo el creador puede avanzar de ronda.",
          403
        );
      }
      if (room.phase !== "round_over") {
        throw new SiluetaRoomError("La ronda actual aún no termina.", 400);
      }
      if (room.round >= room.config.totalRounds) {
        room.phase = "game_over";
        const top = Math.max(...room.players.map((p) => p.score), 0);
        const winnerNames =
          top > 0
            ? room.players.filter((p) => p.score === top).map((p) => p.name)
            : [];
        const sig = room.players.map((p) => `${p.id}:${p.score}`).join("|");
        recordPartyMatchResult(
          "silueta",
          room.code,
          `r${room.round}-${sig}`,
          winnerNames,
          winnerNames.length === 0
        );
      } else {
        startRound(room, room.round + 1);
      }
      notifyRoom(room);
      return buildPlayerView(room, player);
    }

    case "play_again": {
      if (!player.isCreator) {
        throw new SiluetaRoomError(
          "Solo el creador puede reiniciar la partida.",
          403
        );
      }
      for (const p of room.players) {
        p.score = 0;
        p.streak = 0;
        p.bestStreak = 0;
        p.correctCount = 0;
      }
      room.history = [];
      startRound(room, 1);
      notifyRoom(room);
      return buildPlayerView(room, player);
    }

    case "reset_to_lobby": {
      if (!player.isCreator) {
        throw new SiluetaRoomError(
          "Solo el creador puede volver al lobby.",
          403
        );
      }
      room.phase = "lobby";
      room.round = 0;
      room.currentCharacter = null;
      room.playerStates = new Map();
      room.history = [];
      for (const p of room.players) {
        p.score = 0;
        p.streak = 0;
        p.bestStreak = 0;
        p.correctCount = 0;
      }
      notifyRoom(room);
      return buildPlayerView(room, player);
    }

    case "kick_player": {
      if (!player.isCreator) {
        throw new SiluetaRoomError(
          "Solo el creador puede expulsar jugadores.",
          403
        );
      }
      if (action.playerId === player.id) {
        throw new SiluetaRoomError("No puedes expulsarte a ti mismo.", 400);
      }
      room.players = room.players.filter((p) => p.id !== action.playerId);
      room.playerStates.delete(action.playerId);
      if (room.phase === "playing") {
        maybeFinishRound(room);
      }
      notifyRoom(room);
      return buildPlayerView(room, player);
    }

    case "leave": {
      room.players = room.players.filter((p) => p.id !== player.id);
      room.playerStates.delete(player.id);
      if (room.players.length === 0) {
        rooms.delete(room.code);
        listeners.delete(room.code);
        return { left: true };
      }
      if (!room.players.some((p) => p.isCreator)) {
        room.players[0].isCreator = true;
      }
      if (room.phase === "playing") {
        maybeFinishRound(room);
      }
      notifyRoom(room);
      return { left: true };
    }
  }
}
