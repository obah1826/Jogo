import { joinBRRoom } from "./blindRankingServer";
import { joinBastaRoom } from "./bastaServer";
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
import { joinVeintiunoRoom } from "./veintiunoServer";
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
  listenerKey: string;
  routeFor: (code: string) => string;
  storageKeyFor: (code: string) => string;
  join: (code: string, name: string) => { playerToken: string };
}

const ROOM_DESCRIPTORS: RoomStoreDescriptor[] = [
  {
    gameId: "veintiuno",
    gameTitle: "21 (Blackjack)",
    storeKey: "__jogoVeintiunoRooms",
    listenerKey: "__jogoVeintiunoListeners",
    routeFor: (c) => `/games/veintiuno/${c}`,
    storageKeyFor: (c) => `jogo-veintiuno-player-${c}`,
    join: (c, name) => joinVeintiunoRoom(c, name),
  },
  {
    gameId: "cifra",
    gameTitle: "Adivina la Cifra",
    storeKey: "__jogoCifraRooms",
    listenerKey: "__jogoCifraListeners",
    routeFor: (c) => `/games/cifra/${c}`,
    storageKeyFor: (c) => `jogo-cifra-player-${c}`,
    join: (c, name) => joinCifraRoom(c, name),
  },
  {
    gameId: "basta",
    gameTitle: "Basta! (Tablero de Letras)",
    storeKey: "__jogoBastaRooms",
    listenerKey: "__jogoBastaListeners",
    routeFor: (c) => `/games/basta/${c}`,
    storageKeyFor: (c) => `jogo-basta-player-${c}`,
    join: (c, name) => joinBastaRoom(c, name),
  },
  {
    gameId: "bomba",
    gameTitle: "Bomba de Palabras",
    storeKey: "__jogoBombaRooms",
    listenerKey: "__jogoBombaListeners",
    routeFor: (c) => `/games/bomba/${c}`,
    storageKeyFor: (c) => `jogo-bomba-player-${c}`,
    join: (c, name) => joinBombaRoom(c, name),
  },
  {
    gameId: "tier_list",
    gameTitle: "Tier List Battles",
    storeKey: "__jogoTLRooms",
    listenerKey: "__jogoTLListeners",
    routeFor: (c) => `/games/tier-list/${c}`,
    storageKeyFor: (c) => `jogo-tier-list-player-${c}`,
    join: (c, name) => joinTierListRoom(c, name),
  },
  {
    gameId: "sincronia",
    gameTitle: "Sincronía Mental",
    storeKey: "__jogoSincroniaRooms",
    listenerKey: "__jogoSincroniaListeners",
    routeFor: (c) => `/games/sincronia/${c}`,
    storageKeyFor: (c) => `jogo-sincronia-player-${c}`,
    join: (c, name) => joinSincroniaRoom(c, name),
  },
  {
    gameId: "subasta",
    gameTitle: "Subasta de Equipos",
    storeKey: "__jogoSubastaRooms",
    listenerKey: "__jogoSubastaListeners",
    routeFor: (c) => `/games/subasta/${c}`,
    storageKeyFor: (c) => `jogo-subasta-player-${c}`,
    join: (c, name) => joinSubastaRoom(c, name),
  },
  {
    gameId: "blind_ranking",
    gameTitle: "Blind Ranking",
    storeKey: "__jogoBRRooms",
    listenerKey: "__jogoBRListeners",
    routeFor: (c) => `/games/blind-ranking/${c}`,
    storageKeyFor: (c) => `jogo-br-player-${c}`,
    join: (c, name) => joinBRRoom(c, name),
  },
  {
    gameId: "grid",
    gameTitle: "Grid 3×3 Temático",
    storeKey: "__jogoGridRooms",
    listenerKey: "__jogoGridListeners",
    routeFor: (c) => `/games/grid/${c}`,
    storageKeyFor: (c) => `jogo-grid-player-${c}`,
    join: (c, name) => joinGridRoom(c, name),
  },
  {
    gameId: "higher_lower",
    gameTitle: "Higher or Lower",
    storeKey: "__jogoHLRooms",
    listenerKey: "__jogoHLListeners",
    routeFor: (c) => `/games/higher-lower/${c}`,
    storageKeyFor: (c) => `jogo-hl-player-${c}`,
    join: (c, name) => joinHLRoom(c, name),
  },
  {
    gameId: "silueta",
    gameTitle: "Silueta & Zoom Out",
    storeKey: "__jogoSiluetaRooms",
    listenerKey: "__jogoSiluetaListeners",
    routeFor: (c) => `/games/silueta/${c}`,
    storageKeyFor: (c) => `jogo-silueta-player-${c}`,
    join: (c, name) => joinSiluetaRoom(c, name),
  },
  {
    gameId: "wavelength",
    gameTitle: "Wavelength (El Dial)",
    storeKey: "__jogoWavelengthRooms",
    listenerKey: "__jogoWavelengthListeners",
    routeFor: (c) => `/games/wavelength/${c}`,
    storageKeyFor: (c) => `jogo-wavelength-player-${c}`,
    join: (c, name) => joinWavelengthRoom(c, name),
  },
  {
    gameId: "charadas",
    gameTitle: "Charadas",
    storeKey: "__jogoCharadasRooms",
    listenerKey: "__jogoCharadasListeners",
    routeFor: (c) => `/games/charadas/${c}`,
    storageKeyFor: (c) => `jogo-charadas-player-${c}`,
    join: (c, name) => joinCharadasRoom(c, name),
  },
  {
    gameId: "duelo",
    gameTitle: "Duelo de Preguntas",
    storeKey: "__jogoDueloRooms",
    listenerKey: "__jogoDueloListeners",
    routeFor: (c) => `/games/duelo/${c}`,
    storageKeyFor: (c) => `jogo-duelo-player-${c}`,
    join: (c, name) => joinDueloRoom(c, name),
  },
  {
    gameId: "impostor",
    gameTitle: "Impostor",
    storeKey: "__jogoImpostorRooms",
    listenerKey: "__jogoImpostorListeners",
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

interface GenericRoomShape {
  updatedAt?: number;
  players?: Array<{
    id?: string;
    name?: string;
    isCreator?: boolean;
  }>;
  holderPlayerId?: string | null;
  currentPlayerId?: string | null;
  activeTurnPlayerId?: string | null;
}

function notifyGenericRoomListeners(
  listenerKey: string,
  code: string,
  updatedAt: number
) {
  const listenersMap = getGlobalMap(listenerKey) as
    | Map<string, Set<(ts: number) => void>>
    | undefined;
  const subs = listenersMap?.get(code);
  if (!subs) return;
  for (const cb of subs) {
    try {
      cb(updatedAt);
    } catch {
      // Ignore closed subscriber errors
    }
  }
}

/**
 * Transfers `isCreator` inside an active game room so the new Party leader
 * immediately gains host controls in real time via SSE.
 */
export function syncRoomHostByName(
  gameId: PartyGameId,
  rawCode: string,
  newHostName: string
): boolean {
  if (gameId === "impostor") return false;
  const code = normalizeAnyCode(rawCode);
  const desc = ROOM_DESCRIPTORS.find((d) => d.gameId === gameId);
  if (!desc) return false;

  const map = getGlobalMap(desc.storeKey);
  const room = map?.get(code) as GenericRoomShape | undefined;
  if (!room || !Array.isArray(room.players) || room.players.length === 0) {
    return false;
  }

  const targetLower = newHostName.trim().toLowerCase();
  const hasMatch = room.players.some(
    (p) => (p.name ?? "").trim().toLowerCase() === targetLower
  );

  room.players.forEach((p, idx) => {
    p.isCreator = hasMatch
      ? (p.name ?? "").trim().toLowerCase() === targetLower
      : idx === 0;
  });

  const now = Date.now();
  room.updatedAt = now;
  notifyGenericRoomListeners(desc.listenerKey, code, now);
  return true;
}

/**
 * Removes a player from an active game room when they are kicked from or leave the Party,
 * preventing ghost players from stalling turns/votes and promoting a fallback host if needed.
 */
export function removePlayerFromRoomByName(
  gameId: PartyGameId,
  rawCode: string,
  departingName: string,
  fallbackHostName?: string
): boolean {
  const code = normalizeAnyCode(rawCode);
  const desc = ROOM_DESCRIPTORS.find((d) => d.gameId === gameId);
  if (!desc) return false;

  const map = getGlobalMap(desc.storeKey);
  const room = map?.get(code) as GenericRoomShape | undefined;
  if (!room || !Array.isArray(room.players)) return false;

  const departingLower = departingName.trim().toLowerCase();
  const removed = room.players.find(
    (p) => (p.name ?? "").trim().toLowerCase() === departingLower
  );
  if (!removed) return false;

  room.players = room.players.filter(
    (p) => (p.name ?? "").trim().toLowerCase() !== departingLower
  );

  // Clean common per-player Maps/Sets if present on the room object
  if (removed.id) {
    const rawRecord = room as unknown as Record<string, unknown>;
    for (const val of Object.values(rawRecord)) {
      if (val instanceof Map) {
        val.delete(removed.id);
      } else if (val instanceof Set) {
        val.delete(removed.id);
      }
    }
    if (room.holderPlayerId === removed.id) {
      room.holderPlayerId = room.players[0]?.id ?? null;
    }
    if (room.currentPlayerId === removed.id) {
      room.currentPlayerId = room.players[0]?.id ?? null;
    }
    if (room.activeTurnPlayerId === removed.id) {
      room.activeTurnPlayerId = null;
    }
  }

  if (room.players.length > 0 && gameId !== "impostor") {
    const fallbackLower = fallbackHostName?.trim().toLowerCase();
    const hasFallback = fallbackLower
      ? room.players.some(
          (p) => (p.name ?? "").trim().toLowerCase() === fallbackLower
        )
      : false;

    if (hasFallback && fallbackLower) {
      room.players.forEach((p) => {
        p.isCreator = (p.name ?? "").trim().toLowerCase() === fallbackLower;
      });
    } else if (!room.players.some((p) => p.isCreator)) {
      room.players[0].isCreator = true;
    }
  }

  const now = Date.now();
  room.updatedAt = now;
  notifyGenericRoomListeners(desc.listenerKey, code, now);
  return true;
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
