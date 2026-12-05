import crypto from "crypto";
import {
  DueloActionPayload,
  DueloCharacter,
  DueloConfig,
  DueloGuessAttempt,
  DueloPhase,
  DueloPlayerPublic,
  DueloPlayerView,
  DueloQuestionEntry,
} from "./dueloTypes";

interface ServerDueloPlayer {
  id: string;
  token: string;
  name: string;
  score: number;
  wrongGuessesThisRound: number;
  isCreator: boolean;
  assignedCharacter: DueloCharacter | null;
}

interface ServerDueloRoom {
  code: string;
  phase: DueloPhase;
  round: number;
  themeLabel: string;
  wordPool: DueloCharacter[];
  usedCharacterIds: Set<string>;
  config: DueloConfig;
  players: ServerDueloPlayer[];
  turnPlayerId: string | null;
  questions: DueloQuestionEntry[];
  guesses: DueloGuessAttempt[];
  roundWinnerId: string | null;
  roundWinReason: "guessed" | "conceded" | "opponent_out_of_guesses" | null;
  matchWinnerId: string | null;
  createdAt: number;
  updatedAt: number;
}

type RoomListener = (updatedAt: number) => void;

const globalStore = globalThis as typeof globalThis & {
  __jogoDueloRooms?: Map<string, ServerDueloRoom>;
  __jogoDueloListeners?: Map<string, Set<RoomListener>>;
};

const rooms: Map<string, ServerDueloRoom> =
  globalStore.__jogoDueloRooms ?? new Map<string, ServerDueloRoom>();
const listeners: Map<string, Set<RoomListener>> =
  globalStore.__jogoDueloListeners ?? new Map<string, Set<RoomListener>>();

globalStore.__jogoDueloRooms = rooms;
globalStore.__jogoDueloListeners = listeners;

