export type DueloPhase = "lobby" | "playing" | "round_over" | "match_over";

export type DueloVisibilityMode = "own_secret" | "headband";

export interface DueloCharacter {
  id: string;
  name: string;
  imageUrl: string | null;
  franchise: string;
  subtitle?: string;
}

export interface DueloConfig {
  visibilityMode: DueloVisibilityMode;
  targetWins: 1 | 2 | 3;
  maxWrongGuesses: 0 | 1 | 3;
  showFranchiseHint: boolean;
}

export interface DueloPlayerPublic {
  id: string;
  name: string;
  score: number;
  wrongGuessesThisRound: number;
  isCreator: boolean;
}

export interface DueloQuestionEntry {
  id: string;
  round: number;
  askerId: string;
  askerName: string;
  text: string;
  answer: "yes" | "no" | "maybe" | null;
  createdAt: number;
}

export interface DueloGuessAttempt {
  id: string;
  guesserId: string;
  guesserName: string;
  guessText: string;
  correct: boolean;
  createdAt: number;
}

export interface DueloRevealedAssignment {
  playerId: string;
  playerName: string;
  character: DueloCharacter;
}

export interface DueloSelfView {
  id: string;
  name: string;
  score: number;
  wrongGuessesThisRound: number;
  isCreator: boolean;
  visibleCharacter: DueloCharacter | null;
  visibleOwner: "mine" | "opponent" | null;
  targetFranchiseHint: string | null;
}

export interface DueloPlayerView {
  code: string;
  phase: DueloPhase;
  round: number;
  themeLabel: string;
  wordPoolCount: number;
  config: DueloConfig;
  me: DueloSelfView;
  opponent: DueloPlayerPublic | null;
  turnPlayerId: string | null;
  questions: DueloQuestionEntry[];
  guesses: DueloGuessAttempt[];
  roundWinnerId: string | null;
  roundWinnerName: string | null;
  roundWinReason: "guessed" | "conceded" | "opponent_out_of_guesses" | null;
  matchWinnerId: string | null;
  matchWinnerName: string | null;
  revealedCharacters: DueloRevealedAssignment[];
  updatedAt: number;
}

export type DueloActionPayload =
  | {
      type: "update_config";
      config?: Partial<DueloConfig>;
      themeLabel?: string;
      wordPool?: DueloCharacter[];
    }
  | {
      type: "start_match";
      config?: Partial<DueloConfig>;
      themeLabel?: string;
      wordPool?: DueloCharacter[];
    }
  | { type: "ask_question"; text: string }
  | {
      type: "answer_question";
      questionId: string;
      answer: "yes" | "no" | "maybe";
    }
  | { type: "submit_guess"; guessText: string }
  | { type: "concede_round" }
  | { type: "next_round" }
  | { type: "reset_to_lobby" }
  | { type: "kick_opponent" }
  | { type: "leave" };
