import crypto from "crypto";
import { extractTargetNameVariants } from "./latamLocalization";
import { recordPartyMatchResult } from "./partyScoreboard";
import {
  CharadasActionPayload,
  CharadasConfig,
  CharadasPhase,
  CharadasPlayerPublic,
  CharadasPlayerView,
  CharadasTeam,
  CharadasTurnSummary,
  CharadasTurnWordLog,
  CharadasWordItem,
} from "./charadasTypes";

interface ServerCharadasPlayer {
  id: string;
  token: string;
  name: string;
  team: CharadasTeam;
  score: number;
  isCreator: boolean;
}

interface ServerCharadasRoom {
  code: string;
  phase: CharadasPhase;
  round: number;
  turnOrder: string[];
  turnIndex: number;
  themeLabel: string;
  wordPool: CharadasWordItem[];
  usedWordIds: Set<string>;
  config: CharadasConfig;
  players: ServerCharadasPlayer[];
  teamScores: { A: number; B: number };
  currentWord: CharadasWordItem | null;
  turnEndsAt: number | null;
  activeTurnLogs: CharadasTurnWordLog[];
  activeTurnPoints: number;
  activeTurnSkipsUsed: number;
  lastTurnSummary: CharadasTurnSummary | null;
  createdAt: number;
  updatedAt: number;
}

type RoomListener = (updatedAt: number) => void;

const globalStore = globalThis as typeof globalThis & {
  __jogoCharadasRooms?: Map<string, ServerCharadasRoom>;
  __jogoCharadasListeners?: Map<string, Set<RoomListener>>;
};

const rooms: Map<string, ServerCharadasRoom> =
  globalStore.__jogoCharadasRooms ?? new Map<string, ServerCharadasRoom>();
const listeners: Map<string, Set<RoomListener>> =
  globalStore.__jogoCharadasListeners ?? new Map<string, Set<RoomListener>>();

globalStore.__jogoCharadasRooms = rooms;
globalStore.__jogoCharadasListeners = listeners;

