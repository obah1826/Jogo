import crypto from "crypto";
import { createBRRoom, joinBRRoom } from "./blindRankingServer";
import { createCharadasRoom, joinCharadasRoom } from "./charadasServer";
import { createDueloRoom, joinDueloRoom } from "./dueloServer";
import { createGridRoom, joinGridRoom } from "./gridServer";
import { createHLRoom, joinHLRoom } from "./higherLowerServer";
import { createRoom as createImpostorRoom, joinRoom as joinImpostorRoom } from "./impostorServer";
import {
  getPartyGameMeta,
  getSingleScreenGameMeta,
  PartyActionPayload,
  PartyGameId,
  PartyLaunchAssignment,
  PartyLaunchInfo,
  PartyMatchHistoryEntry,
  PartyScoreEntry,
  PartyView,
} from "./partyTypes";
import { registerPartyMatchRecorder } from "./partyScoreboard";
import { createSiluetaRoom, joinSiluetaRoom } from "./siluetaServer";
import {
  createSincroniaRoom,
  handleSincroniaAction,
  joinSincroniaRoom,
} from "./sincroniaServer";
import { createSubastaRoom, joinSubastaRoom } from "./subastaServer";
import { createTierListRoom, joinTierListRoom } from "./tierListServer";
import { createBombaRoom, joinBombaRoom } from "./bombaServer";
import { createBastaRoom, joinBastaRoom } from "./bastaServer";
import { createCifraRoom, joinCifraRoom } from "./cifraServer";
import { createVeintiunoRoom, joinVeintiunoRoom } from "./veintiunoServer";
import {
  JoinedRoomRedirect,
  removePlayerFromRoomByName,
  resolveAndJoinAnyGameRoom,
  syncRoomHostByName,
} from "./roomResolver";
import { createWavelengthRoom, joinWavelengthRoom } from "./wavelengthServer";

interface ServerPartyMember {
  id: string;
  token: string;
  name: string;
  isLeader: boolean;
  joinedAt: number;
}

interface ServerPartyScore {
  points: number;
  wins: number;
  gamesPlayed: number;
}

interface ServerParty {
  code: string;
  leaderId: string;
  members: ServerPartyMember[];
  activeLaunch: PartyLaunchInfo | null;
  assignments: Map<string, PartyLaunchAssignment>;
  scores: Map<string, ServerPartyScore>;
  scoredMatchKeys: Set<string>;
  matchesCompleted: number;
  matchHistory: PartyMatchHistoryEntry[];
  reconfigRequired: boolean;
  notice: string | null;
  createdAt: number;
  updatedAt: number;
}

type PartyListener = (event: "update" | "disbanded", updatedAt: number) => void;

const globalStore = globalThis as typeof globalThis & {
  __jogoParties?: Map<string, ServerParty>;
  __jogoPartyListeners?: Map<string, Set<PartyListener>>;
  __jogoDisbandedParties?: Map<string, number>;
  __jogoRoomToParty?: Map<string, string>;
};

const parties: Map<string, ServerParty> =
  globalStore.__jogoParties ?? new Map<string, ServerParty>();
const listeners: Map<string, Set<PartyListener>> =
  globalStore.__jogoPartyListeners ?? new Map<string, Set<PartyListener>>();
const disbandedParties: Map<string, number> =
  globalStore.__jogoDisbandedParties ?? new Map<string, number>();
const roomToParty: Map<string, string> =
  globalStore.__jogoRoomToParty ?? new Map<string, string>();

globalStore.__jogoParties = parties;
globalStore.__jogoPartyListeners = listeners;
globalStore.__jogoDisbandedParties = disbandedParties;
globalStore.__jogoRoomToParty = roomToParty;

const PARTY_TTL_MS = 4 * 60 * 60 * 1000;
const DISBAND_TTL_MS = 30 * 60 * 1000;
const MAX_PARTIES = 250;
const MAX_MEMBERS = 12;
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export class PartyError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export function normalizePartyCode(rawCode: string): string {
  return rawCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
}

function generateCode(): string {
  for (let attempt = 0; attempt < 30; attempt++) {
    let code = "";
    for (let i = 0; i < 4; i++) {
      code += CODE_ALPHABET[crypto.randomInt(0, CODE_ALPHABET.length)];
    }
    if (!parties.has(code) && !disbandedParties.has(code)) return code;
  }
  throw new PartyError("No se pudo generar un código de party.", 503);
}

function generateToken(): string {
  return crypto.randomBytes(18).toString("hex");
}

function cleanupExpiredParties() {
  const now = Date.now();
  for (const [code, party] of parties.entries()) {
    if (now - party.updatedAt > PARTY_TTL_MS) {
      parties.delete(code);
      listeners.delete(code);
    }
  }
  for (const [code, ts] of disbandedParties.entries()) {
    if (now - ts > DISBAND_TTL_MS) {
      disbandedParties.delete(code);
    }
  }
  if (parties.size >= MAX_PARTIES) {
    const oldest = [...parties.values()].sort(
      (a, b) => a.updatedAt - b.updatedAt
    );
    const toRemove = parties.size - MAX_PARTIES + 1;
    for (let i = 0; i < toRemove; i++) {
      const target = oldest[i];
      if (target) {
        parties.delete(target.code);
        listeners.delete(target.code);
      }
    }
  }
}

function getPartyOrThrow(rawCode: string): ServerParty {
  cleanupExpiredParties();
  const code = normalizePartyCode(rawCode);
  const party = parties.get(code);
  if (!party) {
    throw new PartyError(
      "La party no existe, fue disuelta o expiró por inactividad.",
      404
    );
  }
  return party;
}

