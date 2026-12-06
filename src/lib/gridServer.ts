import crypto from "crypto";
import { recordPartyMatchResult } from "./partyScoreboard";
import {
  evaluateGridWinner,
  findMatchingEntity,
  generateValidGridBoard,
  getGridUniverse,
  getValidEntitiesForCell,
} from "./gridDatasets";
import {
  GridActionPayload,
  GridBoardData,
  GridConfig,
  GridLastEvent,
  GridMark,
  GridPhase,
  GridPlayerPublic,
  GridPlayerView,
} from "./gridTypes";

const MAX_GRID_PLAYERS = 8;
const MAX_GRID_PASSES = 3;
const FFA_MARKS: GridMark[] = ["X", "O", "▲", "◆"];

interface ServerGridPlayer {
  id: string;
  token: string;
  name: string;
  mark: GridMark;
  score: number;
  passesUsed: number;
  isCreator: boolean;
}

interface ServerGridRoom {
  code: string;
  phase: GridPhase;
  config: GridConfig;
  board: GridBoardData | null;
  players: ServerGridPlayer[];
  turnOrder: string[];
  turnOrderIdx: number;
  currentTurnMark: GridMark;
  currentTurnPlayerId: string | null;
  teamScores: { X: number; O: number };
  turnEndsAt: number | null;
  winnerMark: GridMark | "DRAW" | null;
  winningLine: number[] | null;
  usedEntityIds: Set<string>;
  lastEvent: GridLastEvent | null;
  createdAt: number;
  updatedAt: number;
}

type RoomListener = (updatedAt: number) => void;

const globalStore = globalThis as typeof globalThis & {
  __jogoGridRooms?: Map<string, ServerGridRoom>;
  __jogoGridListeners?: Map<string, Set<RoomListener>>;
};

const rooms: Map<string, ServerGridRoom> =
  globalStore.__jogoGridRooms ?? new Map<string, ServerGridRoom>();
const listeners: Map<string, Set<RoomListener>> =
  globalStore.__jogoGridListeners ?? new Map<string, Set<RoomListener>>();

globalStore.__jogoGridRooms = rooms;
globalStore.__jogoGridListeners = listeners;

