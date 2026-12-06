export type HigherLowerCategoryId =
  | "google_searches"
  | "game_sales"
  | "followers"
  | "box_office"
  | "power_level"
  | "population"
  | "mixto";

export interface HigherLowerPair {
  a: HigherLowerItem;
  b: HigherLowerItem;
}

export interface HigherLowerItem {
  id: string;
  name: string;
  subtitle: string;
  categoryId: HigherLowerCategoryId;
  categoryLabel: string;
  unitLabel: string;
  value: number;
  displayValue: string;
}

export interface HigherLowerPublicItem {
  id: string;
  name: string;
  subtitle: string;
  categoryId: HigherLowerCategoryId;
  categoryLabel: string;
  unitLabel: string;
  /** Null while hidden as the challenger item B */
  value: number | null;
  displayValue: string | null;
}

export type HigherLowerPhase = "lobby" | "playing" | "finished";

export type HigherLowerPlayMode = "ffa" | "teams";
export type HigherLowerTeamId = "A" | "B";

export interface HigherLowerConfig {
  categoryId: HigherLowerCategoryId | null;
  lives: 1 | 3;
  playMode: HigherLowerPlayMode;
}

export interface HigherLowerOpponentProgress {
  id: string;
  name: string;
  isCreator: boolean;
  isMe?: boolean;
  team: HigherLowerTeamId;
  currentIndex: number;
  currentStreak: number;
  bestStreak: number;
  correctCount: number;
  livesLeft: number;
  finished: boolean;
}

export interface HigherLowerLastAnswer {
  itemName: string;
  displayValue: string;
  correct: boolean;
  choice: "higher" | "lower";
}

export interface HigherLowerPlayerView {
  code: string;
  phase: HigherLowerPhase;
  config: HigherLowerConfig;
  deckLength: number;
  creatorName: string;
  me: {
    id: string;
    name: string;
    isCreator: boolean;
    team: HigherLowerTeamId;
    currentIndex: number;
    currentStreak: number;
    bestStreak: number;
    correctCount: number;
    livesLeft: number;
    finished: boolean;
    currentItem: HigherLowerPublicItem | null;
    nextItem: HigherLowerPublicItem | null;
    lastAnswer: HigherLowerLastAnswer | null;
  };
  players: HigherLowerOpponentProgress[];
  opponent: HigherLowerOpponentProgress | null;
  teamScores: {
    A: { totalBestStreak: number; totalCorrect: number; members: number };
    B: { totalBestStreak: number; totalCorrect: number; members: number };
  } | null;
  winnerId: string | null;
  winnerTeam: HigherLowerTeamId | null;
  winnerName: string | null;
  isTie: boolean;
  updatedAt: number;
}

export type HigherLowerActionPayload =
  | { type: "update_config"; config: Partial<HigherLowerConfig> }
  | { type: "switch_team"; team?: HigherLowerTeamId }
  | { type: "start_match"; config?: Partial<HigherLowerConfig> }
  | { type: "answer"; choice: "higher" | "lower" }
  | { type: "reset_to_lobby" }
  | { type: "kick_opponent" }
  | { type: "kick_player"; targetId: string }
  | { type: "leave" };