const ROOM_TTL_MS = 2 * 60 * 60 * 1000;
const MAX_ROOMS = 250;
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export class DueloRoomError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export function normalizeDueloCode(rawCode: string): string {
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
  throw new DueloRoomError("No se pudo generar un código de sala.", 503);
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

function getRoomOrThrow(rawCode: string): ServerDueloRoom {
  cleanupExpiredRooms();
  const code = normalizeDueloCode(rawCode);
  const room = rooms.get(code);
  if (!room) {
    throw new DueloRoomError(
      "La sala no existe o expiró por inactividad.",
      404
    );
  }
  return room;
}

function notifyRoom(room: ServerDueloRoom) {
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

export function subscribeToDueloRoom(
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

function isGuessMatch(guessRaw: string, targetRaw: string): boolean {
  const guess = normalizeGuessText(guessRaw);
  const target = normalizeGuessText(targetRaw);
  if (!guess || !target) return false;
  if (guess === target) return true;

  // Allow matching a multi-word character by their distinctive name tokens (e.g., "Naruto" -> "Naruto Uzumaki", "Luffy" -> "Monkey D. Luffy")
  const targetTokens = target.split(" ").filter((t) => t.length >= 3);
  const guessTokens = guess.split(" ").filter((t) => t.length >= 3);
  if (
    guessTokens.length > 0 &&
    guess.length >= 4 &&
    guessTokens.every((gt) => targetTokens.includes(gt))
  ) {
    return true;
  }

  return false;
}

function pickTwoCharacters(
  room: ServerDueloRoom
): [DueloCharacter, DueloCharacter] {
  if (room.wordPool.length < 2) {
    throw new DueloRoomError(
      "Selecciona una temática con al menos 2 personajes.",
      400
    );
  }

  let available = room.wordPool.filter(
    (c) => !room.usedCharacterIds.has(c.id)
  );
  if (available.length < 2) {
    room.usedCharacterIds.clear();
    available = [...room.wordPool];
  }

  const idx1 = crypto.randomInt(0, available.length);
  const first = available[idx1];
  available.splice(idx1, 1);

  const idx2 = crypto.randomInt(0, available.length);
  const second = available[idx2];

  room.usedCharacterIds.add(first.id);
  room.usedCharacterIds.add(second.id);

  return [first, second];
}

function startNewRound(room: ServerDueloRoom, roundNumber: number) {
  if (room.players.length !== 2) {
    throw new DueloRoomError(
      "Se necesitan exactamente 2 jugadores en la sala.",
      400
    );
  }

  const [charA, charB] = pickTwoCharacters(room);
  room.players[0].assignedCharacter = charA;
  room.players[1].assignedCharacter = charB;
  room.players[0].wrongGuessesThisRound = 0;
  room.players[1].wrongGuessesThisRound = 0;

  room.round = roundNumber;
  room.phase = "playing";
  room.questions = [];
  room.guesses = [];
  room.roundWinnerId = null;
  room.roundWinReason = null;
  room.turnPlayerId =
    room.players[crypto.randomInt(0, room.players.length)].id;
}

function finishRound(
  room: ServerDueloRoom,
  winner: ServerDueloPlayer,
  reason: "guessed" | "conceded" | "opponent_out_of_guesses"
) {
  winner.score += 1;
  room.roundWinnerId = winner.id;
  room.roundWinReason = reason;

  if (winner.score >= room.config.targetWins) {
    room.matchWinnerId = winner.id;
    room.phase = "match_over";
  } else {
    room.phase = "round_over";
  }
}

export function createDueloRoom(rawName: string): {
  code: string;
  playerToken: string;
  playerId: string;
} {
  cleanupExpiredRooms();
  const cleanName = rawName.trim().replace(/\s+/g, " ").slice(0, 20);
  if (cleanName.length < 2) {
    throw new DueloRoomError("Ingresa tu nombre (mínimo 2 caracteres).", 400);
  }

  const code = generateCode();
  const now = Date.now();
  const creator: ServerDueloPlayer = {
    id: crypto.randomUUID(),
    token: generateToken(),
    name: cleanName,
    score: 0,
    wrongGuessesThisRound: 0,
    isCreator: true,
    assignedCharacter: null,
  };

  const room: ServerDueloRoom = {
    code,
    phase: "lobby",
    round: 0,
    themeLabel: "Sin tema seleccionado",
    wordPool: [],
    usedCharacterIds: new Set<string>(),
    config: {
      visibilityMode: "own_secret",
      targetWins: 2,
      maxWrongGuesses: 3,
      showFranchiseHint: false,
    },
    players: [creator],
    turnPlayerId: null,
    questions: [],
    guesses: [],
    roundWinnerId: null,
    roundWinReason: null,
    matchWinnerId: null,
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

export function joinDueloRoom(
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
    throw new DueloRoomError("La partida ya está en curso.", 409);
  }

  if (room.players.length >= 2) {
    throw new DueloRoomError(
      "Esta sala ya tiene 2 jugadores conectados.",
      409
    );
  }

  const cleanName = rawName.trim().replace(/\s+/g, " ").slice(0, 20);
  if (cleanName.length < 2) {
    throw new DueloRoomError("Ingresa un nombre de al menos 2 caracteres.", 400);
  }

  if (
    room.players.some(
      (p) => p.name.toLowerCase() === cleanName.toLowerCase()
    )
  ) {
    throw new DueloRoomError(
      `Ya hay un jugador llamado "${cleanName}" en la sala.`,
      409
    );
  }

  const player: ServerDueloPlayer = {
    id: crypto.randomUUID(),
    token: generateToken(),
    name: cleanName,
    score: 0,
    wrongGuessesThisRound: 0,
    isCreator: false,
    assignedCharacter: null,
  };

  room.players.push(player);
  notifyRoom(room);

  return {
    code: room.code,
    playerToken: player.token,
    playerId: player.id,
  };
}

function toPublicPlayer(p: ServerDueloPlayer): DueloPlayerPublic {
  return {
    id: p.id,
    name: p.name,
    score: p.score,
    wrongGuessesThisRound: p.wrongGuessesThisRound,
    isCreator: p.isCreator,
  };
}

export function getDueloPlayerView(
  rawCode: string,
  playerToken: string
): DueloPlayerView {
  const room = getRoomOrThrow(rawCode);
  const me = room.players.find((p) => p.token === playerToken);
  if (!me) {
    throw new DueloRoomError("Tu sesión en esta sala no es válida.", 403);
  }

  const opponent = room.players.find((p) => p.id !== me.id) ?? null;
  const isPlaying = room.phase === "playing";
  const isRevealedPhase =
    room.phase === "round_over" || room.phase === "match_over";

  // Critical anti-cheat projection:
  // In "own_secret": I see MY character, I must guess OPPONENT's character.
  // In "headband": I see OPPONENT's character, I must guess MY character.
  let visibleCharacter: DueloCharacter | null = null;
  let visibleOwner: "mine" | "opponent" | null = null;
  let targetCharacterForHint: DueloCharacter | null = null;

  if (isPlaying) {
    if (room.config.visibilityMode === "own_secret") {
      visibleCharacter = me.assignedCharacter;
      visibleOwner = "mine";
      targetCharacterForHint = opponent?.assignedCharacter ?? null;
    } else {
      visibleCharacter = opponent?.assignedCharacter ?? null;
      visibleOwner = "opponent";
      targetCharacterForHint = me.assignedCharacter;
    }
  }

  const roundWinner =
    room.players.find((p) => p.id === room.roundWinnerId) ?? null;
  const matchWinner =
    room.players.find((p) => p.id === room.matchWinnerId) ?? null;

  return {
    code: room.code,
    phase: room.phase,
    round: room.round,
    themeLabel: room.themeLabel,
    wordPoolCount: room.wordPool.length,
    config: { ...room.config },
    me: {
      id: me.id,
      name: me.name,
      score: me.score,
      wrongGuessesThisRound: me.wrongGuessesThisRound,
      isCreator: me.isCreator,
      visibleCharacter,
      visibleOwner,
      targetFranchiseHint:
        isPlaying && room.config.showFranchiseHint && targetCharacterForHint
          ? targetCharacterForHint.franchise
          : null,
    },
    opponent: opponent ? toPublicPlayer(opponent) : null,
    turnPlayerId: room.turnPlayerId,
    questions: room.questions,
    guesses: room.guesses,
    roundWinnerId: room.roundWinnerId,
    roundWinnerName: roundWinner?.name ?? null,
    roundWinReason: room.roundWinReason,
    matchWinnerId: room.matchWinnerId,
    matchWinnerName: matchWinner?.name ?? null,
    revealedCharacters: isRevealedPhase
      ? room.players
          .filter((p) => p.assignedCharacter !== null)
          .map((p) => ({
            playerId: p.id,
            playerName: p.name,
            character: p.assignedCharacter as DueloCharacter,
          }))
      : [],
    updatedAt: room.updatedAt,
  };
}

export function handleDueloAction(
  rawCode: string,
  playerToken: string,
  action: DueloActionPayload
): DueloPlayerView | { left: true } {
  const room = getRoomOrThrow(rawCode);
  const playerIdx = room.players.findIndex((p) => p.token === playerToken);
  if (playerIdx === -1) {
    throw new DueloRoomError("Tu sesión en esta sala no es válida.", 403);
  }
  const me = room.players[playerIdx];
  const opponent = room.players.find((p) => p.id !== me.id) ?? null;

  switch (action.type) {
    case "update_config": {
      if (!me.isCreator) {
        throw new DueloRoomError(
          "Solo el creador de la sala puede cambiar la configuración.",
          403
        );
      }
      if (room.phase !== "lobby") {
        throw new DueloRoomError(
          "Solo puedes cambiar la configuración desde el lobby.",
          409
        );
      }
      if (action.config) {
        room.config = { ...room.config, ...action.config };
      }
      if (typeof action.themeLabel === "string" && action.themeLabel.trim()) {
        room.themeLabel = action.themeLabel.trim();
      }
      if (Array.isArray(action.wordPool)) {
        room.wordPool = action.wordPool;
        room.usedCharacterIds.clear();
      }
      break;
    }

    case "start_match": {
      if (!me.isCreator) {
        throw new DueloRoomError(
          "Solo el creador de la sala puede iniciar el duelo.",
          403
        );
      }
      if (room.phase !== "lobby" && room.phase !== "match_over") {
        throw new DueloRoomError("Ya hay un duelo en curso.", 409);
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

      if (room.players.length !== 2) {
        throw new DueloRoomError(
          "Esperando a que se una el segundo jugador.",
          400
        );
      }

      for (const p of room.players) {
        p.score = 0;
        p.wrongGuessesThisRound = 0;
      }
      room.matchWinnerId = null;
      startNewRound(room, 1);
      break;
    }

    case "ask_question": {
      if (room.phase !== "playing") {
        throw new DueloRoomError("No hay una ronda activa.", 409);
      }
      const cleanText = action.text.trim().slice(0, 120);
      if (cleanText.length < 2) {
        throw new DueloRoomError("Escribe una pregunta válida.", 400);
      }
      room.questions.push({
        id: crypto.randomUUID(),
        round: room.round,
        askerId: me.id,
        askerName: me.name,
        text: cleanText,
        answer: null,
        createdAt: Date.now(),
      });
      break;
    }

    case "answer_question": {
      if (room.phase !== "playing") {
        throw new DueloRoomError("No hay una ronda activa.", 409);
      }
      const q = room.questions.find((item) => item.id === action.questionId);
      if (!q) {
        throw new DueloRoomError("Pregunta no encontrada.", 404);
      }
      if (q.askerId === me.id) {
        throw new DueloRoomError(
          "No puedes responder tu propia pregunta.",
          403
        );
      }
      q.answer = action.answer;
      if (opponent) {
        room.turnPlayerId = me.id;
      }
      break;
    }

    case "submit_guess": {
      if (room.phase !== "playing") {
        throw new DueloRoomError("La ronda ya terminó.", 409);
      }
      if (!opponent) {
        throw new DueloRoomError("Falta el segundo jugador.", 409);
      }
      const guessText = action.guessText.trim().slice(0, 60);
      if (guessText.length < 2) {
        throw new DueloRoomError("Escribe el nombre del personaje.", 400);
      }

      const targetCharacter =
        room.config.visibilityMode === "own_secret"
          ? opponent.assignedCharacter
          : me.assignedCharacter;

      if (!targetCharacter) {
        throw new DueloRoomError("No hay personaje asignado.", 500);
      }

      const correct = isGuessMatch(guessText, targetCharacter.name);
      room.guesses.push({
        id: crypto.randomUUID(),
        guesserId: me.id,
        guesserName: me.name,
        guessText,
        correct,
        createdAt: Date.now(),
      });

      if (correct) {
        finishRound(room, me, "guessed");
      } else {
        me.wrongGuessesThisRound += 1;
        room.turnPlayerId = opponent.id;
        if (
          room.config.maxWrongGuesses > 0 &&
          me.wrongGuessesThisRound >= room.config.maxWrongGuesses
        ) {
          finishRound(room, opponent, "opponent_out_of_guesses");
        }
      }
      break;
    }

    case "concede_round": {
      if (room.phase !== "playing" || !opponent) {
        throw new DueloRoomError("No hay una ronda activa.", 409);
      }
      finishRound(room, opponent, "conceded");
      break;
    }

    case "next_round": {
      if (room.phase !== "round_over") {
        throw new DueloRoomError("No hay una ronda terminada.", 409);
      }
      startNewRound(room, room.round + 1);
      break;
    }

    case "reset_to_lobby": {
      if (!me.isCreator) {
        throw new DueloRoomError(
          "Solo el creador puede volver al lobby.",
          403
        );
      }
      room.phase = "lobby";
      room.round = 0;
      room.questions = [];
      room.guesses = [];
      room.roundWinnerId = null;
      room.roundWinReason = null;
      room.matchWinnerId = null;
      room.turnPlayerId = null;
      for (const p of room.players) {
        p.score = 0;
        p.wrongGuessesThisRound = 0;
        p.assignedCharacter = null;
      }
      break;
    }

    case "kick_opponent": {
      if (!me.isCreator) {
        throw new DueloRoomError(
          "Solo el creador puede expulsar al oponente.",
          403
        );
      }
      const oppIdx = room.players.findIndex((p) => !p.isCreator);
      if (oppIdx !== -1) {
        room.players.splice(oppIdx, 1);
      }
      room.phase = "lobby";
      room.round = 0;
      room.questions = [];
      room.guesses = [];
      room.roundWinnerId = null;
      room.roundWinReason = null;
      room.matchWinnerId = null;
      room.turnPlayerId = null;
      me.score = 0;
      me.wrongGuessesThisRound = 0;
      me.assignedCharacter = null;
      break;
    }

    case "leave": {
      if (me.isCreator && room.players.length === 1) {
        rooms.delete(room.code);
        listeners.delete(room.code);
        return { left: true };
      }
      room.players.splice(playerIdx, 1);
      if (room.players.length === 1) {
        room.players[0].isCreator = true;
        room.players[0].score = 0;
        room.players[0].wrongGuessesThisRound = 0;
        room.players[0].assignedCharacter = null;
      }
      room.phase = "lobby";
      room.round = 0;
      notifyRoom(room);
      return { left: true };
    }
  }

  notifyRoom(room);
  return getDueloPlayerView(room.code, playerToken);
}
