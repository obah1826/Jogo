import crypto from "crypto";
import { recordPartyMatchResult } from "./partyScoreboard";
import {
  TIER_RANKS,
  TierAssignments,
  TierListActionPayload,
  TierListConfig,
  TierListItem,
  TierListPhase,
  TierListPlayerPublic,
  TierListPlayerView,
  TierRank,
} from "./tierListTypes";

interface ServerTLPlayer {
  id: string;
  token: string;
  name: string;
  isCreator: boolean;
  assignments: TierAssignments;
  locked: boolean;
  lockedAt: number | null;
  votedForPlayerId: string | null;
}

interface ServerTLRoom {
  code: string;
  phase: TierListPhase;
  round: number;
  themeLabel: string;
  wordPool: TierListItem[];
  config: TierListConfig;
  items: TierListItem[];
  presenterIndex: number;
  defenseEndsAt: number | null;
  tiebreakWinnerId: string | null;
  tiebreakReason: string | null;
  players: ServerTLPlayer[];
  createdAt: number;
  updatedAt: number;
}

type RoomListener = (updatedAt: number) => void;

const globalStore = globalThis as typeof globalThis & {
  __jogoTLRooms?: Map<string, ServerTLRoom>;
  __jogoTLListeners?: Map<string, Set<RoomListener>>;
};

const rooms: Map<string, ServerTLRoom> =
  globalStore.__jogoTLRooms ?? new Map<string, ServerTLRoom>();
const listeners: Map<string, Set<RoomListener>> =
  globalStore.__jogoTLListeners ?? new Map<string, Set<RoomListener>>();

globalStore.__jogoTLRooms = rooms;
globalStore.__jogoTLListeners = listeners;

const ROOM_TTL_MS = 2 * 60 * 60 * 1000;
const MAX_ROOMS = 250;
const MAX_PLAYERS = 8;
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export class TierListRoomError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export function normalizeTLCode(rawCode: string): string {
  return rawCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
}

function generateCode(): string {
  for (let attempt = 0; attempt < 30; attempt++) {
    let code = "";
    for (let i = 0; i < 4; i++) {
      code += CODE_ALPHABET[crypto.randomInt(0, CODE_ALPHABET.length)];
    }
    if (!rooms.has(code)) return code;
  }
  throw new TierListRoomError(
    "No se pudo generar un código de sala.",
    503
  );
}

function generateToken(): string {
  return crypto.randomBytes(18).toString("hex");
}

function cleanupExpiredRooms() {
  const now = Date.now();
  for (const [code, room] of rooms.entries()) {
    if (now - room.updatedAt > ROOM_TTL_MS) {
      rooms.delete(code);
      listeners.delete(code);
    }
  }
  if (rooms.size >= MAX_ROOMS) {
    const oldest = [...rooms.values()].sort(
      (a, b) => a.updatedAt - b.updatedAt
    );
    const toRemove = rooms.size - MAX_ROOMS + 1;
    for (let i = 0; i < toRemove; i++) {
      const target = oldest[i];
      if (target) {
        rooms.delete(target.code);
        listeners.delete(target.code);
      }
    }
  }
}

function getRoomOrThrow(rawCode: string): ServerTLRoom {
  cleanupExpiredRooms();
  const code = normalizeTLCode(rawCode);
  const room = rooms.get(code);
  if (!room) {
    throw new TierListRoomError(
      "La sala no existe o expiró por inactividad.",
      404
    );
  }
  return room;
}

function notifyRoom(room: ServerTLRoom) {
  room.updatedAt = Date.now();
  const subs = listeners.get(room.code);
  if (!subs) return;
  for (const cb of subs) {
    try {
      cb(room.updatedAt);
    } catch {
      // Ignore closed subscriber errors
    }
  }
}

