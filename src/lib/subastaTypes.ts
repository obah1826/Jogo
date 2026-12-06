export type SubastaPhase =
  | "lobby"
  | "bidding"
  | "round_result"
  | "completed";

export type SubastaBidMode = "secret" | "turns";

export interface SubastaCharacter {
  id: string;
  name: string;
  imageUrl: string | null;
  franchise: string;
  subtitle?: string;
}

export interface SubastaPick {
  character: SubastaCharacter;
  pricePaid: number;
  round: number;
}

export interface SubastaConfig {
  bidMode: SubastaBidMode;
  startingBudget: 500 | 1000 | 2000;
  teamSize: 3 | 5 | 7;
}

export interface SubastaPlayerPublic {
  id: string;
  name: string;
  budget: number;
  picks: SubastaPick[];
  skipsLeft: number;
  isCreator: boolean;
  isMe?: boolean;
  hasSubmittedSecretBid: boolean;
  hasPassedThisRound: boolean;
  needsMorePicks: boolean;
}

export interface SubastaSelfView {
  id: string;
  name: string;
  budget: number;
  picks: SubastaPick[];
  skipsLeft: number;
  maxSkips: number;
  isCreator: boolean;
  mySecretBid: number | null;
  hasSubmittedSecretBid: boolean;
  hasPassedThisRound: boolean;
  needsMorePicks: boolean;
}

export interface SubastaRoundOutcome {
  round: number;
  character: SubastaCharacter;
  winnerId: string | null;
  winnerName: string | null;
  winningPrice: number;
  bids: Array<{
    playerId: string;
    playerName: string;
    amount: number | null;
    passed?: boolean;
  }>;
  reason: "highest_bid" | "tie_fastest" | "opponent_passed" | "solo_claim" | "all_passed";
}

export interface SubastaPlayerView {
  code: string;
  phase: SubastaPhase;
  round: number;
  themeLabel: string;
  wordPoolCount: number;
  config: SubastaConfig;
  creatorName: string;
  me: SubastaSelfView;
  players: SubastaPlayerPublic[];
  opponent: SubastaPlayerPublic | null;
  currentCharacter: SubastaCharacter | null;
  /** Turns mode state */
  turnPlayerId: string | null;
  turnPlayerName: string | null;
  highestBid: number;
  highestBidderId: string | null;
  highestBidderName: string | null;
  /** Solo finish state when opponent already has a full team */
  soloClaimPlayerId: string | null;
  lastOutcome: SubastaRoundOutcome | null;
  history: SubastaRoundOutcome[];
  slotVotes: Record<number, string | null>;
  updatedAt: number;
}

export type SubastaActionPayload =
  | {
      type: "update_config";
      config?: Partial<SubastaConfig>;
      themeLabel?: string;
      wordPool?: SubastaCharacter[];
    }
  | {
      type: "start_match";
      config?: Partial<SubastaConfig>;
      themeLabel?: string;
      wordPool?: SubastaCharacter[];
    }
  | { type: "submit_secret_bid"; amount: number }
  | { type: "place_turn_bid"; amount: number }
  | { type: "pass_turn" }
  | { type: "claim_solo_pick" }
  | { type: "skip_solo_character" }
  | { type: "next_round" }
  | { type: "vote_slot_winner"; slotIndex: number; winnerId: string | null }
  | { type: "play_again" }
  | { type: "reset_to_lobby" }
  | { type: "kick_opponent" }
  | { type: "kick_player"; targetId: string }
  | { type: "leave" };
