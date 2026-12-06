export type SincroniaGameMode = "coop" | "versus" | "quick";

export type SincroniaPenaltyLevel = "suave" | "picante" | "absurda";

export type SincroniaPhase =
  | "lobby"
  | "countdown"
  | "active"
  | "round_won"
  | "game_over";

export interface SincroniaConfig {
  mode: "coop" | "quick";
  initialCredits: 1000 | 1500 | 2000;
  drainPerSecond: 10 | 15 | 25;
  missPenalty: 0 | 50 | 100 | 150;
  acceleratePerRound: boolean;
  penaltyLevel: SincroniaPenaltyLevel;
}

export interface SincroniaWordPair {
  step: number;
  wordA: string;
  wordB: string;
  playerAName: string;
  playerBName: string;
  matched: boolean;
  penaltyApplied: number;
}

export interface SincroniaPlayerPublic {
  id: string;
  name: string;
  isCreator: boolean;
  hasSubmittedWord: boolean;
  acceptedManualSync: boolean;
}

export interface SincroniaPlayerView {
  code: string;
  phase: SincroniaPhase;
  round: number;
  roundsWon: number;
  config: SincroniaConfig;
  creditsAtAnchor: number;
  anchorTimestamp: number;
  countdownEndsAt: number | null;
  activeDrainPerSecond: number;
  pairStep: number;
  currentPairInputs: {
    myWord: string | null;
    opponentSubmitted: boolean;
  };
  pairHistory: SincroniaWordPair[];
  me: {
    id: string;
    name: string;
    isCreator: boolean;
    acceptedManualSync: boolean;
  };
  opponent: SincroniaPlayerPublic | null;
  lastSyncedWord: string | null;
  assignedPenalty: string | null;
  updatedAt: number;
}

export type SincroniaActionPayload =
  | { type: "update_config"; config: Partial<SincroniaConfig> }
  | { type: "start_match"; config?: Partial<SincroniaConfig> }
  | { type: "begin_active_phase" }
  | { type: "submit_word"; word: string }
  | { type: "accept_manual_sync" }
  | { type: "next_round" }
  | { type: "timeout_zero" }
  | { type: "reroll_penalty" }
  | { type: "reset_to_lobby" }
  | { type: "kick_opponent" }
  | { type: "leave" };
