export type CifraPhase = "lobby" | "guessing" | "betting" | "reveal" | "finished";

export type CifraTimerSeconds = 0 | 20 | 30 | 45;

export type CifraWinRule = "not_over" | "closest";

export interface CifraConfig {
  totalRounds: 5 | 7 | 9;
  timerSeconds: CifraTimerSeconds;
  winRule: CifraWinRule;
  categoryIds: string[];
}

export interface CifraQuestion {
  id: string;
  categoryId: string;
  question: string;
  answer: number;
  unit: string;
  fact: string;
  /** Optional hint for number formatting */
  decimals?: number;
}

export interface CifraBetSlot {
  /** Unique slot ID: "under" for 'Menor que todas' or "guess-<index>" */
  id: string;
  kind: "under" | "guess";
  /** Null when kind === "under" */
  value: number | null;
  /** Names of players who submitted this exact value */
  authorIds: string[];
  authorNames: string[];
  /** Payout multiplier (e.g. 2 means 2:1) */
  odds: number;
  /** Total chips placed on this slot by all players (revealed during betting/reveal) */
  totalChips: number;
  /** Players who bet on this slot */
  bettors: Array<{
    playerId: string;
    playerName: string;
    freeChips: number;
    bonusChips: number;
  }>;
  isWinner: boolean;
}

export interface CifraPlayerRoundResult {
  playerId: string;
  playerName: string;
  guess: number | null;
  wasClosest: boolean;
  wasExact: boolean;
  closestBonus: number;
  exactBonus: number;
  freeBetWin: number;
  bonusBetDelta: number;
  netDelta: number;
  newScore: number;
}

export interface CifraPlayerPublic {
  id: string;
  name: string;
  isCreator: boolean;
  score: number;
  hasSubmittedGuess: boolean;
  hasLockedBets: boolean;
  closestWins: number;
  exactHits: number;
  lastNetDelta: number | null;
}

export interface CifraMyBet {
  slotId: string;
  freeChips: number;
  bonusChips: number;
}

export interface CifraPlayerView {
  code: string;
  phase: CifraPhase;
  round: number;
  config: CifraConfig;
  question: {
    id: string;
    categoryId: string;
    categoryLabel: string;
    question: string;
    unit: string;
    decimals: number;
    /** Only populated in "reveal" and "finished" phases */
    answer: number | null;
    fact: string | null;
  } | null;
  phaseStartedAt: number | null;
  phaseEndsAt: number | null;
  /** Sorted betting slots (populated in "betting" and "reveal") */
  slots: CifraBetSlot[];
  winningSlotId: string | null;
  roundResults: CifraPlayerRoundResult[];
  guessedCount: number;
  lockedBetsCount: number;
  me: {
    id: string;
    name: string;
    isCreator: boolean;
    score: number;
    myGuess: number | null;
    hasSubmittedGuess: boolean;
    myBets: CifraMyBet[];
    hasLockedBets: boolean;
    /** Max extra bonus chips this player can risk from their score this round */
    maxBonusChips: number;
  };
  players: CifraPlayerPublic[];
  updatedAt: number;
}

export type CifraActionPayload =
  | { type: "update_config"; config: Partial<CifraConfig> }
  | { type: "start_match"; config?: Partial<CifraConfig> }
  | { type: "submit_guess"; value: number }
  | { type: "advance_to_betting" }
  | {
      type: "submit_bets";
      bets: Array<{ slotId: string; freeChips: number; bonusChips: number }>;
    }
  | { type: "advance_to_reveal" }
  | { type: "next_round" }
  | { type: "check_timer" }
  | { type: "reset_to_lobby" }
  | { type: "kick_player"; playerId: string }
  | { type: "leave" };
