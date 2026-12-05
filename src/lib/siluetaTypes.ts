export type SiluetaPhase = "lobby" | "playing" | "round_over" | "game_over";

export type SiluetaVisualMode = "pixelado" | "zoom_out" | "silueta" | "mixto";

export type SiluetaRoundVisualMode = "pixelado" | "zoom_out" | "silueta";

export interface SiluetaCharacter {
  id: string;
  name: string;
  imageUrl: string;
  franchise: string;
  subtitle?: string;
}

export interface SiluetaConfig {
  visualMode: SiluetaVisualMode;
  totalRounds: 5 | 8 | 10 | 15;
  autocompleteHints: boolean;
  showFranchiseHint: boolean;
}

export interface SiluetaGuessEntry {
  attemptNumber: 1 | 2 | 3;
  text: string;
  correct: boolean;
  skipped?: boolean;
}

export type SiluetaPlayerRoundStatus = "guessing" | "guessed" | "failed";

export interface SiluetaPlayerPublic {
  id: string;
  name: string;
  score: number;
  streak: number;
  bestStreak: number;
  correctCount: number;
  isCreator: boolean;
  roundStatus: SiluetaPlayerRoundStatus;
  attemptsUsed: number;
  pointsEarnedThisRound: number;
}

export interface SiluetaSelfView {
  id: string;
  name: string;
  score: number;
  streak: number;
  bestStreak: number;
  correctCount: number;
  isCreator: boolean;
  roundStatus: SiluetaPlayerRoundStatus;
  attemptsUsed: number;
  maxAttempts: 3;
  availablePoints: 300 | 200 | 100 | 0;
  guesses: SiluetaGuessEntry[];
  pointsEarnedThisRound: number;
}

export interface SiluetaZoomAnchor {
  x: number;
  y: number;
}

export interface SiluetaRoundSummary {
  round: number;
  character: SiluetaCharacter;
  roundVisualMode: SiluetaRoundVisualMode;
}

export interface SiluetaPlayerView {
  code: string;
  phase: SiluetaPhase;
  round: number;
  themeLabel: string;
  wordPoolCount: number;
  poolNames: string[];
  config: SiluetaConfig;
  me: SiluetaSelfView;
  players: SiluetaPlayerPublic[];
  roundVisualMode: SiluetaRoundVisualMode;
  zoomAnchor: SiluetaZoomAnchor;
  rerollNonce: number;
  franchiseHint: string | null;
  /** Only populated once me has finished guessing or phase is round_over/game_over */
  revealedCharacter: SiluetaCharacter | null;
  history: SiluetaRoundSummary[];
  updatedAt: number;
}

export type SiluetaActionPayload =
  | {
      type: "update_config";
      config?: Partial<SiluetaConfig>;
      themeLabel?: string;
      wordPool?: SiluetaCharacter[];
    }
  | {
      type: "start_match";
      config?: Partial<SiluetaConfig>;
      themeLabel?: string;
      wordPool?: SiluetaCharacter[];
    }
  | { type: "submit_guess"; guessText: string }
  | { type: "skip_attempt" }
  | { type: "reroll_character" }
  | { type: "force_end_round" }
  | { type: "next_round" }
  | { type: "play_again" }
  | { type: "reset_to_lobby" }
  | { type: "kick_player"; playerId: string }
  | { type: "leave" };
