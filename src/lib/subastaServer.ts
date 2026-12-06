import crypto from "crypto";
import { recordPartyMatchResult } from "./partyScoreboard";
import {
  SubastaActionPayload,
  SubastaCharacter,
  SubastaConfig,
  SubastaPhase,
  SubastaPick,
  SubastaPlayerPublic,
  SubastaPlayerView,
  SubastaRoundOutcome,
} from "./subastaTypes";

interface ServerSubastaPlayer {
  id: string;
  token: string;
  name: string;
  budget: number;
  picks: SubastaPick[];
  skipsUsed: number;
  isCreator: boolean;
  secretBid: number | null;
  secretBidAt: number | null;
  passedThisRound: boolean;
}

interface ServerSubastaRoom {
  code: string;
  phase: SubastaPhase;
  round: number;
  themeLabel: string;
  wordPool: SubastaCharacter[];
  usedCharacterIds: Set<string>;
  config: SubastaConfig;
  players: ServerSubastaPlayer[];
  turnOrder: string[];
  currentCharacter: SubastaCharacter | null;
  turnPlayerId: string | null;
  highestBid: number;
  highestBidderId: string | null;
  lastOutcome: SubastaRoundOutcome | null;
  history: SubastaRoundOutcome[];
  slotVotes: Record<number, string | null>;
  createdAt: number;
  updatedAt: number;
}

type RoomListener = (updatedAt: number) => void;

const globalStore = globalThis as typeof globalThis & {
  __jogoSubastaRooms?: Map<string, ServerSubastaRoom>;
  __jogoSubastaListeners?: Map<string, Set<RoomListener>>;
};

const rooms: Map<string, ServerSubastaRoom> =
  globalStore.__jogoSubastaRooms ?? new Map<string, ServerSubastaRoom>();
const listeners: Map<string, Set<RoomListener>> =
  globalStore.__jogoSubastaListeners ?? new Map<string, Set<RoomListener>>();

globalStore.__jogoSubastaRooms = rooms;
globalStore.__jogoSubastaListeners = listeners;

