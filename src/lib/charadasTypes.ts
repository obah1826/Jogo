export type CharadasPhase =
  | "lobby"
  | "turn_ready"
  | "turn_active"
  | "turn_summary"
  | "game_over";

export type CharadasGameMode = "individual" | "teams";
export type CharadasTurnStyle = "streak" | "single";
export type CharadasTeam = "A" | "B";

export interface CharadasWordItem {
  id: string;
  name: string;
  imageUrl: string | null;
  franchise: string;
}

export interface CharadasConfig {
  gameMode: CharadasGameMode;
  turnStyle: CharadasTurnStyle;
  turnSeconds: 45 | 60 | 90 | 120;
  totalRounds: 1 | 2 | 3;
  allowSkips: boolean;
}

export interface CharadasPlayerPublic {
  id: string;
  name: string;
  team: CharadasTeam;
  score: number;
  isCreator: boolean;
}

export interface CharadasTurnWordLog {
  word: CharadasWordItem;
  status: "guessed" | "skipped" | "timeout";
  guessedByName: string | null;
}

export interface CharadasTurnSummary {
  round: number;
  actorId: string;
  actorName: string;
  actorTeam: CharadasTeam;
  pointsEarned: number;
  words: CharadasTurnWordLog[];
}

export interface CharadasSelfView {
  id: string;
  name: string;
  team: CharadasTeam;
  score: number;
  isCreator: boolean;
  isCurrentActor: boolean;
  canGuess: boolean;
  skipsLeft: number;
  maxSkips: number;
  currentWord: CharadasWordItem | null;
}

export interface CharadasPlayerView {
  code: string;
  phase: CharadasPhase;
  round: number;
  turnIndex: number;
  totalTurnsInRound: number;
  themeLabel: string;
  wordPoolCount: number;
  config: CharadasConfig;
  me: CharadasSelfView;
  players: CharadasPlayerPublic[];
  teamScores: { A: number; B: number };
  currentActor: CharadasPlayerPublic | null;
  turnEndsAt: number | null;
  activeTurnLogs: CharadasTurnWordLog[];
  lastTurnSummary: CharadasTurnSummary | null;
  updatedAt: number;
}

export type CharadasActionPayload =
  | {
      type: "update_config";
      config?: Partial<CharadasConfig>;
      themeLabel?: string;
      wordPool?: CharadasWordItem[];
    }
  | { type: "switch_team"; team?: CharadasTeam }
  | {
      type: "start_match";
      config?: Partial<CharadasConfig>;
      themeLabel?: string;
      wordPool?: CharadasWordItem[];
    }
  | { type: "begin_turn" }
  | { type: "mark_guessed"; guesserId?: string }
  | { type: "skip_word" }
  | { type: "submit_guess"; guessText: string }
  | { type: "end_turn" }
  | { type: "next_turn" }
  | { type: "reset_to_lobby" }
  | { type: "kick_player"; playerId: string }
  | { type: "leave" };
