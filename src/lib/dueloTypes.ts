export type DueloPhase = "lobby" | "playing" | "round_over" | "match_over";

export type DueloVisibilityMode = "own_secret" | "headband";
export type DueloPlayMode = "ffa" | "teams";
export type DueloTeamId = "A" | "B";

export interface DueloCharacter {
  id: string;
  name: string;
  imageUrl: string | null;
  franchise: string;
  subtitle?: string;
}

export interface DueloConfig {
  visibilityMode: DueloVisibilityMode;
  playMode: DueloPlayMode;
  targetWins: 1 | 2 | 3;
  maxWrongGuesses: 0 | 1 | 3;
  showFranchiseHint: boolean;
}

export interface DueloPlayerPublic {
  id: string;
  name: string;
  score: number;
  wrongGuessesThisRound: number;
  team: DueloTeamId;
  eliminatedThisRound: boolean;
  isCreator: boolean;
  isMe?: boolean;
}

export interface DueloVisibleCard {
  playerId: string;
  playerName: string;
  team: DueloTeamId;
  character: DueloCharacter;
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
  team: DueloTeamId;
  eliminatedThisRound: boolean;
  isCreator: boolean;
  visibleCharacter: DueloCharacter | null;
  visibleOwner: "mine" | "opponent" | null;
  visibleCards: DueloVisibleCard[];
  targetPlayerName: string | null;
  targetFranchiseHint: string | null;
}

export interface DueloPlayerView {
  code: string;
  phase: DueloPhase;
  round: number;
  themeLabel: string;
  wordPoolCount: number;
  config: DueloConfig;
  creatorName: string;
  me: DueloSelfView;
  players: DueloPlayerPublic[];
  opponent: DueloPlayerPublic | null;
  teamScores: { A: number; B: number } | null;
  turnPlayerId: string | null;
  questions: DueloQuestionEntry[];
  guesses: DueloGuessAttempt[];
  roundWinnerId: string | null;
  roundWinnerTeam: DueloTeamId | null;
  roundWinnerName: string | null;
  roundWinReason: "guessed" | "conceded" | "opponent_out_of_guesses" | null;
  matchWinnerId: string | null;
  matchWinnerTeam: DueloTeamId | null;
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
  | { type: "switch_team"; team?: DueloTeamId }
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
  | { type: "concede_round"; winnerId?: string }
  | { type: "next_round" }
  | { type: "reset_to_lobby" }
  | { type: "kick_opponent" }
  | { type: "kick_player"; targetId: string }
  | { type: "leave" };