function notifyParty(party: ServerParty, event: "update" | "disbanded" = "update") {
  party.updatedAt = Date.now();
  const subs = listeners.get(party.code);
  if (!subs) return;
  for (const cb of subs) {
    try {
      cb(event, party.updatedAt);
    } catch {
      // Ignore closed subscriber errors
    }
  }
}

export function subscribeToParty(
  rawCode: string,
  cb: PartyListener
): () => void {
  const party = getPartyOrThrow(rawCode);
  let set = listeners.get(party.code);
  if (!set) {
    set = new Set<PartyListener>();
    listeners.set(party.code, set);
  }
  set.add(cb);

  return () => {
    const current = listeners.get(party.code);
    if (!current) return;
    current.delete(cb);
    if (current.size === 0) {
      listeners.delete(party.code);
    }
  };
}

function buildDisbandedView(code: string): PartyView {
  return {
    code,
    disbanded: true,
    leaderId: "",
    leaderName: "",
    members: [],
    me: { id: "", name: "", isLeader: false },
    activeLaunch: null,
    myAssignment: null,
    scoreboard: [],
    matchesCompleted: 0,
    matchHistory: [],
    reconfigRequired: false,
    notice: "La party fue eliminada. Todos quedaron sueltos.",
    updatedAt: Date.now(),
  };
}

function buildPartyView(
  party: ServerParty,
  member: ServerPartyMember
): PartyView {
  const leader =
    party.members.find((m) => m.id === party.leaderId) ?? party.members[0];

  const scoreboard: PartyScoreEntry[] = party.members
    .map((m) => {
      const s = party.scores.get(m.id);
      return {
        memberId: m.id,
        name: m.name,
        points: s?.points ?? 0,
        wins: s?.wins ?? 0,
        gamesPlayed: s?.gamesPlayed ?? 0,
      };
    })
    .sort((a, b) => b.points - a.points || b.wins - a.wins);

  return {
    code: party.code,
    disbanded: false,
    leaderId: leader?.id ?? party.leaderId,
    leaderName: leader?.name ?? "",
    members: party.members.map((m) => ({
      id: m.id,
      name: m.name,
      isLeader: m.isLeader,
      joinedAt: m.joinedAt,
    })),
    me: {
      id: member.id,
      name: member.name,
      isLeader: member.isLeader,
    },
    activeLaunch: party.activeLaunch ? { ...party.activeLaunch } : null,
    myAssignment: party.assignments.get(member.id) ?? null,
    scoreboard,
    matchesCompleted: party.matchesCompleted,
    matchHistory: [...party.matchHistory],
    reconfigRequired: party.reconfigRequired,
    notice: party.notice,
    updatedAt: party.updatedAt,
  };
}

function getAuthenticatedMember(
  party: ServerParty,
  token: string
): ServerPartyMember {
  const member = party.members.find((m) => m.token === token);
  if (!member) {
    throw new PartyError("Tu sesión no pertenece a esta party.", 403);
  }
  return member;
}

export function createParty(rawName: string): {
  code: string;
  memberToken: string;
  view: PartyView;
} {
  cleanupExpiredParties();
  const name = rawName.trim().replace(/\s+/g, " ").slice(0, 20);
  if (name.length < 2) {
    throw new PartyError("Escribe tu nombre (mínimo 2 caracteres).", 400);
  }

  const code = generateCode();
  const token = generateToken();
  const now = Date.now();
  const leader: ServerPartyMember = {
    id: crypto.randomUUID(),
    token,
    name,
    isLeader: true,
    joinedAt: now,
  };

  const party: ServerParty = {
    code,
    leaderId: leader.id,
    members: [leader],
    activeLaunch: null,
    assignments: new Map(),
    scores: new Map(),
    scoredMatchKeys: new Set(),
    matchesCompleted: 0,
    matchHistory: [],
    reconfigRequired: false,
    notice: null,
    createdAt: now,
    updatedAt: now,
  };

  parties.set(code, party);
  return {
    code,
    memberToken: token,
    view: buildPartyView(party, leader),
  };
}

export function joinParty(
  rawCode: string,
  rawName: string,
  existingToken?: string
): { memberToken: string; view: PartyView } {
  const code = normalizePartyCode(rawCode);
  if (disbandedParties.has(code)) {
    throw new PartyError("Esta party ya fue disuelta por su líder.", 410);
  }
  const party = getPartyOrThrow(code);

  if (existingToken) {
    const existing = party.members.find((m) => m.token === existingToken);
    if (existing) {
      return {
        memberToken: existing.token,
        view: buildPartyView(party, existing),
      };
    }
  }

  if (party.members.length >= MAX_MEMBERS) {
    throw new PartyError(
      `La party alcanzó el máximo de ${MAX_MEMBERS} jugadores.`,
      409
    );
  }

  const name = rawName.trim().replace(/\s+/g, " ").slice(0, 20);
  if (name.length < 2) {
    throw new PartyError("Escribe tu nombre (mínimo 2 caracteres).", 400);
  }

  if (party.members.some((m) => m.name.toLowerCase() === name.toLowerCase())) {
    throw new PartyError(
      `Ya existe alguien llamado "${name}" en esta party.`,
      409
    );
  }

  const token = generateToken();
  const member: ServerPartyMember = {
    id: crypto.randomUUID(),
    token,
    name,
    isLeader: false,
    joinedAt: Date.now(),
  };

  party.members.push(member);
  party.notice = `${member.name} se unió a la party.`;

  // If the party already has an active multi-device game room open, auto-join the new member into that room too!
  if (party.activeLaunch && party.activeLaunch.mode !== "single_screen") {
    try {
      const joined = resolveAndJoinAnyGameRoom(
        party.activeLaunch.roomCode,
        member.name
      );
      if (joined) {
        party.assignments.set(member.id, {
          gameId: joined.gameId,
          gameTitle: joined.gameTitle,
          roomCode: joined.roomCode,
          route: joined.route,
          storageKey: joined.storageKey,
          token: joined.token,
        });
        if (!party.activeLaunch.participantIds.includes(member.id)) {
          party.activeLaunch.participantIds.push(member.id);
        }
      }
    } catch {
      // Room may be full or already finished; member still joins the party cleanly
    }
  }

  notifyParty(party);

  return {
    memberToken: token,
    view: buildPartyView(party, member),
  };
}

