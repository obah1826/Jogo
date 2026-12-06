export type WavelengthPhase =
  | "lobby"
  | "giving_clue"
  | "guessing"
  | "reveal"
  | "game_over";

export type WavelengthScoreMode = "coop" | "versus" | "teams";
export type WavelengthTeamId = "A" | "B";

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
  isMe?: boolean;
  team: WavelengthTeamId;
  hasLockedGuess: boolean;
}

export interface WavelengthGuesserEntry {
  playerId: string;
  name: string;
  team: WavelengthTeamId;
  position: number;
  pointsAwarded: 0 | 2 | 3 | 4;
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
  guesses: WavelengthGuesserEntry[];
}

export interface WavelengthSelfView {
  id: string;
  name: string;
  score: number;
  isCreator: boolean;
  team: WavelengthTeamId;
  role: "psychic" | "guesser" | null;
  myGuessPosition: number;
  hasLockedGuess: boolean;
}

export interface WavelengthPlayerView {
  code: string;
  phase: WavelengthPhase;
  turnNumber: number;
  config: WavelengthConfig;
  customSpectrumsCount: number;
  creatorName: string;
  me: WavelengthSelfView;
  players: WavelengthPlayerPublic[];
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
  lockedCount: number;
  totalGuessersCount: number;
  lastTurnResult: WavelengthTurnResult | null;
  coopScore: number;
  teamScores: { A: number; B: number } | null;
  winnerId: string | null;
  winnerTeam: WavelengthTeamId | null;
  winnerName: string | null;
  isTie: boolean;
  history: WavelengthTurnResult[];
  updatedAt: number;
}

export type WavelengthActionPayload =
  | {
      type: "update_config";
      config?: Partial<WavelengthConfig>;
      customSpectrums?: WavelengthSpectrum[];
    }
  | { type: "switch_team"; team?: WavelengthTeamId }
  | {
      type: "start_match";
      config?: Partial<WavelengthConfig>;
      customSpectrums?: WavelengthSpectrum[];
    }
  | { type: "reroll_spectrum" }
  | { type: "submit_clue"; clue: string }
  | { type: "move_needle"; position: number }
  | { type: "lock_guess"; position: number }
  | { type: "reveal_now" }
  | { type: "next_turn" }
  | { type: "reset_to_lobby" }
  | { type: "kick_opponent" }
  | { type: "kick_player"; targetId: string }
  | { type: "leave" };
