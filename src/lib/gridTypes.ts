export type GridUniverseId =
  | "pokemon"
  | "anime"
  | "anime_multiverso"
  | "anime_naruto"
  | "anime_db"
  | "anime_onepiece"
  | "anime_jjk_kny"
  | "videojuegos"
  | "futbol"
  | "superheroes";

export type GridMark = "X" | "O" | "▲" | "◆";
export type GridPlayMode = "teams" | "ffa";

export interface GridTagDef {
  id: string;
  label: string;
}

export interface GridEntity {
  id: string;
  name: string;
  aliases?: string[];
  tags: string[];
}

export interface GridUniverseConfig {
  id: GridUniverseId;
  label: string;
  description: string;
  tags: GridTagDef[];
  /** Tag pairs that must never appear simultaneously on opposite axes (row vs col) */
  incompatiblePairs?: Array<[string, string]>;
  entities: GridEntity[];
}

export interface GridCellState {
  row: number;
  col: number;
  mark: GridMark | null;
  entityId: string | null;
  entityName: string | null;
  playerName: string | null;
}

export type GridPhase = "lobby" | "playing" | "finished";

export interface GridConfig {
  universeId: GridUniverseId | null;
  playMode: GridPlayMode;
  turnSeconds: 0 | 20 | 30 | 45;
  showSuggestions: boolean;
}

export interface GridPlayerPublic {
  id: string;
  name: string;
  mark: GridMark;
  score: number;
  passesLeft: number;
  isCreator: boolean;
  isMe?: boolean;
}

export interface GridBoardData {
  rows: GridTagDef[];
  cols: GridTagDef[];
  cells: GridCellState[]; // 9 cells row-major (r * 3 + c)
}

export interface GridLastEvent {
  text: string;
  ok: boolean;
}

export interface GridPlayerView {
  code: string;
  phase: GridPhase;
  config: GridConfig;
  board: GridBoardData | null;
  creatorName: string;
  me: {
    id: string;
    name: string;
    mark: GridMark;
    score: number;
    passesLeft: number;
    isCreator: boolean;
  };
  players: GridPlayerPublic[];
  opponent: GridPlayerPublic | null;
  currentTurnMark: GridMark;
  currentTurnPlayerId: string | null;
  currentTurnPlayerName: string | null;
  teamScores: { X: number; O: number } | null;
  turnEndsAt: number | null;
  winnerMark: GridMark | "DRAW" | null;
  winnerName: string | null;
  winningLine: number[] | null;
  usedEntityIds: string[];
  /** Catalog names only sent when showSuggestions is enabled or game is finished */
  candidateNames: string[];
  /** Revealed valid examples per cell when phase === "finished" */
  cellExamples: string[][] | null;
  lastEvent: GridLastEvent | null;
  updatedAt: number;
}

export type GridActionPayload =
  | { type: "update_config"; config: Partial<GridConfig> }
  | { type: "switch_team"; mark?: "X" | "O" }
  | { type: "start_match"; config?: Partial<GridConfig> }
  | { type: "claim_cell"; row: number; col: number; answer: string }
  | { type: "pass_turn" }
  | { type: "timeout_turn" }
  | { type: "reset_to_lobby" }
  | { type: "kick_opponent" }
  | { type: "kick_player"; targetId: string }
  | { type: "leave" };
