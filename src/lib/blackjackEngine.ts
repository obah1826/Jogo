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

export type HandStatus = "playing" | "stood" | "blackjack" | "bust";

export type BlackjackGameMode = "dealer" | "pot";
export type BlackjackVictoryMode = "survival" | "rounds";
export type InitialCreditsOption = 500 | 1000 | 2500;
export type MinBetOption = 50 | 100 | 250;
export type MaxRoundsOption = 5 | 10 | 15;

export type RoundOutcomeKind = "blackjack" | "win" | "push" | "lose";

export interface HandEvaluation {
  minTotal: number;
  bestTotal: number;
  isSoft: boolean;
  isNaturalBlackjack: boolean;
  isBust: boolean;
  /** Formatted score string, e.g. "7 / 17", "16", "21" */
  displayLabel: string;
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
  if (typeof globalThis.crypto !== "undefined" && globalThis.crypto.getRandomValues) {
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

/**
 * Fisher-Yates shuffle returning a new array.
 */
export function shuffleCards<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = randomIndex(i + 1);
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

/**
 * Builds and shuffles a 4-deck shoe (208 standard cards).
 * `shoeGeneration` differentiates card IDs across reshuffles for clean animation keys.
 */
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

/**
 * Draws 1 card from the top of the shoe, automatically creating a fresh 208-card shoe
 * only if the shoe was unexpectedly completely empty.
 */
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
 * Evaluates a Blackjack hand dynamically handling Aces (1 or 11).
 * E.g. A + 6 -> minTotal: 7, bestTotal: 17, isSoft: true, displayLabel: "7 / 17".
 * If a 9 is drawn next -> minTotal: 16, bestTotal: 16, isSoft: false, displayLabel: "16".
 */
export function evaluateHand(cards: readonly BlackjackCard[]): HandEvaluation {
  if (cards.length === 0) {
    return {
      minTotal: 0,
      bestTotal: 0,
      isSoft: false,
      isNaturalBlackjack: false,
      isBust: false,
      displayLabel: "0",
    };
  }

  let minTotal = 0;
  let aceCount = 0;

  for (const card of cards) {
    minTotal += getCardBaseValue(card.rank);
    if (card.rank === "A") {
      aceCount += 1;
    }
  }

  const canPromoteAce = aceCount > 0 && minTotal + 10 <= 21;
  const bestTotal = canPromoteAce ? minTotal + 10 : minTotal;
  const isSoft = canPromoteAce;
  const isNaturalBlackjack = cards.length === 2 && bestTotal === 21;
  const isBust = bestTotal > 21;

  const displayLabel =
    isSoft && bestTotal < 21 ? `${minTotal} / ${bestTotal}` : `${bestTotal}`;

  return {
    minTotal,
    bestTotal,
    isSoft,
    isNaturalBlackjack,
    isBust,
    displayLabel,
  };
}

export function deriveInitialHandStatus(
  cards: readonly BlackjackCard[]
): HandStatus {
  const ev = evaluateHand(cards);
  if (ev.isNaturalBlackjack) return "blackjack";
  if (ev.isBust) return "bust";
  if (ev.bestTotal === 21) return "stood";
  return "playing";
}

export function deriveHandStatusAfterHit(
  cards: readonly BlackjackCard[],
  doubled = false
): HandStatus {
  const ev = evaluateHand(cards);
  if (ev.isBust) return "bust";
  if (doubled || ev.bestTotal === 21) return "stood";
  return "playing";
}

/**
 * Classic Dealer rule: hits mandatorily below 17, stands on 17 or more.
 */
export function shouldDealerHit(dealerCards: readonly BlackjackCard[]): boolean {
  return evaluateHand(dealerCards).bestTotal < 17;
}

/**
 * Computes valid minimum and maximum initial bet for a player given table minBet and balance.
 * If player has fewer credits than minBet, forces All-in (`effectiveMin = credits`).
 */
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
  /** Remaining credits AFTER `bet` (and any Double Down) was already placed on the table */
  remainingCreditsAfterBet: number;
  /** Total bet currently on the table for this hand (includes Double Down if used) */
  currentBet: number;
  cards: BlackjackCard[];
}

/**
 * Settles all active hands in "Contra la Banca" mode.
 * All payouts (including 3:2 Natural Blackjack) are floored to integers via `Math.floor`.
 */
export function settleRoundAgainstDealer(
  players: readonly SettlePlayerInput[],
  dealerCards: readonly BlackjackCard[]
): PlayerRoundSettlement[] {
  const dealerEval = evaluateHand(dealerCards);

  return players.map((p) => {
    const pEval = evaluateHand(p.cards);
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
    } else if (pEval.bestTotal > dealerEval.bestTotal) {
      outcome = "win";
      payoutReturned = bet * 2;
    } else if (pEval.bestTotal === dealerEval.bestTotal) {
      outcome = "push";
      payoutReturned = bet;
    } else {
      outcome = "lose";
      payoutReturned = 0;
    }

    const newCredits = Math.max(0, Math.floor(p.remainingCreditsAfterBet + payoutReturned));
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
 * Settles all active hands in "Pozo / Todos contra Todos" mode.
 * Nearest to 21 without busting wins the entire pot (Natural Blackjack beats multi-card 21).
 * Ties split the pot equally using `Math.floor` (any odd remainder credit is distributed 1-by-1).
 * If every single player busts, bets are returned (`push`) so credits don't disappear with no house.
 */
export function settleRoundPotMode(
  players: readonly SettlePlayerInput[]
): PlayerRoundSettlement[] {
  if (players.length === 0) return [];

  const totalPot = players.reduce((sum, p) => sum + Math.floor(p.currentBet), 0);
  const evaluated = players.map((p) => ({
    input: p,
    eval: evaluateHand(p.cards),
  }));

  const valid = evaluated.filter((e) => !e.eval.isBust);

  // Everyone busted -> return each player's own bet cleanly
  if (valid.length === 0) {
    return players.map((p) => {
      const bet = Math.floor(p.currentBet);
      const newCredits = Math.max(0, Math.floor(p.remainingCreditsAfterBet + bet));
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

  // Natural Blackjack has rankScore 22, regular <= 21 has bestTotal
  const scoreOf = (ev: HandEvaluation) =>
    ev.isNaturalBlackjack ? 22 : ev.bestTotal;

  const bestRankScore = Math.max(...valid.map((e) => scoreOf(e.eval)));
  const winners = valid.filter((e) => scoreOf(e.eval) === bestRankScore);
  const winnerIds = new Set(winners.map((w) => w.input.playerId));

  const baseShare = Math.floor(totalPot / winners.length);
  let remainder = totalPot - baseShare * winners.length;

  return evaluated.map(({ input, eval: pEval }) => {
    const bet = Math.floor(input.currentBet);
    if (!winnerIds.has(input.playerId)) {
      const newCredits = Math.max(0, Math.floor(input.remainingCreditsAfterBet));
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
