import crypto from "crypto";
import {
  collectCifraQuestions,
  getCifraCategoryLabel,
} from "./cifraDatasets";
import { recordPartyMatchResult } from "./partyScoreboard";
import {
  CifraActionPayload,
  CifraBetSlot,
  CifraConfig,
  CifraMyBet,
  CifraPhase,
  CifraPlayerPublic,
  CifraPlayerRoundResult,
  CifraPlayerView,
  CifraQuestion,
  CifraTimerSeconds,
  CifraWinRule,
} from "./cifraTypes";

interface ServerCifraPlayer {
  id: string;
  token: string;
  name: string;
  isCreator: boolean;
  score: number;
  closestWins: number;
  exactHits: number;
  lastNetDelta: number | null;
}

interface StoredBet {
  slotId: string;
  freeChips: number;
  bonusChips: number;
}

interface ServerCifraSlot {
  id: string;
  kind: "under" | "guess";
  value: number | null;
  authorIds: string[];
  authorNames: string[];
  odds: number;
}

interface ServerCifraRoom {
  code: string;
  phase: CifraPhase;
  round: number;
  matchSeq: number;
  config: CifraConfig;
  questionDeck: CifraQuestion[];
  questionCursor: number;
  currentQuestion: CifraQuestion | null;
  phaseStartedAt: number | null;
  phaseEndsAt: number | null;
  /** playerId -> numeric guess */
  guesses: Map<string, number>;
  /** Built when entering "betting" */
  slots: ServerCifraSlot[];
  /** playerId -> bets placed this round */
  bets: Map<string, StoredBet[]>;
  /** Players who confirmed/locked their bets */
  lockedBets: Set<string>;
  winningSlotId: string | null;
  roundResults: CifraPlayerRoundResult[];
  players: ServerCifraPlayer[];
  createdAt: number;
  updatedAt: number;
}

type RoomListener = (updatedAt: number) => void;

const globalStore = globalThis as typeof globalThis & {
  __jogoCifraRooms?: Map<string, ServerCifraRoom>;
  __jogoCifraListeners?: Map<string, Set<RoomListener>>;
};

const rooms: Map<string, ServerCifraRoom> =
  globalStore.__jogoCifraRooms ?? new Map<string, ServerCifraRoom>();
const listeners: Map<string, Set<RoomListener>> =
  globalStore.__jogoCifraListeners ?? new Map<string, Set<RoomListener>>();

globalStore.__jogoCifraRooms = rooms;
globalStore.__jogoCifraListeners = listeners;

const ROOM_TTL_MS = 2 * 60 * 60 * 1000;
const MAX_ROOMS = 250;
const MAX_PLAYERS = 10;
const FREE_CHIPS_PER_ROUND = 2;
const MAX_BONUS_CHIPS_PER_ROUND = 5;
const CLOSEST_GUESS_BONUS = 3;
const EXACT_GUESS_BONUS = 2;
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export class CifraRoomError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export function normalizeCifraCode(rawCode: string): string {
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
  throw new CifraRoomError("No se pudo generar un código de sala.", 503);
}

function generateToken(): string {
  return crypto.randomBytes(18).toString("hex");
}

