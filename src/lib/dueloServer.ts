import crypto from "crypto";
import { extractTargetNameVariants } from "./latamLocalization";
import { recordPartyMatchResult } from "./partyScoreboard";
import {
  DueloActionPayload,
  DueloCharacter,
  DueloConfig,
  DueloGuessAttempt,
  DueloPhase,
  DueloPlayerPublic,
  DueloPlayerView,
  DueloQuestionEntry,
  DueloTeamId,
  DueloVisibleCard,
} from "./dueloTypes";

const MAX_DUELO_PLAYERS = 8;

interface ServerDueloPlayer {
  id: string;
  token: string;
  name: string;
  score: number;
  wrongGuessesThisRound: number;
  team: DueloTeamId;
  eliminatedThisRound: boolean;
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
  teamScores: { A: number; B: number };
  turnPlayerId: string | null;
  questions: DueloQuestionEntry[];
  guesses: DueloGuessAttempt[];
  roundWinnerId: string | null;
  roundWinnerTeam: DueloTeamId | null;
  roundWinReason: "guessed" | "conceded" | "opponent_out_of_guesses" | null;
  matchWinnerId: string | null;
  matchWinnerTeam: DueloTeamId | null;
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

function isSingleDueloVariantMatch(guessRaw: string, targetVariantRaw: string): boolean {
  const guess = normalizeGuessText(guessRaw);
  const target = normalizeGuessText(targetVariantRaw);
  if (!guess || !target) return false;
  if (guess === target) return true;
  if (guess.replace(/\s+/g, "") === target.replace(/\s+/g, "")) return true;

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

function isGuessMatch(guessRaw: string, targetRaw: string): boolean {
  for (const variant of extractTargetNameVariants(targetRaw)) {
    if (isSingleDueloVariantMatch(guessRaw, variant)) {
      return true;
    }
  }
  return false;
}

function pickDistinctCharacters(
  room: ServerDueloRoom,
  count: number
): DueloCharacter[] {
  if (room.wordPool.length < count) {
    throw new DueloRoomError(
      `Selecciona una temática con al menos ${count} personajes.`,
      400
    );
  }

  let available = room.wordPool.filter(
    (c) => !room.usedCharacterIds.has(c.id)
  );
  if (available.length < count) {
    room.usedCharacterIds.clear();
    available = [...room.wordPool];
  }

  const chosen: DueloCharacter[] = [];
  for (let i = 0; i < count; i++) {
    const idx = crypto.randomInt(0, available.length);
    const pick = available[idx];
    available.splice(idx, 1);
    room.usedCharacterIds.add(pick.id);
    chosen.push(pick);
  }
  return chosen;
}

function getTargetForOwnSecret(
  room: ServerDueloRoom,
  me: ServerDueloPlayer
): { targetPlayer: ServerDueloPlayer | null; targetLabel: string | null } {
  if (room.config.playMode === "teams") {
    const rivalTeam: DueloTeamId = me.team === "A" ? "B" : "A";
    const rival = room.players.find((p) => p.team === rivalTeam) ?? null;
    return {
      targetPlayer: rival,
      targetLabel: rivalTeam === "A" ? "Equipo A" : "Equipo B",
    };
  }
  const idx = room.players.findIndex((p) => p.id === me.id);
  if (idx === -1 || room.players.length < 2) {
    return { targetPlayer: null, targetLabel: null };
  }
  const next = room.players[(idx + 1) % room.players.length];
  return { targetPlayer: next, targetLabel: next.name };
}

function startNewRound(room: ServerDueloRoom, roundNumber: number) {
  if (room.players.length < 2) {
    throw new DueloRoomError(
      "Se necesitan al menos 2 jugadores en la sala.",
      400
    );
  }

  if (
    room.config.playMode === "teams" &&
    room.config.visibilityMode === "own_secret"
  ) {
    const [charA, charB] = pickDistinctCharacters(room, 2);
    for (const p of room.players) {
      p.assignedCharacter = p.team === "A" ? charA : charB;
      p.wrongGuessesThisRound = 0;
      p.eliminatedThisRound = false;
    }
  } else {
    const chars = pickDistinctCharacters(room, room.players.length);
    room.players.forEach((p, idx) => {
      p.assignedCharacter = chars[idx];
      p.wrongGuessesThisRound = 0;
      p.eliminatedThisRound = false;
    });
  }

  room.round = roundNumber;
  room.phase = "playing";
  room.questions = [];
  room.guesses = [];
  room.roundWinnerId = null;
  room.roundWinnerTeam = null;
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
  room.roundWinnerTeam = room.config.playMode === "teams" ? winner.team : null;
  room.roundWinReason = reason;

  if (room.config.playMode === "teams") {
    room.teamScores[winner.team] += 1;
    if (room.teamScores[winner.team] >= room.config.targetWins) {
      room.matchWinnerId = winner.id;
      room.matchWinnerTeam = winner.team;
      room.phase = "match_over";
      const winnerNames = room.players
        .filter((p) => p.team === winner.team)
        .map((p) => p.name);
      recordPartyMatchResult(
        "duelo",
        room.code,
        `r${room.round}-t${winner.team}-${room.teamScores[winner.team]}`,
        winnerNames
      );
    } else {
      room.phase = "round_over";
    }
  } else if (winner.score >= room.config.targetWins) {
    room.matchWinnerId = winner.id;
    room.matchWinnerTeam = null;
    room.phase = "match_over";
    recordPartyMatchResult(
      "duelo",
      room.code,
      `r${room.round}-${winner.id}-${winner.score}`,
      [winner.name]
    );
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
    team: "A",
    eliminatedThisRound: false,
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
      playMode: "ffa",
      targetWins: 2,
      maxWrongGuesses: 3,
      showFranchiseHint: false,
    },
    players: [creator],
    teamScores: { A: 0, B: 0 },
    turnPlayerId: null,
    questions: [],
    guesses: [],
    roundWinnerId: null,
    roundWinnerTeam: null,
    roundWinReason: null,
    matchWinnerId: null,
    matchWinnerTeam: null,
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

  if (room.players.length >= MAX_DUELO_PLAYERS) {
    throw new DueloRoomError(
      `Esta sala ya alcanzó el máximo de ${MAX_DUELO_PLAYERS} jugadores.`,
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

  const countA = room.players.filter((p) => p.team === "A").length;
  const countB = room.players.filter((p) => p.team === "B").length;

  const player: ServerDueloPlayer = {
    id: crypto.randomUUID(),
    token: generateToken(),
    name: cleanName,
    score: 0,
    wrongGuessesThisRound: 0,
    team: countA <= countB ? "A" : "B",
    eliminatedThisRound: false,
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

function toPublicPlayer(
  p: ServerDueloPlayer,
  meId?: string
): DueloPlayerPublic {
  return {
    id: p.id,
    name: p.name,
    score: p.score,
    wrongGuessesThisRound: p.wrongGuessesThisRound,
    team: p.team,
    eliminatedThisRound: p.eliminatedThisRound,
    isCreator: p.isCreator,
    isMe: meId ? p.id === meId : undefined,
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

  const creator = room.players.find((p) => p.isCreator) ?? room.players[0];
  const opponent = room.players.find((p) => p.id !== me.id) ?? null;
  const isPlaying = room.phase === "playing";
  const isRevealedPhase =
    room.phase === "round_over" || room.phase === "match_over";

  let visibleCharacter: DueloCharacter | null = null;
  let visibleOwner: "mine" | "opponent" | null = null;
  let visibleCards: DueloVisibleCard[] = [];
  let targetCharacterForHint: DueloCharacter | null = null;
  let targetPlayerName: string | null = null;

  if (isPlaying) {
    if (room.config.visibilityMode === "own_secret") {
      visibleCharacter = me.assignedCharacter;
      visibleOwner = "mine";
      const { targetPlayer, targetLabel } = getTargetForOwnSecret(room, me);
      targetCharacterForHint = targetPlayer?.assignedCharacter ?? null;
      targetPlayerName = targetLabel;
    } else {
      visibleCards = room.players
        .filter((p) => p.id !== me.id && p.assignedCharacter !== null)
        .map((p) => ({
          playerId: p.id,
          playerName: p.name,
          team: p.team,
          character: p.assignedCharacter as DueloCharacter,
        }));
      visibleCharacter = visibleCards[0]?.character ?? null;
      visibleOwner = "opponent";
      targetCharacterForHint = me.assignedCharacter;
      targetPlayerName = me.name;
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
    creatorName: creator?.name ?? me.name,
    me: {
      id: me.id,
      name: me.name,
      score: me.score,
      wrongGuessesThisRound: me.wrongGuessesThisRound,
      team: me.team,
      eliminatedThisRound: me.eliminatedThisRound,
      isCreator: me.isCreator,
      visibleCharacter,
      visibleOwner,
      visibleCards,
      targetPlayerName,
      targetFranchiseHint:
        isPlaying && room.config.showFranchiseHint && targetCharacterForHint
          ? targetCharacterForHint.franchise
          : null,
    },
    players: room.players.map((p) => toPublicPlayer(p, me.id)),
    opponent: opponent ? toPublicPlayer(opponent) : null,
    teamScores:
      room.config.playMode === "teams" ? { ...room.teamScores } : null,
    turnPlayerId: room.turnPlayerId,
    questions: room.questions,
    guesses: room.guesses,
    roundWinnerId: room.roundWinnerId,
    roundWinnerTeam: room.roundWinnerTeam,
    roundWinnerName:
      room.roundWinnerTeam !== null
        ? `Equipo ${room.roundWinnerTeam}`
        : (roundWinner?.name ?? null),
    roundWinReason: room.roundWinReason,
    matchWinnerId: room.matchWinnerId,
    matchWinnerTeam: room.matchWinnerTeam,
    matchWinnerName:
      room.matchWinnerTeam !== null
        ? `Equipo ${room.matchWinnerTeam}`
        : (matchWinner?.name ?? null),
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

    case "switch_team": {
      if (room.phase !== "lobby") {
        throw new DueloRoomError(
          "Solo puedes cambiar de equipo desde el lobby.",
          409
        );
      }
      me.team = action.team ?? (me.team === "A" ? "B" : "A");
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

      if (room.players.length < 2) {
        throw new DueloRoomError(
          "Esperando al menos 2 jugadores.",
          400
        );
      }
      if (room.config.playMode === "teams") {
        const hasA = room.players.some((p) => p.team === "A");
        const hasB = room.players.some((p) => p.team === "B");
        if (!hasA || !hasB) {
          throw new DueloRoomError(
            "Para jugar por equipos debe haber al menos 1 jugador en Equipo A y 1 en Equipo B.",
            400
          );
        }
      }

      for (const p of room.players) {
        p.score = 0;
        p.wrongGuessesThisRound = 0;
        p.eliminatedThisRound = false;
      }
      room.teamScores = { A: 0, B: 0 };
      room.matchWinnerId = null;
      room.matchWinnerTeam = null;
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
      if (room.players.length < 2) {
        throw new DueloRoomError("Falta otro jugador.", 409);
      }
      if (me.eliminatedThisRound) {
        throw new DueloRoomError(
          "Agotaste tus intentos en esta ronda.",
          409
        );
      }
      const guessText = action.guessText.trim().slice(0, 60);
      if (guessText.length < 2) {
        throw new DueloRoomError("Escribe el nombre del personaje.", 400);
      }

      const targetCharacter =
        room.config.visibilityMode === "own_secret"
          ? getTargetForOwnSecret(room, me).targetPlayer?.assignedCharacter ??
            null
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
        if (opponent) {
          room.turnPlayerId = opponent.id;
        }
        if (
          room.config.maxWrongGuesses > 0 &&
          me.wrongGuessesThisRound >= room.config.maxWrongGuesses
        ) {
          me.eliminatedThisRound = true;
          const active = room.players.filter((p) => !p.eliminatedThisRound);
          if (room.config.playMode === "teams") {
            const activeA = active.filter((p) => p.team === "A");
            const activeB = active.filter((p) => p.team === "B");
            if (activeA.length === 0 && activeB.length > 0) {
              finishRound(room, activeB[0], "opponent_out_of_guesses");
            } else if (activeB.length === 0 && activeA.length > 0) {
              finishRound(room, activeA[0], "opponent_out_of_guesses");
            }
          } else if (active.length === 1) {
            finishRound(room, active[0], "opponent_out_of_guesses");
          }
        }
      }
      break;
    }

    case "concede_round": {
      if (room.phase !== "playing") {
        throw new DueloRoomError("No hay una ronda activa.", 409);
      }
      const winner = action.winnerId
        ? room.players.find((p) => p.id === action.winnerId)
        : opponent;
      if (!winner || winner.id === me.id) {
        throw new DueloRoomError("Selecciona a quién otorgar la ronda.", 400);
      }
      finishRound(room, winner, "conceded");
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
      room.roundWinnerTeam = null;
      room.roundWinReason = null;
      room.matchWinnerId = null;
      room.matchWinnerTeam = null;
      room.teamScores = { A: 0, B: 0 };
      room.turnPlayerId = null;
      for (const p of room.players) {
        p.score = 0;
        p.wrongGuessesThisRound = 0;
        p.eliminatedThisRound = false;
        p.assignedCharacter = null;
      }
      break;
    }

    case "kick_player": {
      if (!me.isCreator) {
        throw new DueloRoomError(
          "Solo el creador puede expulsar jugadores.",
          403
        );
      }
      if (action.targetId === me.id) {
        throw new DueloRoomError("No puedes expulsarte a ti mismo.", 400);
      }
      room.players = room.players.filter((p) => p.id !== action.targetId);
      if (room.players.length < 2) {
        room.phase = "lobby";
        room.round = 0;
        room.questions = [];
        room.guesses = [];
        room.roundWinnerId = null;
        room.roundWinnerTeam = null;
        room.matchWinnerId = null;
        room.matchWinnerTeam = null;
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
      room.players = room.players.filter((p) => p.isCreator);
      room.phase = "lobby";
      room.round = 0;
      room.questions = [];
      room.guesses = [];
      room.roundWinnerId = null;
      room.roundWinnerTeam = null;
      room.roundWinReason = null;
      room.matchWinnerId = null;
      room.matchWinnerTeam = null;
      room.teamScores = { A: 0, B: 0 };
      room.turnPlayerId = null;
      me.score = 0;
      me.wrongGuessesThisRound = 0;
      me.eliminatedThisRound = false;
      me.assignedCharacter = null;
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
        room.round = 0;
      }
      notifyRoom(room);
      return { left: true };
    }
  }

  notifyRoom(room);
  return getDueloPlayerView(room.code, playerToken);
}
