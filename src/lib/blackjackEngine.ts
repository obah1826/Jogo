export type CardSuit = "spades" | "clubs" | "hearts" | "diamonds";

export type CardRank =
  | "A"
  | "2"
  | "3"
  | "4"
  | "5"
  | "6"
  | "7"
  | "8"
  | "9"
  | "10"
  | "J"
  | "Q"
  | "K";

export interface BlackjackCard {
  id: string;
  suit: CardSuit;
  rank: CardRank;
}

/** Per-card explicit value chosen by the player for each Ace (`card.id -> 1 | 11`) */
export type AceChoicesMap = Record<string, 1 | 11>;

export type HandStatus = "playing" | "stood" | "blackjack" | "bust";

export type BlackjackGameMode = "dealer" | "pot";
export type BlackjackVictoryMode = "survival" | "rounds";
export type InitialCreditsOption = 500 | 1000 | 2500;
export type MinBetOption = 50 | 100 | 250;
export type MaxRoundsOption = 5 | 10 | 15;

export type RoundOutcomeKind = "blackjack" | "win" | "push" | "lose";

export interface AceOptionInfo {
  cardId: string;
  suit: CardSuit;
  chosenValue: 1 | 11;
  canChoose11: boolean;
  totalIf1: number;
  totalIf11: number;
}

export interface HandEvaluation {
  minTotal: number;
  bestTotal: number;
  /** Exact total using the player's active `AceChoicesMap` (always a single integer!) */
  chosenTotal: number;
  isSoft: boolean;
  isNaturalBlackjack: boolean;
  isBust: boolean;
  /** Single crisp score label (e.g. "19", "20", "16" — never "10 / 20") */
  displayLabel: string;
  resolvedAceChoices: AceChoicesMap;
  aceOptions: AceOptionInfo[];
}

export interface PlayerRoundSettlement {
  playerId: string;
  outcome: RoundOutcomeKind;
  payoutReturned: number;
  netDelta: number;
  newCredits: number;
  newlyEliminated: boolean;
}

export const SHOE_DECK_COUNT = 4;
export const CARDS_PER_DECK = 52;
export const TOTAL_SHOE_CARDS = SHOE_DECK_COUNT * CARDS_PER_DECK; // 208
export const RESHUFFLE_MIN_REMAINING = Math.ceil(TOTAL_SHOE_CARDS * 0.25); // 52 (25%)

const SUITS: CardSuit[] = ["spades", "clubs", "hearts", "diamonds"];
const RANKS: CardRank[] = [
  "A",
  "2",
  "3",
  "4",
  "5",
  "6",
  "7",
  "8",
  "9",
  "10",
  "J",
  "Q",
  "K",
];

export function getSuitSymbol(suit: CardSuit): string {
  switch (suit) {
    case "spades":
      return "♠";
    case "clubs":
      return "♣";
    case "hearts":
      return "♥";
    case "diamonds":
      return "♦";
  }
}

export function isRedSuit(suit: CardSuit): boolean {
  return suit === "hearts" || suit === "diamonds";
}

function randomIndex(maxExclusive: number): number {
  if (
    typeof globalThis.crypto !== "undefined" &&
    globalThis.crypto.getRandomValues
  ) {
    const buf = new Uint32Array(1);
    const limit = Math.floor(0x100000000 / maxExclusive) * maxExclusive;
    let val = 0;
    do {
      globalThis.crypto.getRandomValues(buf);
      val = buf[0]!;
    } while (val >= limit);
    return val % maxExclusive;
  }
  return Math.floor(Math.random() * maxExclusive);
}

export function shuffleCards<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = randomIndex(i + 1);
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

export function createShuffledShoe(
  deckCount = SHOE_DECK_COUNT,
  shoeGeneration = 1
): BlackjackCard[] {
  const cards: BlackjackCard[] = [];
  for (let d = 1; d <= deckCount; d++) {
    for (const suit of SUITS) {
      for (const rank of RANKS) {
        cards.push({
          id: `g${shoeGeneration}-d${d}-${suit}-${rank}`,
          suit,
          rank,
        });
      }
    }
  }
  return shuffleCards(cards);
}

export function shouldReshuffleShoe(shoe: readonly BlackjackCard[]): boolean {
  return shoe.length < RESHUFFLE_MIN_REMAINING;
}