export function subscribeToTLRoom(
  rawCode: string,
  cb: RoomListener
): () => void {
  const room = getRoomOrThrow(rawCode);
  let set = listeners.get(room.code);
  if (!set) {
    set = new Set<RoomListener>();
    listeners.set(room.code, set);
  }
  set.add(cb);

  return () => {
    const current = listeners.get(room.code);
    if (!current) return;
    current.delete(cb);
    if (current.size === 0) {
      listeners.delete(room.code);
    }
  };
}

function pickRandomItems(
  pool: TierListItem[],
  count: number
): TierListItem[] {
  const copy = [...pool];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, count);
}

function sanitizeWordPool(rawPool?: TierListItem[]): TierListItem[] {
  if (!Array.isArray(rawPool)) return [];
  const dedup = new Map<string, TierListItem>();
  for (const item of rawPool) {
    if (!item || typeof item.name !== "string") continue;
    const cleanName = item.name.trim().slice(0, 80);
    if (!cleanName) continue;
    const id = (item.id || cleanName).toString().slice(0, 80);
    if (!dedup.has(id)) {
      dedup.set(id, {
        id,
        name: cleanName,
        imageUrl: typeof item.imageUrl === "string" ? item.imageUrl : null,
        franchise:
          typeof item.franchise === "string" ? item.franchise.slice(0, 60) : "",
      });
    }
    if (dedup.size >= 400) break;
  }
  return [...dedup.values()];
}

function buildGroupedTiers(
  items: TierListItem[],
  assignments: TierAssignments
): Record<TierRank, TierListItem[]> {
  const grouped: Record<TierRank, TierListItem[]> = {
    S: [],
    A: [],
    B: [],
    C: [],
    D: [],
  };
  for (const item of items) {
    const rank = assignments[item.id];
    if (rank && TIER_RANKS.includes(rank)) {
      grouped[rank].push(item);
    }
  }
  return grouped;
}

function getAuthenticatedPlayer(
  room: ServerTLRoom,
  token: string
): ServerTLPlayer {
  const player = room.players.find((p) => p.token === token);
  if (!player) {
    throw new TierListRoomError(
      "Tu sesión no pertenece a esta sala o fue cerrada.",
      403
    );
  }
  return player;
}

function buildPlayerView(
  room: ServerTLRoom,
  player: ServerTLPlayer
): TierListPlayerView {
  const voteCounts = new Map<string, number>();
  for (const p of room.players) {
    if (p.votedForPlayerId) {
      voteCounts.set(
        p.votedForPlayerId,
        (voteCounts.get(p.votedForPlayerId) ?? 0) + 1
      );
    }
  }

  const players: TierListPlayerPublic[] = room.players.map((p, idx) => {
    const isRevealed =
      room.phase === "voting" ||
      room.phase === "finished" ||
      (room.phase === "presenting" && idx <= room.presenterIndex);

    return {
      id: p.id,
      name: p.name,
      isCreator: p.isCreator,
      locked: p.locked,
      assignedCount: Object.keys(p.assignments).length,
      tiers: isRevealed ? buildGroupedTiers(room.items, p.assignments) : null,
      votes: voteCounts.get(p.id) ?? 0,
      hasVoted: p.votedForPlayerId !== null,
    };
  });

  return {
    code: room.code,
    phase: room.phase,
    round: room.round,
    themeLabel: room.themeLabel,
    wordPoolCount: room.wordPool.length,
    config: { ...room.config },
    items: room.items,
    presenterIndex: room.presenterIndex,
    defenseEndsAt: room.defenseEndsAt,
    tiebreakWinnerId: room.tiebreakWinnerId,
    tiebreakReason: room.tiebreakReason,
    me: {
      id: player.id,
      name: player.name,
      isCreator: player.isCreator,
      locked: player.locked,
      assignments: { ...player.assignments },
      votedForPlayerId: player.votedForPlayerId,
    },
    players,
    updatedAt: room.updatedAt,
  };
}