const ROOM_TTL_MS = 2 * 60 * 60 * 1000;
const MAX_ROOMS = 250;
const MAX_SUBASTA_SKIPS = 3;
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function shuffleSubastaIds(ids: string[]): string[] {
  const copy = [...ids];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export class SubastaRoomError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export function normalizeSubastaCode(rawCode: string): string {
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
  throw new SubastaRoomError("No se pudo generar un código de sala.", 503);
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

function getRoomOrThrow(rawCode: string): ServerSubastaRoom {
  cleanupExpiredRooms();
  const code = normalizeSubastaCode(rawCode);
  const room = rooms.get(code);
  if (!room) {
    throw new SubastaRoomError(
      "La sala no existe o expiró por inactividad.",
      404
    );
  }
  return room;
}

function notifyRoom(room: ServerSubastaRoom) {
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

export function subscribeToSubastaRoom(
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

function sanitizeWordPool(rawPool?: SubastaCharacter[]): SubastaCharacter[] {
  if (!Array.isArray(rawPool)) return [];
  const seen = new Set<string>();
  const clean: SubastaCharacter[] = [];

  for (const item of rawPool) {
    if (!item || typeof item.name !== "string") continue;
    const name = item.name.trim();
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    clean.push({
      id: typeof item.id === "string" && item.id ? item.id : `sub-${clean.length}`,
      name,
      imageUrl: typeof item.imageUrl === "string" ? item.imageUrl : null,
      franchise:
        typeof item.franchise === "string" && item.franchise.trim()
          ? item.franchise.trim()
          : "General",
      subtitle:
        typeof item.subtitle === "string" ? item.subtitle.trim() : undefined,
    });
  }

  return clean;
}

function pickRandomCharacter(room: ServerSubastaRoom): SubastaCharacter {
  if (room.wordPool.length < room.config.teamSize * 2) {
    throw new SubastaRoomError(
      `Selecciona una temática con al menos ${room.config.teamSize * 2} personajes.`,
      400
    );
  }

  let available = room.wordPool.filter(
    (c) => !room.usedCharacterIds.has(c.id)
  );
  if (available.length === 0) {
    room.usedCharacterIds.clear();
    available = [...room.wordPool];
  }

  const idx = crypto.randomInt(0, available.length);
  const picked = available[idx];
  room.usedCharacterIds.add(picked.id);
  return picked;
}

const MAX_SUBASTA_PLAYERS = 6;

function getSoloClaimPlayer(room: ServerSubastaRoom): ServerSubastaPlayer | null {
  if (room.players.length < 2) return null;
  const incomplete = room.players.filter(
    (p) => p.picks.length < room.config.teamSize
  );
  if (incomplete.length === 1) return incomplete[0];
  return null;
}

function getOrderedPlayers(room: ServerSubastaRoom): ServerSubastaPlayer[] {
  if (room.turnOrder.length === 0) return room.players;
  const byId = new Map(room.players.map((p) => [p.id, p]));
  const ordered: ServerSubastaPlayer[] = [];
  for (const id of room.turnOrder) {
    const p = byId.get(id);
    if (p) ordered.push(p);
  }
  for (const p of room.players) {
    if (!ordered.some((o) => o.id === p.id)) ordered.push(p);
  }
  return ordered;
}

function findNextActiveBidder(
  room: ServerSubastaRoom,
  fromPlayerId: string
): string | null {
  const ordered = getOrderedPlayers(room);
  const n = ordered.length;
  if (n === 0) return null;
  const startIdx = Math.max(
    0,
    ordered.findIndex((p) => p.id === fromPlayerId)
  );
  for (let offset = 1; offset <= n; offset++) {
    const candidate = ordered[(startIdx + offset) % n];
    if (
      candidate.picks.length < room.config.teamSize &&
      !candidate.passedThisRound
    ) {
      return candidate.id;
    }
  }
  return null;
}

function startAuctionRound(room: ServerSubastaRoom, roundNumber: number) {
  if (room.players.length < 2) {
    throw new SubastaRoomError(
      "Se necesitan al menos 2 jugadores en la sala.",
      400
    );
  }

  const allFull = room.players.every(
    (p) => p.picks.length >= room.config.teamSize
  );
  if (allFull) {
    room.phase = "completed";
    room.currentCharacter = null;
    return;
  }

  const character = pickRandomCharacter(room);
  room.round = roundNumber;
  room.phase = "bidding";
  room.currentCharacter = character;
  room.highestBid = 0;
  room.highestBidderId = null;
  room.lastOutcome = null;

  for (const p of room.players) {
    p.secretBid = null;
    p.secretBidAt = null;
    p.passedThisRound = false;
  }

  const solo = getSoloClaimPlayer(room);
  if (solo) {
    room.turnPlayerId = solo.id;
  } else {
    const orderedEligible = getOrderedPlayers(room).filter(
      (p) => p.picks.length < room.config.teamSize
    );
    room.turnPlayerId =
      orderedEligible[(roundNumber - 1) % Math.max(1, orderedEligible.length)]
        ?.id ?? null;
  }
}

function concludeRound(
  room: ServerSubastaRoom,
  winner: ServerSubastaPlayer | null,
  pricePaid: number,
  reason: SubastaRoundOutcome["reason"]
) {
  if (!room.currentCharacter) return;

  if (winner) {
    winner.budget = Math.max(0, winner.budget - pricePaid);
    winner.picks.push({
      character: room.currentCharacter,
      pricePaid,
      round: room.round,
    });
  }

  const outcome: SubastaRoundOutcome = {
    round: room.round,
    character: room.currentCharacter,
    winnerId: winner?.id ?? null,
    winnerName: winner?.name ?? null,
    winningPrice: winner ? pricePaid : 0,
    bids: room.players.map((p) => ({
      playerId: p.id,
      playerName: p.name,
      amount:
        room.config.bidMode === "secret"
          ? p.secretBid
          : p.id === room.highestBidderId
            ? room.highestBid
            : null,
      passed: p.passedThisRound,
    })),
    reason,
  };

  room.lastOutcome = outcome;
  room.history.push(outcome);
  room.turnPlayerId = null;

  const bothComplete = room.players.every(
    (p) => p.picks.length >= room.config.teamSize
  );
  room.phase = bothComplete ? "completed" : "round_result";
}

function buildPlayerView(
  room: ServerSubastaRoom,
  player: ServerSubastaPlayer
): SubastaPlayerView {
  const creator = room.players.find((p) => p.isCreator) ?? room.players[0];
  const playersPublic: SubastaPlayerPublic[] = room.players.map((p) => ({
    id: p.id,
    name: p.name,
    budget: p.budget,
    picks: [...p.picks],
    skipsLeft: Math.max(0, MAX_SUBASTA_SKIPS - p.skipsUsed),
    isCreator: p.isCreator,
    isMe: p.id === player.id,
    hasSubmittedSecretBid: p.secretBid !== null,
    hasPassedThisRound: p.passedThisRound,
    needsMorePicks: p.picks.length < room.config.teamSize,
  }));

  const opponent = playersPublic.find((p) => p.id !== player.id) ?? null;

  const highestBidder = room.players.find(
    (p) => p.id === room.highestBidderId
  );
  const turnPlayer = room.players.find((p) => p.id === room.turnPlayerId);
  const soloPlayer = getSoloClaimPlayer(room);

  return {
    code: room.code,
    phase: room.phase,
    round: room.round,
    themeLabel: room.themeLabel,
    wordPoolCount: room.wordPool.length,
    config: { ...room.config },
    creatorName: creator?.name ?? player.name,
    me: {
      id: player.id,
      name: player.name,
      budget: player.budget,
      picks: [...player.picks],
      skipsLeft: Math.max(0, MAX_SUBASTA_SKIPS - player.skipsUsed),
      maxSkips: MAX_SUBASTA_SKIPS,
      isCreator: player.isCreator,
      mySecretBid: player.secretBid,
      hasSubmittedSecretBid: player.secretBid !== null,
      hasPassedThisRound: player.passedThisRound,
      needsMorePicks: player.picks.length < room.config.teamSize,
    },
    players: playersPublic,
    opponent,
    currentCharacter: room.currentCharacter,
    turnPlayerId: room.turnPlayerId,
    turnPlayerName: turnPlayer?.name ?? null,
    highestBid: room.highestBid,
    highestBidderId: room.highestBidderId,
    highestBidderName: highestBidder?.name ?? null,
    soloClaimPlayerId: soloPlayer?.id ?? null,
    lastOutcome: room.lastOutcome,
    history: [...room.history],
    slotVotes: { ...room.slotVotes },
    updatedAt: room.updatedAt,
  };
}

function getAuthenticatedPlayer(
  room: ServerSubastaRoom,
  token: string
): ServerSubastaPlayer {
  const player = room.players.find((p) => p.token === token);
  if (!player) {
    throw new SubastaRoomError(
      "Tu sesión no pertenece a esta sala o fue cerrada.",
      403
    );
  }
  return player;
}

export function createSubastaRoom(rawName: string): {
  code: string;
  playerToken: string;
  view: SubastaPlayerView;
} {
  cleanupExpiredRooms();
  const name = rawName.trim().slice(0, 20);
  if (name.length < 2) {
    throw new SubastaRoomError(
      "Escribe un nombre de al menos 2 caracteres.",
      400
    );
  }

  const code = generateCode();
  const token = generateToken();
  const player: ServerSubastaPlayer = {
    id: crypto.randomUUID(),
    token,
    name,
    budget: 1000,
    picks: [],
    skipsUsed: 0,
    isCreator: true,
    secretBid: null,
    secretBidAt: null,
    passedThisRound: false,
  };

  const now = Date.now();
  const room: ServerSubastaRoom = {
    code,
    phase: "lobby",
    round: 0,
    themeLabel: "Sin tema seleccionado",
    wordPool: [],
    usedCharacterIds: new Set<string>(),
    config: {
      bidMode: "secret",
      startingBudget: 1000,
      teamSize: 5,
    },
    players: [player],
    turnOrder: [],
    currentCharacter: null,
    turnPlayerId: null,
    highestBid: 0,
    highestBidderId: null,
    lastOutcome: null,
    history: [],
    slotVotes: {},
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

export function joinSubastaRoom(
  rawCode: string,
  rawName: string,
  existingToken?: string
): { playerToken: string; view: SubastaPlayerView } {
  const room = getRoomOrThrow(rawCode);

  if (existingToken) {
    const existing = room.players.find((p) => p.token === existingToken);
    if (existing) {
      return {
        playerToken: existing.token,
        view: buildPlayerView(room, existing),
      };
    }
  }

  if (room.players.length >= MAX_SUBASTA_PLAYERS) {
    throw new SubastaRoomError(
      `La sala ya alcanzó el máximo de ${MAX_SUBASTA_PLAYERS} jugadores.`,
      409
    );
  }

  const name = rawName.trim().slice(0, 20);
  if (name.length < 2) {
    throw new SubastaRoomError(
      "Escribe un nombre de al menos 2 caracteres.",
      400
    );
  }

  const duplicateName = room.players.some(
    (p) => p.name.toLowerCase() === name.toLowerCase()
  );
  if (duplicateName) {
    throw new SubastaRoomError(
      "Ya existe un jugador con ese nombre en la sala.",
      409
    );
  }

  const token = generateToken();
  const player: ServerSubastaPlayer = {
    id: crypto.randomUUID(),
    token,
    name,
    budget: room.config.startingBudget,
    picks: [],
    skipsUsed: 0,
    isCreator: false,
    secretBid: null,
    secretBidAt: null,
    passedThisRound: false,
  };

  room.players.push(player);
  notifyRoom(room);

  return {
    playerToken: token,
    view: buildPlayerView(room, player),
  };
}

export function getSubastaPlayerView(
  rawCode: string,
  token: string
): SubastaPlayerView {
  const room = getRoomOrThrow(rawCode);
  const player = getAuthenticatedPlayer(room, token);
  return buildPlayerView(room, player);
}

function applyConfigUpdate(
  room: ServerSubastaRoom,
  partial?: Partial<SubastaConfig>,
  themeLabel?: string,
  wordPool?: SubastaCharacter[]
) {
  if (partial) {
    if (partial.bidMode === "secret" || partial.bidMode === "turns") {
      room.config.bidMode = partial.bidMode;
    }
    if (
      partial.startingBudget === 500 ||
      partial.startingBudget === 1000 ||
      partial.startingBudget === 2000
    ) {
      room.config.startingBudget = partial.startingBudget;
    }
    if (
      partial.teamSize === 3 ||
      partial.teamSize === 5 ||
      partial.teamSize === 7
    ) {
      room.config.teamSize = partial.teamSize;
    }
  }

  if (typeof themeLabel === "string" && themeLabel.trim()) {
    room.themeLabel = themeLabel.trim().slice(0, 60);
  }

  if (Array.isArray(wordPool)) {
    const clean = sanitizeWordPool(wordPool);
    if (clean.length === 0) {
      room.wordPool = [];
      room.usedCharacterIds.clear();
      if (!themeLabel) {
        room.themeLabel = "Sin tema seleccionado";
      }
      return;
    }
    if (clean.length < 6) {
      throw new SubastaRoomError(
        "Se necesitan al menos 6 personajes en la temática.",
        400
      );
    }
    room.wordPool = clean;
    room.usedCharacterIds.clear();
  }
}

function resetPlayersForMatch(room: ServerSubastaRoom) {
  for (const p of room.players) {
    p.budget = room.config.startingBudget;
    p.picks = [];
    p.skipsUsed = 0;
    p.secretBid = null;
    p.secretBidAt = null;
    p.passedThisRound = false;
  }
  room.turnOrder = shuffleSubastaIds(room.players.map((p) => p.id));
  room.history = [];
  room.slotVotes = {};
  room.lastOutcome = null;
  room.usedCharacterIds.clear();
}

export function handleSubastaAction(
  rawCode: string,
  token: string,
  action: SubastaActionPayload
): SubastaPlayerView | { left: true } {
  const room = getRoomOrThrow(rawCode);
  const player = getAuthenticatedPlayer(room, token);

  switch (action.type) {
    case "update_config": {
      if (!player.isCreator) {
        throw new SubastaRoomError(
          "Solo el anfitrión puede configurar la sala.",
          403
        );
      }
      if (room.phase !== "lobby") {
        throw new SubastaRoomError(
          "Solo puedes cambiar la configuración en el lobby.",
          400
        );
      }
      applyConfigUpdate(
        room,
        action.config,
        action.themeLabel,
        action.wordPool
      );
      for (const p of room.players) {
        p.budget = room.config.startingBudget;
      }
      notifyRoom(room);
      return buildPlayerView(room, player);
    }

    case "start_match": {
      if (!player.isCreator) {
        throw new SubastaRoomError(
          "Solo el anfitrión puede iniciar la subasta.",
          403
        );
      }
      if (room.players.length < 2) {
        throw new SubastaRoomError(
          "Se necesitan al menos 2 jugadores para iniciar la subasta.",
          400
        );
      }
      applyConfigUpdate(
        room,
        action.config,
        action.themeLabel,
        action.wordPool
      );
      resetPlayersForMatch(room);
      startAuctionRound(room, 1);
      notifyRoom(room);
      return buildPlayerView(room, player);
    }

    case "submit_secret_bid": {
      if (room.phase !== "bidding" || room.config.bidMode !== "secret") {
        throw new SubastaRoomError("No hay una puja secreta activa.", 400);
      }
      if (getSoloClaimPlayer(room)) {
        throw new SubastaRoomError(
          "Los demás ya completaron su equipo; ficha el personaje actual.",
          400
        );
      }
      if (player.picks.length >= room.config.teamSize) {
        throw new SubastaRoomError("Tu equipo ya está completo.", 400);
      }
      if (player.secretBid !== null) {
        throw new SubastaRoomError("Ya enviaste tu oferta secreta.", 400);
      }

      const rawAmount = Math.floor(Number(action.amount));
      if (!Number.isFinite(rawAmount) || rawAmount < 0) {
        throw new SubastaRoomError("La oferta debe ser $0 o mayor.", 400);
      }
      if (rawAmount > player.budget) {
        throw new SubastaRoomError(
          `No puedes ofertar más de tu presupuesto ($${player.budget}).`,
          400
        );
      }
      if (rawAmount === 0 && player.budget > 0) {
        if (player.skipsUsed >= MAX_SUBASTA_SKIPS) {
          throw new SubastaRoomError(
            `Ya agotaste tus ${MAX_SUBASTA_SKIPS} skips ($0) de personaje. Debes ofertar al menos $1.`,
            400
          );
        }
        player.skipsUsed += 1;
      }

      player.secretBid = rawAmount;
      player.secretBidAt = Date.now();

      const eligible = room.players.filter(
        (p) => p.picks.length < room.config.teamSize
      );
      if (eligible.length > 0 && eligible.every((p) => p.secretBid !== null)) {
        const maxBid = Math.max(...eligible.map((p) => p.secretBid ?? 0));
        if (maxBid === 0) {
          concludeRound(room, null, 0, "all_passed");
        } else {
          const contenders = eligible.filter((p) => p.secretBid === maxBid);
          if (contenders.length === 1) {
            concludeRound(room, contenders[0], maxBid, "highest_bid");
          } else {
            contenders.sort(
              (a, b) => (a.secretBidAt ?? 0) - (b.secretBidAt ?? 0)
            );
            concludeRound(room, contenders[0], maxBid, "tie_fastest");
          }
        }
      }

      notifyRoom(room);
      return buildPlayerView(room, player);
    }

    case "place_turn_bid": {
      if (room.phase !== "bidding" || room.config.bidMode !== "turns") {
        throw new SubastaRoomError("No hay una subasta por turnos activa.", 400);
      }
      if (getSoloClaimPlayer(room)) {
        throw new SubastaRoomError(
          "Los demás ya completaron su equipo; ficha el personaje actual.",
          400
        );
      }
      if (room.turnPlayerId !== player.id) {
        throw new SubastaRoomError("No es tu turno de ofertar.", 400);
      }
      if (player.picks.length >= room.config.teamSize) {
        throw new SubastaRoomError("Tu equipo ya está completo.", 400);
      }

      const rawAmount = Math.floor(Number(action.amount));
      if (!Number.isFinite(rawAmount) || rawAmount < 0) {
        throw new SubastaRoomError("La oferta debe ser $0 o mayor.", 400);
      }
      if (rawAmount > player.budget) {
        throw new SubastaRoomError(
          `No puedes ofertar más de tu presupuesto ($${player.budget}).`,
          400
        );
      }

      if (room.highestBidderId !== null && rawAmount <= room.highestBid) {
        throw new SubastaRoomError(
          `Debes superar la oferta actual ($${room.highestBid}).`,
          400
        );
      }

      room.highestBid = rawAmount;
      room.highestBidderId = player.id;
      player.passedThisRound = false;

      const othersActive = room.players.filter(
        (p) =>
          p.id !== player.id &&
          p.picks.length < room.config.teamSize &&
          !p.passedThisRound
      );
      if (othersActive.length === 0) {
        concludeRound(room, player, rawAmount, "opponent_passed");
      } else {
        room.turnPlayerId = findNextActiveBidder(room, player.id);
      }

      notifyRoom(room);
      return buildPlayerView(room, player);
    }

    case "pass_turn": {
      if (room.phase !== "bidding" || room.config.bidMode !== "turns") {
        throw new SubastaRoomError("No hay una subasta por turnos activa.", 400);
      }
      if (room.turnPlayerId !== player.id) {
        throw new SubastaRoomError("No es tu turno.", 400);
      }
      if (room.highestBidderId === null) {
        if (player.skipsUsed >= MAX_SUBASTA_SKIPS) {
          throw new SubastaRoomError(
            `Ya agotaste tus ${MAX_SUBASTA_SKIPS} skips de personaje. Haz una oferta por este personaje.`,
            400
          );
        }
        player.skipsUsed += 1;
      }

      player.passedThisRound = true;
      const remainingActive = room.players.filter(
        (p) =>
          p.picks.length < room.config.teamSize && !p.passedThisRound
      );
      const highestBidder = room.highestBidderId
        ? room.players.find((p) => p.id === room.highestBidderId)
        : null;

      if (
        highestBidder &&
        remainingActive.length === 1 &&
        remainingActive[0].id === highestBidder.id
      ) {
        concludeRound(
          room,
          highestBidder,
          room.highestBid,
          "opponent_passed"
        );
      } else if (remainingActive.length === 0) {
        concludeRound(room, null, 0, "all_passed");
      } else {
        room.turnPlayerId = findNextActiveBidder(room, player.id);
      }

      notifyRoom(room);
      return buildPlayerView(room, player);
    }

    case "claim_solo_pick": {
      if (room.phase !== "bidding") {
        throw new SubastaRoomError("La subasta no está activa.", 400);
      }
      const solo = getSoloClaimPlayer(room);
      if (!solo || solo.id !== player.id) {
        throw new SubastaRoomError(
          "Esta acción solo está disponible cuando completas tus cupos restantes.",
          400
        );
      }
      concludeRound(room, player, 0, "solo_claim");
      notifyRoom(room);
      return buildPlayerView(room, player);
    }

    case "skip_solo_character": {
      throw new SubastaRoomError(
        "Los demás ya completaron sus equipos: no puedes saltar personajes, ¡lo que toca toca!",
        400
      );
    }

    case "next_round": {
      if (room.phase !== "round_result") {
        throw new SubastaRoomError("La ronda actual aún está en curso.", 400);
      }
      startAuctionRound(room, room.round + 1);
      notifyRoom(room);
      return buildPlayerView(room, player);
    }

    case "vote_slot_winner": {
      if (room.phase !== "completed") {
        throw new SubastaRoomError("La votación se abre al completar los equipos.", 400);
      }
      const idx = action.slotIndex;
      if (!Number.isInteger(idx) || idx < 0 || idx >= room.config.teamSize) {
        throw new SubastaRoomError("Posición inválida.", 400);
      }
      if (
        action.winnerId !== null &&
        !room.players.some((p) => p.id === action.winnerId)
      ) {
        throw new SubastaRoomError("Jugador inválido.", 400);
      }
      room.slotVotes[idx] = action.winnerId;

      const slotIndices = Array.from(
        { length: room.config.teamSize },
        (_, i) => i
      );
      const allSlotsVoted = slotIndices.every(
        (i) => room.slotVotes[i] !== undefined && room.slotVotes[i] !== null
      );
      if (allSlotsVoted) {
        const voteTally = new Map<string, number>();
        for (const i of slotIndices) {
          const wId = room.slotVotes[i];
          if (wId) voteTally.set(wId, (voteTally.get(wId) ?? 0) + 1);
        }
        const topCount = Math.max(0, ...voteTally.values());
        const winnerNames =
          topCount > 0
            ? room.players
                .filter((p) => (voteTally.get(p.id) ?? 0) === topCount)
                .map((p) => p.name)
            : [];
        recordPartyMatchResult(
          "subasta",
          room.code,
          `r${room.round}`,
          winnerNames,
          winnerNames.length === 0
        );
      }

      notifyRoom(room);
      return buildPlayerView(room, player);
    }

    case "play_again": {
      if (!player.isCreator) {
        throw new SubastaRoomError(
          "Solo el anfitrión puede reiniciar la subasta.",
          403
        );
      }
      if (room.players.length < 2) {
        throw new SubastaRoomError("Se necesitan al menos 2 jugadores.", 400);
      }
      if (room.phase === "completed" && room.round > 0) {
        recordPartyMatchResult("subasta", room.code, `r${room.round}`, [], true);
      }
      resetPlayersForMatch(room);
      startAuctionRound(room, 1);
      notifyRoom(room);
      return buildPlayerView(room, player);
    }

    case "reset_to_lobby": {
      if (!player.isCreator) {
        throw new SubastaRoomError(
          "Solo el anfitrión puede volver al lobby.",
          403
        );
      }
      room.phase = "lobby";
      room.round = 0;
      room.currentCharacter = null;
      room.turnPlayerId = null;
      room.highestBid = 0;
      room.highestBidderId = null;
      resetPlayersForMatch(room);
      notifyRoom(room);
      return buildPlayerView(room, player);
    }

    case "kick_player": {
      if (!player.isCreator) {
        throw new SubastaRoomError(
          "Solo el anfitrión puede expulsar jugadores.",
          403
        );
      }
      if (action.targetId === player.id) {
        throw new SubastaRoomError("No puedes expulsarte a ti mismo.", 400);
      }
      room.players = room.players.filter((p) => p.id !== action.targetId);
      if (room.players.length < 2) {
        room.phase = "lobby";
        room.round = 0;
        room.currentCharacter = null;
        resetPlayersForMatch(room);
      }
      notifyRoom(room);
      return buildPlayerView(room, player);
    }

    case "kick_opponent": {
      if (!player.isCreator) {
        throw new SubastaRoomError(
          "Solo el anfitrión puede expulsar al rival.",
          403
        );
      }
      room.players = room.players.filter((p) => p.id === player.id);
      room.phase = "lobby";
      room.round = 0;
      room.currentCharacter = null;
      resetPlayersForMatch(room);
      notifyRoom(room);
      return buildPlayerView(room, player);
    }

    case "leave": {
      room.players = room.players.filter((p) => p.id !== player.id);
      if (room.players.length === 0) {
        rooms.delete(room.code);
        listeners.delete(room.code);
        return { left: true };
      }
      room.players[0].isCreator = true;
      room.phase = "lobby";
      room.round = 0;
      room.currentCharacter = null;
      resetPlayersForMatch(room);
      notifyRoom(room);
      return { left: true };
    }
  }
}
