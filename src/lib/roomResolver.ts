import { joinBRRoom } from "./blindRankingServer";
import { joinBombaRoom } from "./bombaServer";
import { joinCharadasRoom } from "./charadasServer";
import { joinCifraRoom } from "./cifraServer";
import { joinDueloRoom } from "./dueloServer";
import { joinGridRoom } from "./gridServer";
import { joinHLRoom } from "./higherLowerServer";
import { joinRoom as joinImpostorRoom } from "./impostorServer";
import { joinSiluetaRoom } from "./siluetaServer";
import { joinSincroniaRoom } from "./sincroniaServer";
import { joinSubastaRoom } from "./subastaServer";
import { joinTierListRoom } from "./tierListServer";
import { joinWavelengthRoom } from "./wavelengthServer";
import { PartyGameId } from "./partyTypes";

export interface JoinedRoomRedirect {
  gameId: PartyGameId;
  gameTitle: string;
  roomCode: string;
  route: string;
  storageKey: string;
  token: string;
  linkedPartyCode?: string;
  existingPlayerNames: string[];
}

export interface RoomLookupResult {
  kind: "party" | "room";
  code: string;
  gameId?: PartyGameId;
  gameTitle?: string;
  route: string;
}

interface RoomStoreDescriptor {
  gameId: PartyGameId;
  gameTitle: string;
  storeKey: string;
  routeFor: (code: string) => string;
  storageKeyFor: (code: string) => string;
  join: (code: string, name: string) => { playerToken: string };
}

const ROOM_DESCRIPTORS: RoomStoreDescriptor[] = [
  {
    gameId: "cifra",
    gameTitle: "Adivina la Cifra",
    storeKey: "__jogoCifraRooms",
    routeFor: (c) => `/games/cifra/${c}`,
    storageKeyFor: (c) => `jogo-cifra-player-${c}`,
    join: (c, name) => joinCifraRoom(c, name),
  },
  {
    gameId: "bomba",
    gameTitle: "Bomba de Palabras",
    storeKey: "__jogoBombaRooms",
    routeFor: (c) => `/games/bomba/${c}`,
    storageKeyFor: (c) => `jogo-bomba-player-${c}`,
    join: (c, name) => joinBombaRoom(c, name),
  },
  {
    gameId: "tier_list",
    gameTitle: "Tier List Battles",
    storeKey: "__jogoTLRooms",
    routeFor: (c) => `/games/tier-list/${c}`,
    storageKeyFor: (c) => `jogo-tier-list-player-${c}`,
    join: (c, name) => joinTierListRoom(c, name),
  },
  {
    gameId: "sincronia",
    gameTitle: "Sincronía Mental",
    storeKey: "__jogoSincroniaRooms",
    routeFor: (c) => `/games/sincronia/${c}`,
    storageKeyFor: (c) => `jogo-sincronia-player-${c}`,
    join: (c, name) => joinSincroniaRoom(c, name),
  },
  {
    gameId: "subasta",
    gameTitle: "Subasta de Equipos",
    storeKey: "__jogoSubastaRooms",
    routeFor: (c) => `/games/subasta/${c}`,
    storageKeyFor: (c) => `jogo-subasta-player-${c}`,
    join: (c, name) => joinSubastaRoom(c, name),
  },
  {
    gameId: "blind_ranking",
    gameTitle: "Blind Ranking",
    storeKey: "__jogoBRRooms",
    routeFor: (c) => `/games/blind-ranking/${c}`,
    storageKeyFor: (c) => `jogo-br-player-${c}`,
    join: (c, name) => joinBRRoom(c, name),
  },
  {
    gameId: "grid",
    gameTitle: "Grid 3×3 Temático",
    storeKey: "__jogoGridRooms",
    routeFor: (c) => `/games/grid/${c}`,
    storageKeyFor: (c) => `jogo-grid-player-${c}`,
    join: (c, name) => joinGridRoom(c, name),
  },
  {
    gameId: "higher_lower",
    gameTitle: "Higher or Lower",
    storeKey: "__jogoHLRooms",
    routeFor: (c) => `/games/higher-lower/${c}`,
    storageKeyFor: (c) => `jogo-hl-player-${c}`,
    join: (c, name) => joinHLRoom(c, name),
  },
  {
    gameId: "silueta",
    gameTitle: "Silueta & Zoom Out",
    storeKey: "__jogoSiluetaRooms",
    routeFor: (c) => `/games/silueta/${c}`,
    storageKeyFor: (c) => `jogo-silueta-player-${c}`,
    join: (c, name) => joinSiluetaRoom(c, name),
  },
  {
    gameId: "wavelength",
    gameTitle: "Wavelength (El Dial)",
    storeKey: "__jogoWavelengthRooms",
    routeFor: (c) => `/games/wavelength/${c}`,
    storageKeyFor: (c) => `jogo-wavelength-player-${c}`,
    join: (c, name) => joinWavelengthRoom(c, name),
  },
  {
    gameId: "charadas",
    gameTitle: "Charadas",
    storeKey: "__jogoCharadasRooms",
    routeFor: (c) => `/games/charadas/${c}`,
    storageKeyFor: (c) => `jogo-charadas-player-${c}`,
    join: (c, name) => joinCharadasRoom(c, name),
  },
  {
    gameId: "duelo",
    gameTitle: "Duelo de Preguntas",
    storeKey: "__jogoDueloRooms",
    routeFor: (c) => `/games/duelo/${c}`,
    storageKeyFor: (c) => `jogo-duelo-player-${c}`,
    join: (c, name) => joinDueloRoom(c, name),
  },
  {
    gameId: "impostor",
    gameTitle: "Impostor",
    storeKey: "__jogoImpostorRooms",
    routeFor: (c) => `/games/impostor/play/${c}`,
    storageKeyFor: (c) => `jogo-impostor-player-${c}`,
    join: (c, name) => joinImpostorRoom(c, name),
  },
];

