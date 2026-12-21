"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Clock,
  Grid3X3,
  Loader2,
  Play,
  RotateCcw,
  Shuffle,
  Smartphone,
  Swords,
  Trophy,
  Users,
} from "lucide-react";
import { TopNav } from "@/components/layout/TopNav";
import { PartyGameBanner } from "@/components/party/PartyGameBanner";
import {
  AutoPartySessionPayload,
  saveAutoPartySession,
} from "@/lib/partyClientHelper";
import { GridBoard } from "@/components/grid/GridBoard";
import {
  evaluateGridWinner,
  findMatchingEntity,
  generateValidGridBoard,
  getGridUniverse,
  getValidEntitiesForCell,
  GRID_UNIVERSES,
} from "@/lib/gridDatasets";
import {
  GridBoardData,
  GridLastEvent,
  GridMark,
  GridUniverseId,
} from "@/lib/gridTypes";
import {
  formatSecondsClock,
  setClientStorageItem,
  useSyncedCountdown,
} from "@/lib/useImpostorSync";

interface LocalGridGame {
  mode: "solo" | "pass_play";
  universeId: GridUniverseId;
  showSuggestions: boolean;
  turnSeconds: 0 | 20 | 30 | 45;
  turnEndsAt: number | null;
  board: GridBoardData;
  currentTurnMark: GridMark;
  passesUsed: { X: number; O: number };
  usedEntityIds: string[];
  winnerMark: GridMark | "DRAW" | null;
  winningLine: number[] | null;
  lastEvent: GridLastEvent | null;
}

