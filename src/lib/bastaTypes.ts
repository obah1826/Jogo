import { BastaPackId } from "@/data/bastaCategories";

export type BastaRoomPhase = "lobby" | "playing" | "round_end" | "results";
export type BastaMode = "lives" | "fiesta";
export type BastaTurnSeconds = 8 | 10 | 15;
export type BastaLivesOption = 1 | 3 | 5;
export type BastaFiestaRoundsOption = 5 | 10 | 15;

export interface BastaRoomConfig {
  selectedPacks: BastaPackId[];
  customCategories: string[];
  turnSeconds: BastaTurnSeconds;
  mode: BastaMode;
  livesCount: BastaLivesOption;
  fiestaRounds: BastaFiestaRoundsOption;
  excludeDifficult: boolean;
}

export interface BastaPlayerPublic {
  id: string;
  name: string;
  isCreator: boolean;
  lives: number;
  penalties: number;
  wordsCount: number;
  eliminated: boolean;
}

export interface BastaLastMove {
  playerId: string;
  playerName: string;
  letter: string;
  word: string | null;
}

export type BastaRoundEndInfo =
  | {
      kind: "timeout";
      loserId: string;
      loserName: string;
      matchWillEnd: boolean;
    }
  | {
      kind: "board_cleared";
      wordsInRound: number;
    }
  | {
      kind: "challenge";
      offenderId: string;
      offenderName: string;
      letter: string;
      word: string | null;
      matchWillEnd: boolean;
    };

export interface BastaLongestRound {
  count: number;
  category: string;
}

export interface BastaPlayerView {
  code: string;
  phase: BastaRoomPhase;
  roundNumber: number;
  config: BastaRoomConfig;
  availableCategoriesCount: number;
  activeLetters: string[];
  currentCategory: string;
  usedLetters: string[];
  currentPlayerId: string | null;
  currentPlayerName: string | null;
  lastMove: BastaLastMove | null;
  challengeVoteCount: number;
  challengeRequiredCount: number;
  hasChallengedLastMove: boolean;
  isPaused: boolean;
  pausedByName: string | null;
  turnEndsAt: number | null;
  pausedRemainingMs: number | null;
  roundEnd: BastaRoundEndInfo | null;
  totalWords: number;
  letterUsage: Record<string, number>;
  longestRound: BastaLongestRound;
  serverNow: number;
  me: {
    id: string;
    name: string;
    isCreator: boolean;
    lives: number;
    penalties: number;
    eliminated: boolean;
    isMyTurn: boolean;
  };
  players: BastaPlayerPublic[];
  updatedAt: number;
}

export type BastaActionPayload =
  | { type: "update_config"; config: Partial<BastaRoomConfig> }
  | { type: "start_match"; config?: Partial<BastaRoomConfig> }
  | { type: "press_letter"; letter: string; word?: string }
  | { type: "skip_category" }
  | { type: "toggle_pause" }
  | { type: "challenge_last_move" }
  | { type: "next_round" }
  | { type: "check_clock" }
  | { type: "reset_to_lobby" }
  | { type: "kick_player"; playerId: string }
  | { type: "leave" };
