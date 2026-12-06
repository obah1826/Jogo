export const TIER_RANKS = ["S", "A", "B", "C", "D"] as const;
export type TierRank = (typeof TIER_RANKS)[number];

export type TierListPhase =
  | "lobby"
  | "ranking"
  | "presenting"
  | "voting"
  | "finished";

export interface TierListItem {
  id: string;
  name: string;
  imageUrl: string | null;
  franchise: string;
}

export interface TierListConfig {
  itemsCount: 6 | 8 | 10;
  criterion: string;
  defenseSeconds: 0 | 30 | 45;
}

export type TierAssignments = Record<string, TierRank>;

export interface TierListPlayerPublic {
  id: string;
  name: string;
  isCreator: boolean;
  locked: boolean;
  assignedCount: number;
  tiers: Record<TierRank, TierListItem[]> | null;
  votes: number;
  hasVoted: boolean;
}

export interface TierListPlayerView {
  code: string;
  phase: TierListPhase;
  round: number;
  themeLabel: string;
  wordPoolCount: number;
  config: TierListConfig;
  items: TierListItem[];
  presenterIndex: number;
  defenseEndsAt: number | null;
  tiebreakWinnerId: string | null;
  tiebreakReason: string | null;
  me: {
    id: string;
    name: string;
    isCreator: boolean;
    locked: boolean;
    assignments: TierAssignments;
    votedForPlayerId: string | null;
  };
  players: TierListPlayerPublic[];
  updatedAt: number;
}

export type TierListActionPayload =
  | {
      type: "update_config";
      config?: Partial<TierListConfig>;
      themeLabel?: string;
      wordPool?: TierListItem[];
    }
  | {
      type: "start_battle";
      config?: Partial<TierListConfig>;
      themeLabel?: string;
      wordPool?: TierListItem[];
    }
  | {
      type: "assign_tier";
      itemId: string;
      tier: TierRank | null;
    }
  | { type: "lock_ranking" }
  | { type: "force_presentations" }
  | { type: "next_presenter" }
  | { type: "cast_vote"; targetPlayerId: string }
  | { type: "finish_voting" }
  | { type: "reset_to_lobby" }
  | { type: "kick_player"; playerId: string }
  | { type: "leave" };