function shuffle<T>(items: T[]): T[] {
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

function getRoomOrThrow(rawCode: string): ServerCifraRoom {
  cleanupExpiredRooms();
  const code = normalizeCifraCode(rawCode);
  const room = rooms.get(code);
  if (!room) {
    throw new CifraRoomError(
      "La sala no existe o expiró por inactividad.",
      404
    );
  }
  return room;
}

function notifyRoom(room: ServerCifraRoom) {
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

export function subscribeToCifraRoom(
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

function sanitizeConfig(
  current: CifraConfig,
  patch?: Partial<CifraConfig>
): CifraConfig {
  if (!patch) return current;
  const totalRounds: 5 | 7 | 9 =
    patch.totalRounds === 5 || patch.totalRounds === 7 || patch.totalRounds === 9
      ? patch.totalRounds
      : current.totalRounds;
  const validTimers: CifraTimerSeconds[] = [0, 20, 30, 45];
  const timerSeconds: CifraTimerSeconds =
    patch.timerSeconds !== undefined && validTimers.includes(patch.timerSeconds)
      ? patch.timerSeconds
      : current.timerSeconds;
  const winRule: CifraWinRule =
    patch.winRule === "closest" || patch.winRule === "not_over"
      ? patch.winRule
      : current.winRule;
  const categoryIds = Array.isArray(patch.categoryIds)
    ? patch.categoryIds.filter((id) => typeof id === "string")
    : current.categoryIds;

  return { totalRounds, timerSeconds, winRule, categoryIds };
}

function nextQuestionForRoom(room: ServerCifraRoom): CifraQuestion {
  if (
    room.questionDeck.length === 0 ||
    room.questionCursor >= room.questionDeck.length
  ) {
    room.questionDeck = shuffle(collectCifraQuestions(room.config.categoryIds));
    room.questionCursor = 0;
  }
  const q = room.questionDeck[room.questionCursor];
  room.questionCursor += 1;
  return q;
}

function computeOddsForGuessSlots(count: number): number[] {
  if (count <= 0) return [];
  if (count === 1) return [2];
  const centerLow = Math.floor((count - 1) / 2);
  const centerHigh = Math.ceil((count - 1) / 2);
  const odds: number[] = [];
  for (let i = 0; i < count; i++) {
    const dist =
      i < centerLow ? centerLow - i : i > centerHigh ? i - centerHigh : 0;
    odds.push(Math.min(5, 2 + dist));
  }
  return odds;
}

function buildSlotsFromGuesses(room: ServerCifraRoom): ServerCifraSlot[] {
  const grouped = new Map<
    number,
    { authorIds: string[]; authorNames: string[] }
  >();

  for (const player of room.players) {
    const val = room.guesses.get(player.id);
    if (val === undefined || !Number.isFinite(val)) continue;
    const normalized = Math.round(val * 1000) / 1000;
    const existing = grouped.get(normalized);
    if (existing) {
      existing.authorIds.push(player.id);
      existing.authorNames.push(player.name);
    } else {
      grouped.set(normalized, {
        authorIds: [player.id],
        authorNames: [player.name],
      });
    }
  }

  const sortedValues = [...grouped.keys()].sort((a, b) => a - b);
  const guessOdds = computeOddsForGuessSlots(sortedValues.length);

  const slots: ServerCifraSlot[] = [];

  if (room.config.winRule === "not_over" || sortedValues.length === 0) {
    slots.push({
      id: "under",
      kind: "under",
      value: null,
      authorIds: [],
      authorNames: [],
      odds: 6,
    });
  }

  sortedValues.forEach((value, idx) => {
    const group = grouped.get(value)!;
    slots.push({
      id: `guess-${idx}`,
      kind: "guess",
      value,
      authorIds: group.authorIds,
      authorNames: group.authorNames,
      odds: guessOdds[idx] ?? 2,
    });
  });

  return slots;
}

function startGuessingRound(room: ServerCifraRoom, roundNum: number) {
  const now = Date.now();
  room.round = roundNum;
  room.phase = "guessing";
  room.currentQuestion = nextQuestionForRoom(room);
  room.guesses = new Map();
  room.slots = [];
  room.bets = new Map();
  room.lockedBets = new Set();
  room.winningSlotId = null;
  room.roundResults = [];
  room.phaseStartedAt = now;
  room.phaseEndsAt =
    room.config.timerSeconds > 0 ? now + room.config.timerSeconds * 1000 : null;
}

function enterBettingPhase(room: ServerCifraRoom) {
  const now = Date.now();
  room.slots = buildSlotsFromGuesses(room);
  room.bets = new Map();
  room.lockedBets = new Set();
  room.phase = "betting";
  room.phaseStartedAt = now;
  room.phaseEndsAt =
    room.config.timerSeconds > 0
      ? now + Math.max(25, room.config.timerSeconds) * 1000
      : null;
}

function enterRevealPhase(room: ServerCifraRoom) {
  if (!room.currentQuestion) return;
  const answer = room.currentQuestion.answer;

  let winningSlot: ServerCifraSlot = room.slots[0] ?? {
    id: "under",
    kind: "under",
    value: null,
    authorIds: [],
    authorNames: [],
    odds: 6,
  };

  if (room.config.winRule === "closest") {
    let bestDist = Infinity;
    for (const slot of room.slots) {
      if (slot.kind !== "guess" || slot.value === null) continue;
      const dist = Math.abs(slot.value - answer);
      // Tie-breaker favors the lower value (not going over)
      if (dist < bestDist) {
        bestDist = dist;
        winningSlot = slot;
      }
    }
  } else {
    // Classic Wits & Wagers: highest guess <= answer, else "under"
    for (const slot of room.slots) {
      if (slot.kind === "guess" && slot.value !== null && slot.value <= answer) {
        winningSlot = slot;
      }
    }
  }

  room.winningSlotId = winningSlot.id;
  room.phase = "reveal";
  room.phaseStartedAt = Date.now();
  room.phaseEndsAt = null;

  const isGuessWinner = winningSlot.kind === "guess";
  const winningAuthorIds = new Set(
    isGuessWinner ? winningSlot.authorIds : []
  );

  const results: CifraPlayerRoundResult[] = [];

  for (const player of room.players) {
    const guess = room.guesses.get(player.id) ?? null;
    const wasClosest = winningAuthorIds.has(player.id);
    const wasExact =
      wasClosest &&
      winningSlot.value !== null &&
      Math.abs(winningSlot.value - answer) < 0.0001;

    const closestBonus = wasClosest ? CLOSEST_GUESS_BONUS : 0;
    const exactBonus = wasExact ? EXACT_GUESS_BONUS : 0;

    if (wasClosest) player.closestWins += 1;
    if (wasExact) player.exactHits += 1;

    const playerBets = room.bets.get(player.id) ?? [];
    let freeBetWin = 0;
    let bonusBetDelta = 0;

    for (const bet of playerBets) {
      const slot = room.slots.find((s) => s.id === bet.slotId);
      if (!slot) continue;
      if (slot.id === winningSlot.id) {
        freeBetWin += bet.freeChips * slot.odds;
        bonusBetDelta += bet.bonusChips * slot.odds;
      } else {
        bonusBetDelta -= bet.bonusChips;
      }
    }

    const netDelta = closestBonus + exactBonus + freeBetWin + bonusBetDelta;
    player.score = Math.max(0, player.score + netDelta);
    player.lastNetDelta = netDelta;

    results.push({
      playerId: player.id,
      playerName: player.name,
      guess,
      wasClosest,
      wasExact,
      closestBonus,
      exactBonus,
      freeBetWin,
      bonusBetDelta,
      netDelta,
      newScore: player.score,
    });
  }

  room.roundResults = results.sort((a, b) => b.netDelta - a.netDelta);
}

function finishMatch(room: ServerCifraRoom) {
  room.phase = "finished";
  room.phaseEndsAt = null;

  const sorted = [...room.players].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.closestWins !== a.closestWins) return b.closestWins - a.closestWins;
    return b.exactHits - a.exactHits;
  });

  const topScore = sorted[0]?.score ?? 0;
  const winners = sorted
    .filter((p) => p.score === topScore)
    .map((p) => p.name);

  recordPartyMatchResult(
    "cifra",
    room.code,
    `m${room.matchSeq}-r${room.round}`,
    winners,
    winners.length > 1
  );
}

