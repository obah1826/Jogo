export type BlindRankingPhase = "lobby" | "playing" | "finished";

export type BlindRankingDeckMode = "shared" | "random";

export interface BlindRankingItem {
  id: string;
  name: string;
  imageUrl: string | null;
  franchise: string;
}

export interface BlindRankingConfig {
  slotsCount: 5 | 10;
  deckMode: BlindRankingDeckMode;
  criterion: string;
}

export interface BlindRankingPlayerPublic {
  id: string;
  name: string;
  isCreator: boolean;
  placedCount: number;
  finished: boolean;
  slots: Array<BlindRankingItem | null> | null;
  disasterVotes: number;
}

export interface BlindRankingPlayerView {
  code: string;
  phase: BlindRankingPhase;
  themeLabel: string;
  wordPoolCount: number;
  config: BlindRankingConfig;
  me: {
    id: string;
    name: string;
    isCreator: boolean;
    placedCount: number;
    finished: boolean;
    currentItem: BlindRankingItem | null;
    slots: Array<BlindRankingItem | null>;
    votedDisasterForId: string | null;
  };
  players: BlindRankingPlayerPublic[];
  updatedAt: number;
}

export type BlindRankingActionPayload =
  | {
      type: "update_config";
      config?: Partial<BlindRankingConfig>;
      themeLabel?: string;
      wordPool?: BlindRankingItem[];
    }
  | {
      type: "start_match";
      config?: Partial<BlindRankingConfig>;
      themeLabel?: string;
      wordPool?: BlindRankingItem[];
    }
  | { type: "place_item"; slotIndex: number }
  | { type: "vote_disaster"; targetPlayerId: string }
  | { type: "reset_to_lobby" }
  | { type: "kick_player"; playerId: string }
  | { type: "leave" };