export function drawFromShoe(
  shoe: readonly BlackjackCard[],
  shoeGeneration = 1
): {
  card: BlackjackCard;
  remainingShoe: BlackjackCard[];
  emergencyReshuffled: boolean;
} {
  if (shoe.length === 0) {
    const fresh = createShuffledShoe(SHOE_DECK_COUNT, shoeGeneration + 1);
    return {
      card: fresh[0]!,
      remainingShoe: fresh.slice(1),
      emergencyReshuffled: true,
    };
  }
  return {
    card: shoe[0]!,
    remainingShoe: shoe.slice(1),
    emergencyReshuffled: false,
  };
}

export function getCardBaseValue(rank: CardRank): number {
  if (rank === "A") return 1;
  if (rank === "J" || rank === "Q" || rank === "K") return 10;
  return Number(rank);
}

/**
 * Normalizes `aceChoices` when cards are dealt or hit:
 * - Preserves explicit player choices (`1` or `11`) for existing Aces.
 * - Assigns newly drawn Aces `11` if keeping <= 21, otherwise `1`.
 * - If drawing a new card causes total > 21 while an existing Ace is set to `11`,
 *   automatically downgrades that Ace from `11` to `1` so an Ace never causes a false bust.
 */
export function normalizeAceChoices(
  cards: readonly BlackjackCard[],
  existingChoices: AceChoicesMap = {}
): AceChoicesMap {
  const nonAceSum = cards.reduce(
    (sum, c) => (c.rank === "A" ? sum : sum + getCardBaseValue(c.rank)),
    0
  );
  const aces = cards.filter((c) => c.rank === "A");
  if (aces.length === 0) return {};

  const next: AceChoicesMap = {};
  let runningTotal = nonAceSum;

  // First pass: assign existing choices, and temporarily 1 for brand-new Aces
  const newAceIds: string[] = [];
  for (const ace of aces) {
    const prev = existingChoices[ace.id];
    if (prev === 1 || prev === 11) {
      next[ace.id] = prev;
      runningTotal += prev;
    } else {
      next[ace.id] = 1;
      runningTotal += 1;
      newAceIds.push(ace.id);
    }
  }

  // Promote brand-new Aces to 11 if it fits within 21
  for (const id of newAceIds) {
    if (runningTotal + 10 <= 21) {
      next[id] = 11;
      runningTotal += 10;
    }
  }

  // Safety downgrade: if total > 21 while any Ace is 11, flip 11 -> 1 until <= 21
  if (runningTotal > 21) {
    for (let i = aces.length - 1; i >= 0 && runningTotal > 21; i--) {
      const id = aces[i]!.id;
      if (next[id] === 11) {
        next[id] = 1;
        runningTotal -= 10;
      }
    }
  }

  return next;
}

/**
 * Allows the player to explicitly set a specific Ace (`aceCardId`) to `1` or `11`.
 * If setting an Ace to `11` when another Ace is already `11` (which would exceed 21),
 * automatically sets the other Ace to `1` if that keeps the hand <= 21!
 * Rejects `11` only if even with all other Aces at `1`, `11` would bust (> 21).
 */
export function applyPlayerAceChoice(
  cards: readonly BlackjackCard[],
  existingChoices: AceChoicesMap,
  aceCardId: string,
  desiredValue: 1 | 11
): AceChoicesMap {
  const normalized = normalizeAceChoices(cards, existingChoices);
  const aces = cards.filter((c) => c.rank === "A");
  if (!aces.some((a) => a.id === aceCardId)) {
    return normalized;
  }

  if (desiredValue === 1) {
    return { ...normalized, [aceCardId]: 1 };
  }

  // Desired = 11: check if possible without busting
  const nonAceSum = cards.reduce(
    (sum, c) => (c.rank === "A" ? sum : sum + getCardBaseValue(c.rank)),
    0
  );
  const minOtherAces = aces.length - 1; // all other Aces = 1
  if (nonAceSum + minOtherAces + 11 > 21) {
    // Cannot choose 11 without busting
    return normalized;
  }

  // Valid! Set all other Aces to 1 (since two 11s = 22 > 21) and this Ace to 11
  const updated: AceChoicesMap = {};
  for (const a of aces) {
    updated[a.id] = a.id === aceCardId ? 11 : 1;
  }
  return updated;
}

/**
 * Evaluates a Blackjack hand honoring the player's explicit `aceChoices` (or smart defaults).
 * Always produces a single clear integer `chosenTotal` & `displayLabel` (never "10 / 20").
 */