function syncRoomClock(room: ServerCifraRoom): boolean {
  if (
    room.phaseEndsAt === null ||
    Date.now() < room.phaseEndsAt ||
    (room.phase !== "guessing" && room.phase !== "betting")
  ) {
    return false;
  }

  if (room.phase === "guessing") {
    enterBettingPhase(room);
    return true;
  }

  if (room.phase === "betting") {
    enterRevealPhase(room);
    return true;
  }

  return false;
}

function buildView(
  room: ServerCifraRoom,
  me: ServerCifraPlayer
): CifraPlayerView {
  const revealAnswer = room.phase === "reveal" || room.phase === "finished";

  const slotPublic: CifraBetSlot[] = room.slots.map((slot) => {
    const bettors: CifraBetSlot["bettors"] = [];
    let totalChips = 0;

    for (const player of room.players) {
      const playerBets = room.bets.get(player.id) ?? [];
      const match = playerBets.find((b) => b.slotId === slot.id);
      if (match && (match.freeChips > 0 || match.bonusChips > 0)) {
        totalChips += match.freeChips + match.bonusChips;
        // Show everyone's bets once locked or during reveal
        if (room.phase === "reveal" || room.lockedBets.has(player.id)) {
          bettors.push({
            playerId: player.id,
            playerName: player.name,
            freeChips: match.freeChips,
            bonusChips: match.bonusChips,
          });
        }
      }
    }

    return {
      id: slot.id,
      kind: slot.kind,
      value: slot.value,
      authorIds: slot.authorIds,
      authorNames: slot.authorNames,
      odds: slot.odds,
      totalChips,
      bettors,
      isWinner: room.winningSlotId === slot.id,
    };
  });

  const playersPublic: CifraPlayerPublic[] = room.players.map((p) => ({
    id: p.id,
    name: p.name,
    isCreator: p.isCreator,
    score: p.score,
    hasSubmittedGuess: room.guesses.has(p.id),
    hasLockedBets: room.lockedBets.has(p.id),
    closestWins: p.closestWins,
    exactHits: p.exactHits,
    lastNetDelta: p.lastNetDelta,
  }));

  const myBets: CifraMyBet[] = (room.bets.get(me.id) ?? []).map((b) => ({
    slotId: b.slotId,
    freeChips: b.freeChips,
    bonusChips: b.bonusChips,
  }));

  return {
    code: room.code,
    phase: room.phase,
    round: room.round,
    config: room.config,
    question: room.currentQuestion
      ? {
          id: room.currentQuestion.id,
          categoryId: room.currentQuestion.categoryId,
          categoryLabel: getCifraCategoryLabel(room.currentQuestion.categoryId),
          question: room.currentQuestion.question,
          unit: room.currentQuestion.unit,
          decimals: room.currentQuestion.decimals ?? 0,
          answer: revealAnswer ? room.currentQuestion.answer : null,
          fact: revealAnswer ? room.currentQuestion.fact : null,
        }
      : null,
    phaseStartedAt: room.phaseStartedAt,
    phaseEndsAt: room.phaseEndsAt,
    slots: slotPublic,
    winningSlotId: room.winningSlotId,
    roundResults: room.phase === "reveal" || room.phase === "finished" ? room.roundResults : [],
    guessedCount: room.players.filter((p) => room.guesses.has(p.id)).length,
    lockedBetsCount: room.players.filter((p) => room.lockedBets.has(p.id))
      .length,
    me: {
      id: me.id,
      name: me.name,
      isCreator: me.isCreator,
      score: me.score,
      myGuess: room.guesses.get(me.id) ?? null,
      hasSubmittedGuess: room.guesses.has(me.id),
      myBets,
      hasLockedBets: room.lockedBets.has(me.id),
      maxBonusChips: Math.min(MAX_BONUS_CHIPS_PER_ROUND, Math.max(0, me.score)),
    },
    players: playersPublic,
    updatedAt: room.updatedAt,
  };
}