export function attachPartyForStandaloneRoom(
  joinedRoom: JoinedRoomRedirect,
  rawName: string
): { memberToken: string; view: PartyView } {
  cleanupExpiredParties();
  const cleanName = rawName.trim().replace(/\s+/g, " ").slice(0, 20) || "Jugador";
  const partyCode = joinedRoom.linkedPartyCode ?? joinedRoom.roomCode;
  const now = Date.now();

  let party = parties.get(partyCode);
  if (!party) {
    const existingMembers: ServerPartyMember[] = joinedRoom.existingPlayerNames
      .filter((n) => n.toLowerCase() !== cleanName.toLowerCase())
      .map((n, idx) => ({
        id: crypto.randomUUID(),
        token: generateToken(),
        name: n,
        isLeader: idx === 0,
        joinedAt: now,
      }));

    party = {
      code: partyCode,
      leaderId: existingMembers[0]?.id ?? "",
      members: existingMembers,
      activeLaunch: {
        launchId: `room-${joinedRoom.gameId}-${joinedRoom.roomCode}`,
        gameId: joinedRoom.gameId,
        gameTitle: joinedRoom.gameTitle,
        roomCode: joinedRoom.roomCode,
        launchedAt: now,
        participantIds: existingMembers.map((m) => m.id),
      },
      assignments: new Map(),
      scores: new Map(),
      scoredMatchKeys: new Set(),
      matchesCompleted: 0,
      matchHistory: [],
      reconfigRequired: false,
      notice: null,
      createdAt: now,
      updatedAt: now,
    };

    disbandedParties.delete(partyCode);
    parties.set(partyCode, party);
    roomToParty.set(`${joinedRoom.gameId}:${joinedRoom.roomCode}`, partyCode);
  }

  let member = party.members.find(
    (m) => m.name.toLowerCase() === cleanName.toLowerCase()
  );
  if (!member) {
    member = {
      id: crypto.randomUUID(),
      token: generateToken(),
      name: cleanName,
      isLeader: party.members.length === 0,
      joinedAt: now,
    };
    party.members.push(member);
    if (!party.leaderId) {
      party.leaderId = member.id;
    }
  }

  if (!party.activeLaunch) {
    party.activeLaunch = {
      launchId: `room-${joinedRoom.gameId}-${joinedRoom.roomCode}`,
      gameId: joinedRoom.gameId,
      gameTitle: joinedRoom.gameTitle,
      roomCode: joinedRoom.roomCode,
      launchedAt: now,
      participantIds: party.members.map((m) => m.id),
    };
  } else if (!party.activeLaunch.participantIds.includes(member.id)) {
    party.activeLaunch.participantIds.push(member.id);
  }

  party.assignments.set(member.id, {
    gameId: joinedRoom.gameId,
    gameTitle: joinedRoom.gameTitle,
    roomCode: joinedRoom.roomCode,
    route: joinedRoom.route,
    storageKey: joinedRoom.storageKey,
    token: joinedRoom.token,
  });

  party.notice = `${member.name} se unió a ${joinedRoom.gameTitle} (${joinedRoom.roomCode}).`;
  notifyParty(party);

  return {
    memberToken: member.token,
    view: buildPartyView(party, member),
  };
}

export function createPartyForNewRoom(params: {
  gameId: PartyGameId;
  roomCode: string;
  route: string;
  storageKey: string;
  playerToken: string;
  hostName: string;
  existingPartyCode?: string;
  existingPartyToken?: string;
}): { code: string; memberToken: string; launchId: string } | null {
  cleanupExpiredParties();

  // Never create an orphan duplicate Party if the caller is already in a valid active Party!
  if (params.existingPartyCode && params.existingPartyToken) {
    const existing = parties.get(normalizePartyCode(params.existingPartyCode));
    if (
      existing &&
      existing.members.some((m) => m.token === params.existingPartyToken)
    ) {
      return null;
    }
  }
  const meta = getPartyGameMeta(params.gameId);
  const cleanName =
    params.hostName.trim().replace(/\s+/g, " ").slice(0, 20) || "Anfitrión";
  const partyCode = !parties.has(params.roomCode)
    ? params.roomCode
    : generateCode();
  const now = Date.now();
  const leaderId = crypto.randomUUID();
  const memberToken = generateToken();
  const launchId = `room-${params.gameId}-${params.roomCode}`;

  const leader: ServerPartyMember = {
    id: leaderId,
    token: memberToken,
    name: cleanName,
    isLeader: true,
    joinedAt: now,
  };

  const assignments = new Map<string, PartyLaunchAssignment>();
  assignments.set(leaderId, {
    gameId: params.gameId,
    gameTitle: meta.title,
    roomCode: params.roomCode,
    route: params.route,
    storageKey: params.storageKey,
    token: params.playerToken,
  });

  const party: ServerParty = {
    code: partyCode,
    leaderId,
    members: [leader],
    activeLaunch: {
      launchId,
      gameId: params.gameId,
      gameTitle: meta.title,
      roomCode: params.roomCode,
      launchedAt: now,
      participantIds: [leaderId],
    },
    assignments,
    scores: new Map(),
    scoredMatchKeys: new Set(),
    matchesCompleted: 0,
    matchHistory: [],
    reconfigRequired: false,
    notice: null,
    createdAt: now,
    updatedAt: now,
  };

  disbandedParties.delete(partyCode);
  parties.set(partyCode, party);
  roomToParty.set(`${params.gameId}:${params.roomCode}`, partyCode);
  return { code: partyCode, memberToken, launchId };
}

