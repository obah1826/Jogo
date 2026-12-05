export type WavelengthPhase =
  | "lobby"
  | "giving_clue"
  | "guessing"
  | "reveal"
  | "game_over";

export type WavelengthScoreMode = "coop" | "versus";

export interface WavelengthSpectrum {
  id: string;
  leftLabel: string;
  rightLabel: string;
  category: string;
}

export interface WavelengthConfig {
  scoreMode: WavelengthScoreMode;
  totalTurns: 4 | 6 | 8 | 10;
  selectedPacks: string[];
}

export interface WavelengthPlayerPublic {
  id: string;
  name: string;
  score: number;
  isCreator: boolean;
}

export interface WavelengthTurnResult {
  turnNumber: number;
  spectrum: WavelengthSpectrum;
  clue: string;
  psychicName: string;
  guesserName: string;
  targetPosition: number;
  guessPosition: number;
  pointsAwarded: 0 | 2 | 3 | 4;
  psychicBonus: number;
}

export interface WavelengthSelfView {
  id: string;
  name: string;
  score: number;
  isCreator: boolean;
  role: "psychic" | "guesser" | null;
}

export interface WavelengthPlayerView {
  code: string;
  phase: WavelengthPhase;
  turnNumber: number;
  config: WavelengthConfig;
  customSpectrumsCount: number;
  me: WavelengthSelfView;
  opponent: WavelengthPlayerPublic | null;
  psychicId: string | null;
  psychicName: string | null;
  guesserId: string | null;
  guesserName: string | null;
  currentSpectrum: WavelengthSpectrum | null;
  currentClue: string | null;
  /** Only populated for the Psychic during turn, or for everyone on reveal/game_over */
  targetPosition: number | null;
  guessPosition: number;
  lastTurnResult: WavelengthTurnResult | null;
  coopScore: number;
  history: WavelengthTurnResult[];
  updatedAt: number;
}

export type WavelengthActionPayload =
  | {
      type: "update_config";
      config?: Partial<WavelengthConfig>;
      customSpectrums?: WavelengthSpectrum[];
    }
  | {
      type: "start_match";
      config?: Partial<WavelengthConfig>;
      customSpectrums?: WavelengthSpectrum[];
    }
  | { type: "reroll_spectrum" }
  | { type: "submit_clue"; clue: string }
  | { type: "move_needle"; position: number }
  | { type: "lock_guess"; position: number }
  | { type: "next_turn" }
  | { type: "reset_to_lobby" }
  | { type: "kick_opponent" }
  | { type: "leave" };