export default function GridHubPage() {
  const router = useRouter();
  const [universeId, setUniverseId] = useState<GridUniverseId | null>(null);
  const [localMode, setLocalMode] = useState<"solo" | "pass_play">("pass_play");
  const [showSuggestions, setShowSuggestions] = useState(true);
  const [turnSeconds, setTurnSeconds] = useState<0 | 20 | 30 | 45>(30);
  const [localGame, setLocalGame] = useState<LocalGridGame | null>(null);

  // Multiplayer Room forms
  const [creatorName, setCreatorName] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const localCountdown = useSyncedCountdown(
    localGame && !localGame.winnerMark ? localGame.turnEndsAt : null
  );

  useEffect(() => {
    if (
      !localGame ||
      localGame.winnerMark ||
      localGame.mode === "solo" ||
      localGame.turnSeconds === 0 ||
      !localGame.turnEndsAt
    ) {
      return;
    }
    const timer = setInterval(() => {
      setLocalGame((prev) => {
        if (
          !prev ||
          prev.winnerMark ||
          !prev.turnEndsAt ||
          Date.now() < prev.turnEndsAt
        ) {
          return prev;
        }
        const nextMark: GridMark = prev.currentTurnMark === "X" ? "O" : "X";
        return {
          ...prev,
          currentTurnMark: nextMark,
          turnEndsAt: Date.now() + prev.turnSeconds * 1000,
          lastEvent: {
            text: `Se acabó el tiempo de Jugador ${prev.currentTurnMark}.`,
            ok: false,
          },
        };
      });
    }, 300);
    return () => clearInterval(timer);
  }, [localGame]);

  const startLocalGame = () => {
    if (!universeId) return;
    const board = generateValidGridBoard(universeId);
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    const initialMark: GridMark =
      localMode === "solo" || buf[0] % 2 === 0 ? "X" : "O";
    setLocalGame({
      mode: localMode,
      universeId,
      showSuggestions,
      turnSeconds,
      turnEndsAt:
        localMode === "pass_play" && turnSeconds > 0
          ? Date.now() + turnSeconds * 1000
          : null,
      board,
      currentTurnMark: initialMark,
      passesUsed: { X: 0, O: 0 },
      usedEntityIds: [],
      winnerMark: null,
      winningLine: null,
      lastEvent: null,
    });
  };

  const handleLocalClaim = (row: number, col: number, answer: string) => {
    if (!localGame || localGame.winnerMark) return;
    const universe = getGridUniverse(localGame.universeId);
    const rowTag = localGame.board.rows[row];
    const colTag = localGame.board.cols[col];
    const entity = findMatchingEntity(
      universe,
      answer,
      rowTag.id,
      colTag.id,
      localGame.usedEntityIds
    );

    const nextMark: GridMark =
      localGame.mode === "solo"
        ? "X"
        : localGame.currentTurnMark === "X"
          ? "O"
          : "X";

    const nextTurnEndsAt =
      localGame.mode === "pass_play" && localGame.turnSeconds > 0
        ? Date.now() + localGame.turnSeconds * 1000
        : null;

    if (!entity) {
      setLocalGame({
        ...localGame,
        currentTurnMark: nextMark,
        turnEndsAt: nextTurnEndsAt,
        lastEvent: {
          text: `"${answer.trim()}" no está en este universo.`,
          ok: false,
        },
      });
      return;
    }

    if (localGame.usedEntityIds.includes(entity.id)) {
      setLocalGame({
        ...localGame,
        currentTurnMark: nextMark,
        turnEndsAt: nextTurnEndsAt,
        lastEvent: {
          text: `${entity.name} ya fue usado en otra casilla.`,
          ok: false,
        },
      });
      return;
    }

    if (
      !entity.tags.includes(rowTag.id) ||
      !entity.tags.includes(colTag.id)
    ) {
      setLocalGame({
        ...localGame,
        currentTurnMark: nextMark,
        turnEndsAt: nextTurnEndsAt,
        lastEvent: {
          text: `${entity.name} no cumple "${rowTag.label}" + "${colTag.label}".`,
          ok: false,
        },
      });
      return;
    }

    const idx = row * 3 + col;
    const updatedCells = localGame.board.cells.map((c, i) =>
      i === idx
        ? {
            ...c,
            mark: localGame.currentTurnMark,
            entityId: entity.id,
            entityName: entity.name,
            playerName:
              localGame.mode === "solo"
                ? "Tú"
                : `Jugador ${localGame.currentTurnMark}`,
          }
        : c
    );

    const evalRes =
      localGame.mode === "solo"
        ? {
            winnerMark: updatedCells.every((c) => c.mark !== null)
              ? ("X" as const)
              : null,
            winningLine: null,
          }
        : evaluateGridWinner(updatedCells);

    setLocalGame({
      ...localGame,
      board: { ...localGame.board, cells: updatedCells },
      usedEntityIds: [...localGame.usedEntityIds, entity.id],
      currentTurnMark: nextMark,
      turnEndsAt: evalRes.winnerMark ? null : nextTurnEndsAt,
      winnerMark: evalRes.winnerMark,
      winningLine: evalRes.winningLine,
      lastEvent: {
        text: `${entity.name} marcado en ${rowTag.label} × ${colTag.label}.`,
        ok: true,
      },
    });
  };

  const handleLocalPass = () => {
    if (!localGame || localGame.winnerMark) return;
    const activeMark: "X" | "O" = localGame.currentTurnMark === "O" ? "O" : "X";
    if (localGame.passesUsed[activeMark] >= 3) return;
    const nextPasses = {
      ...localGame.passesUsed,
      [activeMark]: localGame.passesUsed[activeMark] + 1,
    };
    const left = Math.max(0, 3 - nextPasses[activeMark]);
    setLocalGame({
      ...localGame,
      passesUsed: nextPasses,
      currentTurnMark:
        localGame.mode === "solo"
          ? "X"
          : localGame.currentTurnMark === "X"
            ? "O"
            : "X",
      turnEndsAt:
        localGame.mode === "pass_play" && localGame.turnSeconds > 0
          ? Date.now() + localGame.turnSeconds * 1000
          : null,
      lastEvent: {
        text: `Jugador ${localGame.currentTurnMark} pasó su turno (le quedan ${left} skips).`,
        ok: false,
      },
    });
  };

  const handleCreateRoom = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (creatorName.trim().length < 2) {
      setError("Escribe tu nombre (mínimo 2 caracteres).");
      return;
    }
    setIsCreating(true);
    try {
      const res = await fetch("/api/grid/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: creatorName }),
      });
      const data = (await res.json()) as {
        code?: string;
        playerToken?: string;
        partySession?: AutoPartySessionPayload;
        error?: string;
      };
      if (!res.ok || !data.code || !data.playerToken) {
        throw new Error(data.error || "No se pudo crear la sala.");
      }

      saveAutoPartySession(data.partySession);
      setClientStorageItem(`jogo-grid-player-${data.code}`, data.playerToken);
      router.push(`/games/grid/${data.code}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error creando la sala.");
      setIsCreating(false);
    }
  };

  const handleJoinRoom = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const clean = joinCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (clean.length !== 4) {
      setError("El código debe tener 4 caracteres.");
      return;
    }
    router.push(`/games/grid/${clean}`);
  };

  if (localGame) {
    const universe = getGridUniverse(localGame.universeId);
    const isFinished = localGame.winnerMark !== null;
    const cellExamples = isFinished
      ? localGame.board.cells.map((cell) => {
          const rTag = localGame.board.rows[cell.row].id;
          const cTag = localGame.board.cols[cell.col].id;
          return getValidEntitiesForCell(universe, rTag, cTag)
            .slice(0, 6)
            .map((e) => e.name);
        })
      : null;

    return (
      <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
        <TopNav
          title={`Grid 3x3 · ${universe.label}`}
          showBackToLobby
          onResetGame={() => setLocalGame(null)}
          resetLabel="Salir al menú"
        />

        <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-6 sm:px-6">
          <PartyGameBanner gameId="grid">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white px-4 py-3 shadow-sm">
            <div className="flex items-center gap-3">
              <span className="text-xs font-semibold text-[#09090B]">
                {localGame.mode === "solo"
                  ? `Reto Solitario (${localGame.usedEntityIds.length} / 9)`
                  : `Pass & Play · Turno: Jugador ${localGame.currentTurnMark}`}
              </span>
              {!isFinished && localCountdown !== null ? (
                <span
                  className={`inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-[#F8FAFC] px-2 py-0.5 font-mono text-xs font-bold ${
                    localCountdown <= 6 ? "text-red-600" : "text-[#09090B]"
                  }`}
                >
                  <Clock className="h-3 w-3" />
                  {formatSecondsClock(localCountdown)}
                </span>
              ) : null}
            </div>
            <button
              type="button"
              onClick={startLocalGame}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#09090B] hover:bg-zinc-100"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Nuevo Tablero</span>
            </button>
          </div>

          {localGame.lastEvent ? (
            <div
              className={`mb-4 rounded-xl border px-4 py-2.5 text-xs font-medium ${
                localGame.lastEvent.ok
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-amber-200 bg-amber-50 text-amber-800"
              }`}
            >
              {localGame.lastEvent.text}
            </div>
          ) : null}

          {isFinished ? (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
              <div className="flex items-center gap-2 text-sm font-bold text-emerald-900">
                <Trophy className="h-4 w-4" />
                <span>
                  {localGame.mode === "solo"
                    ? "¡Completaste el Grid 3x3!"
                    : localGame.winnerMark === "DRAW"
                      ? "¡Empate! Tablero lleno sin 3 en línea."
                      : `¡Ganó el Jugador ${localGame.winnerMark}!`}
                </span>
              </div>
              <button
                type="button"
                onClick={startLocalGame}
                className="rounded-lg bg-[#2563EB] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
              >
                Jugar Otro Tablero
              </button>
            </div>
          ) : null}

          <GridBoard
            board={localGame.board}
            canPlay={!isFinished}
            currentTurnMark={localGame.currentTurnMark}
            winningLine={localGame.winningLine}
            candidateNames={
              localGame.showSuggestions || isFinished
                ? universe.entities.map((e) => e.name).sort()
                : []
            }
            candidateEntries={
              localGame.showSuggestions || isFinished
                ? universe.entities.map((e) => ({
                    name: e.name,
                    aliases: e.aliases,
                  }))
                : undefined
            }
            cellExamples={cellExamples}
            passesLeft={
              localGame.mode === "pass_play"
                ? Math.max(
                    0,
                    3 -
                      localGame.passesUsed[
                        localGame.currentTurnMark === "O" ? "O" : "X"
                      ]
                  )
                : undefined
            }
            onClaimCell={handleLocalClaim}
            onPassTurn={
              localGame.mode === "pass_play" ? handleLocalPass : undefined
            }
          />
          </PartyGameBanner>
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <TopNav title="Grid 3x3 Temático" showBackToLobby />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
        <PartyGameBanner gameId="grid">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-[#71717A] shadow-sm">
            <Grid3X3 className="h-3.5 w-3.5 text-[#2563EB]" />
            <span>Triqui 3×3 · Solo, Equipos o Todos vs Todos</span>
          </div>

          <h1 className="mt-4 text-3xl font-bold tracking-tight text-[#09090B]">
            Grid 3×3 Temático
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#71717A]">
            Cada fila y columna tiene una condición (ej.{" "}
            <em>Tipo Fuego × 1ª Gen</em> o <em>FC Barcelona × Argentina</em>).
            Nombra un personaje o jugador que cumpla ambas sin repetir en el
            tablero.
          </p>
        </div>

        {error ? (
          <div className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
            {error}
          </div>
        ) : null}

        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Local / Solo */}
          <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm lg:col-span-7">
            <div className="flex items-center gap-2 border-b border-zinc-100 pb-4">
              <Users className="h-4 w-4 text-[#2563EB]" />
              <h2 className="text-base font-semibold text-[#09090B]">
                Jugar Local (Solo o Pass &amp; Play)
              </h2>
            </div>

            <div className="mt-4 flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-[#71717A]">
                1. Elige el universo temático
              </p>
              <button
                type="button"
                onClick={() => {
                  const pool =
                    GRID_UNIVERSES.length > 1 && universeId
                      ? GRID_UNIVERSES.filter((u) => u.id !== universeId)
                      : GRID_UNIVERSES;
                  const buf = new Uint32Array(1);
                  crypto.getRandomValues(buf);
                  const picked = pool[buf[0] % pool.length];
                  if (picked) setUniverseId(picked.id);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs font-semibold text-[#09090B] hover:border-[#2563EB] hover:bg-blue-50/50 hover:text-[#2563EB]"
              >
                <Shuffle className="h-3.5 w-3.5" />
                <span>Aleatorio</span>
              </button>
            </div>
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {GRID_UNIVERSES.map((u) => {
                const active = universeId === u.id;
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => setUniverseId(u.id)}
                    className={`rounded-lg border p-3 text-left transition-colors ${
                      active
                        ? "border-[#2563EB] bg-blue-50/50"
                        : "border-zinc-200 bg-white hover:bg-zinc-50"
                    }`}
                  >
                    <p className="text-xs font-semibold text-[#09090B]">
                      {u.label} ({u.entities.length})
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#71717A]">
                      {u.description}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 border-t border-zinc-100 pt-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-[#71717A]">
                  Modo local
                </label>
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setLocalMode("pass_play")}
                    className={`rounded-lg border px-2.5 py-2 text-xs font-semibold ${
                      localMode === "pass_play"
                        ? "border-[#2563EB] bg-blue-50 text-[#2563EB]"
                        : "border-zinc-200 bg-white text-[#09090B]"
                    }`}
                  >
                    Mesa 2J (X vs O)
                  </button>
                  <button
                    type="button"
                    onClick={() => setLocalMode("solo")}
                    className={`rounded-lg border px-2.5 py-2 text-xs font-semibold ${
                      localMode === "solo"
                        ? "border-[#2563EB] bg-blue-50 text-[#2563EB]"
                        : "border-zinc-200 bg-white text-[#09090B]"
                    }`}
                  >
                    Solitario (9/9)
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#71717A]">
                  Sugerencias al escribir
                </label>
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setShowSuggestions(true)}
                    className={`rounded-lg border px-2.5 py-2 text-xs font-semibold ${
                      showSuggestions
                        ? "border-[#2563EB] bg-blue-50 text-[#2563EB]"
                        : "border-zinc-200 bg-white text-[#09090B]"
                    }`}
                  >
                    Activadas
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowSuggestions(false)}
                    className={`rounded-lg border px-2.5 py-2 text-xs font-semibold ${
                      !showSuggestions
                        ? "border-[#2563EB] bg-blue-50 text-[#2563EB]"
                        : "border-zinc-200 bg-white text-[#09090B]"
                    }`}
                  >
                    Modo Pro (Sin pistas)
                  </button>
                </div>
              </div>

              {localMode === "pass_play" ? (
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#71717A]">
                    Tiempo por Turno (Mesa 2J)
                  </label>
                  <div className="mt-1.5 grid grid-cols-4 gap-1.5">
                    {([0, 20, 30, 45] as const).map((secs) => (
                      <button
                        key={secs}
                        type="button"
                        onClick={() => setTurnSeconds(secs)}
                        className={`rounded-lg border px-2 py-2 text-xs font-semibold ${
                          turnSeconds === secs
                            ? "border-[#2563EB] bg-blue-50 text-[#2563EB]"
                            : "border-zinc-200 bg-white text-[#09090B]"
                        }`}
                      >
                        {secs === 0 ? "Libre" : `${secs}s`}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                disabled={!universeId}
                onClick={startLocalGame}
                className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-500"
              >
                <Play className="h-4 w-4" />
                <span>Generar Tablero</span>
              </button>
            </div>
          </div>

          {/* Right: Multiplayer Rooms */}
          <div className="space-y-5 lg:col-span-5">
            <form
              onSubmit={handleCreateRoom}
              className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-center gap-2">
                <Swords className="h-4 w-4 text-[#09090B]" />
                <h2 className="text-sm font-semibold text-[#09090B]">
                  Crear Sala Multijugador (Equipos / FFA)
                </h2>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[#71717A]">
                Juega de 2 a 8 personas en Equipos X vs O o de 2 a 4 en Todos
                contra Todos con reloj por turno.
              </p>

              <input
                type="text"
                maxLength={20}
                value={creatorName}
                onChange={(e) => setCreatorName(e.target.value)}
                placeholder="Tu nombre (ej: Oscar)"
                className="mt-3 w-full rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-2 text-sm text-[#09090B] placeholder:text-zinc-400 focus:border-[#2563EB] focus:bg-white focus:outline-none"
              />

              <button
                type="submit"
                disabled={isCreating || creatorName.trim().length < 2}
                className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#18181B] px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-500"
              >
                {isCreating ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Creando…</span>
                  </>
                ) : (
                  <>
                    <span>Crear Sala</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </>
                )}
              </button>
            </form>

            <form
              onSubmit={handleJoinRoom}
              className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-center gap-2">
                <Smartphone className="h-4 w-4 text-[#2563EB]" />
                <h2 className="text-sm font-semibold text-[#09090B]">
                  Unirse con Código
                </h2>
              </div>

              <input
                type="text"
                maxLength={4}
                value={joinCode}
                onChange={(e) =>
                  setJoinCode(
                    e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "")
                  )
                }
                placeholder="Código (ej: G4TX)"
                className="mt-3 w-full rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-2 text-center font-mono text-base font-bold tracking-[0.3em] text-[#09090B] uppercase placeholder:tracking-normal placeholder:font-sans placeholder:text-xs placeholder:font-normal placeholder:text-zinc-400 focus:border-[#2563EB] focus:bg-white focus:outline-none"
              />

              <button
                type="submit"
                disabled={joinCode.trim().length !== 4}
                className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-500"
              >
                <span>Entrar a la Sala</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </form>
          </div>
        </div>
        </PartyGameBanner>
      </main>
    </div>
  );
}