export function joinLinkedPartyForRoom(params: {
  gameId: PartyGameId;
  roomCode: string;
  route: string;
  storageKey: string;
  playerToken: string;
  playerName: string;
}): { code: string; memberToken: string; launchId: string } | null {
  const partyCode = roomToParty.get(`${params.gameId}:${params.roomCode}`);
  if (!partyCode) return null;
  const party = parties.get(partyCode);
  if (!party) return null;

  const meta = getPartyGameMeta(params.gameId);
  const cleanName =
    params.playerName.trim().replace(/\s+/g, " ").slice(0, 20) || "Jugador";

  let member = party.members.find(
    (m) => m.name.toLowerCase() === cleanName.toLowerCase()
  );
  if (!member) {
    if (party.members.length >= MAX_MEMBERS) return null;
    member = {
      id: crypto.randomUUID(),
      token: generateToken(),
      name: cleanName,
      isLeader: false,
      joinedAt: Date.now(),
    };
    party.members.push(member);
  }

  const launchId =
    party.activeLaunch?.launchId ?? `room-${params.gameId}-${params.roomCode}`;
  if (party.activeLaunch && !party.activeLaunch.participantIds.includes(member.id)) {
    party.activeLaunch.participantIds.push(member.id);
  }

  party.assignments.set(member.id, {
    gameId: params.gameId,
    gameTitle: meta.title,
    roomCode: params.roomCode,
    route: params.route,
    storageKey: params.storageKey,
    token: params.playerToken,
  });

  party.notice = `${member.name} se unió a la party.`;
  notifyParty(party);
  return { code: party.code, memberToken: member.token, launchId };
}

export function getPartyView(rawCode: string, token: string): PartyView {
  const code = normalizePartyCode(rawCode);
  if (disbandedParties.has(code)) {
    return buildDisbandedView(code);
  }
  const party = getPartyOrThrow(code);
  const member = getAuthenticatedMember(party, token);
  return buildPartyView(party, member);
}