function getAuthenticatedPlayer(
  room: ServerCifraRoom,
  token: string
): ServerCifraPlayer {
  const player = room.players.find((p) => p.token === token);
  if (!player) {
    throw new CifraRoomError(
      "Tu sesión en esta sala no es válida o fue cerrada.",
      401
    );
  }
  return player;
}

export function createCifraRoom(rawName: string): {
  code: string;
  playerId: string;
  playerToken: string;
} {
  cleanupExpiredRooms();
  const name = rawName.trim().slice(0, 20) || "Anfitrión";
  const code = generateCode();
  const playerId = crypto.randomUUID();
  const playerToken = generateToken();
  const now = Date.now();

  const room: ServerCifraRoom = {
    code,
    phase: "lobby",
    round: 0,
    matchSeq: 1,
    config: {
      totalRounds: 7,
      timerSeconds: 30,
      winRule: "not_over",
      categoryIds: [],
    },
    questionDeck: [],
    questionCursor: 0,
    currentQuestion: null,
    phaseStartedAt: null,
    phaseEndsAt: null,
    guesses: new Map(),
    slots: [],
    bets: new Map(),
    lockedBets: new Set(),
    winningSlotId: null,
    roundResults: [],
    players: [
      {
        id: playerId,
        token: playerToken,
        name,
        isCreator: true,
        score: 0,
        closestWins: 0,
        exactHits: 0,
        lastNetDelta: null,
      },
    ],
    createdAt: now,
    updatedAt: now,
  };

  rooms.set(code, room);
  return { code, playerId, playerToken };
}