const ROOM_TTL_MS = 2 * 60 * 60 * 1000;
const MAX_ROOMS = 250;
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export class GridRoomError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export function normalizeGridCode(rawCode: string): string {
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
  throw new GridRoomError("No se pudo generar un código de sala.", 503);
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

function getRoomOrThrow(rawCode: string): ServerGridRoom {
  cleanupExpiredRooms();
  const code = normalizeGridCode(rawCode);
  const room = rooms.get(code);
  if (!room) {
    throw new GridRoomError(
      "La sala no existe o expiró por inactividad.",
      404
    );
  }
  return room;
}

function notifyRoom(room: ServerGridRoom) {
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

export function subscribeToGridRoom(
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

function syncMarksForMode(room: ServerGridRoom) {
  if (room.config.playMode === "ffa") {
    room.players.forEach((p, idx) => {
      p.mark = FFA_MARKS[idx % FFA_MARKS.length];
    });
  } else {
    room.players.forEach((p, idx) => {
      if (p.mark !== "X" && p.mark !== "O") {
        p.mark = idx % 2 === 0 ? "X" : "O";
      }
    });
  }
}

function shuffleIds(ids: string[]): string[] {
  const copy = [...ids];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildTurnOrder(room: ServerGridRoom): string[] {
  if (room.config.playMode === "ffa") {
    return shuffleIds(room.players.map((p) => p.id));
  }
  const teamX = shuffleIds(room.players.filter((p) => p.mark === "X").map((p) => p.id));
  const teamO = shuffleIds(room.players.filter((p) => p.mark === "O").map((p) => p.id));
  const xFirst = crypto.randomInt(0, 2) === 0;
  const firstTeam = xFirst ? teamX : teamO;
  const secondTeam = xFirst ? teamO : teamX;
  const order: string[] = [];
  const rounds = Math.max(firstTeam.length, secondTeam.length);
  for (let i = 0; i < rounds; i++) {
    if (firstTeam.length > 0) order.push(firstTeam[i % firstTeam.length]);
    if (secondTeam.length > 0) order.push(secondTeam[i % secondTeam.length]);
  }
  return order;
}

function advanceTurn(room: ServerGridRoom) {
  if (room.turnOrder.length === 0) {
    room.turnOrder = buildTurnOrder(room);
  }
  if (room.turnOrder.length > 0) {
    room.turnOrderIdx = (room.turnOrderIdx + 1) % room.turnOrder.length;
    const nextId = room.turnOrder[room.turnOrderIdx];
    const nextPlayer = room.players.find((p) => p.id === nextId);
    if (nextPlayer) {
      room.currentTurnPlayerId = nextPlayer.id;
      room.currentTurnMark = nextPlayer.mark;
    } else {
      room.currentTurnMark = room.currentTurnMark === "X" ? "O" : "X";
      room.currentTurnPlayerId =
        room.players.find((p) => p.mark === room.currentTurnMark)?.id ?? null;
    }
  } else {
    room.currentTurnMark = room.currentTurnMark === "X" ? "O" : "X";
  }
  room.turnEndsAt =
    room.config.turnSeconds > 0
      ? Date.now() + room.config.turnSeconds * 1000
      : null;
}

function syncClockExpiration(room: ServerGridRoom): boolean {
  if (
    room.phase === "playing" &&
    room.turnEndsAt !== null &&
    Date.now() >= room.turnEndsAt
  ) {
    const timedOutPlayer =
      room.players.find((p) => p.id === room.currentTurnPlayerId) ??
      room.players.find((p) => p.mark === room.currentTurnMark);
    room.lastEvent = {
      text: `Se acabó el tiempo de ${timedOutPlayer?.name ?? room.currentTurnMark}.`,
      ok: false,
    };
    advanceTurn(room);
    notifyRoom(room);
    return true;
  }
  return false;
}

export function createGridRoom(rawName: string): {
  code: string;
  playerToken: string;
  playerId: string;
} {
  cleanupExpiredRooms();
  const cleanName = rawName.trim().replace(/\s+/g, " ").slice(0, 20);
  if (cleanName.length < 2) {
    throw new GridRoomError("Ingresa tu nombre (mínimo 2 caracteres).", 400);
  }

  const code = generateCode();
  const now = Date.now();
  const creator: ServerGridPlayer = {
    id: crypto.randomUUID(),
    token: generateToken(),
    name: cleanName,
    mark: "X",
    score: 0,
    passesUsed: 0,
    isCreator: true,
  };

  const room: ServerGridRoom = {
    code,
    phase: "lobby",
    config: {
      universeId: null,
      playMode: "teams",
      turnSeconds: 30,
      showSuggestions: true,
    },
    board: null,
    players: [creator],
    turnOrder: [],
    turnOrderIdx: 0,
    currentTurnMark: "X",
    currentTurnPlayerId: null,
    teamScores: { X: 0, O: 0 },
    turnEndsAt: null,
    winnerMark: null,
    winningLine: null,
    usedEntityIds: new Set<string>(),
    lastEvent: null,
    createdAt: now,
    updatedAt: now,
  };

  rooms.set(code, room);
  return {
    code,
    playerToken: creator.token,
    playerId: creator.id,
  };
}

export function joinGridRoom(
  rawCode: string,
  rawName: string,
  existingToken?: string
): { code: string; playerToken: string; playerId: string } {
  const room = getRoomOrThrow(rawCode);

  if (existingToken) {
    const existing = room.players.find((p) => p.token === existingToken);
    if (existing) {
      return {
        code: room.code,
        playerToken: existing.token,
        playerId: existing.id,
      };
    }
  }

  if (room.phase !== "lobby") {
    throw new GridRoomError("La partida ya comenzó.", 409);
  }

  const maxCap =
    room.config.playMode === "ffa" ? 4 : MAX_GRID_PLAYERS;
  if (room.players.length >= maxCap) {
    throw new GridRoomError(
      room.config.playMode === "ffa" && room.players.length < MAX_GRID_PLAYERS
        ? "Todos contra Todos permite máximo 4 jugadores (cambia a Equipos X vs O para hasta 8)."
        : `Esta sala ya alcanzó el máximo de ${maxCap} jugadores.`,
      409
    );
  }

  const cleanName = rawName.trim().replace(/\s+/g, " ").slice(0, 20);
  if (cleanName.length < 2) {
    throw new GridRoomError("Ingresa un nombre de al menos 2 caracteres.", 400);
  }

  if (
    room.players.some(
      (p) => p.name.toLowerCase() === cleanName.toLowerCase()
    )
  ) {
    throw new GridRoomError(
      `Ya hay un jugador llamado "${cleanName}" en la sala.`,
      409
    );
  }

  const nextMark: GridMark =
    room.config.playMode === "ffa"
      ? FFA_MARKS[room.players.length % FFA_MARKS.length]
      : room.players.filter((p) => p.mark === "X").length <=
          room.players.filter((p) => p.mark === "O").length
        ? "X"
        : "O";

  const player: ServerGridPlayer = {
    id: crypto.randomUUID(),
    token: generateToken(),
    name: cleanName,
    mark: nextMark,
    score: 0,
    passesUsed: 0,
    isCreator: false,
  };

  room.players.push(player);
  notifyRoom(room);

  return {
    code: room.code,
    playerToken: player.token,
    playerId: player.id,
  };
}

export function getGridPlayerView(
  rawCode: string,
  playerToken: string
): GridPlayerView {
  const room = getRoomOrThrow(rawCode);
  syncClockExpiration(room);

  const me = room.players.find((p) => p.token === playerToken);
  if (!me) {
    throw new GridRoomError("Tu sesión en esta sala no es válida.", 403);
  }

  const creator = room.players.find((p) => p.isCreator) ?? room.players[0];
  const opponent = room.players.find((p) => p.id !== me.id) ?? null;
  const universe = room.config.universeId
    ? getGridUniverse(room.config.universeId)
    : null;

  const matchingWinners =
    room.winnerMark && room.winnerMark !== "DRAW"
      ? room.players.filter((p) => p.mark === room.winnerMark)
      : [];
  const winnerName =
    matchingWinners.length > 1 && room.config.playMode === "teams"
      ? `Equipo ${room.winnerMark}`
      : (matchingWinners[0]?.name ?? null);

  const currentTurnPlayer =
    room.players.find((p) => p.id === room.currentTurnPlayerId) ??
    room.players.find((p) => p.mark === room.currentTurnMark) ??
    null;

  const playersPublic: GridPlayerPublic[] = room.players.map((p) => ({
    id: p.id,
    name: p.name,
    mark: p.mark,
    score: p.score,
    passesLeft: Math.max(0, MAX_GRID_PASSES - p.passesUsed),
    isCreator: p.isCreator,
    isMe: p.id === me.id,
  }));

  let cellExamples: string[][] | null = null;
  if (room.phase === "finished" && room.board && universe) {
    cellExamples = room.board.cells.map((cell) => {
      const rTag = room.board!.rows[cell.row].id;
      const cTag = room.board!.cols[cell.col].id;
      return getValidEntitiesForCell(universe, rTag, cTag)
        .slice(0, 6)
        .map((e) => e.name);
    });
  }

  return {
    code: room.code,
    phase: room.phase,
    config: { ...room.config },
    board: room.board,
    creatorName: creator?.name ?? me.name,
    me: {
      id: me.id,
      name: me.name,
      mark: me.mark,
      score: me.score,
      passesLeft: Math.max(0, MAX_GRID_PASSES - me.passesUsed),
      isCreator: me.isCreator,
    },
    players: playersPublic,
    opponent: opponent
      ? {
          id: opponent.id,
          name: opponent.name,
          mark: opponent.mark,
          score: opponent.score,
          passesLeft: Math.max(0, MAX_GRID_PASSES - opponent.passesUsed),
          isCreator: opponent.isCreator,
          isMe: false,
        }
      : null,
    currentTurnMark: room.currentTurnMark,
    currentTurnPlayerId: currentTurnPlayer?.id ?? null,
    currentTurnPlayerName: currentTurnPlayer?.name ?? null,
    teamScores:
      room.config.playMode === "teams" ? { ...room.teamScores } : null,
    turnEndsAt: room.turnEndsAt,
    winnerMark: room.winnerMark,
    winnerName,
    winningLine: room.winningLine,
    usedEntityIds: [...room.usedEntityIds],
    candidateNames:
      universe && (room.config.showSuggestions || room.phase === "finished")
        ? universe.entities.map((e) => e.name).sort()
        : [],
    cellExamples,
    lastEvent: room.lastEvent,
    updatedAt: room.updatedAt,
  };
}

export function handleGridAction(
  rawCode: string,
  playerToken: string,
  action: GridActionPayload
): GridPlayerView | { left: true } {
  const room = getRoomOrThrow(rawCode);
  syncClockExpiration(room);

  const playerIdx = room.players.findIndex((p) => p.token === playerToken);
  if (playerIdx === -1) {
    throw new GridRoomError("Tu sesión en esta sala no es válida.", 403);
  }
  const me = room.players[playerIdx];

  switch (action.type) {
    case "update_config": {
      if (!me.isCreator) {
        throw new GridRoomError(
          "Solo el anfitrión puede cambiar la configuración.",
          403
        );
      }
      if (room.phase !== "lobby") {
        throw new GridRoomError(
          "Solo puedes editar reglas desde el lobby.",
          409
        );
      }
      if (action.config.playMode === "ffa" && room.players.length > 4) {
        throw new GridRoomError(
          "Todos contra Todos soporta hasta 4 jugadores. Con más de 4 usa Equipos X vs O.",
          400
        );
      }
      room.config = { ...room.config, ...action.config };
      if (action.config.playMode) {
        syncMarksForMode(room);
      }
      break;
    }

    case "switch_team": {
      if (room.phase !== "lobby") {
        throw new GridRoomError(
          "Solo puedes cambiar de equipo desde el lobby.",
          409
        );
      }
      if (room.config.playMode !== "teams") {
        throw new GridRoomError(
          "El cambio de equipo solo aplica en modalidad Equipos X vs O.",
          400
        );
      }
      me.mark = action.mark ?? (me.mark === "X" ? "O" : "X");
      break;
    }

    case "start_match": {
      if (!me.isCreator) {
        throw new GridRoomError(
          "Solo el anfitrión puede iniciar la partida.",
          403
        );
      }
      if (room.phase !== "lobby" && room.phase !== "finished") {
        throw new GridRoomError("Ya hay una partida en curso.", 409);
      }
      if (action.config) {
        room.config = { ...room.config, ...action.config };
      }
      if (room.players.length < 2) {
        throw new GridRoomError(
          "Esperando al menos 2 jugadores.",
          400
        );
      }
      if (room.config.playMode === "ffa" && room.players.length > 4) {
        throw new GridRoomError(
          "Todos contra Todos admite máximo 4 jugadores (cambia a Equipos X vs O).",
          400
        );
      }
      if (room.config.playMode === "teams") {
        syncMarksForMode(room);
        const hasX = room.players.some((p) => p.mark === "X");
        const hasO = room.players.some((p) => p.mark === "O");
        if (!hasX || !hasO) {
          throw new GridRoomError(
            "Para jugar por equipos debe haber al menos 1 jugador en Equipo X y 1 en Equipo O.",
            400
          );
        }
      } else {
        syncMarksForMode(room);
      }

      if (!room.config.universeId) {
        throw new GridRoomError(
          "Selecciona un universo o pulsa Aleatorio antes de empezar.",
          400
        );
      }

      room.board = generateValidGridBoard(room.config.universeId);
      room.usedEntityIds.clear();
      room.winnerMark = null;
      room.winningLine = null;
      room.lastEvent = null;
      for (const p of room.players) {
        p.passesUsed = 0;
      }
      room.turnOrder = buildTurnOrder(room);
      room.turnOrderIdx = 0;
      const firstPlayer =
        room.players.find((p) => p.id === room.turnOrder[0]) ?? room.players[0];
      room.currentTurnPlayerId = firstPlayer?.id ?? null;
      room.currentTurnMark = firstPlayer?.mark ?? "X";
      room.phase = "playing";
      room.turnEndsAt =
        room.config.turnSeconds > 0
          ? Date.now() + room.config.turnSeconds * 1000
          : null;
      break;
    }

    case "claim_cell": {
      if (room.phase !== "playing" || !room.board) {
        throw new GridRoomError("No hay una partida activa.", 409);
      }
      if (
        room.currentTurnPlayerId
          ? me.id !== room.currentTurnPlayerId
          : me.mark !== room.currentTurnMark
      ) {
        throw new GridRoomError("No es tu turno todavía.", 403);
      }

      const cellIdx = action.row * 3 + action.col;
      const cell = room.board.cells[cellIdx];
      if (!cell || cell.mark !== null) {
        throw new GridRoomError("Esa casilla ya está ocupada.", 409);
      }

      if (!room.config.universeId) {
        throw new GridRoomError("No hay un universo seleccionado.", 409);
      }
      const universe = getGridUniverse(room.config.universeId);
      const rowTag = room.board.rows[action.row];
      const colTag = room.board.cols[action.col];
      const entity = findMatchingEntity(
        universe,
        action.answer,
        rowTag.id,
        colTag.id,
        room.usedEntityIds
      );

      if (!entity) {
        room.lastEvent = {
          text: `${me.name} probó "${action.answer.trim()}" y no está en este universo.`,
          ok: false,
        };
        advanceTurn(room);
        break;
      }

      if (room.usedEntityIds.has(entity.id)) {
        room.lastEvent = {
          text: `${me.name} intentó repetir a ${entity.name} (ya usado).`,
          ok: false,
        };
        advanceTurn(room);
        break;
      }

      if (
        !entity.tags.includes(rowTag.id) ||
        !entity.tags.includes(colTag.id)
      ) {
        room.lastEvent = {
          text: `${entity.name} no cumple "${rowTag.label}" + "${colTag.label}".`,
          ok: false,
        };
        advanceTurn(room);
        break;
      }

      // Valid claim!
      cell.mark = me.mark;
      cell.entityId = entity.id;
      cell.entityName = entity.name;
      cell.playerName = me.name;
      room.usedEntityIds.add(entity.id);
      room.lastEvent = {
        text: `${me.name} marcó (${rowTag.label} × ${colTag.label}) con ${entity.name}.`,
        ok: true,
      };

      const evaluation = evaluateGridWinner(room.board.cells);
      if (evaluation.winnerMark !== null) {
        room.winnerMark = evaluation.winnerMark;
        room.winningLine = evaluation.winningLine;
        room.phase = "finished";
        room.turnEndsAt = null;
        if (evaluation.winnerMark !== "DRAW") {
          if (evaluation.winnerMark === "X") room.teamScores.X += 1;
          if (evaluation.winnerMark === "O") room.teamScores.O += 1;
          for (const p of room.players) {
            if (p.mark === evaluation.winnerMark) {
              p.score += 1;
            }
          }
          const winnerNames = room.players
            .filter((p) => p.mark === evaluation.winnerMark)
            .map((p) => p.name);
          const scoreSum = room.players.reduce((sum, p) => sum + p.score, 0);
          recordPartyMatchResult(
            "grid",
            room.code,
            `g${scoreSum}-${room.teamScores.X}-${room.teamScores.O}`,
            winnerNames
          );
        } else {
          const filledCount = room.board.cells.filter((c) => c.mark).length;
          const scoreSum = room.players.reduce((sum, p) => sum + p.score, 0);
          recordPartyMatchResult(
            "grid",
            room.code,
            `draw-${scoreSum}-${filledCount}`,
            [],
            true
          );
        }
      } else {
        advanceTurn(room);
      }
      break;
    }

    case "pass_turn": {
      if (room.phase !== "playing") {
        throw new GridRoomError("No hay una partida activa.", 409);
      }
      if (
        room.currentTurnPlayerId
          ? me.id !== room.currentTurnPlayerId
          : me.mark !== room.currentTurnMark
      ) {
        throw new GridRoomError("No es tu turno.", 403);
      }
      if (me.passesUsed >= MAX_GRID_PASSES) {
        throw new GridRoomError(
          `Ya agotaste tus ${MAX_GRID_PASSES} skips de turno en esta partida.`,
          400
        );
      }
      me.passesUsed += 1;
      const left = Math.max(0, MAX_GRID_PASSES - me.passesUsed);
      room.lastEvent = {
        text: `${me.name} pasó su turno (le ${left === 1 ? "queda" : "quedan"} ${left} ${left === 1 ? "skip" : "skips"}).`,
        ok: false,
      };
      advanceTurn(room);
      break;
    }

    case "timeout_turn": {
      // Handled via syncClockExpiration above if expired
      break;
    }

    case "reset_to_lobby": {
      if (!me.isCreator) {
        throw new GridRoomError(
          "Solo el anfitrión puede volver al lobby.",
          403
        );
      }
      room.phase = "lobby";
      room.board = null;
      room.turnEndsAt = null;
      room.winnerMark = null;
      room.winningLine = null;
      room.usedEntityIds.clear();
      room.lastEvent = null;
      for (const p of room.players) {
        p.passesUsed = 0;
      }
      break;
    }

    case "kick_player": {
      if (!me.isCreator) {
        throw new GridRoomError(
          "Solo el anfitrión puede expulsar jugadores.",
          403
        );
      }
      if (action.targetId === me.id) {
        throw new GridRoomError("No puedes expulsarte a ti mismo.", 400);
      }
      room.players = room.players.filter((p) => p.id !== action.targetId);
      syncMarksForMode(room);
      if (room.players.length < 2) {
        room.phase = "lobby";
        room.board = null;
        room.turnEndsAt = null;
        room.winnerMark = null;
        room.winningLine = null;
        room.usedEntityIds.clear();
        room.lastEvent = null;
      } else {
        room.turnOrder = buildTurnOrder(room);
        room.turnOrderIdx = 0;
      }
      break;
    }

    case "kick_opponent": {
      if (!me.isCreator) {
        throw new GridRoomError(
          "Solo el anfitrión puede quitar al rival.",
          403
        );
      }
      room.players = room.players.filter((p) => p.isCreator);
      room.phase = "lobby";
      room.board = null;
      room.turnEndsAt = null;
      room.winnerMark = null;
      room.winningLine = null;
      room.usedEntityIds.clear();
      room.lastEvent = null;
      me.score = 0;
      room.teamScores = { X: 0, O: 0 };
      break;
    }

    case "leave": {
      if (room.players.length === 1) {
        rooms.delete(room.code);
        listeners.delete(room.code);
        return { left: true };
      }
      room.players.splice(playerIdx, 1);
      if (!room.players.some((p) => p.isCreator) && room.players.length > 0) {
        room.players[0].isCreator = true;
      }
      syncMarksForMode(room);
      if (room.players.length < 2) {
        room.phase = "lobby";
        room.board = null;
        room.turnEndsAt = null;
      }
      notifyRoom(room);
      return { left: true };
    }
  }

  notifyRoom(room);
  return getGridPlayerView(room.code, playerToken);
}