export function createTierListRoom(rawName: string): {
  code: string;
  playerToken: string;
  view: TierListPlayerView;
} {
  cleanupExpiredRooms();
  const name = rawName.trim().slice(0, 20);
  if (name.length < 2) {
    throw new TierListRoomError(
      "Escribe un nombre de al menos 2 caracteres.",
      400
    );
  }

  const code = generateCode();
  const token = generateToken();
  const player: ServerTLPlayer = {
    id: crypto.randomUUID(),
    token,
    name,
    isCreator: true,
    assignments: {},
    locked: false,
    lockedAt: null,
    votedForPlayerId: null,
  };

  const now = Date.now();
  const room: ServerTLRoom = {
    code,
    phase: "lobby",
    round: 0,
    themeLabel: "Sin tema seleccionado",
    wordPool: [],
    config: {
      itemsCount: 8,
      criterion: "Nivel / Favoritos",
      defenseSeconds: 30,
    },
    items: [],
    presenterIndex: 0,
    defenseEndsAt: null,
    tiebreakWinnerId: null,
    tiebreakReason: null,
    players: [player],
    createdAt: now,
    updatedAt: now,
  };

  rooms.set(code, room);
  return {
    code,
    playerToken: token,
    view: buildPlayerView(room, player),
  };
}

export function joinTierListRoom(
  rawCode: string,
  rawName: string,
  existingToken?: string
): { code: string; playerToken: string; view: TierListPlayerView } {
  const room = getRoomOrThrow(rawCode);

  if (existingToken) {
    const existing = room.players.find((p) => p.token === existingToken);
    if (existing) {
      return {
        code: room.code,
        playerToken: existing.token,
        view: buildPlayerView(room, existing),
      };
    }
  }

  if (room.phase !== "lobby") {
    throw new TierListRoomError(
      "La batalla ya inició. Espera a que vuelvan al lobby.",
      409
    );
  }

  if (room.players.length >= MAX_PLAYERS) {
    throw new TierListRoomError(
      `La sala ya alcanzó el máximo de ${MAX_PLAYERS} jugadores.`,
      409
    );
  }

  const name = rawName.trim().slice(0, 20);
  if (name.length < 2) {
    throw new TierListRoomError(
      "Escribe un nombre de al menos 2 caracteres.",
      400
    );
  }

  const lower = name.toLowerCase();
  if (room.players.some((p) => p.name.toLowerCase() === lower)) {
    throw new TierListRoomError(
      "Ya existe alguien con ese nombre en la sala.",
      409
    );
  }

  const token = generateToken();
  const player: ServerTLPlayer = {
    id: crypto.randomUUID(),
    token,
    name,
    isCreator: false,
    assignments: {},
    locked: false,
    lockedAt: null,
    votedForPlayerId: null,
  };

  room.players.push(player);
  notifyRoom(room);

  return {
    code: room.code,
    playerToken: token,
    view: buildPlayerView(room, player),
  };
}

export function getTierListPlayerView(
  rawCode: string,
  token: string
): TierListPlayerView {
  const room = getRoomOrThrow(rawCode);
  const player = getAuthenticatedPlayer(room, token);
  return buildPlayerView(room, player);
}

function applyConfig(room: ServerTLRoom, partial?: Partial<TierListConfig>) {
  if (!partial) return;
  if (
    partial.itemsCount === 6 ||
    partial.itemsCount === 8 ||
    partial.itemsCount === 10
  ) {
    room.config.itemsCount = partial.itemsCount;
  }
  if (
    partial.defenseSeconds === 0 ||
    partial.defenseSeconds === 30 ||
    partial.defenseSeconds === 45
  ) {
    room.config.defenseSeconds = partial.defenseSeconds;
  }
  if (typeof partial.criterion === "string") {
    const clean = partial.criterion.trim().slice(0, 60);
    if (clean) room.config.criterion = clean;
  }
}