function createRoomWithPartyMembers(
  gameId: PartyGameId,
  participants: ServerPartyMember[]
): { roomCode: string; assignments: Map<string, PartyLaunchAssignment> } {
  const meta = getPartyGameMeta(gameId);
  const assignments = new Map<string, PartyLaunchAssignment>();
  const [first, ...rest] = participants;

  if (!first) {
    throw new PartyError("No hay participantes para iniciar la sala.", 400);
  }

  if (gameId === "impostor") {
    const { code, hostToken } = createImpostorRoom({
      hostName: first.name,
      hostJoinsAsPlayer: true,
    });
    assignments.set(first.id, {
      gameId,
      gameTitle: meta.title,
      roomCode: code,
      route: `/games/impostor/host/${code}`,
      storageKey: `jogo-impostor-host-${code}`,
      token: hostToken,
      lastSessionKey: "jogo-impostor-last-session",
      lastSessionLabel: JSON.stringify({
        code,
        role: "host",
        label: `Mesa ${code} (Anfitrión)`,
      }),
    });
    for (const member of rest) {
      const joined = joinImpostorRoom(code, member.name);
      assignments.set(member.id, {
        gameId,
        gameTitle: meta.title,
        roomCode: code,
        route: `/games/impostor/play/${code}`,
        storageKey: `jogo-impostor-player-${code}`,
        token: joined.playerToken,
        lastSessionKey: "jogo-impostor-last-session",
        lastSessionLabel: JSON.stringify({
          code,
          role: "player",
          label: `${member.name} · Sala ${code}`,
        }),
      });
    }
    return { roomCode: code, assignments };
  }

  if (gameId === "charadas") {
    const created = createCharadasRoom(first.name);
    assignments.set(first.id, {
      gameId,
      gameTitle: meta.title,
      roomCode: created.code,
      route: `/games/charadas/${created.code}`,
      storageKey: `jogo-charadas-player-${created.code}`,
      token: created.playerToken,
      lastSessionKey: "jogo-charadas-last-session",
      lastSessionLabel: JSON.stringify({
        code: created.code,
        label: `${first.name} · Sala ${created.code}`,
      }),
    });
    for (const member of rest) {
      const joined = joinCharadasRoom(created.code, member.name);
      assignments.set(member.id, {
        gameId,
        gameTitle: meta.title,
        roomCode: created.code,
        route: `/games/charadas/${created.code}`,
        storageKey: `jogo-charadas-player-${created.code}`,
        token: joined.playerToken,
        lastSessionKey: "jogo-charadas-last-session",
        lastSessionLabel: JSON.stringify({
          code: created.code,
          label: `${member.name} · Sala ${created.code}`,
        }),
      });
    }
    return { roomCode: created.code, assignments };
  }

  if (gameId === "silueta") {
    const created = createSiluetaRoom(first.name);
    assignments.set(first.id, {
      gameId,
      gameTitle: meta.title,
      roomCode: created.code,
      route: `/games/silueta/${created.code}`,
      storageKey: `jogo-silueta-player-${created.code}`,
      token: created.playerToken,
      lastSessionKey: "jogo-silueta-last-session",
      lastSessionLabel: JSON.stringify({
        code: created.code,
        label: `${first.name} · Sala ${created.code}`,
      }),
    });
    for (const member of rest) {
      const joined = joinSiluetaRoom(created.code, member.name);
      assignments.set(member.id, {
        gameId,
        gameTitle: meta.title,
        roomCode: created.code,
        route: `/games/silueta/${created.code}`,
        storageKey: `jogo-silueta-player-${created.code}`,
        token: joined.playerToken,
        lastSessionKey: "jogo-silueta-last-session",
        lastSessionLabel: JSON.stringify({
          code: created.code,
          label: `${member.name} · Sala ${created.code}`,
        }),
      });
    }
    return { roomCode: created.code, assignments };
  }

  if (gameId === "blind_ranking") {
    const created = createBRRoom(first.name);
    assignments.set(first.id, {
      gameId,
      gameTitle: meta.title,
      roomCode: created.code,
      route: `/games/blind-ranking/${created.code}`,
      storageKey: `jogo-br-player-${created.code}`,
      token: created.playerToken,
    });
    for (const member of rest) {
      const joined = joinBRRoom(created.code, member.name);
      assignments.set(member.id, {
        gameId,
        gameTitle: meta.title,
        roomCode: created.code,
        route: `/games/blind-ranking/${created.code}`,
        storageKey: `jogo-br-player-${created.code}`,
        token: joined.playerToken,
      });
    }
    return { roomCode: created.code, assignments };
  }

  if (gameId === "sincronia") {
    const created = createSincroniaRoom(first.name);
    if (participants.length > 2) {
      handleSincroniaAction(created.code, created.playerToken, {
        type: "update_config",
        config: { mode: "teams" },
      });
    }
    assignments.set(first.id, {
      gameId,
      gameTitle: meta.title,
      roomCode: created.code,
      route: `/games/sincronia/${created.code}`,
      storageKey: `jogo-sincronia-player-${created.code}`,
      token: created.playerToken,
      lastSessionKey: "jogo-sincronia-last-session",
      lastSessionLabel: JSON.stringify({
        code: created.code,
        label: `${first.name} · Sala ${created.code}`,
      }),
    });
    for (const member of rest) {
      const joined = joinSincroniaRoom(created.code, member.name);
      assignments.set(member.id, {
        gameId,
        gameTitle: meta.title,
        roomCode: created.code,
        route: `/games/sincronia/${created.code}`,
        storageKey: `jogo-sincronia-player-${created.code}`,
        token: joined.playerToken,
        lastSessionKey: "jogo-sincronia-last-session",
        lastSessionLabel: JSON.stringify({
          code: created.code,
          label: `${member.name} · Sala ${created.code}`,
        }),
      });
    }
    return { roomCode: created.code, assignments };
  }

  if (gameId === "duelo") {
    const created = createDueloRoom(first.name);
    assignments.set(first.id, {
      gameId,
      gameTitle: meta.title,
      roomCode: created.code,
      route: `/games/duelo/${created.code}`,
      storageKey: `jogo-duelo-player-${created.code}`,
      token: created.playerToken,
      lastSessionKey: "jogo-duelo-last-session",
      lastSessionLabel: JSON.stringify({
        code: created.code,
        label: `${first.name} · Sala ${created.code}`,
      }),
    });
    for (const member of rest) {
      const joined = joinDueloRoom(created.code, member.name);
      assignments.set(member.id, {
        gameId,
        gameTitle: meta.title,
        roomCode: created.code,
        route: `/games/duelo/${created.code}`,
        storageKey: `jogo-duelo-player-${created.code}`,
        token: joined.playerToken,
        lastSessionKey: "jogo-duelo-last-session",
        lastSessionLabel: JSON.stringify({
          code: created.code,
          label: `${member.name} · Sala ${created.code}`,
        }),
      });
    }
    return { roomCode: created.code, assignments };
  }

  if (gameId === "wavelength") {
    const created = createWavelengthRoom(first.name);
    assignments.set(first.id, {
      gameId,
      gameTitle: meta.title,
      roomCode: created.code,
      route: `/games/wavelength/${created.code}`,
      storageKey: `jogo-wavelength-player-${created.code}`,
      token: created.playerToken,
      lastSessionKey: "jogo-wavelength-last-session",
      lastSessionLabel: JSON.stringify({
        code: created.code,
        label: `${first.name} · Sala ${created.code}`,
      }),
    });
    for (const member of rest) {
      const joined = joinWavelengthRoom(created.code, member.name);
      assignments.set(member.id, {
        gameId,
        gameTitle: meta.title,
        roomCode: created.code,
        route: `/games/wavelength/${created.code}`,
        storageKey: `jogo-wavelength-player-${created.code}`,
        token: joined.playerToken,
        lastSessionKey: "jogo-wavelength-last-session",
        lastSessionLabel: JSON.stringify({
          code: created.code,
          label: `${member.name} · Sala ${created.code}`,
        }),
      });
    }
    return { roomCode: created.code, assignments };
  }

  if (gameId === "grid") {
    const created = createGridRoom(first.name);
    assignments.set(first.id, {
      gameId,
      gameTitle: meta.title,
      roomCode: created.code,
      route: `/games/grid/${created.code}`,
      storageKey: `jogo-grid-player-${created.code}`,
      token: created.playerToken,
    });
    for (const member of rest) {
      const joined = joinGridRoom(created.code, member.name);
      assignments.set(member.id, {
        gameId,
        gameTitle: meta.title,
        roomCode: created.code,
        route: `/games/grid/${created.code}`,
        storageKey: `jogo-grid-player-${created.code}`,
        token: joined.playerToken,
      });
    }
    return { roomCode: created.code, assignments };
  }

  if (gameId === "subasta") {
    const created = createSubastaRoom(first.name);
    assignments.set(first.id, {
      gameId,
      gameTitle: meta.title,
      roomCode: created.code,
      route: `/games/subasta/${created.code}`,
      storageKey: `jogo-subasta-player-${created.code}`,
      token: created.playerToken,
      lastSessionKey: "jogo-subasta-last-session",
      lastSessionLabel: JSON.stringify({
        code: created.code,
        label: `${first.name} · Sala ${created.code}`,
      }),
    });
    for (const member of rest) {
      const joined = joinSubastaRoom(created.code, member.name);
      assignments.set(member.id, {
        gameId,
        gameTitle: meta.title,
        roomCode: created.code,
        route: `/games/subasta/${created.code}`,
        storageKey: `jogo-subasta-player-${created.code}`,
        token: joined.playerToken,
        lastSessionKey: "jogo-subasta-last-session",
        lastSessionLabel: JSON.stringify({
          code: created.code,
          label: `${member.name} · Sala ${created.code}`,
        }),
      });
    }
    return { roomCode: created.code, assignments };
  }

  if (gameId === "tier_list") {
    const created = createTierListRoom(first.name);
    assignments.set(first.id, {
      gameId,
      gameTitle: meta.title,
      roomCode: created.code,
      route: `/games/tier-list/${created.code}`,
      storageKey: `jogo-tier-list-player-${created.code}`,
      token: created.playerToken,
    });
    for (const member of rest) {
      const joined = joinTierListRoom(created.code, member.name);
      assignments.set(member.id, {
        gameId,
        gameTitle: meta.title,
        roomCode: created.code,
        route: `/games/tier-list/${created.code}`,
        storageKey: `jogo-tier-list-player-${created.code}`,
        token: joined.playerToken,
      });
    }
    return { roomCode: created.code, assignments };
  }

  if (gameId === "bomba") {
    const created = createBombaRoom(first.name);
    assignments.set(first.id, {
      gameId,
      gameTitle: meta.title,
      roomCode: created.code,
      route: `/games/bomba/${created.code}`,
      storageKey: `jogo-bomba-player-${created.code}`,
      token: created.playerToken,
    });
    for (const member of rest) {
      const joined = joinBombaRoom(created.code, member.name);
      assignments.set(member.id, {
        gameId,
        gameTitle: meta.title,
        roomCode: created.code,
        route: `/games/bomba/${created.code}`,
        storageKey: `jogo-bomba-player-${created.code}`,
        token: joined.playerToken,
      });
    }
    return { roomCode: created.code, assignments };
  }

  if (gameId === "basta") {
    const created = createBastaRoom(first.name);
    assignments.set(first.id, {
      gameId,
      gameTitle: meta.title,
      roomCode: created.code,
      route: `/games/basta/${created.code}`,
      storageKey: `jogo-basta-player-${created.code}`,
      token: created.playerToken,
    });
    for (const member of rest) {
      const joined = joinBastaRoom(created.code, member.name);
      assignments.set(member.id, {
        gameId,
        gameTitle: meta.title,
        roomCode: created.code,
        route: `/games/basta/${created.code}`,
        storageKey: `jogo-basta-player-${created.code}`,
        token: joined.playerToken,
      });
    }
    return { roomCode: created.code, assignments };
  }

  if (gameId === "veintiuno") {
    const created = createVeintiunoRoom(first.name);
    assignments.set(first.id, {
      gameId,
      gameTitle: meta.title,
      roomCode: created.code,
      route: `/games/veintiuno/${created.code}`,
      storageKey: `jogo-veintiuno-player-${created.code}`,
      token: created.playerToken,
    });
    for (const member of rest) {
      const joined = joinVeintiunoRoom(created.code, member.name);
      assignments.set(member.id, {
        gameId,
        gameTitle: meta.title,
        roomCode: created.code,
        route: `/games/veintiuno/${created.code}`,
        storageKey: `jogo-veintiuno-player-${created.code}`,
        token: joined.playerToken,
      });
    }
    return { roomCode: created.code, assignments };
  }

  if (gameId === "cifra") {
    const created = createCifraRoom(first.name);
    assignments.set(first.id, {
      gameId,
      gameTitle: meta.title,
      roomCode: created.code,
      route: `/games/cifra/${created.code}`,
      storageKey: `jogo-cifra-player-${created.code}`,
      token: created.playerToken,
    });
    for (const member of rest) {
      const joined = joinCifraRoom(created.code, member.name);
      assignments.set(member.id, {
        gameId,
        gameTitle: meta.title,
        roomCode: created.code,
        route: `/games/cifra/${created.code}`,
        storageKey: `jogo-cifra-player-${created.code}`,
        token: joined.playerToken,
      });
    }
    return { roomCode: created.code, assignments };
  }

  // higher_lower
  const created = createHLRoom(first.name);
  assignments.set(first.id, {
    gameId,
    gameTitle: meta.title,
    roomCode: created.code,
    route: `/games/higher-lower/${created.code}`,
    storageKey: `jogo-hl-player-${created.code}`,
    token: created.playerToken,
  });
  for (const member of rest) {
    const joined = joinHLRoom(created.code, member.name);
    assignments.set(member.id, {
      gameId,
      gameTitle: meta.title,
      roomCode: created.code,
      route: `/games/higher-lower/${created.code}`,
      storageKey: `jogo-hl-player-${created.code}`,
      token: joined.playerToken,
    });
  }
  return { roomCode: created.code, assignments };
}

