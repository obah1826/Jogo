"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ListOrdered,
  Loader2,
  Play,
  RotateCcw,
  Smartphone,
  Users,
} from "lucide-react";
import { TopNav } from "@/components/layout/TopNav";
import { PartyGameBanner } from "@/components/party/PartyGameBanner";
import {
  AutoPartySessionPayload,
  saveAutoPartySession,
} from "@/lib/partyClientHelper";
import { ImpostorThemeSelector } from "@/components/impostor/ImpostorThemeSelector";
import { BlindRankingBoard } from "@/components/blind-ranking/BlindRankingBoard";
import { BlindRankingDeckMode, BlindRankingItem } from "@/lib/blindRankingTypes";
import { setClientStorageItem } from "@/lib/useImpostorSync";

function pickRandomItems(
  pool: BlindRankingItem[],
  count: number
): BlindRankingItem[] {
  const copy = [...pool];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, count);
}

interface LocalPlayerEntry {
  name: string;
  sequence: BlindRankingItem[];
  slots: Array<BlindRankingItem | null>;
  placedCount: number;
}

interface LocalBRState {
  themeLabel: string;
  criterion: string;
  slotsCount: 5 | 10;
  players: LocalPlayerEntry[];
  activePlayerIdx: number;
  finished: boolean;
}

