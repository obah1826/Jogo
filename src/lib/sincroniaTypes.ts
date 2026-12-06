export type SincroniaGameMode = "coop" | "versus" | "quick" | "teams";

export type SincroniaPenaltyLevel = "suave" | "picante" | "absurda";

export type SincroniaPhase =
  | "lobby"
  | "countdown"
  | "active"
  | "round_won"
  | "game_over";

export interface SincroniaConfig {
  mode: "coop" | "quick" | "teams";
  initialCredits: 1000 | 1500 | 2000;
  drainPerSecond: 10 | 15 | 25;
  missPenalty: 0 | 50 | 100 | 150;
  acceleratePerRound: boolean;
  penaltyLevel: SincroniaPenaltyLevel;
  teamsDurationSeconds: 60 | 90 | 120;
  teamsMissPenalty: 0 | 25 | 50;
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
  score: number;
  syncCount: number;
  missCount: number;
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
  teamsEndsAt: number | null;
  graceEndsAt: number | null;
  manualSyncEndsAt: number | null;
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
    score: number;
    syncCount: number;
    missCount: number;
    missesThisWord: number;
  };
  opponent: SincroniaPlayerPublic | null;
  players: SincroniaPlayerPublic[];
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
  | { type: "team_sync_hit" }
  | { type: "team_miss" }
  | { type: "teams_time_up" }
  | { type: "next_round" }
  | { type: "timeout_zero" }
  | { type: "reroll_penalty" }
  | { type: "reset_to_lobby" }
  | { type: "kick_player"; playerId: string }
  | { type: "kick_opponent" }
  | { type: "leave" };
