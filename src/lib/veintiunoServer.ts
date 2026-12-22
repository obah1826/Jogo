import crypto from "crypto";
import {
  AceChoicesMap,
  applyPlayerAceChoice,
  BlackjackCard,
  clampPlayerBet,
  createShuffledShoe,
  deriveHandStatusAfterHit,
  deriveInitialHandStatus,
  drawFromShoe,
  evaluateHand,
  HandStatus,
  InitialCreditsOption,
  MaxRoundsOption,
  MinBetOption,
  normalizeAceChoices,
  RoundOutcomeKind,
  settleRoundAgainstDealer,
  settleRoundPotMode,
  SHOE_DECK_COUNT,
  shouldDealerHit,
  shouldReshuffleShoe,
} from "./blackjackEngine";
import { recordPartyMatchResult } from "./partyScoreboard";
import {
  VeintiunoActionPayload,
  VeintiunoDealerView,
  VeintiunoHandPublic,
  VeintiunoLastRoundSummary,
  VeintiunoPlayerPublic,
  VeintiunoPlayerView,
  VeintiunoPotVoteOption,
  VeintiunoPotVotingView,
  VeintiunoRoomConfig,
  VeintiunoRoomPhase,
} from "./veintiunoTypes";

interface ServerHandState {
  bet: number;
  doubled: boolean;
  cards: BlackjackCard[];
  aceChoices: AceChoicesMap;
  status: HandStatus;
  outcome: RoundOutcomeKind | null;
  netDelta: number | null;
  newlyEliminated: boolean;
}

interface ServerVeintiunoPlayer {
  id: string;
  token: string;
  name: string;
  isCreator: boolean;
  credits: number;
  lastBet: number;
  eliminated: boolean;
  eliminatedAtRound: number | null;
  betDraft: number;
  betConfirmed: boolean;
  currentStreak: number;
  bestStreak: number;
  blackjacksCount: number;
  biggestWin: number;
  handsWon: number;
  hand: ServerHandState | null;
  lastRoundResult: VeintiunoLastRoundSummary | null;
}

interface ServerVeintiunoRoom {
  code: string;
  phase: VeintiunoRoomPhase;
  roundNumber: number;
  config: VeintiunoRoomConfig;
  potStake: number;
  shoe: BlackjackCard[];
  shoeGen: number;
  reshuffledThisRound: boolean;
  dealerCards: BlackjackCard[];
  dealerRevealed: boolean;
  activeTurnPlayerId: string | null;
  players: ServerVeintiunoPlayer[];
  createdAt: number;
  updatedAt: number;
}

type RoomListener = (updatedAt: number) => void;

const globalStore = globalThis as typeof globalThis & {
  __jogoVeintiunoRooms?: Map<string, ServerVeintiunoRoom>;
  __jogoVeintiunoListeners?: Map<string, Set<RoomListener>>;
};

const rooms: Map<string, ServerVeintiunoRoom> =
  globalStore.__jogoVeintiunoRooms ?? new Map<string, ServerVeintiunoRoom>();
const listeners: Map<string, Set<RoomListener>> =
  globalStore.__jogoVeintiunoListeners ??
  new Map<string, Set<RoomListener>>();

globalStore.__jogoVeintiunoRooms = rooms;
globalStore.__jogoVeintiunoListeners = listeners;

const ROOM_TTL_MS = 2 * 60 * 60 * 1000;
const MAX_ROOMS = 250;
const MAX_PLAYERS = 8;
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

const VALID_INITIAL_CREDITS = new Set<InitialCreditsOption>([500, 1000, 2500]);
const VALID_MIN_BETS = new Set<MinBetOption>([50, 100, 250]);
const VALID_MAX_ROUNDS = new Set<MaxRoundsOption>([5, 10, 15]);

