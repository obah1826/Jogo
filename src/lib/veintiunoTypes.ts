import {
  AceChoicesMap,
  AceOptionInfo,
  BlackjackCard,
  BlackjackGameMode,
  BlackjackVictoryMode,
  HandStatus,
  InitialCreditsOption,
  MaxRoundsOption,
  MinBetOption,
  RoundOutcomeKind,
} from "./blackjackEngine";

export type VeintiunoRoomPhase =
  | "lobby"
  | "betting"
  | "playing"
  | "settlement"
  | "finished";

export interface VeintiunoRoomConfig {
  gameMode: BlackjackGameMode;
  initialCredits: InitialCreditsOption;
  minBet: MinBetOption;
  victoryMode: BlackjackVictoryMode;
  maxRounds: MaxRoundsOption;
  allowDoubleDown: boolean;
}

export interface VeintiunoHandPublic {
  bet: number;
  doubled: boolean;
  status: HandStatus;
  /** True when rival cards are face-down (e.g. Pozo / Todos contra Todos before settlement) */
  cardsHidden: boolean;
  cardCount: number;
  /** Populated for `me`, for everyone in `dealer` mode, and for all players once `phase === "settlement"` */
  cards: BlackjackCard[];
  /** Single chosen integer score string ("19", "20", etc.), or null when `cardsHidden` is true */
  displayScore: string | null;
  aceChoices: AceChoicesMap;
  aceOptions: AceOptionInfo[];
  outcome: RoundOutcomeKind | null;
  netDelta: number | null;
  newlyEliminated: boolean;
}

export interface VeintiunoLastRoundSummary {
  roundNumber: number;
  outcome: RoundOutcomeKind;
  netDelta: number;
  scoreLabel: string;
}

export interface VeintiunoPlayerPublic {
  id: string;
  seat: number;
  name: string;
  isCreator: boolean;
  credits: number;
  lastBet: number;
  eliminated: boolean;
  eliminatedAtRound: number | null;
  betConfirmed: boolean;
  betDraft: number;
  currentStreak: number;
  bestStreak: number;
  blackjacksCount: number;
  biggestWin: number;
  handsWon: number;
  hand: VeintiunoHandPublic | null;
  lastRoundResult: VeintiunoLastRoundSummary | null;
}

export interface VeintiunoDealerView {
  revealed: boolean;
  cardCount: number;
  /** Visible cards (1st card before settlement; all cards at settlement) */
  visibleCards: Array<BlackjackCard | null>;
  displayScore: string;
  isBust: boolean;
  isNaturalBlackjack: boolean;
}

export interface VeintiunoPotVoteOption {
  amount: number;
  label: string;
  isCapAllIn: boolean;
  locked: boolean;
  lockedReason: string | null;
  votes: number;
  voterNames: string[];
}

export interface VeintiunoPotVotingView {
  minStake: number;
  maxStake: number;
  limitingPlayerNames: string[];
  options: VeintiunoPotVoteOption[];
  leadingStake: number;
}

export interface VeintiunoPlayerView {
  code: string;
  phase: VeintiunoRoomPhase;
  roundNumber: number;
  config: VeintiunoRoomConfig;
  potStake: number;
  potVoting: VeintiunoPotVotingView | null;
  totalPot: number;
  shoeRemaining: number;
  reshuffledThisRound: boolean;
  activeTurnPlayerId: string | null;
  isRoundFinal: boolean;
  dealer: VeintiunoDealerView | null;
  me: VeintiunoPlayerPublic;
  players: VeintiunoPlayerPublic[];
  updatedAt: number;
}

export type VeintiunoActionPayload =
  | { type: "update_config"; config: Partial<VeintiunoRoomConfig> }
  | { type: "start_match" }
  | { type: "set_bet"; amount: number; confirm?: boolean }
  | { type: "set_ace_value"; cardId: string; value: 1 | 11 }
  | { type: "hit" }
  | { type: "stand" }
  | { type: "double_down" }
  | { type: "next_round" }
  | { type: "rematch" }
  | { type: "reset_to_lobby" }
  | { type: "kick_player"; targetId: string }
  | { type: "leave" };