function startPresentationPhase(room: ServerTLRoom) {
  for (let i = room.players.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [room.players[i], room.players[j]] = [room.players[j], room.players[i]];
  }
  room.phase = "presenting";
  room.presenterIndex = 0;
  room.defenseEndsAt =
    room.config.defenseSeconds > 0
      ? Date.now() + room.config.defenseSeconds * 1000
      : null;
}

function finalizeVotingWithTiebreaker(room: ServerTLRoom) {
  const voteCounts = new Map<string, number>();
  const externalVoteCounts = new Map<string, number>();
  for (const p of room.players) {
    if (p.votedForPlayerId) {
      voteCounts.set(
        p.votedForPlayerId,
        (voteCounts.get(p.votedForPlayerId) ?? 0) + 1
      );
      if (p.votedForPlayerId !== p.id) {
        externalVoteCounts.set(
          p.votedForPlayerId,
          (externalVoteCounts.get(p.votedForPlayerId) ?? 0) + 1
        );
      }
    }
  }
  const maxVotes = Math.max(...room.players.map((p) => voteCounts.get(p.id) ?? 0), 0);
  const tiedTop =
    maxVotes > 0
      ? room.players.filter((p) => (voteCounts.get(p.id) ?? 0) === maxVotes)
      : [...room.players];

  if (tiedTop.length > 1) {
    const tiedNames = tiedTop.map((p) => p.name).join(" vs ");
    const voteTag = maxVotes > 0 ? `${maxVotes} ${maxVotes === 1 ? "voto" : "votos"} c/u` : "0 votos";

    // Criterio 1: votos de otros jugadores (no autovoto)
    const maxExt = Math.max(
      ...tiedTop.map((p) => externalVoteCounts.get(p.id) ?? 0),
      0
    );
    const extTop = tiedTop.filter(
      (p) => (externalVoteCounts.get(p.id) ?? 0) === maxExt
    );
    if (extTop.length === 1) {
      const winner = extTop[0];
      room.tiebreakWinnerId = winner.id;
      room.tiebreakReason = `Empate (${tiedNames} · ${voteTag}). Desempate: ${winner.name} recibió más votos de otros jugadores (${maxExt}).`;
    } else {
      // Criterio 2: quien confirmó y bloqueó primero su Tier List
      const withLockTime = extTop.filter((p) => p.lockedAt !== null);
      if (withLockTime.length === extTop.length && withLockTime.length > 0) {
        const minLockedAt = Math.min(...withLockTime.map((p) => p.lockedAt!));
        const fastest = withLockTime.filter((p) => p.lockedAt === minLockedAt);
        if (fastest.length === 1) {
          const winner = fastest[0];
          room.tiebreakWinnerId = winner.id;
          room.tiebreakReason = `Empate (${tiedNames} · ${voteTag}). Desempate: ${winner.name} terminó y bloqueó su Tier List primero.`;
        } else {
          const winner = fastest[crypto.randomInt(0, fastest.length)];
          room.tiebreakWinnerId = winner?.id ?? null;
          room.tiebreakReason = `Empate exacto (${tiedNames} · ${voteTag}). Desempate por sorteo aleatorio entre empatados.`;
        }
      } else {
        const winner = extTop[crypto.randomInt(0, extTop.length)];
        room.tiebreakWinnerId = winner?.id ?? null;
        room.tiebreakReason = `Empate (${tiedNames} · ${voteTag}). Desempate por sorteo aleatorio entre empatados.`;
      }
    }
  } else {
    room.tiebreakWinnerId = null;
    room.tiebreakReason = null;
  }
  room.phase = "finished";

  const finalWinnerNames = room.tiebreakWinnerId
    ? room.players
        .filter((p) => p.id === room.tiebreakWinnerId)
        .map((p) => p.name)
    : tiedTop.map((p) => p.name);
  recordPartyMatchResult("tier_list", room.code, `r${room.round}`, finalWinnerNames);
}

