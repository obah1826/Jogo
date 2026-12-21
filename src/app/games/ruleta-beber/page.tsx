"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Armchair,
  Check,
  Clock,
  Flame,
  Pause,
  Play,
  Plus,
  RotateCcw,
  RotateCw,
  ShieldAlert,
  Shuffle,
  Trash2,
  Users,
  Wine,
  X,
} from "lucide-react";
import { TopNav } from "@/components/layout/TopNav";
import { GameHowToPlay } from "@/components/layout/GameHowToPlay";
import { useParty } from "@/components/party/PartyProvider";
import {
  buildWheelSlices,
  DrinkingWheel,
} from "@/components/drinking/DrinkingWheel";
import {
  DRINKING_CATEGORIES,
  DRINKING_PROMPTS,
  DrinkingCategory,
  DrinkingPrompt,
  formatDrinkingPromptText,
  getDrinkingCategoryMeta,
  SPICE_LABELS,
  SpiceLevel,
} from "@/data/drinking/prompts";
import { playGlobalSound, triggerHaptic } from "@/lib/globalAudio";

interface DrinkingPlayer {
  id: string;
  name: string;
  sips: number;
}

interface ActiveCurse {
  uid: string;
  promptId: string;
  title: string;
  text: string;
  penalty: string;
  sips: number;
  remainingTurns: number;
  totalTurns: number;
  isDoubleOrNothing: boolean;
  isFinalJudgment: boolean;
}

interface DrawnCard {
  prompt: DrinkingPrompt;
  player: DrinkingPlayer;
  otherPlayer: DrinkingPlayer;
  resolvedText: string;
  effectiveSips: number;
}

type IntensityMultiplier = 1 | 1.5 | 2;
type TurnOrderMode = "circular" | "random";

function randomInt(maxExclusive: number): number {
  if (maxExclusive <= 1) return 0;
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0] % maxExclusive;
}

function splitCurseTitle(resolvedText: string): { title: string; body: string } {
  const idx = resolvedText.indexOf(":");
  if (idx > 0 && idx < 38) {
    return {
      title: resolvedText.slice(0, idx).trim(),
      body: resolvedText.slice(idx + 1).trim(),
    };
  }
  return { title: "Regla activa", body: resolvedText };
}