const ROOM_TTL_MS = 2 * 60 * 60 * 1000;
const MAX_ROOMS = 250;
const MAX_PLAYERS = 12;
const MAX_CHARADAS_SKIPS_PER_TURN = 3;
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function shuffleCharadasIds(ids: string[]): string[] {
  const copy = [...ids];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export class CharadasRoomError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export function normalizeCharadasCode(rawCode: string): string {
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
  throw new CharadasRoomError("No se pudo generar un código de sala.", 503);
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

function getRoomOrThrow(rawCode: string): ServerCharadasRoom {
  cleanupExpiredRooms();
  const code = normalizeCharadasCode(rawCode);
  const room = rooms.get(code);
  if (!room) {
    throw new CharadasRoomError(
      "La sala no existe o expiró por inactividad.",
      404
    );
  }
  return room;
}

function notifyRoom(room: ServerCharadasRoom) {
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

export function subscribeToCharadasRoom(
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

function isSingleCharadasVariantMatch(guessRaw: string, targetVariantRaw: string): boolean {
  const guess = normalizeGuessText(guessRaw);
  const target = normalizeGuessText(targetVariantRaw);
  if (!guess || !target) return false;
  if (guess === target) return true;
  if (guess.replace(/\s+/g, "") === target.replace(/\s+/g, "")) return true;

  const targetTokens = target.split(" ").filter((t) => t.length >= 3);
  const guessTokens = guess.split(" ").filter((t) => t.length >= 3);
  if (
    targetTokens.length >= 2 &&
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
    if (isSingleCharadasVariantMatch(guessRaw, variant)) {
      return true;
    }
  }
  return false;
}

function pickNextWord(room: ServerCharadasRoom): CharadasWordItem {
  if (room.wordPool.length === 0) {
    throw new CharadasRoomError(
      "Selecciona una temática con palabras antes de empezar.",
      400
    );
  }
  let available = room.wordPool.filter((w) => !room.usedWordIds.has(w.id));
  if (available.length === 0) {
    room.usedWordIds.clear();
    available = [...room.wordPool];
  }
  const chosen = available[crypto.randomInt(0, available.length)];
  room.usedWordIds.add(chosen.id);
  return chosen;
}

function buildTurnOrder(room: ServerCharadasRoom): string[] {
  if (room.config.gameMode === "individual") {
    return shuffleCharadasIds(room.players.map((p) => p.id));
  }
  // Interleave Team A and Team B randomly on each round start
  const teamA = shuffleCharadasIds(
    room.players.filter((p) => p.team === "A").map((p) => p.id)
  );
  const teamB = shuffleCharadasIds(
    room.players.filter((p) => p.team === "B").map((p) => p.id)
  );
  const aFirst = crypto.randomInt(0, 2) === 0;
  const firstTeam = aFirst ? teamA : teamB;
  const secondTeam = aFirst ? teamB : teamA;
  const order: string[] = [];
  const maxLen = Math.max(firstTeam.length, secondTeam.length);
  for (let i = 0; i < maxLen; i++) {
    if (firstTeam[i]) order.push(firstTeam[i]);
    if (secondTeam[i]) order.push(secondTeam[i]);
  }
  return order;
}

function getCurrentActor(
  room: ServerCharadasRoom
): ServerCharadasPlayer | null {
  const actorId = room.turnOrder[room.turnIndex];
  if (!actorId) return null;
  return room.players.find((p) => p.id === actorId) ?? null;
}

function finalizeTurn(room: ServerCharadasRoom, timedOut: boolean) {
  if (room.phase !== "turn_active") return;
  const actor = getCurrentActor(room);

  if (timedOut && room.currentWord) {
    room.activeTurnLogs.push({
      word: room.currentWord,
      status: "timeout",
      guessedByName: null,
    });
  }

  room.lastTurnSummary = {
    round: room.round,
    actorId: actor?.id ?? "",
    actorName: actor?.name ?? "Actor",
    actorTeam: actor?.team ?? "A",
    pointsEarned: room.activeTurnPoints,
    words: [...room.activeTurnLogs],
  };

  room.currentWord = null;
  room.turnEndsAt = null;
  room.phase = "turn_summary";
}

function syncClockExpiration(room: ServerCharadasRoom): boolean {
  if (
    room.phase === "turn_active" &&
    room.turnEndsAt !== null &&
    Date.now() >= room.turnEndsAt
  ) {
    finalizeTurn(room, true);
    notifyRoom(room);
    return true;
  }
  return false;
}

export function createCharadasRoom(rawName: string): {
  code: string;
  playerToken: string;
  playerId: string;
} {
  cleanupExpiredRooms();
  const cleanName = rawName.trim().replace(/\s+/g, " ").slice(0, 20);
  if (cleanName.length < 2) {
    throw new CharadasRoomError(
      "Ingresa tu nombre (mínimo 2 caracteres).",
      400
    );
  }

  const code = generateCode();
  const now = Date.now();
  const creator: ServerCharadasPlayer = {
    id: crypto.randomUUID(),
    token: generateToken(),
    name: cleanName,
    team: "A",
    score: 0,
    isCreator: true,
  };

  const room: ServerCharadasRoom = {
    code,
    phase: "lobby",
    round: 0,
    turnOrder: [],
    turnIndex: 0,
    themeLabel: "Sin tema seleccionado",
    wordPool: [],
    usedWordIds: new Set<string>(),
    config: {
      gameMode: "individual",
      turnStyle: "streak",
      turnSeconds: 60,
      totalRounds: 2,
      allowSkips: true,
    },
    players: [creator],
    teamScores: { A: 0, B: 0 },
    currentWord: null,
    turnEndsAt: null,
    activeTurnLogs: [],
    activeTurnPoints: 0,
    activeTurnSkipsUsed: 0,
    lastTurnSummary: null,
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

export function joinCharadasRoom(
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
    throw new CharadasRoomError(
      "La partida ya comenzó. Espera a que vuelvan al lobby.",
      409
    );
  }

  if (room.players.length >= MAX_PLAYERS) {
    throw new CharadasRoomError(
      `La sala está llena (máximo ${MAX_PLAYERS} jugadores).`,
      409
    );
  }

  const cleanName = rawName.trim().replace(/\s+/g, " ").slice(0, 20);
  if (cleanName.length < 2) {
    throw new CharadasRoomError("Ingresa un nombre de al menos 2 caracteres.", 400);
  }

  if (
    room.players.some(
      (p) => p.name.toLowerCase() === cleanName.toLowerCase()
    )
  ) {
    throw new CharadasRoomError(
      `Ya hay un jugador llamado "${cleanName}" en esta sala.`,
      409
    );
  }

  const countA = room.players.filter((p) => p.team === "A").length;
  const countB = room.players.filter((p) => p.team === "B").length;
  const assignedTeam: CharadasTeam = countA <= countB ? "A" : "B";

  const player: ServerCharadasPlayer = {
    id: crypto.randomUUID(),
    token: generateToken(),
    name: cleanName,
    team: assignedTeam,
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

function toPublicPlayer(p: ServerCharadasPlayer): CharadasPlayerPublic {
  return {
    id: p.id,
    name: p.name,
    team: p.team,
    score: p.score,
    isCreator: p.isCreator,
  };
}

export function getCharadasPlayerView(
  rawCode: string,
  playerToken: string
): CharadasPlayerView {
  const room = getRoomOrThrow(rawCode);
  syncClockExpiration(room);

  const me = room.players.find((p) => p.token === playerToken);
  if (!me) {
    throw new CharadasRoomError("Tu sesión en esta sala no es válida.", 403);
  }

  const actor = getCurrentActor(room);
  const isCurrentActor = actor?.id === me.id;
  const canGuess =
    room.phase === "turn_active" &&
    !isCurrentActor &&
    (room.config.gameMode === "individual" ||
      (actor !== null && me.team === actor.team));

  return {
    code: room.code,
    phase: room.phase,
    round: room.round,
    turnIndex: room.turnIndex,
    totalTurnsInRound: room.turnOrder.length,
    themeLabel: room.themeLabel,
    wordPoolCount: room.wordPool.length,
    config: { ...room.config },
    me: {
      id: me.id,
      name: me.name,
      team: me.team,
      score: me.score,
      isCreator: me.isCreator,
      isCurrentActor,
      canGuess,
      skipsLeft: Math.max(
        0,
        MAX_CHARADAS_SKIPS_PER_TURN - room.activeTurnSkipsUsed
      ),
      maxSkips: MAX_CHARADAS_SKIPS_PER_TURN,
      // Strict anti-spoiler: only the active actor receives the secret word
      currentWord:
        room.phase === "turn_active" && isCurrentActor
          ? room.currentWord
          : null,
    },
    players: room.players.map(toPublicPlayer),
    teamScores: { ...room.teamScores },
    currentActor: actor ? toPublicPlayer(actor) : null,
    turnEndsAt: room.turnEndsAt,
    activeTurnLogs: room.activeTurnLogs,
    lastTurnSummary: room.lastTurnSummary,
    updatedAt: room.updatedAt,
  };
}

function applyGuessedPoint(
  room: ServerCharadasRoom,
  actor: ServerCharadasPlayer,
  guesser: ServerCharadasPlayer | null
) {
  if (!room.currentWord) return;

  room.activeTurnLogs.push({
    word: room.currentWord,
    status: "guessed",
    guessedByName: guesser ? guesser.name : null,
  });

  if (room.config.gameMode === "teams") {
    room.teamScores[actor.team] += 1;
    actor.score += 1;
    room.activeTurnPoints += 1;
  } else {
    actor.score += 1;
    if (guesser && guesser.id !== actor.id) {
      guesser.score += 1;
    }
    room.activeTurnPoints += 1;
  }

  if (room.config.turnStyle === "single") {
    room.currentWord = null;
    finalizeTurn(room, false);
  } else {
    room.currentWord = pickNextWord(room);
  }
}

export function handleCharadasAction(
  rawCode: string,
  playerToken: string,
  action: CharadasActionPayload
): CharadasPlayerView | { left: true } {
  const room = getRoomOrThrow(rawCode);
  syncClockExpiration(room);

  const playerIdx = room.players.findIndex((p) => p.token === playerToken);
  if (playerIdx === -1) {
    throw new CharadasRoomError("Tu sesión en esta sala no es válida.", 403);
  }
  const me = room.players[playerIdx];
  const actor = getCurrentActor(room);
  const isActorOrCreator = me.isCreator || actor?.id === me.id;

  switch (action.type) {
    case "update_config": {
      if (!me.isCreator) {
        throw new CharadasRoomError(
          "Solo el creador puede cambiar la configuración.",
          403
        );
      }
      if (room.phase !== "lobby") {
        throw new CharadasRoomError(
          "Solo puedes editar reglas desde el lobby.",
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
        room.usedWordIds.clear();
      }
      break;
    }

    case "switch_team": {
      if (room.phase !== "lobby") {
        throw new CharadasRoomError(
          "Solo puedes cambiar de equipo en el lobby.",
          409
        );
      }
      me.team = action.team ?? (me.team === "A" ? "B" : "A");
      break;
    }

    case "start_match": {
      if (!me.isCreator) {
        throw new CharadasRoomError(
          "Solo el creador puede iniciar la partida.",
          403
        );
      }
      if (room.phase !== "lobby" && room.phase !== "game_over") {
        throw new CharadasRoomError("Ya hay una partida en curso.", 409);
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
        throw new CharadasRoomError(
          "Se necesitan al menos 2 jugadores para empezar.",
          400
        );
      }
      if (room.config.gameMode === "teams") {
        const countA = room.players.filter((p) => p.team === "A").length;
        const countB = room.players.filter((p) => p.team === "B").length;
        if (countA === 0 || countB === 0) {
          throw new CharadasRoomError(
            "En modo Equipos debe haber al menos 1 jugador en el Equipo A y 1 en el Equipo B.",
            400
          );
        }
      }
      if (room.wordPool.length < 3) {
        throw new CharadasRoomError(
          "Carga una temática con al menos 3 palabras.",
          400
        );
      }

      for (const p of room.players) {
        p.score = 0;
      }
      room.teamScores = { A: 0, B: 0 };
      room.round = 1;
      room.turnOrder = buildTurnOrder(room);
      room.turnIndex = 0;
      room.currentWord = null;
      room.turnEndsAt = null;
      room.activeTurnLogs = [];
      room.activeTurnPoints = 0;
      room.activeTurnSkipsUsed = 0;
      room.lastTurnSummary = null;
      room.phase = "turn_ready";
      break;
    }

    case "begin_turn": {
      if (room.phase !== "turn_ready") {
        throw new CharadasRoomError("No hay un turno pendiente.", 409);
      }
      if (!isActorOrCreator) {
        throw new CharadasRoomError(
          "Solo el actor del turno o el anfitrión pueden iniciar el reloj.",
          403
        );
      }
      room.currentWord = pickNextWord(room);
      room.activeTurnLogs = [];
      room.activeTurnPoints = 0;
      room.activeTurnSkipsUsed = 0;
      room.turnEndsAt = Date.now() + room.config.turnSeconds * 1000;
      room.phase = "turn_active";
      break;
    }

    case "mark_guessed": {
      if (room.phase !== "turn_active" || !actor) {
        throw new CharadasRoomError("No hay un turno activo.", 409);
      }
      if (actor.id !== me.id) {
        throw new CharadasRoomError(
          "Solo el actor actual puede validar aciertos en voz alta.",
          403
        );
      }
      const guesser = action.guesserId
        ? room.players.find((p) => p.id === action.guesserId) ?? null
        : null;
      applyGuessedPoint(room, actor, guesser);
      break;
    }

    case "skip_word": {
      if (room.phase !== "turn_active" || !actor) {
        throw new CharadasRoomError("No hay un turno activo.", 409);
      }
      if (actor.id !== me.id) {
        throw new CharadasRoomError(
          "Solo el actor actual puede pasar palabra.",
          403
        );
      }
      if (!room.config.allowSkips) {
        throw new CharadasRoomError(
          "Pasar palabra está desactivado en esta sala.",
          403
        );
      }
      if (room.activeTurnSkipsUsed >= MAX_CHARADAS_SKIPS_PER_TURN) {
        throw new CharadasRoomError(
          `Máximo ${MAX_CHARADAS_SKIPS_PER_TURN} skips permitidos por turno.`,
          400
        );
      }
      room.activeTurnSkipsUsed += 1;
      if (room.currentWord) {
        room.activeTurnLogs.push({
          word: room.currentWord,
          status: "skipped",
          guessedByName: null,
        });
      }
      room.currentWord = pickNextWord(room);
      break;
    }

    case "submit_guess": {
      if (room.phase !== "turn_active" || !actor || !room.currentWord) {
        throw new CharadasRoomError("No hay un turno activo.", 409);
      }
      if (actor.id === me.id) {
        throw new CharadasRoomError("No puedes adivinar tu propia mímica.", 403);
      }
      if (room.config.gameMode === "teams" && me.team !== actor.team) {
        throw new CharadasRoomError(
          "Solo puede adivinar el equipo que está jugando este turno.",
          403
        );
      }
      const cleanGuess = action.guessText.trim();
      if (cleanGuess.length < 2) {
        throw new CharadasRoomError("Escribe una respuesta válida.", 400);
      }
      if (isGuessMatch(cleanGuess, room.currentWord.name)) {
        applyGuessedPoint(room, actor, me);
      } else {
        throw new CharadasRoomError("Casi… ¡sigue intentando!", 422);
      }
      break;
    }

    case "end_turn": {
      if (room.phase !== "turn_active") {
        // Already finalized by clock or another action
        break;
      }
      if (!isActorOrCreator) {
        throw new CharadasRoomError(
          "Solo el actor o anfitrión pueden cerrar el turno.",
          403
        );
      }
      finalizeTurn(room, false);
      break;
    }

    case "next_turn": {
      if (room.phase !== "turn_summary") {
        throw new CharadasRoomError("No hay un resumen de turno activo.", 409);
      }
      if (!isActorOrCreator && !me.isCreator) {
        throw new CharadasRoomError(
          "Solo el anfitrión o actor saliente pueden avanzar.",
          403
        );
      }

      if (room.turnIndex + 1 < room.turnOrder.length) {
        room.turnIndex += 1;
        room.phase = "turn_ready";
      } else if (room.round < room.config.totalRounds) {
        room.round += 1;
        room.turnOrder = buildTurnOrder(room);
        room.turnIndex = 0;
        room.phase = "turn_ready";
      } else {
        room.phase = "game_over";
        let winnerNames: string[] = [];
        let isDraw = false;
        if (room.config.gameMode === "teams") {
          if (room.teamScores.A > room.teamScores.B) {
            winnerNames = room.players
              .filter((p) => p.team === "A")
              .map((p) => p.name);
          } else if (room.teamScores.B > room.teamScores.A) {
            winnerNames = room.players
              .filter((p) => p.team === "B")
              .map((p) => p.name);
          } else {
            isDraw = true;
          }
        } else {
          const top = Math.max(...room.players.map((p) => p.score), 0);
          if (top > 0) {
            winnerNames = room.players
              .filter((p) => p.score === top)
              .map((p) => p.name);
          } else {
            isDraw = true;
          }
        }
        const sig = room.players.map((p) => `${p.id}:${p.score}`).join("|");
        recordPartyMatchResult(
          "charadas",
          room.code,
          `r${room.round}-${sig}`,
          winnerNames,
          isDraw
        );
      }
      break;
    }

    case "reset_to_lobby": {
      if (!me.isCreator) {
        throw new CharadasRoomError("Solo el anfitrión puede volver al lobby.", 403);
      }
      room.phase = "lobby";
      room.round = 0;
      room.turnOrder = [];
      room.turnIndex = 0;
      room.teamScores = { A: 0, B: 0 };
      room.currentWord = null;
      room.turnEndsAt = null;
      room.activeTurnLogs = [];
      room.activeTurnPoints = 0;
      room.activeTurnSkipsUsed = 0;
      room.lastTurnSummary = null;
      for (const p of room.players) {
        p.score = 0;
      }
      break;
    }

    case "kick_player": {
      if (!me.isCreator) {
        throw new CharadasRoomError(
          "Solo el anfitrión puede quitar jugadores.",
          403
        );
      }
      if (action.playerId === me.id) {
        throw new CharadasRoomError("No puedes expulsarte a ti mismo.", 400);
      }
      room.players = room.players.filter((p) => p.id !== action.playerId);
      room.turnOrder = room.turnOrder.filter((id) => id !== action.playerId);
      if (room.phase !== "lobby" && room.players.length < 2) {
        room.phase = "lobby";
        room.round = 0;
        room.currentWord = null;
        room.turnEndsAt = null;
      } else if (room.phase === "turn_active" && actor?.id === action.playerId) {
        finalizeTurn(room, false);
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
      room.turnOrder = room.turnOrder.filter((id) => id !== me.id);
      if (room.phase !== "lobby" && room.players.length < 2) {
        room.phase = "lobby";
        room.round = 0;
        room.currentWord = null;
        room.turnEndsAt = null;
      }
      notifyRoom(room);
      return { left: true };
    }
  }

  notifyRoom(room);
  return getCharadasPlayerView(room.code, playerToken);
}