export function handleTierListAction(
  rawCode: string,
  token: string,
  action: TierListActionPayload
): TierListPlayerView {
  const room = getRoomOrThrow(rawCode);
  const player = getAuthenticatedPlayer(room, token);

  switch (action.type) {
    case "update_config": {
      if (!player.isCreator) {
        throw new TierListRoomError(
          "Solo el anfitrión puede cambiar la configuración.",
          403
        );
      }
      if (room.phase !== "lobby") {
        throw new TierListRoomError(
          "Solo puedes editar la sala desde el lobby.",
          400
        );
      }
      applyConfig(room, action.config);
      if (typeof action.themeLabel === "string") {
        room.themeLabel =
          action.themeLabel.trim().slice(0, 60) || "Sin tema seleccionado";
      }
      if (action.wordPool !== undefined) {
        room.wordPool = sanitizeWordPool(action.wordPool);
      }
      notifyRoom(room);
      return buildPlayerView(room, player);
    }

    case "start_battle": {
      if (!player.isCreator) {
        throw new TierListRoomError(
          "Solo el anfitrión puede iniciar la batalla.",
          403
        );
      }
      applyConfig(room, action.config);
      if (typeof action.themeLabel === "string" && action.themeLabel.trim()) {
        room.themeLabel = action.themeLabel.trim().slice(0, 60);
      }
      if (action.wordPool !== undefined) {
        room.wordPool = sanitizeWordPool(action.wordPool);
      }

      if (room.wordPool.length < room.config.itemsCount) {
        throw new TierListRoomError(
          `Selecciona una temática con al menos ${room.config.itemsCount} elementos.`,
          400
        );
      }

      room.round += 1;
      room.items = pickRandomItems(room.wordPool, room.config.itemsCount);
      room.phase = "ranking";
      room.presenterIndex = 0;
      room.defenseEndsAt = null;
      room.tiebreakWinnerId = null;
      room.tiebreakReason = null;
      for (const p of room.players) {
        p.assignments = {};
        p.locked = false;
        p.lockedAt = null;
        p.votedForPlayerId = null;
      }
      notifyRoom(room);
      return buildPlayerView(room, player);
    }

    case "assign_tier": {
      if (room.phase !== "ranking") {
        throw new TierListRoomError("No estás en fase de armado.", 400);
      }
      if (player.locked) {
        throw new TierListRoomError(
          "Ya bloqueaste tu Tier List para esta ronda.",
          400
        );
      }
      const validItem = room.items.some((it) => it.id === action.itemId);
      if (!validItem) {
        throw new TierListRoomError("Elemento inválido.", 400);
      }
      if (action.tier === null) {
        delete player.assignments[action.itemId];
      } else if (TIER_RANKS.includes(action.tier)) {
        player.assignments[action.itemId] = action.tier;
      }
      notifyRoom(room);
      return buildPlayerView(room, player);
    }

    case "lock_ranking": {
      if (room.phase !== "ranking") {
        throw new TierListRoomError("La fase de armado ya terminó.", 400);
      }
      if (Object.keys(player.assignments).length < room.items.length) {
        throw new TierListRoomError(
          "Asigna todos los elementos a un tier antes de bloquear.",
          400
        );
      }
      player.locked = true;
      player.lockedAt = Date.now();
      if (room.players.every((p) => p.locked)) {
        startPresentationPhase(room);
      }
      notifyRoom(room);
      return buildPlayerView(room, player);
    }

    case "force_presentations": {
      if (!player.isCreator) {
        throw new TierListRoomError(
          "Solo el anfitrión puede avanzar de fase.",
          403
        );
      }
      if (room.phase !== "ranking") {
        return buildPlayerView(room, player);
      }
      for (const p of room.players) {
        p.locked = true;
      }
      startPresentationPhase(room);
      notifyRoom(room);
      return buildPlayerView(room, player);
    }

    case "next_presenter": {
      if (room.phase !== "presenting") {
        throw new TierListRoomError("No están presentando tableros.", 400);
      }
      const currentPresenter = room.players[room.presenterIndex];
      if (!player.isCreator && currentPresenter?.id !== player.id) {
        throw new TierListRoomError(
          "Solo el anfitrión o el presentador actual pueden avanzar.",
          403
        );
      }
      if (room.presenterIndex + 1 < room.players.length) {
        room.presenterIndex += 1;
        room.defenseEndsAt =
          room.config.defenseSeconds > 0
            ? Date.now() + room.config.defenseSeconds * 1000
            : null;
      } else {
        room.defenseEndsAt = null;
        room.phase = room.players.length >= 2 ? "voting" : "finished";
      }
      notifyRoom(room);
      return buildPlayerView(room, player);
    }

    case "cast_vote": {
      if (room.phase !== "voting") {
        throw new TierListRoomError("La votación no está abierta.", 400);
      }
      if (room.players.length > 2 && action.targetPlayerId === player.id) {
        throw new TierListRoomError(
          "No puedes votar por tu propio Tier List.",
          400
        );
      }
      const targetExists = room.players.some(
        (p) => p.id === action.targetPlayerId
      );
      if (!targetExists) {
        throw new TierListRoomError("Jugador objetivo inválido.", 400);
      }
      player.votedForPlayerId = action.targetPlayerId;
      if (room.players.every((p) => p.votedForPlayerId !== null)) {
        finalizeVotingWithTiebreaker(room);
      }
      notifyRoom(room);
      return buildPlayerView(room, player);
    }

    case "finish_voting": {
      if (!player.isCreator) {
        throw new TierListRoomError(
          "Solo el anfitrión puede cerrar la votación.",
          403
        );
      }
      if (room.phase === "voting") {
        finalizeVotingWithTiebreaker(room);
        notifyRoom(room);
      }
      return buildPlayerView(room, player);
    }

    case "reset_to_lobby": {
      if (!player.isCreator) {
        throw new TierListRoomError(
          "Solo el anfitrión puede volver al lobby.",
          403
        );
      }
      room.phase = "lobby";
      room.items = [];
      room.presenterIndex = 0;
      room.defenseEndsAt = null;
      room.tiebreakWinnerId = null;
      room.tiebreakReason = null;
      for (const p of room.players) {
        p.assignments = {};
        p.locked = false;
        p.lockedAt = null;
        p.votedForPlayerId = null;
      }
      notifyRoom(room);
      return buildPlayerView(room, player);
    }

    case "kick_player": {
      if (!player.isCreator) {
        throw new TierListRoomError(
          "Solo el anfitrión puede expulsar jugadores.",
          403
        );
      }
      if (action.playerId === player.id) {
        throw new TierListRoomError("Usa Salir si deseas abandonar la sala.", 400);
      }
      const idx = room.players.findIndex((p) => p.id === action.playerId);
      if (idx >= 0) {
        room.players.splice(idx, 1);
        if (room.presenterIndex >= room.players.length) {
          room.presenterIndex = Math.max(0, room.players.length - 1);
        }
        notifyRoom(room);
      }
      return buildPlayerView(room, player);
    }

    case "leave": {
      const idx = room.players.findIndex((p) => p.id === player.id);
      if (idx >= 0) {
        const wasCreator = player.isCreator;
        room.players.splice(idx, 1);
        if (room.players.length === 0) {
          rooms.delete(room.code);
          listeners.delete(room.code);
          return buildPlayerView(room, player);
        }
        if (wasCreator) {
          room.players[0].isCreator = true;
        }
        if (room.presenterIndex >= room.players.length) {
          room.presenterIndex = Math.max(0, room.players.length - 1);
        }
        notifyRoom(room);
      }
      return buildPlayerView(room, player);
    }
  }
}