export default function RuletaBeberPage() {
  const { party, openDrawer } = useParty();

  // Setup state
  const [phase, setPhase] = useState<"setup" | "playing">("setup");
  const [localPlayerDraft, setLocalPlayerDraft] = useState<string[] | null>(
    null
  );
  const playerInputs = useMemo(
    () =>
      localPlayerDraft ??
      (party && party.members.length >= 2
        ? party.members.slice(0, 12).map((m) => m.name)
        : ["", "", ""]),
    [localPlayerDraft, party]
  );
  const setPlayerInputs = useCallback(
    (updater: string[] | ((prev: string[]) => string[])) => {
      setLocalPlayerDraft((prev) => {
        const base =
          prev ??
          (party && party.members.length >= 2
            ? party.members.slice(0, 12).map((m) => m.name)
            : ["", "", ""]);
        return typeof updater === "function" ? updater(base) : updater;
      });
    },
    [party]
  );
  const [selectedCategories, setSelectedCategories] = useState<
    DrinkingCategory[]
  >(DRINKING_CATEGORIES.map((c) => c.id));
  const [selectedSpices, setSelectedSpices] = useState<SpiceLevel[]>([1, 2]);
  const [intensity, setIntensity] = useState<IntensityMultiplier>(1);
  const [seatedOnly, setSeatedOnly] = useState(false);
  const [turnOrderMode, setTurnOrderMode] = useState<TurnOrderMode>("circular");
  const [setupError, setSetupError] = useState<string | null>(null);

  // Live session state
  const [players, setPlayers] = useState<DrinkingPlayer[]>([]);
  const [turnNumber, setTurnNumber] = useState(1);
  const [currentPlayerIdx, setCurrentPlayerIdx] = useState(0);
  const [usedPromptIds, setUsedPromptIds] = useState<string[]>([]);
  const [activeCurses, setActiveCurses] = useState<ActiveCurse[]>([]);
  const [expiredNotice, setExpiredNotice] = useState<{
    message: string;
    targetPlayerIds?: string[];
    penaltySips?: number;
  } | null>(null);

  // Wheel & card state
  const [rotationDeg, setRotationDeg] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [drawnCard, setDrawnCard] = useState<DrawnCard | null>(null);
  const [selectedDrinkerIds, setSelectedDrinkerIds] = useState<string[]>([]);

  // Card timer state
  const [timerLeft, setTimerLeft] = useState<number | null>(null);
  const [timerRunning, setTimerRunning] = useState(false);

  const spinTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (spinTimeoutRef.current) clearTimeout(spinTimeoutRef.current);
    };
  }, []);

  // Filtered prompt pool
  const filteredPool = useMemo(() => {
    const catSet = new Set(selectedCategories);
    const spiceSet = new Set(selectedSpices);
    return DRINKING_PROMPTS.filter((p) => {
      if (!catSet.has(p.category)) return false;
      if (!spiceSet.has(p.spiceLevel)) return false;
      if (seatedOnly && !p.seatedOnly) return false;
      return true;
    });
  }, [selectedCategories, selectedSpices, seatedOnly]);

  const countByCategory = useMemo(() => {
    const spiceSet = new Set(selectedSpices);
    const map: Record<DrinkingCategory, number> = {
      verdad: 0,
      reto: 0,
      votacion: 0,
      yo_nunca: 0,
      categoria: 0,
      regla: 0,
    };
    for (const p of DRINKING_PROMPTS) {
      if (!spiceSet.has(p.spiceLevel)) continue;
      if (seatedOnly && !p.seatedOnly) continue;
      map[p.category] += 1;
    }
    return map;
  }, [selectedSpices, seatedOnly]);

  const hasDoubleOrNothing = useMemo(
    () => activeCurses.some((c) => c.isDoubleOrNothing),
    [activeCurses]
  );

  // Built-in timer tick
  useEffect(() => {
    if (!timerRunning || timerLeft === null) return;
    if (timerLeft <= 0) return;

    const id = setInterval(() => {
      setTimerLeft((prev) => {
        if (prev === null) return null;
        const next = prev - 1;
        if (next <= 0) {
          setTimerRunning(false);
          playGlobalSound("boom");
          triggerHaptic([60, 40, 80]);
          return 0;
        }
        playGlobalSound(next <= 5 ? "urgent_tick" : "tick");
        return next;
      });
    }, 1000);

    return () => clearInterval(id);
  }, [timerRunning, timerLeft]);

  const toggleCategory = (cat: DrinkingCategory) => {
    playGlobalSound("tap");
    setSelectedCategories((prev) => {
      if (prev.includes(cat)) {
        if (prev.length === 1) return prev; // keep at least 1
        return prev.filter((c) => c !== cat);
      }
      return [...prev, cat];
    });
  };

  const toggleSpice = (level: SpiceLevel) => {
    playGlobalSound("tap");
    setSelectedSpices((prev) => {
      if (prev.includes(level)) {
        if (prev.length === 1) return prev;
        return prev.filter((s) => s !== level);
      }
      return [...prev, level].sort() as SpiceLevel[];
    });
  };

  const handleImportParty = () => {
    if (!party || party.members.length < 2) return;
    playGlobalSound("tap");
    setPlayerInputs(party.members.slice(0, 12).map((m) => m.name));
  };

  const handleStartGame = () => {
    setSetupError(null);
    const cleaned = playerInputs
      .map((n, idx) => n.trim().slice(0, 20) || `Jugador ${idx + 1}`)
      .slice(0, 12);
    if (cleaned.length < 2) {
      setSetupError("Agrega al menos 2 jugadores para girar la ruleta.");
      return;
    }
    if (filteredPool.length === 0) {
      setSetupError(
        "No hay cartas disponibles con los filtros actuales. Activa al menos una categoría y nivel."
      );
      return;
    }

    const initialized: DrinkingPlayer[] = cleaned.map((name, idx) => ({
      id: `dp-${idx}`,
      name,
      sips: 0,
    }));

    playGlobalSound("success");
    setPlayers(initialized);
    setTurnNumber(1);
    setCurrentPlayerIdx(0);
    setUsedPromptIds([]);
    setActiveCurses([]);
    setExpiredNotice(null);
    setDrawnCard(null);
    setSelectedDrinkerIds([]);
    setTimerLeft(null);
    setTimerRunning(false);
    setRotationDeg(0);
    setPhase("playing");
  };

  const addSipsToPlayers = useCallback((ids: string[], amount: number) => {
    if (ids.length === 0 || amount <= 0) return;
    const targetSet = new Set(ids);
    setPlayers((prev) =>
      prev.map((p) =>
        targetSet.has(p.id) ? { ...p, sips: p.sips + amount } : p
      )
    );
  }, []);

  const advanceTurnAndTickCurses = useCallback(
    (snapshotPlayers: DrinkingPlayer[]) => {
      // Tick active curses
      setActiveCurses((prev) => {
        const next: ActiveCurse[] = [];
        for (const curse of prev) {
          const remaining = curse.remainingTurns - 1;
          if (remaining > 0) {
            next.push({ ...curse, remainingTurns: remaining });
          } else if (curse.isFinalJudgment && snapshotPlayers.length > 0) {
            const minSips = Math.min(...snapshotPlayers.map((p) => p.sips));
            const leastDrinkers = snapshotPlayers.filter(
              (p) => p.sips === minSips
            );
            const names = leastDrinkers.map((p) => p.name).join(", ");
            setExpiredNotice({
              message: `Expiró Juicio Final: ${names} ${
                leastDrinkers.length === 1 ? "lleva" : "llevan"
              } menos tragos (${minSips}) y debe tomar 3 tragos de castigo.`,
              targetPlayerIds: leastDrinkers.map((p) => p.id),
              penaltySips: 3,
            });
          } else {
            setExpiredNotice({
              message: `Expiró la maldición «${curse.title}».`,
            });
          }
        }
        return next;
      });

      setTurnNumber((t) => t + 1);
      setCurrentPlayerIdx((prevIdx) => {
        if (snapshotPlayers.length <= 1) return 0;
        if (turnOrderMode === "random") {
          let nextIdx = randomInt(snapshotPlayers.length);
          if (nextIdx === prevIdx) {
            nextIdx = (nextIdx + 1) % snapshotPlayers.length;
          }
          return nextIdx;
        }
        return (prevIdx + 1) % snapshotPlayers.length;
      });
      setDrawnCard(null);
      setSelectedDrinkerIds([]);
      setTimerLeft(null);
      setTimerRunning(false);
    },
    [turnOrderMode]
  );

  const handleSpin = () => {
    if (isSpinning || players.length < 2 || filteredPool.length === 0) return;

    // Pick a category that has available cards
    const slices = buildWheelSlices(selectedCategories);
    const categoriesWithCards = selectedCategories.filter((c) =>
      filteredPool.some((p) => p.category === c)
    );
    const targetCategory =
      categoriesWithCards[randomInt(categoriesWithCards.length)] ??
      selectedCategories[0];

    // Pick a non-repeated prompt in targetCategory (resetting cycle if exhausted)
    const inCategory = filteredPool.filter(
      (p) => p.category === targetCategory
    );
    const unusedInCategory = inCategory.filter(
      (p) => !usedPromptIds.includes(p.id)
    );
    const candidates =
      unusedInCategory.length > 0 ? unusedInCategory : inCategory;
    const chosenPrompt = candidates[randomInt(candidates.length)];
    if (!chosenPrompt) return;

    // Choose matching wheel slice to land on
    const matchingSlices = slices.filter((s) => s.meta.id === targetCategory);
    const targetSlice =
      matchingSlices[randomInt(matchingSlices.length)] ?? slices[0];

    // Compute rotation so targetSlice.midAngle lands at 0deg (top pointer)
    const sliceSpan = targetSlice.endAngle - targetSlice.startAngle;
    const jitter = (randomInt(60) - 30) * (sliceSpan / 100); // stay safely inside slice
    const desiredFinalMod = (360 - ((targetSlice.midAngle + jitter + 360) % 360)) % 360;
    const currentMod = ((rotationDeg % 360) + 360) % 360;
    const deltaToTarget = (desiredFinalMod - currentMod + 360) % 360;
    const extraSpins = (5 + randomInt(3)) * 360;
    const nextRotation = rotationDeg + extraSpins + deltaToTarget;

    const currentPlayer = players[currentPlayerIdx] ?? players[0];

  if (party && !party.me.isLeader) {
    return (
      <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
        <TopNav title="Ruleta de Beber" showBackToLobby />
        <main className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-4 py-12 text-center">
          <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-[#2563EB]">
              <Wine className="h-6 w-6" />
            </div>
            <h1 className="mt-4 text-xl font-bold text-[#09090B]">
              Juego en 1 Pantalla · Party {party.code}
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-[#71717A]">
              Estás conectado a la Party de{" "}
              <strong className="text-[#09090B]">{party.leaderName}</strong>.
              Este juego se controla desde la pantalla principal del líder con
              los nombres de toda la Party.
            </p>
            <button
              type="button"
              onClick={() => openDrawer("members")}
              className="mt-5 inline-flex items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-[#F8FAFC] px-4 py-2.5 text-xs font-semibold text-[#09090B] hover:bg-zinc-100"
            >
              <Users className="h-3.5 w-3.5 text-[#2563EB]" />
              <span>Ver o Salir de la Party</span>
            </button>
          </div>
        </main>
      </div>
    );
  }
    const otherCandidates = players.filter((p) => p.id !== currentPlayer.id);
    const otherPlayer =
      otherCandidates[randomInt(otherCandidates.length)] ?? currentPlayer;

    const resolvedText = formatDrinkingPromptText(
      chosenPrompt.text,
      currentPlayer.name,
      otherPlayer.name
    );

    const doubleFactor = hasDoubleOrNothing ? 2 : 1;
    const effectiveSips =
      chosenPrompt.sips === 0
        ? 0
        : Math.max(1, Math.ceil(chosenPrompt.sips * intensity * doubleFactor));

    setExpiredNotice(null);
    setDrawnCard(null);
    setSelectedDrinkerIds([]);
    setTimerLeft(null);
    setTimerRunning(false);
    setIsSpinning(true);
    setRotationDeg(nextRotation);
    playGlobalSound("tap");

    if (spinTimeoutRef.current) clearTimeout(spinTimeoutRef.current);
    spinTimeoutRef.current = setTimeout(() => {
      setIsSpinning(false);
      playGlobalSound("success");
      triggerHaptic(30);

      setUsedPromptIds((prev) => {
        const next = [...prev, chosenPrompt.id];
        return next.length >= filteredPool.length ? [chosenPrompt.id] : next;
      });

      const card: DrawnCard = {
        prompt: chosenPrompt,
        player: currentPlayer,
        otherPlayer,
        resolvedText,
        effectiveSips,
      };
      setDrawnCard(card);

      if (chosenPrompt.timerSeconds) {
        setTimerLeft(chosenPrompt.timerSeconds);
      }

      // Automatically register temporal curses into the top bar
      if (chosenPrompt.category === "regla") {
        const { title, body } = splitCurseTitle(resolvedText);
        const duration = chosenPrompt.durationRounds ?? 4;
        setActiveCurses((prev) => [
          {
            uid: `${chosenPrompt.id}-${Date.now()}`,
            promptId: chosenPrompt.id,
            title,
            text: body,
            penalty: chosenPrompt.penalty,
            sips: effectiveSips,
            remainingTurns: duration,
            totalTurns: duration,
            isDoubleOrNothing: chosenPrompt.id === "regla-21",
            isFinalJudgment: chosenPrompt.id === "regla-30",
          },
          ...prev,
        ]);
      }
    }, 3150);
  };

  const toggleDrinker = (playerId: string) => {
    playGlobalSound("tap");
    setSelectedDrinkerIds((prev) =>
      prev.includes(playerId)
        ? prev.filter((id) => id !== playerId)
        : [...prev, playerId]
    );
  };

  const handleResolveTurn = (drinkerIds: string[]) => {
    if (!drawnCard) return;
    const sipsToAdd = drawnCard.effectiveSips;
    let nextPlayers = players;
    if (drinkerIds.length > 0 && sipsToAdd > 0) {
      const targetSet = new Set(drinkerIds);
      nextPlayers = players.map((p) =>
        targetSet.has(p.id) ? { ...p, sips: p.sips + sipsToAdd } : p
      );
      setPlayers(nextPlayers);
    }
    playGlobalSound("tap");
    advanceTurnAndTickCurses(nextPlayers);
  };

  const handleResetToSetup = () => {
    if (spinTimeoutRef.current) clearTimeout(spinTimeoutRef.current);
    setIsSpinning(false);
    setPhase("setup");
    setDrawnCard(null);
    setActiveCurses([]);
    setExpiredNotice(null);
    setTimerLeft(null);
    setTimerRunning(false);
  };

  const currentPlayer = players[currentPlayerIdx] ?? players[0];

  if (party && !party.me.isLeader) {
    return (
      <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
        <TopNav title="Ruleta de Beber" showBackToLobby />
        <main className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-4 py-12 text-center">
          <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-[#2563EB]">
              <Wine className="h-6 w-6" />
            </div>
            <h1 className="mt-4 text-xl font-bold text-[#09090B]">
              Juego en 1 Pantalla · Party {party.code}
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-[#71717A]">
              Estás conectado a la Party de{" "}
              <strong className="text-[#09090B]">{party.leaderName}</strong>.
              Este juego se controla desde la pantalla principal del líder con
              los nombres de toda la Party.
            </p>
            <button
              type="button"
              onClick={() => openDrawer("members")}
              className="mt-5 inline-flex items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-[#F8FAFC] px-4 py-2.5 text-xs font-semibold text-[#09090B] hover:bg-zinc-100"
            >
              <Users className="h-3.5 w-3.5 text-[#2563EB]" />
              <span>Ver o Salir de la Party</span>
            </button>
          </div>
        </main>
      </div>
    );
  }

  // =========================================================
  // RENDER: SETUP PHASE
  // =========================================================
  if (phase === "setup") {
    return (
      <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
        <TopNav title="Ruleta de Beber" showBackToLobby />

        <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6 sm:py-10">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-[#71717A] shadow-sm">
              <Wine className="h-3.5 w-3.5 text-[#2563EB]" />
              <span>2 a 12 Jugadores · 1 Pantalla · 180 Cartas Curadas</span>
            </div>
            <h1 className="mt-4 text-3xl font-bold tracking-tight text-[#09090B]">
              Ruleta de Beber
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#71717A]">
              Gira la ruleta en la mesa para sacar Verdades, Retos, Votaciones,
              Yo Nunca, Bombas con reloj y Maldiciones temporales que duran
              varias rondas.
            </p>
          </div>

          {setupError && (
            <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{setupError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left: Categories & Filters */}
            <section className="space-y-5 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-6 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-[#09090B]">
                    1. Categorías y Nivel
                  </h2>
                  <p className="mt-0.5 text-xs text-[#71717A]">
                    Elige qué tipos de cartas aparecen en la ruleta.
                  </p>
                </div>
                <span className="rounded-md border border-zinc-200 bg-[#F8FAFC] px-2.5 py-1 text-xs font-semibold tabular-nums text-[#09090B]">
                  {filteredPool.length} / {DRINKING_PROMPTS.length} cartas
                </span>
              </div>

              {/* Clean 2x3 Category Grid */}
              <div className="grid grid-cols-2 gap-2 rounded-xl border border-zinc-200/90 bg-[#F8FAFC] p-2 sm:grid-cols-3">
                {DRINKING_CATEGORIES.map((cat) => {
                  const active = selectedCategories.includes(cat.id);
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => toggleCategory(cat.id)}
                      className={`flex h-12 items-center justify-between gap-2 rounded-lg border px-3 text-left transition-all ${
                        active
                          ? "border-zinc-300 bg-white text-[#09090B] shadow-xs"
                          : "border-transparent bg-transparent text-[#71717A] opacity-65 hover:bg-white/70"
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full border border-zinc-300"
                          style={{
                            backgroundColor: active ? cat.wheelText : "#E4E4E7",
                          }}
                        />
                        <span className="truncate text-xs font-semibold">
                          {cat.shortLabel}
                        </span>
                      </span>
                      <span className="shrink-0 text-[10px] font-medium tabular-nums text-zinc-400">
                        {countByCategory[cat.id]}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Spice Levels */}
              <div>
                <p className="text-xs font-semibold text-[#09090B]">
                  Nivel de picante
                </p>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {([1, 2, 3] as SpiceLevel[]).map((level) => {
                    const active = selectedSpices.includes(level);
                    return (
                      <button
                        key={level}
                        type="button"
                        onClick={() => toggleSpice(level)}
                        className={`flex flex-col items-start rounded-xl border px-3 py-2.5 text-left transition-colors ${
                          active
                            ? "border-[#18181B] bg-[#18181B] text-white"
                            : "border-zinc-200 bg-white text-[#71717A] hover:border-zinc-300 hover:text-[#09090B]"
                        }`}
                      >
                        <span className="text-[10px] font-medium opacity-75">
                          Nivel {level}
                        </span>
                        <span className="mt-0.5 text-xs font-semibold">
                          {SPICE_LABELS[level]}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Intensity + Seated + Order */}
              <div className="grid grid-cols-1 gap-4 border-t border-zinc-100 pt-4 sm:grid-cols-2">
                <div>
                  <p className="text-xs font-semibold text-[#09090B]">
                    Multiplicador de tragos
                  </p>
                  <div className="mt-2 grid grid-cols-3 gap-1.5 rounded-lg bg-[#F4F4F5] p-1">
                    {(
                      [
                        { v: 1 as IntensityMultiplier, label: "×1 Normal" },
                        { v: 1.5 as IntensityMultiplier, label: "×1.5 Medio" },
                        { v: 2 as IntensityMultiplier, label: "×2 Fuerte" },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.v}
                        type="button"
                        onClick={() => setIntensity(opt.v)}
                        className={`rounded-md py-1.5 text-[11px] font-semibold transition-colors ${
                          intensity === opt.v
                            ? "bg-white text-[#09090B] shadow-sm"
                            : "text-[#71717A] hover:text-[#09090B]"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-xs font-semibold text-[#09090B]">
                    Orden de turnos
                  </p>
                  <div className="mt-2 grid grid-cols-2 gap-1.5 rounded-lg bg-[#F4F4F5] p-1">
                    <button
                      type="button"
                      onClick={() => setTurnOrderMode("circular")}
                      className={`rounded-md py-1.5 text-xs font-semibold transition-colors ${
                        turnOrderMode === "circular"
                          ? "bg-white text-[#09090B] shadow-sm"
                          : "text-[#71717A] hover:text-[#09090B]"
                      }`}
                    >
                      Circular
                    </button>
                    <button
                      type="button"
                      onClick={() => setTurnOrderMode("random")}
                      className={`inline-flex items-center justify-center gap-1 rounded-md py-1.5 text-xs font-semibold transition-colors ${
                        turnOrderMode === "random"
                          ? "bg-white text-[#09090B] shadow-sm"
                          : "text-[#71717A] hover:text-[#09090B]"
                      }`}
                    >
                      <Shuffle className="h-3 w-3" />
                      <span>Aleatorio</span>
                    </button>
                  </div>
                </div>
              </div>

              <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-[#F8FAFC] px-4 py-3">
                <div className="flex items-center gap-2.5">
                  <Armchair className="h-4 w-4 text-[#2563EB]" />
                  <div>
                    <p className="text-xs font-semibold text-[#09090B]">
                      Modo Sentados (sin levantarse)
                    </p>
                    <p className="text-[11px] text-[#71717A]">
                      Oculta retos físicos que requieren pararse de la silla.
                    </p>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={seatedOnly}
                  onChange={(e) => setSeatedOnly(e.target.checked)}
                  className="h-4 w-4 rounded border-zinc-300 text-[#18181B] focus:ring-[#2563EB]"
                />
              </label>
            </section>

            {/* Right: Players & Start */}
            <aside className="flex flex-col justify-between gap-5 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-6 lg:col-span-5">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 text-base font-semibold text-[#09090B]">
                    <Users className="h-4 w-4 text-[#2563EB]" />
                    <span>2. Mesa ({playerInputs.length}/12)</span>
                  </h2>
                  {playerInputs.length < 12 && (
                    <button
                      type="button"
                      onClick={() => setPlayerInputs((p) => [...p, ""])}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:underline"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Agregar</span>
                    </button>
                  )}
                </div>

                {party && party.members.length >= 2 && (
                  <button
                    type="button"
                    onClick={handleImportParty}
                    className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50/70 px-3 py-2 text-xs font-semibold text-[#2563EB] hover:bg-blue-100/70"
                  >
                    <Users className="h-3.5 w-3.5" />
                    <span>
                      Importar jugadores de la Party ({party.members.length})
                    </span>
                  </button>
                )}

                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1">
                  {playerInputs.map((name, idx) => (
                    <div key={idx} className="flex items-center gap-1.5">
                      <input
                        type="text"
                        maxLength={20}
                        value={name}
                        onChange={(e) => {
                          const next = [...playerInputs];
                          next[idx] = e.target.value;
                          setPlayerInputs(next);
                        }}
                        placeholder={`Jugador ${idx + 1}`}
                        className="w-full rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-2 text-sm text-[#09090B] placeholder:text-zinc-400 focus:border-[#2563EB] focus:bg-white focus:outline-none"
                      />
                      {playerInputs.length > 2 && (
                        <button
                          type="button"
                          onClick={() =>
                            setPlayerInputs((prev) =>
                              prev.filter((_, i) => i !== idx)
                            )
                          }
                          className="rounded-lg p-2 text-zinc-400 hover:bg-zinc-100 hover:text-red-600"
                          title="Quitar jugador"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-3 border-t border-zinc-100 pt-4">
                <button
                  type="button"
                  onClick={handleStartGame}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#18181B] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-zinc-800"
                >
                  <Play className="h-4 w-4" />
                  <span>Iniciar Ruleta</span>
                </button>
                <p className="text-center text-[11px] text-[#71717A]">
                  Juega con responsabilidad · También funciona con agua o
                  bebidas sin alcohol.
                </p>
              </div>
            </aside>
          </div>

          <GameHowToPlay gameId="ruleta_beber" />
        </main>
      </div>
    );
  }

  // =========================================================
  // RENDER: PLAYING PHASE
  // =========================================================
  const cardMeta = drawnCard
    ? getDrinkingCategoryMeta(drawnCard.prompt.category)
    : null;
  const isGroupChoiceCategory =
    drawnCard &&
    (drawnCard.prompt.category === "votacion" ||
      drawnCard.prompt.category === "yo_nunca" ||
      drawnCard.prompt.category === "categoria");

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <TopNav
        title="Ruleta de Beber"
        showBackToLobby
        onResetGame={handleResetToSetup}
        resetLabel="Configurar"
      />

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-5 px-4 py-6 sm:px-6 sm:py-8">
        {/* ==================== ACTIVE CURSES BAR ==================== */}
        {activeCurses.length > 0 && (
          <section className="rounded-xl border border-violet-200 bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-violet-900">
                <ShieldAlert className="h-4 w-4 text-violet-700" />
                <span>Maldiciones Activas ({activeCurses.length})</span>
              </div>
              {hasDoubleOrNothing && (
                <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-[11px] font-bold text-red-700">
                  ×2 Doble o Nada activo
                </span>
              )}
            </div>

            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {activeCurses.map((curse) => (
                <div
                  key={curse.uid}
                  className="flex items-start justify-between gap-2 rounded-lg border border-violet-100 bg-violet-50/40 px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-bold text-[#09090B]">
                        {curse.title}
                      </span>
                      <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-violet-800 ring-1 ring-violet-200">
                        {curse.remainingTurns}{" "}
                        {curse.remainingTurns === 1 ? "turno" : "turnos"}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] leading-snug text-[#71717A]">
                      {curse.text}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveCurses((prev) =>
                        prev.filter((c) => c.uid !== curse.uid)
                      )
                    }
                    className="rounded p-1 text-zinc-400 hover:bg-white hover:text-zinc-800"
                    title="Quitar maldición"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Expired curse notice (especially Juicio Final) */}
        {expiredNotice && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950">
            <span className="font-medium">{expiredNotice.message}</span>
            <div className="flex items-center gap-2">
              {expiredNotice.targetPlayerIds &&
                expiredNotice.penaltySips && (
                  <button
                    type="button"
                    onClick={() => {
                      addSipsToPlayers(
                        expiredNotice.targetPlayerIds!,
                        expiredNotice.penaltySips!
                      );
                      setExpiredNotice(null);
                      playGlobalSound("tap");
                    }}
                    className="rounded-lg bg-[#18181B] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-zinc-800"
                  >
                    Registrar +{expiredNotice.penaltySips} tragos
                  </button>
                )}
              <button
                type="button"
                onClick={() => setExpiredNotice(null)}
                className="text-amber-700 hover:text-amber-950"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* ==================== TURN + SIP SCOREBOARD ==================== */}
        <section className="rounded-xl border border-zinc-200 bg-white px-4 py-3.5 shadow-sm sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="rounded-md border border-zinc-200 bg-[#F8FAFC] px-2 py-0.5 font-mono text-xs font-semibold text-[#71717A]">
                Turno #{turnNumber}
              </span>
              <span className="text-sm font-bold text-[#09090B]">
                Le toca a{" "}
                <span className="text-[#2563EB]">{currentPlayer?.name}</span>
              </span>
            </div>
            <span className="text-[11px] text-[#71717A]">
              Toca un jugador para sumar +1 trago manual (si rompió una regla)
            </span>
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {players.map((p, idx) => {
              const isCurrent = idx === currentPlayerIdx;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    addSipsToPlayers([p.id], 1);
                    playGlobalSound("tap");
                  }}
                  title="Sumar +1 trago"
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    isCurrent
                      ? "border-[#18181B] bg-[#18181B] text-white"
                      : "border-zinc-200 bg-[#F8FAFC] text-[#09090B] hover:border-zinc-300"
                  }`}
                >
                  <span>{p.name}</span>
                  <span
                    className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                      isCurrent
                        ? "bg-white/15 text-white"
                        : "bg-white text-[#71717A] ring-1 ring-zinc-200"
                    }`}
                  >
                    {p.sips}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* ==================== WHEEL & CARD STAGE ==================== */}
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* Left: Minimalist Roulette Wheel */}
          <section className="flex flex-col items-center rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm lg:col-span-5">
            <DrinkingWheel
              activeCategories={selectedCategories}
              rotationDeg={rotationDeg}
              isSpinning={isSpinning}
              onSpin={handleSpin}
              disabled={Boolean(drawnCard)}
            />

            <button
              type="button"
              disabled={isSpinning || Boolean(drawnCard)}
              onClick={handleSpin}
              className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#18181B] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RotateCw
                className={`h-4 w-4 ${isSpinning ? "animate-spin" : ""}`}
              />
              <span>
                {isSpinning
                  ? "Girando la ruleta…"
                  : drawnCard
                    ? "Resuelve la carta actual"
                    : `Girar para ${currentPlayer?.name}`}
              </span>
            </button>
          </section>

          {/* Right: Revealed Card */}
          <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm lg:col-span-7">
            {!drawnCard ? (
              <div className="flex min-h-[300px] flex-col items-center justify-center text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-zinc-200 bg-[#F8FAFC] text-[#71717A]">
                  <Wine className="h-6 w-6" />
                </div>
                <h2 className="mt-4 text-lg font-semibold text-[#09090B]">
                  {isSpinning
                    ? `Girando para ${currentPlayer?.name}…`
                    : `Turno de ${currentPlayer?.name}`}
                </h2>
                <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-[#71717A]">
                  {isSpinning
                    ? "Preparando carta de la mesa…"
                    : "Pulsa «Girar» en el centro de la ruleta para descubrir qué te toca esta ronda."}
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-5">
                {/* Badges */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${cardMeta?.badgeClass}`}
                    >
                      {cardMeta?.label}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-medium text-[#71717A]">
                      <Flame className="h-3 w-3 text-[#09090B]" />
                      <span>
                        Nivel {drawnCard.prompt.spiceLevel} ·{" "}
                        {SPICE_LABELS[drawnCard.prompt.spiceLevel]}
                      </span>
                    </span>
                  </div>

                  {drawnCard.effectiveSips > 0 && (
                    <span className="rounded-lg bg-[#18181B] px-3 py-1 text-xs font-bold tabular-nums text-white">
                      {drawnCard.effectiveSips}{" "}
                      {drawnCard.effectiveSips === 1 ? "trago" : "tragos"}
                    </span>
                  )}
                </div>

                {/* Main Prompt Text */}
                <div className="rounded-xl border border-zinc-200 bg-[#F8FAFC] p-5">
                  <p className="text-lg font-bold leading-snug text-[#09090B] sm:text-xl">
                    {drawnCard.resolvedText}
                  </p>
                  <p className="mt-3 text-xs text-[#71717A]">
                    {cardMeta?.ruleHint}
                  </p>
                </div>

                {/* Built-in Timer when present */}
                {drawnCard.prompt.timerSeconds !== undefined &&
                  timerLeft !== null && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <Clock
                          className={`h-5 w-5 ${
                            timerLeft <= 5 && timerLeft > 0
                              ? "text-red-600"
                              : timerLeft === 0
                                ? "text-red-600"
                                : "text-[#2563EB]"
                          }`}
                        />
                        <div>
                          <p className="text-[11px] font-medium text-[#71717A]">
                            Temporizador del reto
                          </p>
                          <p
                            className={`font-mono text-xl font-bold tabular-nums ${
                              timerLeft <= 5 ? "text-red-600" : "text-[#09090B]"
                            }`}
                          >
                            {timerLeft === 0 ? "¡TIEMPO!" : `${timerLeft}s`}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={timerLeft === 0}
                          onClick={() => {
                            playGlobalSound("tap");
                            setTimerRunning((r) => !r);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#18181B] px-3.5 py-2 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-45"
                        >
                          {timerRunning ? (
                            <>
                              <Pause className="h-3.5 w-3.5" />
                              <span>Pausar</span>
                            </>
                          ) : (
                            <>
                              <Play className="h-3.5 w-3.5" />
                              <span>Iniciar</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setTimerRunning(false);
                            setTimerLeft(drawnCard.prompt.timerSeconds ?? null);
                          }}
                          className="rounded-lg border border-zinc-200 bg-white p-2 text-[#71717A] hover:text-[#09090B]"
                          title="Reiniciar reloj"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  )}

                {/* Penalty summary */}
                <p className="text-xs font-medium text-[#71717A]">
                  Penitencia:{" "}
                  <span className="text-[#09090B]">
                    {drawnCard.prompt.penalty}
                  </span>
                </p>

                {/* Resolution controls */}
                {drawnCard.prompt.category === "regla" ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-4">
                    <span className="text-xs font-medium text-violet-800">
                      Añadida a Maldiciones Activas por{" "}
                      {drawnCard.prompt.durationRounds ?? 4} turnos.
                    </span>
                    <button
                      type="button"
                      onClick={() => handleResolveTurn([])}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#18181B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800"
                    >
                      <Check className="h-4 w-4" />
                      <span>Siguiente turno</span>
                    </button>
                  </div>
                ) : isGroupChoiceCategory ? (
                  <div className="space-y-3 border-t border-zinc-100 pt-4">
                    <p className="text-xs font-semibold text-[#09090B]">
                      ¿Quién bebió esta ronda? (opcional, para el marcador)
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {players.map((p) => {
                        const picked = selectedDrinkerIds.includes(p.id);
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => toggleDrinker(p.id)}
                            className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                              picked
                                ? "border-[#2563EB] bg-blue-50 text-[#2563EB]"
                                : "border-zinc-200 bg-white text-[#71717A] hover:text-[#09090B]"
                            }`}
                          >
                            {p.name}
                          </button>
                        );
                      })}
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => handleResolveTurn(selectedDrinkerIds)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#18181B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800"
                      >
                        <Check className="h-4 w-4" />
                        <span>
                          {selectedDrinkerIds.length > 0
                            ? `Registrar (+${drawnCard.effectiveSips}) y seguir`
                            : "Siguiente turno"}
                        </span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-zinc-100 pt-4">
                    <button
                      type="button"
                      onClick={() => handleResolveTurn([drawnCard.player.id])}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                    >
                      <Wine className="h-3.5 w-3.5" />
                      <span>
                        {drawnCard.player.name} bebió (+
                        {drawnCard.effectiveSips})
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleResolveTurn([])}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#18181B] px-5 py-2.5 text-xs font-semibold text-white hover:bg-zinc-800"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>Cumplió · Siguiente turno</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
