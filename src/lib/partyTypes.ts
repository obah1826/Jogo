export type PartyGameId =
  | "impostor"
  | "duelo"
  | "charadas"
  | "wavelength"
  | "silueta"
  | "higher_lower"
  | "grid"
  | "blind_ranking"
  | "subasta"
  | "sincronia"
  | "tier_list"
  | "bomba"
  | "basta"
  | "cifra";

export type SingleScreenGameId = "torneos" | "ruleta_beber" | "veintiuno";

export interface SingleScreenGameMeta {
  id: SingleScreenGameId;
  title: string;
  route: string;
  minPlayers: number;
  maxPlayers: number;
  playersHint: string;
}

export const SINGLE_SCREEN_PARTY_GAMES: SingleScreenGameMeta[] = [
  {
    id: "torneos",
    title: "Torneos & Draft",
    route: "/games/torneos",
    minPlayers: 1,
    maxPlayers: 4,
    playersHint: "1 Pantalla · 1 a 4 jugadores",
  },
  {
    id: "ruleta_beber",
    title: "Ruleta de Beber",
    route: "/games/ruleta-beber",
    minPlayers: 2,
    maxPlayers: 12,
    playersHint: "1 Pantalla · 2 a 12 jugadores",
  },
  {
    id: "veintiuno",
    title: "21 (Blackjack)",
    route: "/games/veintiuno",
    minPlayers: 2,
    maxPlayers: 8,
    playersHint: "1 Pantalla · 2 a 8 jugadores",
  },
];

export function getSingleScreenGameMeta(
  gameId: SingleScreenGameId
): SingleScreenGameMeta {
  return (
    SINGLE_SCREEN_PARTY_GAMES.find((g) => g.id === gameId) ??
    SINGLE_SCREEN_PARTY_GAMES[0]
  );
}

export interface PartyGameMeta {
  id: PartyGameId;
  title: string;
  minPlayers: number;
  maxPlayers: number;
  playersHint: string;
}

export const PARTY_GAMES: PartyGameMeta[] = [
  {
    id: "impostor",
    title: "Impostor",
    minPlayers: 1,
    maxPlayers: 12,
    playersHint: "Mesa + hasta 12 celulares",
  },
  {
    id: "charadas",
    title: "Charadas",
    minPlayers: 2,
    maxPlayers: 12,
    playersHint: "2 a 12 jugadores",
  },
  {
    id: "silueta",
    title: "Silueta & Zoom Out",
    minPlayers: 1,
    maxPlayers: 12,
    playersHint: "1 a 12 jugadores",
  },
  {
    id: "blind_ranking",
    title: "Blind Ranking",
    minPlayers: 1,
    maxPlayers: 12,
    playersHint: "1 a 12 jugadores",
  },
  {
    id: "sincronia",
    title: "Sincronía Mental",
    minPlayers: 2,
    maxPlayers: 4,
    playersHint: "2 jugadores o hasta 4 parejas",
  },
  {
    id: "duelo",
    title: "Duelo de Preguntas",
    minPlayers: 2,
    maxPlayers: 8,
    playersHint: "2 a 8 jugadores · FFA o Equipos",
  },
  {
    id: "wavelength",
    title: "Wavelength (El Dial)",
    minPlayers: 2,
    maxPlayers: 12,
    playersHint: "2 a 12 jugadores · Coop / FFA / Equipos",
  },
  {
    id: "grid",
    title: "Grid 3×3 Temático",
    minPlayers: 2,
    maxPlayers: 8,
    playersHint: "2 a 8 jugadores · Equipos o FFA",
  },
  {
    id: "subasta",
    title: "Subasta de Equipos",
    minPlayers: 2,
    maxPlayers: 6,
    playersHint: "2 a 6 jugadores",
  },
  {
    id: "higher_lower",
    title: "Higher or Lower",
    minPlayers: 2,
    maxPlayers: 12,
    playersHint: "2 a 12 jugadores · FFA o Equipos",
  },
  {
    id: "tier_list",
    title: "Tier List Battles",
    minPlayers: 2,
    maxPlayers: 8,
    playersHint: "2 a 8 jugadores · Secreto y votación",
  },
  {
    id: "bomba",
    title: "Bomba de Palabras",
    minPlayers: 2,
    maxPlayers: 10,
    playersHint: "2 a 10 jugadores · Contrareloj",
  },
  {
    id: "basta",
    title: "Basta! (Tablero de Letras)",
    minPlayers: 2,
    maxPlayers: 12,
    playersHint: "2 a 12 jugadores · Contrarreloj A–Z",
  },
  {
    id: "cifra",
    title: "Adivina la Cifra",
    minPlayers: 2,
    maxPlayers: 10,
    playersHint: "2 a 10 jugadores · Apuestas con fichas",
  },
];

export function getPartyGameMeta(gameId: PartyGameId): PartyGameMeta {
  return PARTY_GAMES.find((g) => g.id === gameId) ?? PARTY_GAMES[0];
}

export interface PartyMemberPublic {
  id: string;
  name: string;
  isLeader: boolean;
  joinedAt: number;
}

export interface PartyLaunchAssignment {
  gameId: PartyGameId;
  gameTitle: string;
  roomCode: string;
  route: string;
  storageKey: string;
  token: string;
  lastSessionKey?: string;
  lastSessionLabel?: string;
}

export interface PartyLaunchInfo {
  launchId: string;
  mode?: "multi_device" | "single_screen";
  gameId: PartyGameId | SingleScreenGameId;
  gameTitle: string;
  roomCode: string;
  route?: string;
  launchedAt: number;
  participantIds: string[];
}

export interface PartyScoreEntry {
  memberId: string;
  name: string;
  points: number;
  wins: number;
  gamesPlayed: number;
}

export interface PartyMatchHistoryEntry {
  gameTitle: string;
  winners: string[];
  completedAt: number;
}

export interface PartyView {
  code: string;
  disbanded: boolean;
  leaderId: string;
  leaderName: string;
  members: PartyMemberPublic[];
  me: {
    id: string;
    name: string;
    isLeader: boolean;
  };
  activeLaunch: PartyLaunchInfo | null;
  myAssignment: PartyLaunchAssignment | null;
  scoreboard: PartyScoreEntry[];
  matchesCompleted: number;
  matchHistory: PartyMatchHistoryEntry[];
  reconfigRequired: boolean;
  notice: string | null;
  updatedAt: number;
}

export type PartyActionPayload =
  | {
      type: "launch_game";
      gameId: PartyGameId;
      participantIds?: string[];
    }
  | {
      type: "launch_single_screen";
      gameId: SingleScreenGameId;
    }
  | { type: "return_to_lobby" }
  | { type: "clear_reconfig" }
  | { type: "reset_scoreboard" }
  | { type: "transfer_leader"; memberId: string }
  | { type: "kick_member"; memberId: string }
  | { type: "leave_party" }
  | { type: "disband_party" };
