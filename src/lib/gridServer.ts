import crypto from "crypto";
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
  GridPlayerView,
} from "./gridTypes";

interface ServerGridPlayer {
  id: string;
  token: string;
  name: string;
  mark: GridMark;
  score: number;
  isCreator: boolean;
}

interface ServerGridRoom {
  code: string;
  phase: GridPhase;
  config: GridConfig;
  board: GridBoardData | null;
  players: ServerGridPlayer[];
  currentTurnMark: GridMark;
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

function advanceTurn(room: ServerGridRoom) {
  room.currentTurnMark = room.currentTurnMark === "X" ? "O" : "X";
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
    const timedOutPlayer = room.players.find(
      (p) => p.mark === room.currentTurnMark
    );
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
    isCreator: true,
  };

  const room: ServerGridRoom = {
    code,
    phase: "lobby",
    config: {
      universeId: "pokemon",
      turnSeconds: 30,
      showSuggestions: true,
    },
    board: null,
    players: [creator],
    currentTurnMark: "X",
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

  if (room.players.length >= 2) {
    throw new GridRoomError(
      "Esta sala ya tiene 2 jugadores conectados.",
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

  const player: ServerGridPlayer = {
    id: crypto.randomUUID(),
    token: generateToken(),
    name: cleanName,
    mark: "O",
    score: 0,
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

  const opponent = room.players.find((p) => p.id !== me.id) ?? null;
  const universe = getGridUniverse(room.config.universeId);

  const winnerPlayer =
    room.winnerMark === "X" || room.winnerMark === "O"
      ? room.players.find((p) => p.mark === room.winnerMark) ?? null
      : null;

  let cellExamples: string[][] | null = null;
  if (room.phase === "finished" && room.board) {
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
    me: {
      id: me.id,
      name: me.name,
      mark: me.mark,
      score: me.score,
      isCreator: me.isCreator,
    },
    opponent: opponent
      ? {
          id: opponent.id,
          name: opponent.name,
          mark: opponent.mark,
          score: opponent.score,
          isCreator: opponent.isCreator,
        }
      : null,
    currentTurnMark: room.currentTurnMark,
    turnEndsAt: room.turnEndsAt,
    winnerMark: room.winnerMark,
    winnerName: winnerPlayer?.name ?? null,
    winningLine: room.winningLine,
    usedEntityIds: [...room.usedEntityIds],
    candidateNames:
      room.config.showSuggestions || room.phase === "finished"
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
      room.config = { ...room.config, ...action.config };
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
      if (room.players.length !== 2) {
        throw new GridRoomError(
          "Esperando a que se una el segundo jugador.",
          400
        );
      }

      room.board = generateValidGridBoard(room.config.universeId);
      room.usedEntityIds.clear();
      room.winnerMark = null;
      room.winningLine = null;
      room.lastEvent = null;
      room.currentTurnMark = "X";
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
      if (me.mark !== room.currentTurnMark) {
        throw new GridRoomError("No es tu turno todavía.", 403);
      }

      const cellIdx = action.row * 3 + action.col;
      const cell = room.board.cells[cellIdx];
      if (!cell || cell.mark !== null) {
        throw new GridRoomError("Esa casilla ya está ocupada.", 409);
      }

      const universe = getGridUniverse(room.config.universeId);
      const rowTag = room.board.rows[action.row];
      const colTag = room.board.cols[action.col];
      const entity = findMatchingEntity(universe, action.answer);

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
        if (evaluation.winnerMark === "X" || evaluation.winnerMark === "O") {
          const winner = room.players.find(
            (p) => p.mark === evaluation.winnerMark
          );
          if (winner) winner.score += 1;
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
      if (me.mark !== room.currentTurnMark) {
        throw new GridRoomError("No es tu turno.", 403);
      }
      room.lastEvent = {
        text: `${me.name} pasó su turno.`,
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
      break;
    }

    case "leave": {
      if (room.players.length === 1) {
        rooms.delete(room.code);
        listeners.delete(room.code);
        return { left: true };
      }
      room.players.splice(playerIdx, 1);
      if (room.players.length === 1) {
        room.players[0].isCreator = true;
        room.players[0].mark = "X";
        room.players[0].score = 0;
      }
      room.phase = "lobby";
      room.board = null;
      room.turnEndsAt = null;
      notifyRoom(room);
      return { left: true };
    }
  }

  notifyRoom(room);
  return getGridPlayerView(room.code, playerToken);
}
