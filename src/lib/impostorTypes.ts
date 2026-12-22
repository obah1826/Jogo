export type ImpostorPhase =
  | "lobby"
  | "reveal"
  | "debate"
  | "voting"
  | "round_result"
  | "game_over";

export type ImpostorHintMode = "category" | "none";

export type ImpostorDifficulty = "facil" | "normal" | "dificil" | "extrema";

export interface ImpostorWordItem {
  id: string;
  name: string;
  imageUrl: string | null;
  franchise: string;
  subtitle?: string;
  roleTag?: string;
  tags?: string[];
  aliases?: string[];
}

export interface ImpostorHintEntry {
  label: string;
  value: string;
}

export interface ImpostorSpeakerEntry {
  id: string;
  name: string;
  status: "spoken" | "speaking" | "waiting";
}

export interface ImpostorRoomConfig {
  impostorCount: 1 | 2;
  difficulty: ImpostorDifficulty;
  hintMode: ImpostorHintMode;
  debateSeconds: 0 | 60 | 120 | 180;
  showVoterNames: boolean;
}

export interface PublicPlayerInfo {
  id: string;
  name: string;
  isAlive: boolean;
  isHost?: boolean;
  hasSeenRole: boolean;
  hasVoted: boolean;
  joinedAt: number;
  eliminatedRound: number | null;
  wasImpostor: boolean | null;
}

export interface VoteDetail {
  voterId: string;
  voterName: string;
  targetId: string | "skip";
  targetName: string;
}

export interface VoteTally {
  targetId: string | "skip";
  targetName: string;
  votes: number;
}

export interface RoundOutcome {
  round: number;
  eliminatedPlayerId: string | null;
  eliminatedPlayerName: string | null;
  eliminatedWasImpostor: boolean | null;
  reason: "majority" | "tie" | "skipped";
  tallies: VoteTally[];
  voteDetails: VoteDetail[];
}

export interface HostRoomView {
  code: string;
  phase: ImpostorPhase;
  round: number;
  themeLabel: string;
  wordPoolCount: number;
  config: ImpostorRoomConfig;
  players: PublicPlayerInfo[];
  hostPlaysAsPlayer: boolean;
  hostPlayerName: string;
  selfPlayer: PlayerSelfView | null;
  startingPlayerName: string | null;
  speakingOrder: ImpostorSpeakerEntry[];
  currentSpeakerId: string | null;
  currentSpeakerName: string | null;
  clueCycle: number;
  cycleCompleted: boolean;
  debateEndsAt: number | null;
  debatePausedRemainingMs: number | null;
  lastOutcome: RoundOutcome | null;
  history: RoundOutcome[];
  winner: "crew" | "impostor" | null;
  secretWord: ImpostorWordItem | null;
  impostorNames: string[];
  updatedAt: number;
}

export interface PlayerSelfView {
  id: string;
  name: string;
  isAlive: boolean;
  hasSeenRole: boolean;
  myVote: string | "skip" | null;
  isImpostor: boolean | null;
  secretWord: ImpostorWordItem | null;
  categoryHint: string | null;
  impostorHints: ImpostorHintEntry[];
}

export interface PlayerRoomView {
  code: string;
  phase: ImpostorPhase;
  round: number;
  themeLabel: string;
  config: ImpostorRoomConfig;
  me: PlayerSelfView;
  players: PublicPlayerInfo[];
  startingPlayerName: string | null;
  speakingOrder: ImpostorSpeakerEntry[];
  currentSpeakerId: string | null;
  currentSpeakerName: string | null;
  clueCycle: number;
  cycleCompleted: boolean;
  debateEndsAt: number | null;
  debatePausedRemainingMs: number | null;
  lastOutcome: RoundOutcome | null;
  winner: "crew" | "impostor" | null;
  revealedWord: ImpostorWordItem | null;
  impostorNames: string[];
  updatedAt: number;
}

export type HostActionPayload =
  | {
      type: "update_config";
      config?: Partial<ImpostorRoomConfig>;
      themeLabel?: string;
      wordPool?: ImpostorWordItem[];
    }
  | {
      type: "toggle_host_player";
      enabled: boolean;
      name?: string;
    }
  | {
      type: "start_match";
      config?: Partial<ImpostorRoomConfig>;
      themeLabel?: string;
      wordPool?: ImpostorWordItem[];
    }
  | { type: "host_mark_seen" }
  | { type: "host_cast_vote"; targetId: string | "skip" }
  | { type: "start_debate" }
  | { type: "next_speaker" }
  | { type: "prev_speaker" }
  | { type: "toggle_pause_debate" }
  | { type: "open_voting" }
  | { type: "close_voting" }
  | { type: "next_round" }
  | { type: "reset_to_lobby" }
  | { type: "kick_player"; playerId: string };

export type PlayerActionPayload =
  | { type: "mark_seen" }
  | { type: "finish_clue_turn" }
  | { type: "cast_vote"; targetId: string | "skip" }
  | { type: "leave" };