export function evaluateHand(
  cards: readonly BlackjackCard[],
  aceChoices?: AceChoicesMap
): HandEvaluation {
  if (cards.length === 0) {
    return {
      minTotal: 0,
      bestTotal: 0,
      chosenTotal: 0,
      isSoft: false,
      isNaturalBlackjack: false,
      isBust: false,
      displayLabel: "0",
      resolvedAceChoices: {},
      aceOptions: [],
    };
  }

  let nonAceSum = 0;
  const aces: BlackjackCard[] = [];

  for (const card of cards) {
    if (card.rank === "A") {
      aces.push(card);
    } else {
      nonAceSum += getCardBaseValue(card.rank);
    }
  }

  const minTotal = nonAceSum + aces.length;
  const canPromoteAnyAce = aces.length > 0 && minTotal + 10 <= 21;
  const bestTotal = canPromoteAnyAce ? minTotal + 10 : minTotal;

  const resolvedAceChoices = normalizeAceChoices(cards, aceChoices);
  let chosenTotal = nonAceSum;
  let hasElevenAce = false;
  for (const a of aces) {
    const val = resolvedAceChoices[a.id] ?? 1;
    if (val === 11) hasElevenAce = true;
    chosenTotal += val;
  }

  const minOtherAces = Math.max(0, aces.length - 1);
  const totalWithOne11 = nonAceSum + minOtherAces + 11;
  const canAnyAceBe11 = aces.length > 0 && totalWithOne11 <= 21;

  const aceOptions: AceOptionInfo[] = aces.map((a) => {
    const chosenValue = resolvedAceChoices[a.id] ?? 1;
    return {
      cardId: a.id,
      suit: a.suit,
      chosenValue,
      canChoose11: canAnyAceBe11,
      totalIf1: minTotal,
      totalIf11: totalWithOne11,
    };
  });

  const isNaturalBlackjack = cards.length === 2 && bestTotal === 21;
  const finalChosenTotal = isNaturalBlackjack ? 21 : chosenTotal;
  const isBust = finalChosenTotal > 21;

  return {
    minTotal,
    bestTotal,
    chosenTotal: finalChosenTotal,
    isSoft: hasElevenAce,
    isNaturalBlackjack,
    isBust,
    displayLabel: `${finalChosenTotal}`,
    resolvedAceChoices,
    aceOptions,
  };
}

export function deriveInitialHandStatus(
  cards: readonly BlackjackCard[],
  aceChoices?: AceChoicesMap
): HandStatus {
  const ev = evaluateHand(cards, aceChoices);
  if (ev.isNaturalBlackjack) return "blackjack";
  if (ev.isBust) return "bust";
  return "playing";
}

export function deriveHandStatusAfterHit(
  cards: readonly BlackjackCard[],
  doubled = false,
  aceChoices?: AceChoicesMap
): HandStatus {
  const ev = evaluateHand(cards, aceChoices);
  if (ev.isBust) return "bust";
  if (doubled) return "stood";
  // Only auto-stand on 21 if there are NO Aces (hard 21) or if player reached 21 without pending choice
  //Wait: if chosenTotal === 21, 21 is the max non-bust score in Blackjack, unless player has an Ace and wants to toggle?
  //Actually if chosenTotal === 21 and there is an Ace, let's ONLY auto-stand when hard 21 (`ev.aceOptions.length === 0 && ev.chosenTotal === 21`), so if they drew an Ace they still see their Ace = 1 / 11 choice and click Plantarse themselves!
  if (ev.chosenTotal === 21 && ev.aceOptions.length === 0) return "stood";
  return "playing";
}

/**
 * Classic Dealer rule: CPU always uses optimal bestTotal, hits below 17, stands on 17+.
 */
export function shouldDealerHit(
  dealerCards: readonly BlackjackCard[]
): boolean {
  return evaluateHand(dealerCards).bestTotal < 17;
}

export function getBetBounds(
  credits: number,
  tableMinBet: number
): { minAllowed: number; maxAllowed: number; isForcedAllIn: boolean } {
  const safeCredits = Math.max(0, Math.floor(credits));
  if (safeCredits <= tableMinBet) {
    return {
      minAllowed: safeCredits,
      maxAllowed: safeCredits,
      isForcedAllIn: safeCredits > 0,
    };
  }
  return {
    minAllowed: tableMinBet,
    maxAllowed: safeCredits,
    isForcedAllIn: false,
  };
}

export function clampPlayerBet(
  desiredBet: number,
  credits: number,
  tableMinBet: number
): number {
  const { minAllowed, maxAllowed } = getBetBounds(credits, tableMinBet);
  if (maxAllowed <= 0) return 0;
  return Math.min(maxAllowed, Math.max(minAllowed, Math.floor(desiredBet)));
}

export interface SettlePlayerInput {
  playerId: string;
  remainingCreditsAfterBet: number;
  currentBet: number;
  cards: BlackjackCard[];
  aceChoices?: AceChoicesMap;
}