export function joinCifraRoom(
  rawCode: string,
  rawName: string,
  existingToken?: string
): { code: string; playerId: string; playerToken: string } {
  const room = getRoomOrThrow(rawCode);

  if (existingToken) {
    const existing = room.players.find((p) => p.token === existingToken);
    if (existing) {
      return {
        code: room.code,
        playerId: existing.id,
        playerToken: existing.token,
      };
    }
  }

  if (room.players.length >= MAX_PLAYERS) {
    throw new CifraRoomError(
      `La sala está llena (máximo ${MAX_PLAYERS} jugadores).`,
      400
    );
  }

  const cleanName = rawName.trim().slice(0, 20);
  if (!cleanName) {
    throw new CifraRoomError("Escribe tu nombre para entrar.", 400);
  }

  const nameLower = cleanName.toLowerCase();
  if (room.players.some((p) => p.name.toLowerCase() === nameLower)) {
    throw new CifraRoomError("Ya hay un jugador con ese nombre en la sala.", 400);
  }

  const playerId = crypto.randomUUID();
  const playerToken = generateToken();
  room.players.push({
    id: playerId,
    token: playerToken,
    name: cleanName,
    isCreator: false,
    score: 0,
    closestWins: 0,
    exactHits: 0,
    lastNetDelta: null,
  });

  notifyRoom(room);
  return { code: room.code, playerId, playerToken };
}

export function getCifraPlayerView(
  rawCode: string,
  token: string
): CifraPlayerView {
  const room = getRoomOrThrow(rawCode);
  if (syncRoomClock(room)) {
    notifyRoom(room);
  }
  const me = getAuthenticatedPlayer(room, token);
  return buildView(room, me);
}