function getGlobalMap(key: string): Map<string, unknown> | undefined {
  const g = globalThis as Record<string, unknown>;
  const map = g[key];
  return map instanceof Map ? (map as Map<string, unknown>) : undefined;
}

export function normalizeAnyCode(rawCode: string): string {
  return rawCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function lookupCodeGlobally(rawCode: string): RoomLookupResult | null {
  const code = normalizeAnyCode(rawCode);
  if (code.length !== 4) return null;

  const parties = getGlobalMap("__jogoParties");
  if (parties?.has(code)) {
    return {
      kind: "party",
      code,
      route: `/?party=${code}`,
    };
  }

  for (const desc of ROOM_DESCRIPTORS) {
    const map = getGlobalMap(desc.storeKey);
    if (map?.has(code)) {
      return {
        kind: "room",
        code,
        gameId: desc.gameId,
        gameTitle: desc.gameTitle,
        route: desc.routeFor(code),
      };
    }
  }

  return null;
}

export function resolveAndJoinAnyGameRoom(
  rawCode: string,
  playerName: string
): JoinedRoomRedirect | null {
  const code = normalizeAnyCode(rawCode);
  if (code.length !== 4) return null;

  const roomToParty = getGlobalMap("__jogoRoomToParty") as
    | Map<string, string>
    | undefined;

  for (const desc of ROOM_DESCRIPTORS) {
    const map = getGlobalMap(desc.storeKey);
    if (!map?.has(code)) continue;

    const roomObj = map.get(code) as
      | { players?: Array<{ name?: string }> }
      | undefined;
    const existingPlayerNames = Array.isArray(roomObj?.players)
      ? roomObj.players
          .map((p) => (typeof p?.name === "string" ? p.name.trim() : ""))
          .filter(Boolean)
      : [];

    const joined = desc.join(code, playerName);
    const linkedPartyCode = roomToParty?.get(`${desc.gameId}:${code}`);
    return {
      gameId: desc.gameId,
      gameTitle: desc.gameTitle,
      roomCode: code,
      route: desc.routeFor(code),
      storageKey: desc.storageKeyFor(code),
      token: joined.playerToken,
      linkedPartyCode,
      existingPlayerNames,
    };
  }

  return null;
}