/**
 * Settles all active hands in "Contra la Banca" mode honoring each player's chosen Ace values.
 * All payouts (including 3:2 Natural Blackjack) are floored to integers via `Math.floor`.
 */
export function settleRoundAgainstDealer(
  players: readonly SettlePlayerInput[],
  dealerCards: readonly BlackjackCard[]
): PlayerRoundSettlement[] {
  const dealerEval = evaluateHand(dealerCards);

  return players.map((p) => {
    const pEval = evaluateHand(p.cards, p.aceChoices);
    const bet = Math.floor(p.currentBet);

    let outcome: RoundOutcomeKind = "lose";
    let payoutReturned = 0;

    if (pEval.isBust) {
      outcome = "lose";
      payoutReturned = 0;
    } else if (pEval.isNaturalBlackjack) {
      if (dealerEval.isNaturalBlackjack) {
        outcome = "push";
        payoutReturned = bet;
      } else {
        outcome = "blackjack";
        const profit = Math.floor((bet * 3) / 2);
        payoutReturned = bet + profit;
      }
    } else if (dealerEval.isNaturalBlackjack) {
      outcome = "lose";
      payoutReturned = 0;
    } else if (dealerEval.isBust) {
      outcome = "win";
      payoutReturned = bet * 2;
    } else if (pEval.chosenTotal > dealerEval.bestTotal) {
      outcome = "win";
      payoutReturned = bet * 2;
    } else if (pEval.chosenTotal === dealerEval.bestTotal) {
      outcome = "push";
      payoutReturned = bet;
    } else {
      outcome = "lose";
      payoutReturned = 0;
    }

    const newCredits = Math.max(
      0,
      Math.floor(p.remainingCreditsAfterBet + payoutReturned)
    );
    const netDelta = payoutReturned - bet;

    return {
      playerId: p.playerId,
      outcome,
      payoutReturned,
      netDelta,
      newCredits,
      newlyEliminated: newCredits <= 0,
    };
  });
}

/**
 * Settles all active hands in "Pozo / Todos contra Todos" mode honoring each player's chosen Ace values.
 */
export function settleRoundPotMode(
  players: readonly SettlePlayerInput[]
): PlayerRoundSettlement[] {
  if (players.length === 0) return [];

  const totalPot = players.reduce(
    (sum, p) => sum + Math.floor(p.currentBet),
    0
  );
  const evaluated = players.map((p) => ({
    input: p,
    eval: evaluateHand(p.cards, p.aceChoices),
  }));

  const valid = evaluated.filter((e) => !e.eval.isBust);

  if (valid.length === 0) {
    return players.map((p) => {
      const bet = Math.floor(p.currentBet);
      const newCredits = Math.max(
        0,
        Math.floor(p.remainingCreditsAfterBet + bet)
      );
      return {
        playerId: p.playerId,
        outcome: "push",
        payoutReturned: bet,
        netDelta: 0,
        newCredits,
        newlyEliminated: newCredits <= 0,
      };
    });
  }

  const scoreOf = (ev: HandEvaluation) =>
    ev.isNaturalBlackjack ? 22 : ev.chosenTotal;

  const bestRankScore = Math.max(...valid.map((e) => scoreOf(e.eval)));
  const winners = valid.filter((e) => scoreOf(e.eval) === bestRankScore);
  const winnerIds = new Set(winners.map((w) => w.input.playerId));

  const baseShare = Math.floor(totalPot / winners.length);
  let remainder = totalPot - baseShare * winners.length;

  return evaluated.map(({ input, eval: pEval }) => {
    const bet = Math.floor(input.currentBet);
    if (!winnerIds.has(input.playerId)) {
      const newCredits = Math.max(
        0,
        Math.floor(input.remainingCreditsAfterBet)
      );
      return {
        playerId: input.playerId,
        outcome: "lose" as RoundOutcomeKind,
        payoutReturned: 0,
        netDelta: -bet,
        newCredits,
        newlyEliminated: newCredits <= 0,
      };
    }

    const extra = remainder > 0 ? 1 : 0;
    if (remainder > 0) remainder -= 1;
    const payoutReturned = baseShare + extra;
    const netDelta = payoutReturned - bet;

    const outcome: RoundOutcomeKind =
      netDelta <= 0
        ? "push"
        : pEval.isNaturalBlackjack
          ? "blackjack"
          : "win";

    const newCredits = Math.max(
      0,
      Math.floor(input.remainingCreditsAfterBet + payoutReturned)
    );

    return {
      playerId: input.playerId,
      outcome,
      payoutReturned,
      netDelta,
      newCredits,
      newlyEliminated: newCredits <= 0,
    };
  });
}