export function handlePartyAction(
  rawCode: string,
  token: string,
  action: PartyActionPayload
): PartyView {
  const party = getPartyOrThrow(rawCode);
  const member = getAuthenticatedMember(party, token);

  switch (action.type) {
    case "launch_game": {
      if (!member.isLeader) {
        throw new PartyError(
          "Solo el líder de la party puede abrir un juego para el grupo.",
          403
        );
      }

      const meta = getPartyGameMeta(action.gameId);
      let participants: ServerPartyMember[];

      if (action.participantIds && action.participantIds.length > 0) {
        const chosen = action.participantIds
          .map((id) => party.members.find((m) => m.id === id))
          .filter((m): m is ServerPartyMember => Boolean(m));
        if (chosen.length === 0) {
          throw new PartyError("Selecciona al menos un participante.", 400);
        }
        if (chosen.length > meta.maxPlayers) {
          throw new PartyError(
            `${meta.title} admite máximo ${meta.maxPlayers} participantes.`,
            400
          );
        }
        participants = chosen;
      } else {
        if (party.members.length > meta.maxPlayers) {
          throw new PartyError(
            `${meta.title} admite máximo ${meta.maxPlayers} jugadores. Elige quiénes juegan esta ronda.`,
            400
          );
        }
        participants = [
          member,
          ...party.members.filter((m) => m.id !== member.id),
        ];
      }

      if (participants.length < meta.minPlayers) {
        throw new PartyError(
          `${meta.title} necesita al menos ${meta.minPlayers} jugadores en la party.`,
          400
        );
      }

      const { roomCode, assignments } = createRoomWithPartyMembers(
        action.gameId,
        participants
      );

      party.activeLaunch = {
        launchId: crypto.randomUUID(),
        mode: "multi_device",
        gameId: action.gameId,
        gameTitle: meta.title,
        roomCode,
        launchedAt: Date.now(),
        participantIds: participants.map((p) => p.id),
      };
      party.assignments = assignments;
      party.reconfigRequired = false;
      party.notice = `${member.name} abrió ${meta.title} (${roomCode}) con la party.`;
      roomToParty.set(`${action.gameId}:${roomCode}`, party.code);
      notifyParty(party);
      return buildPartyView(party, member);
    }

    case "launch_single_screen": {
      if (!member.isLeader) {
        throw new PartyError(
          "Solo el líder de la party puede abrir un juego para el grupo.",
          403
        );
      }
      const meta = getSingleScreenGameMeta(action.gameId);
      party.activeLaunch = {
        launchId: crypto.randomUUID(),
        mode: "single_screen",
        gameId: action.gameId,
        gameTitle: meta.title,
        roomCode: party.code,
        route: meta.route,
        launchedAt: Date.now(),
        participantIds: party.members.map((m) => m.id),
      };
      party.assignments.clear();
      party.reconfigRequired = false;
      party.notice = `${member.name} abrió ${meta.title} en modo 1 Pantalla.`;
      notifyParty(party);
      return buildPartyView(party, member);
    }

    case "return_to_lobby": {
      if (!member.isLeader) {
        throw new PartyError(
          "Solo el líder puede devolver toda la party al lobby.",
          403
        );
      }
      party.activeLaunch = null;
      party.assignments.clear();
      party.reconfigRequired = false;
      party.notice = `${member.name} llevó a la party de vuelta al lobby.`;
      notifyParty(party);
      return buildPartyView(party, member);
    }

    case "clear_reconfig": {
      if (!member.isLeader) {
        throw new PartyError("Solo el líder puede confirmar.", 403);
      }
      party.reconfigRequired = false;
      party.notice = null;
      notifyParty(party);
      return buildPartyView(party, member);
    }

    case "reset_scoreboard": {
      if (!member.isLeader) {
        throw new PartyError("Solo el líder puede reiniciar el marcador.", 403);
      }
      party.scores.clear();
      party.scoredMatchKeys.clear();
      party.matchesCompleted = 0;
      party.matchHistory = [];
      party.notice = `${member.name} reinició el ranking de sesión.`;
      notifyParty(party);
      return buildPartyView(party, member);
    }

    case "transfer_leader": {
      if (!member.isLeader) {
        throw new PartyError("Solo el líder puede transferir el mando.", 403);
      }
      const target = party.members.find((m) => m.id === action.memberId);
      if (!target) {
        throw new PartyError("Miembro no encontrado en la party.", 404);
      }
      for (const m of party.members) {
        m.isLeader = m.id === target.id;
      }
      party.leaderId = target.id;

      // Sync host (`isCreator`) inside any active multi-device game room immediately!
      if (party.activeLaunch && party.activeLaunch.mode !== "single_screen") {
        const gId = party.activeLaunch.gameId as PartyGameId;
        if (gId === "impostor") {
          party.reconfigRequired = true;
          party.notice = `${target.name} es el nuevo líder. Relanza Impostor para cambiar la pantalla anfitriona.`;
        } else {
          syncRoomHostByName(gId, party.activeLaunch.roomCode, target.name);
          party.notice = `${target.name} ahora es el líder de la party y anfitrión de la sala.`;
        }
      } else {
        party.notice = `${target.name} ahora es el líder de la party.`;
      }
      notifyParty(party);
      return buildPartyView(party, member);
    }

    case "kick_member": {
      if (!member.isLeader) {
        throw new PartyError("Solo el líder puede expulsar miembros.", 403);
      }
      if (action.memberId === member.id) {
        throw new PartyError("Usa 'Salir de la party' para retirarte.", 400);
      }
      const removed = party.members.find((m) => m.id === action.memberId);
      party.members = party.members.filter((m) => m.id !== action.memberId);
      party.assignments.delete(action.memberId);
      if (party.activeLaunch) {
        party.activeLaunch.participantIds =
          party.activeLaunch.participantIds.filter(
            (id) => id !== action.memberId
          );
        if (removed && party.activeLaunch.mode !== "single_screen") {
          removePlayerFromRoomByName(
            party.activeLaunch.gameId as PartyGameId,
            party.activeLaunch.roomCode,
            removed.name,
            member.name
          );
        }
      }
      if (removed) {
        party.notice = `${removed.name} fue retirado de la party y de la sala.`;
      }
      notifyParty(party);
      return buildPartyView(party, member);
    }

    case "leave_party": {
      const wasLeader = member.isLeader;
      const departingName = member.name;
      party.members = party.members.filter((m) => m.id !== member.id);
      party.assignments.delete(member.id);
      party.scores.delete(member.id);

      if (party.members.length === 0) {
        for (const [rk, pCode] of roomToParty.entries()) {
          if (pCode === party.code) roomToParty.delete(rk);
        }
        parties.delete(party.code);
        listeners.delete(party.code);
        return buildDisbandedView(party.code);
      }

      const nextLeader = wasLeader
        ? party.members[0]
        : party.members.find((m) => m.isLeader) ?? party.members[0];

      if (party.activeLaunch) {
        party.activeLaunch.participantIds =
          party.activeLaunch.participantIds.filter((id) => id !== member.id);
        if (party.activeLaunch.mode !== "single_screen") {
          removePlayerFromRoomByName(
            party.activeLaunch.gameId as PartyGameId,
            party.activeLaunch.roomCode,
            departingName,
            nextLeader?.name
          );
        }
      }

      if (wasLeader && nextLeader) {
        for (const m of party.members) {
          m.isLeader = m.id === nextLeader.id;
        }
        party.leaderId = nextLeader.id;
        if (
          party.activeLaunch &&
          (party.activeLaunch.mode === "single_screen" ||
            party.activeLaunch.gameId === "impostor")
        ) {
          party.activeLaunch = null;
          party.assignments.clear();
          party.reconfigRequired = true;
          party.notice = `${departingName} salió de la party. ${nextLeader.name} es el nuevo líder para abrir el próximo juego.`;
        } else if (party.activeLaunch) {
          syncRoomHostByName(
            party.activeLaunch.gameId as PartyGameId,
            party.activeLaunch.roomCode,
            nextLeader.name
          );
          party.notice = `${departingName} salió. ${nextLeader.name} es ahora el líder y anfitrión de la sala.`;
        } else {
          party.notice = `${departingName} salió. ${nextLeader.name} es ahora el nuevo líder de la party.`;
        }
      } else {
        party.notice = `${departingName} salió de la party.`;
      }

      notifyParty(party);
      return buildDisbandedView(party.code);
    }

    case "disband_party": {
      if (!member.isLeader) {
        throw new PartyError("Solo el líder puede eliminar la party.", 403);
      }
      for (const [rk, pCode] of roomToParty.entries()) {
        if (pCode === party.code) roomToParty.delete(rk);
      }
      disbandedParties.set(party.code, Date.now());
      notifyParty(party, "disbanded");
      parties.delete(party.code);
      listeners.delete(party.code);
      return buildDisbandedView(party.code);
    }
  }
}

