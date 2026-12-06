export type BombaPhase = "lobby" | "active" | "exploded" | "finished";

export type BombaPace = "fast" | "normal" | "long";

export interface BombaConfig {
  livesPerPlayer: 1 | 3;
  pace: BombaPace;
  categoryIds: string[];
}

export interface BombaPlayerPublic {
  id: string;
  name: string;
  isCreator: boolean;
  lives: number;
  eliminated: boolean;
  passesCount: number;
  explosionsCount: number;
}

export interface BombaLastPass {
  word: string;
  byPlayerId: string;
  byPlayerName: string;
}

export interface BombaPlayerView {
  code: string;
  phase: BombaPhase;
  round: number;
  config: BombaConfig;
  currentPrompt: string;
  holderPlayerId: string | null;
  holderName: string | null;
  usedWords: string[];
  rejectedWords: string[];
  lastPass: BombaLastPass | null;
  challengeVoteCount: number;
  challengeRequiredCount: number;
  hasChallengedLastPass: boolean;
  lastEvent: string | null;
  lastVictimName: string | null;
  lastSurvivorName: string | null;
  roundStartedAt: number | null;
  /** Coarse fuse stage (0..3) without leaking exact explosion timestamp */
  fuseStage: 0 | 1 | 2 | 3;
  me: {
    id: string;
    name: string;
    isCreator: boolean;
    lives: number;
    eliminated: boolean;
    isHolder: boolean;
  };
  players: BombaPlayerPublic[];
  updatedAt: number;
}

export type BombaActionPayload =
  | { type: "update_config"; config: Partial<BombaConfig> }
  | { type: "start_match"; config?: Partial<BombaConfig> }
  | { type: "next_round" }
  | { type: "pass_bomb"; word?: string }
  | { type: "challenge_last_pass" }
  | { type: "check_fuse" }
  | { type: "reset_to_lobby" }
  | { type: "kick_player"; playerId: string }
  | { type: "leave" };
