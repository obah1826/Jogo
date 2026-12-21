"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Flame,
  Loader2,
  Play,
  RotateCcw,
  Shuffle,
  Smartphone,
  Swords,
  TrendingUp,
  Trophy,
} from "lucide-react";
import { TopNav } from "@/components/layout/TopNav";
import { PartyGameBanner } from "@/components/party/PartyGameBanner";
import {
  AutoPartySessionPayload,
  saveAutoPartySession,
} from "@/lib/partyClientHelper";
import { HigherLowerBoard } from "@/components/higher-lower/HigherLowerBoard";
import {
  buildMixedMatchPairs,
  getCategoryMeta,
  getItemsForCategory,
  HIGHER_LOWER_CATEGORIES,
} from "@/lib/higherLowerDatasets";
import {
  HigherLowerCategoryId,
  HigherLowerItem,
  HigherLowerLastAnswer,
  HigherLowerPair,
} from "@/lib/higherLowerTypes";
import { setClientStorageItem } from "@/lib/useImpostorSync";

function shuffleDeck(items: HigherLowerItem[]): HigherLowerItem[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

interface SoloRunState {
  categoryId: HigherLowerCategoryId;
  deck: HigherLowerItem[];
  pairs: HigherLowerPair[];
  index: number;
  streak: number;
  bestInRun: number;
  correctCount: number;
  lives: number;
  maxLives: 1 | 3;
  finished: boolean;
  lastAnswer: HigherLowerLastAnswer | null;
}

export default function HigherLowerHubPage() {
  const router = useRouter();
  const [selectedCategory, setSelectedCategory] =
    useState<HigherLowerCategoryId | null>(null);
  const [soloLives, setSoloLives] = useState<1 | 3>(1);
  const [soloRun, setSoloRun] = useState<SoloRunState | null>(null);
  const [sessionRecords, setSessionRecords] = useState<Record<string, number>>(
    {}
  );

  // Multiplayer Room forms
  const [creatorName, setCreatorName] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    try {
      for (const k of Object.keys(window.localStorage)) {
        if (k.startsWith("jogo-hl-record-")) {
          window.localStorage.removeItem(k);
        }
      }
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const savedRecord = selectedCategory
    ? (sessionRecords[selectedCategory] ?? 0)
    : 0;

  const startSoloRun = (catId = selectedCategory, maxLives = soloLives) => {
    if (!catId) return;
    if (catId === "mixto") {
      setSoloRun({
        categoryId: catId,
        deck: [],
        pairs: buildMixedMatchPairs(24),
        index: 0,
        streak: 0,
        bestInRun: 0,
        correctCount: 0,
        lives: maxLives,
        maxLives,
        finished: false,
        lastAnswer: null,
      });
      return;
    }
    const deck = shuffleDeck(getItemsForCategory(catId));
    setSoloRun({
      categoryId: catId,
      deck,
      pairs: [],
      index: 0,
      streak: 0,
      bestInRun: 0,
      correctCount: 0,
      lives: maxLives,
      maxLives,
      finished: false,
      lastAnswer: null,
    });
  };

  const handleSoloChoice = (choice: "higher" | "lower") => {
    if (!soloRun || soloRun.finished) return;
    const isMixed = soloRun.pairs.length > 0;
    const current = isMixed
      ? soloRun.pairs[soloRun.index]?.a
      : soloRun.deck[soloRun.index];
    const next = isMixed
      ? soloRun.pairs[soloRun.index]?.b
      : soloRun.deck[soloRun.index + 1];
    if (!current || !next) return;

    const correct =
      next.value === current.value ||
      (choice === "higher"
        ? next.value > current.value
        : next.value < current.value);

    const nextStreak = correct ? soloRun.streak + 1 : 0;
    const nextBest = Math.max(soloRun.bestInRun, nextStreak);
    const nextLives = correct ? soloRun.lives : Math.max(0, soloRun.lives - 1);
    const nextIndex = soloRun.index + 1;
    const reachedEnd = isMixed
      ? nextIndex >= soloRun.pairs.length
      : nextIndex + 1 >= soloRun.deck.length;
    const finished = nextLives <= 0 || reachedEnd;

    setSessionRecords((prev) => {
      const currentRec = prev[soloRun.categoryId] ?? 0;
      return nextBest > currentRec
        ? { ...prev, [soloRun.categoryId]: nextBest }
        : prev;
    });

    setSoloRun({
      ...soloRun,
      index: nextIndex,
      streak: nextStreak,
      bestInRun: nextBest,
      correctCount: soloRun.correctCount + (correct ? 1 : 0),
      lives: nextLives,
      finished,
      lastAnswer: {
        itemName: next.name,
        displayValue: next.displayValue,
        correct,
        choice,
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
      const res = await fetch("/api/higher-lower/rooms", {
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
      setClientStorageItem(`jogo-hl-player-${data.code}`, data.playerToken);
      router.push(`/games/higher-lower/${data.code}`);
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
    router.push(`/games/higher-lower/${clean}`);
  };

  if (soloRun) {
    const meta = getCategoryMeta(soloRun.categoryId);
    const isMixed = soloRun.pairs.length > 0;
    const currentItem = isMixed
      ? soloRun.pairs[soloRun.index]?.a
      : soloRun.deck[soloRun.index];
    const nextItem = isMixed
      ? soloRun.pairs[soloRun.index]?.b
      : soloRun.deck[soloRun.index + 1];
    const totalCards = isMixed
      ? soloRun.pairs.length
      : soloRun.deck.length - 1;
    const categorySessionRecord = sessionRecords[soloRun.categoryId] ?? 0;

    return (
      <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
        <TopNav
          title={`Higher or Lower · ${meta.label}`}
          showBackToLobby
          onResetGame={() => setSoloRun(null)}
          resetLabel="Cambiar modo"
        />

        <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6">
          <PartyGameBanner gameId="higher_lower">
          {soloRun.finished || !currentItem || !nextItem ? (
            <div className="mx-auto max-w-lg rounded-xl border border-zinc-200 bg-white p-6 text-center shadow-sm">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-zinc-200 bg-blue-50 text-[#2563EB]">
                <Trophy className="h-6 w-6" />
              </div>
              <h1 className="mt-4 text-2xl font-bold text-[#09090B]">
                {soloRun.lives > 0
                  ? "¡Completaste todo el mazo!"
                  : "Fin de la racha"}
              </h1>
              {soloRun.lastAnswer ? (
                <p className="mt-1.5 text-xs text-[#71717A]">
                  Último dato: <strong>{soloRun.lastAnswer.itemName}</strong>{" "}
                  ({soloRun.lastAnswer.displayValue})
                </p>
              ) : null}

              <div className="mt-5 grid grid-cols-3 gap-3 rounded-xl border border-zinc-200 bg-[#F8FAFC] p-4">
                <div>
                  <p className="text-[11px] text-[#71717A]">Mejor racha</p>
                  <p className="font-mono text-2xl font-bold text-[#2563EB]">
                    {soloRun.bestInRun}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-[#71717A]">Aciertos</p>
                  <p className="font-mono text-2xl font-bold text-[#09090B]">
                    {soloRun.correctCount}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-[#71717A]">
                    Récord de sesión
                  </p>
                  <p className="font-mono text-2xl font-bold text-[#09090B]">
                    {Math.max(categorySessionRecord, soloRun.bestInRun)}
                  </p>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={() => startSoloRun()}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Jugar de Nuevo</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSoloRun(null)}
                  className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-5 py-2.5 text-sm font-semibold text-[#09090B] hover:bg-zinc-50"
                >
                  <span>Elegir Otra Categoría</span>
                </button>
              </div>
            </div>
          ) : (
            <HigherLowerBoard
              currentItem={currentItem}
              nextItem={{ ...nextItem, value: null, displayValue: null }}
              currentStreak={soloRun.streak}
              bestStreak={Math.max(categorySessionRecord, soloRun.bestInRun)}
              livesLeft={soloRun.lives}
              maxLives={soloRun.maxLives}
              progressLabel={`Carta ${soloRun.index + 1} / ${totalCards}`}
              lastAnswer={soloRun.lastAnswer}
              onChoose={handleSoloChoice}
            />
          )}
          </PartyGameBanner>
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <TopNav title="Higher or Lower" showBackToLobby />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
        <PartyGameBanner gameId="higher_lower">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-[#71717A] shadow-sm">
            <TrendingUp className="h-3.5 w-3.5 text-[#2563EB]" />
            <span>Estadísticas · Solo, FFA o Equipos</span>
          </div>

          <h1 className="mt-4 text-3xl font-bold tracking-tight text-[#09090B]">
            Higher or Lower
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#71717A]">
            Compara búsquedas en Google, ventas de videojuegos, taquilla de
            cine, seguidores o nivel de poder. Decide si el siguiente elemento es{" "}
            <strong>Mayor</strong> o <strong>Menor</strong> y supera la racha.
          </p>
        </div>

        {error ? (
          <div className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
            {error}
          </div>
        ) : null}

        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Solo / Local Instant Play */}
          <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm lg:col-span-7">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-4">
              <div className="flex items-center gap-2">
                <Flame className="h-4 w-4 text-[#2563EB]" />
                <h2 className="text-base font-semibold text-[#09090B]">
                  Jugar Ahora (Individual / Mesa)
                </h2>
              </div>
              <span className="rounded-full bg-[#F8FAFC] px-2.5 py-0.5 text-xs font-semibold text-[#09090B]">
                Récord sesión: {savedRecord}
              </span>
            </div>

            <div className="mt-3 flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-[#71717A]">
                1. Elige una categoría estadística
              </p>
              <button
                type="button"
                onClick={() => {
                  const pool =
                    HIGHER_LOWER_CATEGORIES.length > 1 && selectedCategory
                      ? HIGHER_LOWER_CATEGORIES.filter(
                          (c) => c.id !== selectedCategory
                        )
                      : HIGHER_LOWER_CATEGORIES;
                  const buf = new Uint32Array(1);
                  crypto.getRandomValues(buf);
                  const picked = pool[buf[0] % pool.length];
                  if (picked) setSelectedCategory(picked.id);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs font-semibold text-[#09090B] hover:border-[#2563EB] hover:bg-blue-50/50 hover:text-[#2563EB]"
              >
                <Shuffle className="h-3.5 w-3.5" />
                <span>Aleatorio</span>
              </button>
            </div>
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {HIGHER_LOWER_CATEGORIES.map((cat) => {
                const active = selectedCategory === cat.id;
                const count = getItemsForCategory(cat.id).length;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`rounded-lg border p-3 text-left transition-colors ${
                      active
                        ? "border-[#2563EB] bg-blue-50/50"
                        : "border-zinc-200 bg-white hover:bg-zinc-50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#09090B]">
                        {cat.label}
                      </span>
                      <span className="text-[10px] font-medium text-[#71717A]">
                        {cat.id === "mixto" ? "24 rondas" : count}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#71717A]">
                      {cat.description}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-4">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-[#71717A]">
                  Vidas:
                </span>
                {([1, 3] as const).map((lives) => (
                  <button
                    key={lives}
                    type="button"
                    onClick={() => setSoloLives(lives)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      soloLives === lives
                        ? "border-[#2563EB] bg-blue-50 text-[#2563EB]"
                        : "border-zinc-200 bg-white text-[#09090B] hover:bg-zinc-50"
                    }`}
                  >
                    {lives === 1 ? "1 vida (Clásico)" : "3 vidas"}
                  </button>
                ))}
              </div>

              <button
                type="button"
                disabled={!selectedCategory}
                onClick={() => startSoloRun()}
                className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-500"
              >
                <Play className="h-4 w-4" />
                <span>Empezar Racha</span>
              </button>
            </div>
          </div>

          {/* Right: Multiplayer Room */}
          <div className="space-y-5 lg:col-span-5">
            <form
              onSubmit={handleCreateRoom}
              className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-center gap-2">
                <Swords className="h-4 w-4 text-[#09090B]" />
                <h2 className="text-sm font-semibold text-[#09090B]">
                  Crear Sala Multijugador (Mismo Mazo)
                </h2>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[#71717A]">
                Compite contra tus amigos (2 a 12 jugadores) en FFA o Equipos A
                vs B con el mismo orden de tarjetas.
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
                  Unirse a Sala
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
                placeholder="Código (ej: R7KQ)"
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