export function handleCifraAction(
  rawCode: string,
  token: string,
  action: CifraActionPayload
): CifraPlayerView {
  const room = getRoomOrThrow(rawCode);
  if (syncRoomClock(room)) {
    notifyRoom(room);
  }
  const me = getAuthenticatedPlayer(room, token);

  switch (action.type) {
    case "check_timer": {
      return buildView(room, me);
    }

    case "update_config": {
      if (!me.isCreator) {
        throw new CifraRoomError("Solo el anfitrión puede cambiar la configuración.", 403);
      }
      if (room.phase !== "lobby") {
        throw new CifraRoomError("Solo se puede configurar en la sala de espera.", 400);
      }
      room.config = sanitizeConfig(room.config, action.config);
      notifyRoom(room);
      return buildView(room, me);
    }

    case "start_match": {
      if (!me.isCreator) {
        throw new CifraRoomError("Solo el anfitrión puede iniciar la partida.", 403);
      }
      if (room.players.length < 2) {
        throw new CifraRoomError("Se necesitan al menos 2 jugadores para empezar.", 400);
      }
      room.config = sanitizeConfig(room.config, action.config);
      room.questionDeck = shuffle(collectCifraQuestions(room.config.categoryIds));
      room.questionCursor = 0;
      room.matchSeq += 1;
      for (const p of room.players) {
        p.score = 0;
        p.closestWins = 0;
        p.exactHits = 0;
        p.lastNetDelta = null;
      }
      startGuessingRound(room, 1);
      notifyRoom(room);
      return buildView(room, me);
    }

    case "submit_guess": {
      if (room.phase !== "guessing") {
        throw new CifraRoomError("Ahora no es momento de escribir estimaciones.", 400);
      }
      if (typeof action.value !== "number" || !Number.isFinite(action.value)) {
        throw new CifraRoomError("Ingresa una cifra numérica válida.", 400);
      }
      const rounded = Math.round(action.value * 1000) / 1000;
      room.guesses.set(me.id, rounded);

      // Auto-advance if everyone submitted
      const allGuessed = room.players.every((p) => room.guesses.has(p.id));
      if (allGuessed && room.players.length > 0) {
        enterBettingPhase(room);
      }
      notifyRoom(room);
      return buildView(room, me);
    }

    case "advance_to_betting": {
      if (!me.isCreator) {
        throw new CifraRoomError("Solo el anfitrión puede avanzar la fase.", 403);
      }
      if (room.phase !== "guessing") {
        return buildView(room, me);
      }
      enterBettingPhase(room);
      notifyRoom(room);
      return buildView(room, me);
    }

    case "submit_bets": {
      if (room.phase !== "betting") {
        throw new CifraRoomError("Ahora no es momento de apostar.", 400);
      }
      const validSlotIds = new Set(room.slots.map((s) => s.id));
      const maxBonus = Math.min(MAX_BONUS_CHIPS_PER_ROUND, Math.max(0, me.score));

      let totalFree = 0;
      let totalBonus = 0;
      const merged = new Map<string, StoredBet>();

      for (const raw of action.bets ?? []) {
        if (!validSlotIds.has(raw.slotId)) continue;
        const free = Math.max(0, Math.floor(Number(raw.freeChips) || 0));
        const bonus = Math.max(0, Math.floor(Number(raw.bonusChips) || 0));
        if (free === 0 && bonus === 0) continue;
        const prev = merged.get(raw.slotId) ?? {
          slotId: raw.slotId,
          freeChips: 0,
          bonusChips: 0,
        };
        prev.freeChips += free;
        prev.bonusChips += bonus;
        merged.set(raw.slotId, prev);
      }

      for (const bet of merged.values()) {
        totalFree += bet.freeChips;
        totalBonus += bet.bonusChips;
      }

      if (totalFree > FREE_CHIPS_PER_ROUND) {
        throw new CifraRoomError(
          `Solo tienes ${FREE_CHIPS_PER_ROUND} fichas gratis por ronda.`,
          400
        );
      }
      if (totalBonus > maxBonus) {
        throw new CifraRoomError(
          `Solo puedes arriesgar hasta ${maxBonus} ficha(s) extra de tu puntuación.`,
          400
        );
      }

      room.bets.set(me.id, [...merged.values()]);
      room.lockedBets.add(me.id);

      const allLocked = room.players.every((p) => room.lockedBets.has(p.id));
      if (allLocked && room.players.length > 0) {
        enterRevealPhase(room);
      }
      notifyRoom(room);
      return buildView(room, me);
    }

    case "advance_to_reveal": {
      if (!me.isCreator) {
        throw new CifraRoomError("Solo el anfitrión puede revelar la respuesta.", 403);
      }
      if (room.phase !== "betting") {
        return buildView(room, me);
      }
      enterRevealPhase(room);
      notifyRoom(room);
      return buildView(room, me);
    }

    case "next_round": {
      if (!me.isCreator) {
        throw new CifraRoomError("Solo el anfitrión puede avanzar de ronda.", 403);
      }
      if (room.phase !== "reveal") {
        return buildView(room, me);
      }
      if (room.round >= room.config.totalRounds) {
        finishMatch(room);
      } else {
        startGuessingRound(room, room.round + 1);
      }
      notifyRoom(room);
      return buildView(room, me);
    }

    case "reset_to_lobby": {
      if (!me.isCreator) {
        throw new CifraRoomError("Solo el anfitrión puede reiniciar la sala.", 403);
      }
      room.phase = "lobby";
      room.round = 0;
      room.currentQuestion = null;
      room.phaseStartedAt = null;
      room.phaseEndsAt = null;
      room.guesses = new Map();
      room.slots = [];
      room.bets = new Map();
      room.lockedBets = new Set();
      room.winningSlotId = null;
      room.roundResults = [];
      for (const p of room.players) {
        p.score = 0;
        p.closestWins = 0;
        p.exactHits = 0;
        p.lastNetDelta = null;
      }
      notifyRoom(room);
      return buildView(room, me);
    }

    case "kick_player": {
      if (!me.isCreator) {
        throw new CifraRoomError("Solo el anfitrión puede expulsar jugadores.", 403);
      }
      if (action.playerId === me.id) {
        throw new CifraRoomError("No puedes expulsarte a ti mismo.", 400);
      }
      room.players = room.players.filter((p) => p.id !== action.playerId);
      room.guesses.delete(action.playerId);
      room.bets.delete(action.playerId);
      room.lockedBets.delete(action.playerId);
      notifyRoom(room);
      return buildView(room, me);
    }

    case "leave": {
      room.players = room.players.filter((p) => p.id !== me.id);
      room.guesses.delete(me.id);
      room.bets.delete(me.id);
      room.lockedBets.delete(me.id);
      if (me.isCreator && room.players.length > 0) {
        room.players[0].isCreator = true;
      }
      notifyRoom(room);
      return buildView(room, me);
    }

    default:
      throw new CifraRoomError("Acción no soportada.", 400);
  }
}