export class VeintiunoRoomError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export function normalizeVeintiunoCode(rawCode: string): string {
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
  throw new VeintiunoRoomError("No se pudo generar un código de sala.", 503);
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

function getRoomOrThrow(rawCode: string): ServerVeintiunoRoom {
  cleanupExpiredRooms();
  const code = normalizeVeintiunoCode(rawCode);
  const room = rooms.get(code);
  if (!room) {
    throw new VeintiunoRoomError(
      "La sala no existe o expiró por inactividad.",
      404
    );
  }
  return room;
}

function getPlayerByToken(
  room: ServerVeintiunoRoom,
  token: string
): ServerVeintiunoPlayer {
  const clean = (token || "").trim();
  const found = room.players.find((p) => p.token === clean);
  if (!found) {
    throw new VeintiunoRoomError("Sesión de jugador inválida en esta sala.", 401);
  }
  return found;
}

function notifyRoom(room: ServerVeintiunoRoom) {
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

export function subscribeToVeintiunoRoom(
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

function isMatchOverForRoom(room: ServerVeintiunoRoom): boolean {
  const survivors = room.players.filter((p) => !p.eliminated && p.credits > 0);
  if (room.players.length === 1) {
    if (survivors.length === 0) return true;
    if (
      room.config.victoryMode === "rounds" &&
      room.roundNumber >= room.config.maxRounds
    ) {
      return true;
    }
    return false;
  }
  if (survivors.length <= 1) return true;
  if (
    room.config.victoryMode === "rounds" &&
    room.roundNumber >= room.config.maxRounds
  ) {
    return true;
  }
  return false;
}

function rankRoomPlayers(players: ServerVeintiunoPlayer[]): ServerVeintiunoPlayer[] {
  return [...players].sort((a, b) => {
    if (b.credits !== a.credits) return b.credits - a.credits;
    const elimA = a.eliminatedAtRound ?? Number.MAX_SAFE_INTEGER;
    const elimB = b.eliminatedAtRound ?? Number.MAX_SAFE_INTEGER;
    if (elimB !== elimA) return elimB - elimA;
    if (b.biggestWin !== a.biggestWin) return b.biggestWin - a.biggestWin;
    if (b.blackjacksCount !== a.blackjacksCount) {
      return b.blackjacksCount - a.blackjacksCount;
    }
    return b.bestStreak - a.bestStreak;
  });
}

const POT_VOTE_TIERS = [50, 100, 250, 500, 1000, 2500] as const;

function getPotStakeBounds(room: ServerVeintiunoRoom): {
  active: ServerVeintiunoPlayer[];
  minStake: number;
  maxStake: number;
  limitingPlayerNames: string[];
} {
  const active = room.players.filter((p) => !p.eliminated && p.credits > 0);
  if (active.length === 0) {
    return {
      active: [],
      minStake: room.config.minBet,
      maxStake: room.config.minBet,
      limitingPlayerNames: [],
    };
  }
  const maxStake = Math.min(...active.map((p) => p.credits));
  const minStake = Math.min(room.config.minBet, maxStake);
  const limitingPlayerNames = active
    .filter((p) => p.credits === maxStake)
    .map((p) => p.name);
  return { active, minStake, maxStake, limitingPlayerNames };
}

function computeWinningPotStake(room: ServerVeintiunoRoom): number {
  const { active, minStake, maxStake } = getPotStakeBounds(room);
  if (active.length === 0) return minStake;

  const confirmed = active.filter((p) => p.betConfirmed);
  if (confirmed.length === 0) return minStake;

  const voteCounts = new Map<number, number>();
  for (const p of confirmed) {
    const clampedVote = Math.max(
      minStake,
      Math.min(maxStake, Math.floor(p.betDraft))
    );
    voteCounts.set(clampedVote, (voteCounts.get(clampedVote) ?? 0) + 1);
  }

  let bestCount = 0;
  let winningAmount = maxStake;
  for (const [amount, count] of voteCounts.entries()) {
    // Majority wins; on tie, lower amount wins to protect cautious/lower-balance players
    if (count > bestCount || (count === bestCount && amount < winningAmount)) {
      bestCount = count;
      winningAmount = amount;
    }
  }
  return winningAmount;
}

function buildPotVotingView(
  room: ServerVeintiunoRoom
): VeintiunoPotVotingView | null {
  if (room.config.gameMode !== "pot") return null;
  const { active, minStake, maxStake, limitingPlayerNames } =
    getPotStakeBounds(room);

  const unlockedAmounts: number[] = POT_VOTE_TIERS.filter(
    (t) => t >= minStake && t <= maxStake
  );
  if (!unlockedAmounts.includes(minStake)) {
    unlockedAmounts.unshift(minStake);
  }
  if (!unlockedAmounts.includes(maxStake)) {
    unlockedAmounts.push(maxStake);
  }
  unlockedAmounts.sort((a, b) => a - b);

  const lockedTiers = POT_VOTE_TIERS.filter((t) => t > maxStake).slice(0, 2);
  const limiterLabel =
    limitingPlayerNames.length > 0
      ? `${limitingPlayerNames.join(", ")} (${maxStake.toLocaleString("es-CO")} cr.)`
      : `${maxStake.toLocaleString("es-CO")} cr.`;

  const options: VeintiunoPotVoteOption[] = [
    ...unlockedAmounts.map((amount) => {
      const voters = active.filter(
        (p) =>
          p.betConfirmed &&
          Math.max(minStake, Math.min(maxStake, Math.floor(p.betDraft))) ===
            amount
      );
      const isCapAllIn = amount === maxStake;
      return {
        amount,
        label:
          isCapAllIn && unlockedAmounts.length > 1
            ? `${amount.toLocaleString("es-CO")} cr. · Tope parejo`
            : `${amount.toLocaleString("es-CO")} cr.`,
        isCapAllIn,
        locked: false,
        lockedReason: null,
        votes: voters.length,
        voterNames: voters.map((v) => v.name),
      };
    }),
    ...lockedTiers.map((amount) => ({
      amount,
      label: `${amount.toLocaleString("es-CO")} cr.`,
      isCapAllIn: false,
      locked: true,
      lockedReason: `Supera el saldo de ${limiterLabel}`,
      votes: 0,
      voterNames: [],
    })),
  ];

  return {
    minStake,
    maxStake,
    limitingPlayerNames,
    options,
    leadingStake: computeWinningPotStake(room),
  };
}

function prepareRoundBetting(room: ServerVeintiunoRoom) {
  room.phase = "betting";
  const { minStake, maxStake } = getPotStakeBounds(room);
  room.potStake = minStake;
  room.dealerCards = [];
  room.dealerRevealed = false;
  room.activeTurnPlayerId = null;
  room.reshuffledThisRound = false;

  for (const p of room.players) {
    p.hand = null;
    if (p.eliminated || p.credits <= 0) {
      p.eliminated = true;
      p.betDraft = 0;
      p.betConfirmed = true;
    } else if (room.config.gameMode === "pot") {
      const prevVote =
        p.lastBet >= minStake && p.lastBet <= maxStake ? p.lastBet : minStake;
      p.betDraft = prevVote;
      p.betConfirmed = false;
    } else {
      const desired = p.lastBet > 0 ? p.lastBet : room.config.minBet;
      p.betDraft = clampPlayerBet(desired, p.credits, room.config.minBet);
      p.betConfirmed = false;
    }
  }
}

function resolveBettingAndDeal(room: ServerVeintiunoRoom) {
  if (room.config.gameMode === "pot") {
    const winningStake = computeWinningPotStake(room);
    room.potStake = winningStake;
    for (const p of room.players) {
      if (!p.eliminated && p.credits > 0) {
        p.betDraft = winningStake;
      }
    }
  }
  dealRoundCards(room);
}

function drawRoomCard(room: ServerVeintiunoRoom): BlackjackCard {
  const drawn = drawFromShoe(room.shoe, room.shoeGen);
  if (drawn.emergencyReshuffled) {
    room.shoeGen += 1;
    room.reshuffledThisRound = true;
  }
  room.shoe = drawn.remainingShoe;
  return drawn.card;
}

function runDealerAndSettle(room: ServerVeintiunoRoom) {
  room.activeTurnPlayerId = null;

  const participants = room.players.filter((p) => p.hand !== null);

  if (room.config.gameMode === "dealer") {
    room.dealerRevealed = true;
    const allBusted = participants.every((p) => p.hand?.status === "bust");
    const allNaturalOrBust =
      participants.every(
        (p) => p.hand?.status === "blackjack" || p.hand?.status === "bust"
      ) && participants.some((p) => p.hand?.status === "blackjack");

    if (!allBusted && !allNaturalOrBust) {
      while (shouldDealerHit(room.dealerCards)) {
        room.dealerCards.push(drawRoomCard(room));
      }
    }
  }

  const inputs = participants.map((p) => ({
    playerId: p.id,
    remainingCreditsAfterBet: p.credits,
    currentBet: p.hand!.bet,
    cards: p.hand!.cards,
    aceChoices: p.hand!.aceChoices,
  }));

  const settlements =
    room.config.gameMode === "dealer"
      ? settleRoundAgainstDealer(inputs, room.dealerCards)
      : settleRoundPotMode(inputs);

  const byId = new Map(settlements.map((s) => [s.playerId, s]));

  for (const p of room.players) {
    const s = byId.get(p.id);
    if (!s || !p.hand) continue;

    p.hand.outcome = s.outcome;
    p.hand.netDelta = s.netDelta;
    p.hand.newlyEliminated = s.newlyEliminated;
    const pEval = evaluateHand(p.hand.cards, p.hand.aceChoices);
    p.lastRoundResult = {
      roundNumber: room.roundNumber,
      outcome: s.outcome,
      netDelta: s.netDelta,
      scoreLabel: pEval.displayLabel,
    };

    const won = s.netDelta > 0;
    const lost = s.netDelta < 0;
    const nextStreak = won ? p.currentStreak + 1 : lost ? 0 : p.currentStreak;

    p.credits = s.newCredits;
    if (s.newlyEliminated) {
      p.eliminated = true;
      if (p.eliminatedAtRound === null) {
        p.eliminatedAtRound = room.roundNumber;
      }
      p.currentStreak = 0;
    } else {
      p.currentStreak = nextStreak;
    }
    p.bestStreak = Math.max(p.bestStreak, nextStreak);
    if (won) {
      p.biggestWin = Math.max(p.biggestWin, s.netDelta);
      p.handsWon += 1;
    }
  }

  room.phase = "settlement";

  // If this round decided the match, record winner in Party Scoreboard automatically!
  if (isMatchOverForRoom(room) && room.players.length >= 2) {
    const ranked = rankRoomPlayers(room.players);
    const topCredits = ranked[0]?.credits ?? 0;
    const topElim = ranked[0]?.eliminatedAtRound ?? Number.MAX_SAFE_INTEGER;
    const winners = ranked
      .filter(
        (p) =>
          p.credits === topCredits &&
          (topCredits > 0 || p.eliminatedAtRound === topElim)
      )
      .map((p) => p.name);
    if (winners.length > 0) {
      recordPartyMatchResult(
        "veintiuno",
        room.code,
        `bj-${room.code}-r${room.roundNumber}-${room.createdAt}`,
        winners
      );
    }
  }
}

function advanceTurnOrSettle(room: ServerVeintiunoRoom, fromPlayerId?: string) {
  const ordered = room.players.filter((p) => p.hand !== null);
  const startIdx = fromPlayerId
    ? ordered.findIndex((p) => p.id === fromPlayerId) + 1
    : 0;

  for (let i = Math.max(0, startIdx); i < ordered.length; i++) {
    const candidate = ordered[i];
    if (candidate && candidate.hand?.status === "playing") {
      room.activeTurnPlayerId = candidate.id;
      return;
    }
  }

  runDealerAndSettle(room);
}

function dealRoundCards(room: ServerVeintiunoRoom) {
  const active = room.players.filter((p) => !p.eliminated && p.credits > 0);
  if (active.length === 0) return;

  if (shouldReshuffleShoe(room.shoe)) {
    room.shoeGen += 1;
    room.shoe = createShuffledShoe(SHOE_DECK_COUNT, room.shoeGen);
    room.reshuffledThisRound = true;
  }

  const cardBuckets: Record<string, BlackjackCard[]> = {};
  for (const p of active) {
    cardBuckets[p.id] = [drawRoomCard(room)];
  }
  room.dealerCards =
    room.config.gameMode === "dealer" ? [drawRoomCard(room)] : [];

  for (const p of active) {
    cardBuckets[p.id]!.push(drawRoomCard(room));
  }
  if (room.config.gameMode === "dealer") {
    room.dealerCards.push(drawRoomCard(room));
  }
  room.dealerRevealed = false;

  for (const p of active) {
    const bet =
      room.config.gameMode === "pot"
        ? Math.min(p.credits, Math.max(1, Math.floor(room.potStake)))
        : clampPlayerBet(p.betDraft, p.credits, room.config.minBet);
    const cards = cardBuckets[p.id]!;
    const aceChoices = normalizeAceChoices(cards);
    const status = deriveInitialHandStatus(cards, aceChoices);

    p.credits = Math.max(0, p.credits - bet);
    p.lastBet = bet;
    p.betDraft = bet;
    p.betConfirmed = true;
    if (status === "blackjack") {
      p.blackjacksCount += 1;
    }

    p.hand = {
      bet,
      doubled: false,
      cards,
      aceChoices,
      status,
      outcome: null,
      netDelta: null,
      newlyEliminated: false,
    };
  }

  room.phase = "playing";
  advanceTurnOrSettle(room);
}

function buildHandPublic(
  room: ServerVeintiunoRoom,
  ownerId: string,
  viewerId: string,
  hand: ServerHandState
): VeintiunoHandPublic {
  const isOwner = ownerId === viewerId;
  // Rivals' cards, score, and exact hand result always stay hidden until round settlement!
  const hideCards = room.phase === "playing" && !isOwner;

  const ev = evaluateHand(hand.cards, hand.aceChoices);

  if (hideCards) {
    const maskedStatus: HandStatus =
      hand.status === "playing" ? "playing" : "stood";
    return {
      bet: hand.bet,
      doubled: hand.doubled,
      status: maskedStatus,
      cardsHidden: true,
      cardCount: hand.cards.length,
      cards: [],
      displayScore: null,
      aceChoices: {},
      aceOptions: [],
      outcome: null,
      netDelta: null,
      newlyEliminated: false,
    };
  }

  return {
    bet: hand.bet,
    doubled: hand.doubled,
    status: hand.status,
    cardsHidden: false,
    cardCount: hand.cards.length,
    cards: hand.cards,
    displayScore: ev.displayLabel,
    aceChoices: ev.resolvedAceChoices,
    aceOptions: isOwner ? ev.aceOptions : [],
    outcome: hand.outcome,
    netDelta: hand.netDelta,
    newlyEliminated: hand.newlyEliminated,
  };
}

function buildDealerView(room: ServerVeintiunoRoom): VeintiunoDealerView | null {
  if (room.config.gameMode !== "dealer" || room.dealerCards.length === 0) {
    return null;
  }

  if (!room.dealerRevealed) {
    const first = room.dealerCards[0]!;
    const visEval = evaluateHand([first]);
    return {
      revealed: false,
      cardCount: room.dealerCards.length,
      visibleCards: [first, null],
      displayScore: visEval.displayLabel,
      isBust: false,
      isNaturalBlackjack: false,
    };
  }

  const fullEval = evaluateHand(room.dealerCards);
  return {
    revealed: true,
    cardCount: room.dealerCards.length,
    visibleCards: [...room.dealerCards],
    displayScore: fullEval.displayLabel,
    isBust: fullEval.isBust,
    isNaturalBlackjack: fullEval.isNaturalBlackjack,
  };
}

function buildPlayerView(
  room: ServerVeintiunoRoom,
  viewer: ServerVeintiunoPlayer
): VeintiunoPlayerView {
  const playersPublic: VeintiunoPlayerPublic[] = room.players.map((p, idx) => ({
    id: p.id,
    seat: idx + 1,
    name: p.name,
    isCreator: p.isCreator,
    credits: p.credits,
    lastBet: p.lastBet,
    eliminated: p.eliminated,
    eliminatedAtRound: p.eliminatedAtRound,
    betConfirmed: p.betConfirmed,
    betDraft: p.betDraft,
    currentStreak: p.currentStreak,
    bestStreak: p.bestStreak,
    blackjacksCount: p.blackjacksCount,
    biggestWin: p.biggestWin,
    handsWon: p.handsWon,
    hand: p.hand ? buildHandPublic(room, p.id, viewer.id, p.hand) : null,
    lastRoundResult: p.lastRoundResult,
  }));

  const mePublic =
    playersPublic.find((p) => p.id === viewer.id) ?? playersPublic[0]!;

  const potVoting = buildPotVotingView(room);

  const totalPot =
    room.phase === "betting"
      ? room.config.gameMode === "pot" && potVoting
        ? room.players.filter((p) => !p.eliminated && p.credits > 0).length *
          potVoting.leadingStake
        : room.players
            .filter((p) => !p.eliminated && p.credits > 0)
            .reduce((sum, p) => sum + p.betDraft, 0)
      : room.players.reduce((sum, p) => sum + (p.hand?.bet ?? 0), 0);

  return {
    code: room.code,
    phase: room.phase,
    roundNumber: room.roundNumber,
    config: room.config,
    potStake: room.potStake,
    potVoting,
    totalPot,
    shoeRemaining: room.shoe.length,
    reshuffledThisRound: room.reshuffledThisRound,
    activeTurnPlayerId: room.activeTurnPlayerId,
    isRoundFinal:
      room.phase === "settlement" ? isMatchOverForRoom(room) : false,
    dealer: buildDealerView(room),
    me: mePublic,
    players: playersPublic,
    updatedAt: room.updatedAt,
  };
}

// ============================================================================
// PUBLIC SERVER API
// ============================================================================

export function createVeintiunoRoom(rawName: string): {
  code: string;
  playerId: string;
  playerToken: string;
  view: VeintiunoPlayerView;
} {
  cleanupExpiredRooms();
  const name = rawName.trim().replace(/\s+/g, " ").slice(0, 20) || "Anfitrión";
  const code = generateCode();
  const now = Date.now();

  const creator: ServerVeintiunoPlayer = {
    id: crypto.randomUUID(),
    token: generateToken(),
    name,
    isCreator: true,
    credits: 1000,
    lastBet: 100,
    eliminated: false,
    eliminatedAtRound: null,
    betDraft: 100,
    betConfirmed: false,
    currentStreak: 0,
    bestStreak: 0,
    blackjacksCount: 0,
    biggestWin: 0,
    handsWon: 0,
    hand: null,
    lastRoundResult: null,
  };

  const room: ServerVeintiunoRoom = {
    code,
    phase: "lobby",
    roundNumber: 1,
    config: {
      gameMode: "dealer",
      initialCredits: 1000,
      minBet: 100,
      victoryMode: "survival",
      maxRounds: 10,
      allowDoubleDown: true,
    },
    potStake: 100,
    shoe: createShuffledShoe(SHOE_DECK_COUNT, 1),
    shoeGen: 1,
    reshuffledThisRound: false,
    dealerCards: [],
    dealerRevealed: false,
    activeTurnPlayerId: null,
    players: [creator],
    createdAt: now,
    updatedAt: now,
  };

  rooms.set(code, room);
  return {
    code,
    playerId: creator.id,
    playerToken: creator.token,
    view: buildPlayerView(room, creator),
  };
}

export function joinVeintiunoRoom(
  rawCode: string,
  rawName: string,
  existingToken?: string
): {
  code: string;
  playerId: string;
  playerToken: string;
  view: VeintiunoPlayerView;
} {
  const room = getRoomOrThrow(rawCode);

  if (existingToken) {
    const existing = room.players.find((p) => p.token === existingToken);
    if (existing) {
      return {
        code: room.code,
        playerId: existing.id,
        playerToken: existing.token,
        view: buildPlayerView(room, existing),
      };
    }
  }

  if (room.players.length >= MAX_PLAYERS) {
    throw new VeintiunoRoomError(
      `La mesa ya alcanzó el máximo de ${MAX_PLAYERS} jugadores.`,
      409
    );
  }

  let baseName = rawName.trim().replace(/\s+/g, " ").slice(0, 20) || "Jugador";
  if (baseName.length < 2) baseName = `${baseName}1`;

  let candidateName = baseName;
  let suffix = 2;
  while (
    room.players.some(
      (p) => p.name.toLowerCase() === candidateName.toLowerCase()
    )
  ) {
    candidateName = `${baseName.slice(0, 17)}${suffix}`;
    suffix++;
  }

  const joiningMidMatch = room.phase !== "lobby";
  const initialCredits = room.config.initialCredits;
  const minBet = room.config.minBet;

  const newPlayer: ServerVeintiunoPlayer = {
    id: crypto.randomUUID(),
    token: generateToken(),
    name: candidateName,
    isCreator: room.players.length === 0,
    credits: initialCredits,
    lastBet: minBet,
    eliminated: false,
    eliminatedAtRound: null,
    betDraft: room.config.gameMode === "pot" ? room.potStake : minBet,
    betConfirmed: joiningMidMatch && room.phase !== "betting",
    currentStreak: 0,
    bestStreak: 0,
    blackjacksCount: 0,
    biggestWin: 0,
    handsWon: 0,
    hand: null,
    lastRoundResult: null,
  };

  room.players.push(newPlayer);
  notifyRoom(room);

  return {
    code: room.code,
    playerId: newPlayer.id,
    playerToken: newPlayer.token,
    view: buildPlayerView(room, newPlayer),
  };
}

function reconcileRoomProgress(room: ServerVeintiunoRoom) {
  if (room.phase === "playing") {
    const hasValidActive =
      Boolean(room.activeTurnPlayerId) &&
      room.players.some(
        (p) => p.id === room.activeTurnPlayerId && p.hand?.status === "playing"
      );
    if (!hasValidActive) {
      advanceTurnOrSettle(room);
    }
  } else if (room.phase === "betting") {
    const active = room.players.filter((p) => !p.eliminated && p.credits > 0);
    if (active.length > 0 && active.every((p) => p.betConfirmed)) {
      resolveBettingAndDeal(room);
    }
  }
}

export function getVeintiunoRoomView(
  rawCode: string,
  token: string
): VeintiunoPlayerView {
  const room = getRoomOrThrow(rawCode);
  const viewer = getPlayerByToken(room, token);
  reconcileRoomProgress(room);
  return buildPlayerView(room, viewer);
}

function resetPlayersForNewMatch(room: ServerVeintiunoRoom) {
  room.roundNumber = 1;
  room.shoeGen = 1;
  room.shoe = createShuffledShoe(SHOE_DECK_COUNT, 1);
  room.reshuffledThisRound = false;

  for (const p of room.players) {
    p.credits = room.config.initialCredits;
    p.lastBet = room.config.minBet;
    p.eliminated = false;
    p.eliminatedAtRound = null;
    p.currentStreak = 0;
    p.bestStreak = 0;
    p.blackjacksCount = 0;
    p.biggestWin = 0;
    p.handsWon = 0;
    p.hand = null;
    p.lastRoundResult = null;
  }
}

export function handleVeintiunoAction(
  rawCode: string,
  token: string,
  action: VeintiunoActionPayload
): VeintiunoPlayerView | { left: true } {
  const room = getRoomOrThrow(rawCode);
  const actor = getPlayerByToken(room, token);

  switch (action.type) {
    case "update_config": {
      if (!actor.isCreator) {
        throw new VeintiunoRoomError(
          "Solo el anfitrión de la sala puede cambiar las reglas.",
          403
        );
      }
      if (room.phase !== "lobby") {
        throw new VeintiunoRoomError(
          "Las reglas solo se pueden editar antes de iniciar la partida.",
          400
        );
      }

      const patch = action.config;
      if (patch.gameMode === "dealer" || patch.gameMode === "pot") {
        room.config.gameMode = patch.gameMode;
      }
      if (
        patch.initialCredits &&
        VALID_INITIAL_CREDITS.has(patch.initialCredits)
      ) {
        room.config.initialCredits = patch.initialCredits;
      }
      if (patch.minBet && VALID_MIN_BETS.has(patch.minBet)) {
        room.config.minBet = patch.minBet;
      }
      if (patch.victoryMode === "survival" || patch.victoryMode === "rounds") {
        room.config.victoryMode = patch.victoryMode;
      }
      if (patch.maxRounds && VALID_MAX_ROUNDS.has(patch.maxRounds)) {
        room.config.maxRounds = patch.maxRounds;
      }
      if (typeof patch.allowDoubleDown === "boolean") {
        room.config.allowDoubleDown = patch.allowDoubleDown;
      }

      notifyRoom(room);
      return buildPlayerView(room, actor);
    }

    case "start_match": {
      if (!actor.isCreator) {
        throw new VeintiunoRoomError(
          "Solo el anfitrión puede iniciar la mesa.",
          403
        );
      }
      const minRequired = room.config.gameMode === "pot" ? 2 : 1;
      if (room.players.length < minRequired) {
        throw new VeintiunoRoomError(
          room.config.gameMode === "pot"
            ? "El modo Pozo / Todos contra Todos requiere al menos 2 jugadores en la sala."
            : "Se necesita al menos 1 jugador en la sala.",
          400
        );
      }

      resetPlayersForNewMatch(room);
      prepareRoundBetting(room);
      notifyRoom(room);
      return buildPlayerView(room, actor);
    }

    case "set_bet": {
      if (room.phase !== "betting") {
        throw new VeintiunoRoomError("La fase de apuestas ya cerró.", 400);
      }
      if (actor.eliminated || actor.credits <= 0) {
        throw new VeintiunoRoomError("Ya no tienes créditos disponibles.", 400);
      }

      if (room.config.gameMode === "dealer") {
        actor.betDraft = clampPlayerBet(
          action.amount,
          actor.credits,
          room.config.minBet
        );
      } else {
        const { minStake, maxStake } = getPotStakeBounds(room);
        actor.betDraft = Math.max(
          minStake,
          Math.min(maxStake, Math.floor(action.amount))
        );
      }

      if (action.confirm !== undefined) {
        actor.betConfirmed = action.confirm;
      }

      const active = room.players.filter((p) => !p.eliminated && p.credits > 0);
      if (active.length > 0 && active.every((p) => p.betConfirmed)) {
        resolveBettingAndDeal(room);
      }

      notifyRoom(room);
      return buildPlayerView(room, actor);
    }

    case "set_ace_value": {
      if (room.phase !== "playing") {
        throw new VeintiunoRoomError("La ronda no está en juego.", 400);
      }
      if (!actor.hand || actor.hand.status !== "playing") {
        throw new VeintiunoRoomError(
          "Ya cerraste tu mano en esta ronda.",
          400
        );
      }
      if (action.value !== 1 && action.value !== 11) {
        throw new VeintiunoRoomError("El As solo puede valer 1 u 11.", 400);
      }

      actor.hand.aceChoices = applyPlayerAceChoice(
        actor.hand.cards,
        actor.hand.aceChoices,
        action.cardId,
        action.value
      );

      notifyRoom(room);
      return buildPlayerView(room, actor);
    }

    case "hit": {
      if (
        room.phase !== "playing" ||
        room.activeTurnPlayerId !== actor.id ||
        !actor.hand ||
        actor.hand.status !== "playing"
      ) {
        throw new VeintiunoRoomError("No es tu turno en este momento.", 400);
      }

      const card = drawRoomCard(room);
      actor.hand.cards.push(card);
      actor.hand.aceChoices = normalizeAceChoices(
        actor.hand.cards,
        actor.hand.aceChoices
      );
      actor.hand.status = deriveHandStatusAfterHit(
        actor.hand.cards,
        false,
        actor.hand.aceChoices
      );

      if (actor.hand.status !== "playing") {
        advanceTurnOrSettle(room, actor.id);
      }

      notifyRoom(room);
      return buildPlayerView(room, actor);
    }

    case "stand": {
      if (
        room.phase !== "playing" ||
        room.activeTurnPlayerId !== actor.id ||
        !actor.hand ||
        actor.hand.status !== "playing"
      ) {
        throw new VeintiunoRoomError("No es tu turno en este momento.", 400);
      }

      actor.hand.status = "stood";
      advanceTurnOrSettle(room, actor.id);

      notifyRoom(room);
      return buildPlayerView(room, actor);
    }

    case "double_down": {
      if (
        room.phase !== "playing" ||
        room.activeTurnPlayerId !== actor.id ||
        !actor.hand ||
        actor.hand.status !== "playing"
      ) {
        throw new VeintiunoRoomError("No es tu turno en este momento.", 400);
      }
      if (!room.config.allowDoubleDown) {
        throw new VeintiunoRoomError("Doblar está desactivado en esta mesa.", 400);
      }
      if (actor.hand.cards.length !== 2) {
        throw new VeintiunoRoomError(
          "Solo puedes doblar con tus 2 cartas iniciales.",
          400
        );
      }
      if (actor.credits < actor.hand.bet) {
        throw new VeintiunoRoomError(
          "No tienes créditos suficientes para doblar tu apuesta.",
          400
        );
      }

      const extra = actor.hand.bet;
      actor.credits = Math.max(0, actor.credits - extra);
      actor.hand.bet += extra;
      actor.hand.doubled = true;

      const card = drawRoomCard(room);
      actor.hand.cards.push(card);
      actor.hand.aceChoices = normalizeAceChoices(
        actor.hand.cards,
        actor.hand.aceChoices
      );
      actor.hand.status = deriveHandStatusAfterHit(
        actor.hand.cards,
        true,
        actor.hand.aceChoices
      );

      advanceTurnOrSettle(room, actor.id);
      notifyRoom(room);
      return buildPlayerView(room, actor);
    }

    case "next_round": {
      if (!actor.isCreator) {
        throw new VeintiunoRoomError(
          "Solo el anfitrión avanza a la siguiente ronda.",
          403
        );
      }
      if (room.phase !== "settlement") {
        throw new VeintiunoRoomError("La ronda aún no ha terminado.", 400);
      }

      if (isMatchOverForRoom(room)) {
        room.phase = "finished";
      } else {
        room.roundNumber += 1;
        prepareRoundBetting(room);
      }

      notifyRoom(room);
      return buildPlayerView(room, actor);
    }

    case "rematch": {
      if (!actor.isCreator) {
        throw new VeintiunoRoomError(
          "Solo el anfitrión puede iniciar la revancha.",
          403
        );
      }
      resetPlayersForNewMatch(room);
      prepareRoundBetting(room);
      notifyRoom(room);
      return buildPlayerView(room, actor);
    }

    case "reset_to_lobby": {
      if (!actor.isCreator) {
        throw new VeintiunoRoomError(
          "Solo el anfitrión puede volver al configurador.",
          403
        );
      }
      resetPlayersForNewMatch(room);
      room.phase = "lobby";
      room.dealerCards = [];
      room.dealerRevealed = false;
      room.activeTurnPlayerId = null;
      notifyRoom(room);
      return buildPlayerView(room, actor);
    }

    case "kick_player": {
      if (!actor.isCreator) {
        throw new VeintiunoRoomError(
          "Solo el anfitrión puede retirar jugadores.",
          403
        );
      }
      if (action.targetId === actor.id) {
        throw new VeintiunoRoomError("No puedes expulsarte a ti mismo.", 400);
      }
      const wasActiveTurn = room.activeTurnPlayerId === action.targetId;
      room.players = room.players.filter((p) => p.id !== action.targetId);
      if (room.phase === "betting") {
        const active = room.players.filter(
          (p) => !p.eliminated && p.credits > 0
        );
        if (active.length > 0 && active.every((p) => p.betConfirmed)) {
          resolveBettingAndDeal(room);
        }
      } else if (wasActiveTurn && room.phase === "playing") {
        advanceTurnOrSettle(room);
      }
      notifyRoom(room);
      return buildPlayerView(room, actor);
    }

    case "leave": {
      const wasActiveTurn = room.activeTurnPlayerId === actor.id;
      room.players = room.players.filter((p) => p.id !== actor.id);
      if (room.players.length === 0) {
        rooms.delete(room.code);
        listeners.delete(room.code);
        return { left: true };
      }
      if (!room.players.some((p) => p.isCreator)) {
        room.players[0]!.isCreator = true;
      }
      if (room.phase === "betting") {
        const active = room.players.filter(
          (p) => !p.eliminated && p.credits > 0
        );
        if (active.length > 0 && active.every((p) => p.betConfirmed)) {
          resolveBettingAndDeal(room);
        }
      } else if (wasActiveTurn && room.phase === "playing") {
        advanceTurnOrSettle(room);
      }
      notifyRoom(room);
      return { left: true };
    }
  }
}