export default function BlindRankingHubPage() {
  const router = useRouter();

  // Local Solo / Pass & Play config
  const [themeLabel, setThemeLabel] = useState("Sin tema seleccionado");
  const [wordPool, setWordPool] = useState<BlindRankingItem[]>([]);
  const [isPoolLoading, setIsPoolLoading] = useState(false);
  const [slotsCount, setSlotsCount] = useState<5 | 10>(5);
  const [localPlayerNamesText, setLocalPlayerNamesText] = useState("Jugador 1");
  const [deckMode, setDeckMode] = useState<BlindRankingDeckMode>("shared");
  const [criterion, setCriterion] = useState("Favoritos / Nivel general");
  const [localGame, setLocalGame] = useState<LocalBRState | null>(null);

  // Online room forms
  const [creatorName, setCreatorName] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const startLocalGame = () => {
    setError(null);
    if (wordPool.length < slotsCount) {
      setError(
        `La temática "${themeLabel}" tiene ${wordPool.length} elementos y necesitas al menos ${slotsCount} para un Top ${slotsCount}.`
      );
      return;
    }

    const parsedNames = localPlayerNamesText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 4);
    const names = parsedNames.length > 0 ? parsedNames : ["Jugador 1"];

    const sharedSeq =
      deckMode === "shared" ? pickRandomItems(wordPool, slotsCount) : null;

    setLocalGame({
      themeLabel,
      criterion: criterion.trim() || "Ranking libre",
      slotsCount,
      players: names.map((name) => ({
        name,
        sequence: sharedSeq ? [...sharedSeq] : pickRandomItems(wordPool, slotsCount),
        slots: Array(slotsCount).fill(null),
        placedCount: 0,
      })),
      activePlayerIdx: 0,
      finished: false,
    });
  };

  const handleLocalPlace = (slotIndex: number) => {
    if (!localGame || localGame.finished) return;
    const pIdx = localGame.activePlayerIdx;
    const activePlayer = localGame.players[pIdx];
    if (!activePlayer || activePlayer.slots[slotIndex] !== null) return;

    const currentItem = activePlayer.sequence[activePlayer.placedCount];
    if (!currentItem) return;

    const nextSlots = [...activePlayer.slots];
    nextSlots[slotIndex] = currentItem;
    const nextPlaced = activePlayer.placedCount + 1;

    const updatedPlayers = localGame.players.map((p, idx) =>
      idx === pIdx ? { ...p, slots: nextSlots, placedCount: nextPlaced } : p
    );

    let nextActiveIdx = pIdx;
    let finished = false;

    if (nextPlaced >= localGame.slotsCount) {
      if (pIdx + 1 < updatedPlayers.length) {
        nextActiveIdx = pIdx + 1;
      } else {
        finished = true;
      }
    }

    setLocalGame({
      ...localGame,
      players: updatedPlayers,
      activePlayerIdx: nextActiveIdx,
      finished,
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
      const res = await fetch("/api/blind-ranking/rooms", {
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
      setClientStorageItem(`jogo-br-player-${data.code}`, data.playerToken);
      router.push(`/games/blind-ranking/${data.code}`);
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
    router.push(`/games/blind-ranking/${clean}`);
  };

  if (localGame) {
    const activePlayer = localGame.players[localGame.activePlayerIdx];

    return (
      <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
        <TopNav
          title={`Blind Ranking · ${localGame.themeLabel}`}
          showBackToLobby
          onResetGame={() => setLocalGame(null)}
          resetLabel="Salir al menú"
        />

        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6">
          <PartyGameBanner gameId="blind_ranking">
          {localGame.finished ? (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white px-5 py-4 shadow-sm">
                <div>
                  <h1 className="text-xl font-bold text-[#09090B]">
                    Resultados · Top {localGame.slotsCount} ({localGame.themeLabel})
                  </h1>
                  <p className="text-xs text-[#71717A]">
                    Criterio: {localGame.criterion}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={startLocalGame}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Repetir</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setLocalGame(null)}
                    className="rounded-lg border border-zinc-200 bg-white px-4 py-2 text-xs font-semibold text-[#09090B] hover:bg-zinc-50"
                  >
                    Cambiar Tema
                  </button>
                </div>
              </div>

              <div
                className={`grid grid-cols-1 gap-4 ${
                  localGame.players.length >= 2 ? "md:grid-cols-2" : "mx-auto max-w-xl"
                }`}
              >
                {localGame.players.map((p) => (
                  <div
                    key={p.name}
                    className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm"
                  >
                    <h2 className="border-b border-zinc-100 pb-3 text-sm font-bold text-[#09090B]">
                      Ranking de {p.name}
                    </h2>
                    <div className="mt-3 space-y-2">
                      {p.slots.map((item, idx) => (
                        <div
                          key={idx}
                          className="flex items-center gap-3 rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-2"
                        >
                          <span
                            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded text-xs font-bold ${
                              idx === 0
                                ? "bg-[#2563EB] text-white"
                                : "bg-white text-[#09090B] border border-zinc-200"
                            }`}
                          >
                            #{idx + 1}
                          </span>
                          {item?.imageUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={item.imageUrl}
                              alt={item.name}
                              className="h-8 w-8 shrink-0 rounded object-cover"
                            />
                          ) : null}
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-[#09090B]">
                              {item?.name}
                            </p>
                            <p className="truncate text-[10px] text-[#71717A]">
                              {item?.franchise}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {localGame.players.length > 1 ? (
                <div className="rounded-xl border border-zinc-200 bg-white px-4 py-3 text-xs font-semibold text-[#09090B] shadow-sm">
                  Turno actual:{" "}
                  <span className="text-[#2563EB]">{activePlayer.name}</span> (
                  {localGame.activePlayerIdx + 1} de {localGame.players.length})
                </div>
              ) : null}

              <BlindRankingBoard
                currentItem={
                  activePlayer.sequence[activePlayer.placedCount] ?? null
                }
                slots={activePlayer.slots}
                placedCount={activePlayer.placedCount}
                criterion={localGame.criterion}
                onPlaceInSlot={handleLocalPlace}
              />
            </div>
          )}
          </PartyGameBanner>
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <TopNav title="Blind Ranking" showBackToLobby />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
        <PartyGameBanner gameId="blind_ranking">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-[#71717A] shadow-sm">
            <ListOrdered className="h-3.5 w-3.5 text-[#2563EB]" />
            <span>Top 5 o Top 10 · Solo, Pass &amp; Play o Salas</span>
          </div>

          <h1 className="mt-4 text-3xl font-bold tracking-tight text-[#09090B]">
            Blind Ranking (Ranking a Ciegas)
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#71717A]">
            Van saliendo de uno en uno sin saber cuál sigue. Asígnales una
            posición del 1 al 5 (o 1 al 10) sin poder cambiarlas después y
            compara quién armó el peor desastre.
          </p>
        </div>

        {error ? (
          <div className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
            {error}
          </div>
        ) : null}

        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Local / Solo */}
          <div className="space-y-5 lg:col-span-7">
            <ImpostorThemeSelector
              currentThemeLabel={themeLabel}
              wordPoolCount={wordPool.length}
              includeMimicryCategory
              mimicryDescription="Categorías variadas para ordenar del 1 al 5 o del 1 al 10 a ciegas, sin saber qué viene después."
              onLoadingChange={setIsPoolLoading}
              onApplyPool={async (label, items) => {
                setThemeLabel(label);
                setWordPool(items);
              }}
            />

            <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
              <h2 className="border-b border-zinc-100 pb-3 text-sm font-semibold text-[#09090B]">
                Jugar en este Dispositivo (Solo o Pass &amp; Play)
              </h2>

              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#71717A]">
                    Cantidad de posiciones
                  </label>
                  <div className="mt-1.5 grid grid-cols-2 gap-2">
                    {([5, 10] as const).map((count) => (
                      <button
                        key={count}
                        type="button"
                        onClick={() => setSlotsCount(count)}
                        className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
                          slotsCount === count
                            ? "border-[#2563EB] bg-blue-50 text-[#2563EB]"
                            : "border-zinc-200 bg-white text-[#09090B]"
                        }`}
                      >
                        Top {count}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#71717A]">
                    Orden en Pass &amp; Play
                  </label>
                  <div className="mt-1.5 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setDeckMode("shared")}
                      className={`rounded-lg border px-2.5 py-2 text-xs font-semibold ${
                        deckMode === "shared"
                          ? "border-[#2563EB] bg-blue-50 text-[#2563EB]"
                          : "border-zinc-200 bg-white text-[#09090B]"
                      }`}
                    >
                      Mismo orden
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeckMode("random")}
                      className={`rounded-lg border px-2.5 py-2 text-xs font-semibold ${
                        deckMode === "random"
                          ? "border-[#2563EB] bg-blue-50 text-[#2563EB]"
                          : "border-zinc-200 bg-white text-[#09090B]"
                      }`}
                    >
                      Aleatorio
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#71717A]">
                    Jugadores locales (separados por coma)
                  </label>
                  <input
                    type="text"
                    value={localPlayerNamesText}
                    onChange={(e) => setLocalPlayerNamesText(e.target.value)}
                    placeholder="Ej: Oscar, Sofía"
                    className="mt-1.5 w-full rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-2 text-xs text-[#09090B] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#71717A]">
                    Criterio (opcional)
                  </label>
                  <input
                    type="text"
                    value={criterion}
                    onChange={(e) => setCriterion(e.target.value)}
                    placeholder="Ej: Por poder / Favoritos"
                    className="mt-1.5 w-full rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-2 text-xs text-[#09090B] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="mt-5 flex justify-end border-t border-zinc-100 pt-4">
                <button
                  type="button"
                  disabled={isPoolLoading || wordPool.length < slotsCount}
                  onClick={startLocalGame}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-500"
                >
                  <Play className="h-4 w-4" />
                  <span>
                    {isPoolLoading ? "Cargando…" : `Empezar Top ${slotsCount}`}
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Right: Multiplayer Rooms */}
          <div className="space-y-5 lg:col-span-5">
            <form
              onSubmit={handleCreateRoom}
              className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-[#09090B]" />
                <h2 className="text-sm font-semibold text-[#09090B]">
                  Crear Sala (2 a 12 Jugadores)
                </h2>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[#71717A]">
                Cada uno arma su ranking en su celular y al terminar comparan
                todas las listas lado a lado para votar el peor desastre.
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
                placeholder="Código (ej: B7KR)"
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