registerPartyMatchRecorder(
  (gameId, roomCode, matchKey, winnerNames, isDraw = false) => {
    const partyCode = roomToParty.get(`${gameId}:${roomCode}`);
    if (!partyCode) return;
    const party = parties.get(partyCode);
    if (!party) return;

    const dedupeKey = `${gameId}:${roomCode}:${matchKey}`;
    if (party.scoredMatchKeys.has(dedupeKey)) return;
    party.scoredMatchKeys.add(dedupeKey);

    const participantIds =
      party.activeLaunch &&
      party.activeLaunch.roomCode === roomCode &&
      party.activeLaunch.participantIds.length > 0
        ? new Set(party.activeLaunch.participantIds)
        : new Set(party.members.map((m) => m.id));

    const winnerNameSet = new Set(
      winnerNames.map((n) => n.trim().toLowerCase()).filter(Boolean)
    );
    const hasWinners = !isDraw && winnerNameSet.size > 0;
    const winPts = winnerNameSet.size === 1 ? 3 : 2;

    for (const m of party.members) {
      if (!participantIds.has(m.id)) continue;
      const cur = party.scores.get(m.id) ?? {
        points: 0,
        wins: 0,
        gamesPlayed: 0,
      };
      const isWinner = hasWinners && winnerNameSet.has(m.name.toLowerCase());
      party.scores.set(m.id, {
        points: cur.points + (isWinner ? winPts : 1),
        wins: cur.wins + (isWinner ? 1 : 0),
        gamesPlayed: cur.gamesPlayed + 1,
      });
    }

    party.matchesCompleted += 1;
    party.matchHistory = [
      {
        gameTitle: getPartyGameMeta(gameId).title,
        winners: isDraw ? [] : winnerNames,
        completedAt: Date.now(),
      },
      ...party.matchHistory,
    ].slice(0, 10);

    notifyParty(party);
  }
);
