"use client";

import { FormEvent, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Coins,
  Hash,
  ListOrdered,
  Loader2,
  Play,
  RotateCcw,
  Target,
  Trophy,
  Tv,
  User,
  Users,
} from "lucide-react";
import { TopNav } from "@/components/layout/TopNav";
import { GameHowToPlay } from "@/components/layout/GameHowToPlay";
import { PartyGameBanner } from "@/components/party/PartyGameBanner";
import { useParty } from "@/components/party/PartyProvider";
import { RandomNickButton } from "@/components/ui/RandomNickButton";
import { pickRandomNick } from "@/data/randomNicks";
import {
  CIFRA_CATEGORY_PACKS,
  CIFRA_QUESTIONS,
  collectCifraQuestions,
  formatCifraValue,
  getCifraCategoryLabel,
} from "@/lib/cifraDatasets";
import { CifraQuestion } from "@/lib/cifraTypes";
import { playGlobalSound, triggerHaptic } from "@/lib/globalAudio";
import { setClientStorageItem } from "@/lib/useImpostorSync";
import {
  AutoPartySessionPayload,
  saveAutoPartySession,
} from "@/lib/partyClientHelper";

type HubTab = "solo" | "online";
type SoloPhase = "setup" | "guessing" | "reveal" | "finished";

interface SoloRoundRecord {
  question: CifraQuestion;
  guess: number;
  errorPct: number;
  points: number;
  notOver: boolean;
  exact: boolean;
}

function shuffleQuestions(list: CifraQuestion[]): CifraQuestion[] {
  const copy = [...list];
  const buf = new Uint32Array(1);
  for (let i = copy.length - 1; i > 0; i--) {
    crypto.getRandomValues(buf);
    const j = buf[0] % (i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function parseNumericInput(raw: string): number | null {
  const cleaned = raw.trim().replace(/\s+/g, "").replace(",", ".");
  if (!cleaned) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

function scoreSoloGuess(
  guess: number,
  answer: number
): { points: number; errorPct: number; notOver: boolean; exact: boolean } {
  const diff = Math.abs(guess - answer);
  const exact = diff < 0.0001;
  const denom = Math.max(1, Math.abs(answer));
  const errorPct = exact ? 0 : (diff / denom) * 100;
  const notOver = guess <= answer;

  let points = 0;
  if (exact) points = 100;
  else if (errorPct <= 5) points = 85;
  else if (errorPct <= 12) points = 70;
  else if (errorPct <= 25) points = 50;
  else if (errorPct <= 40) points = 30;
  else if (errorPct <= 60) points = 15;

  return { points, errorPct, notOver, exact };
}

export default function CifraHubPage() {
  const router = useRouter();
  const { openDrawer } = useParty();
  const [activeTab, setActiveTab] = useState<HubTab>("solo");

  // Online Room form
  const [creatorName, setCreatorName] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Solo Precision mode state
  const [soloRoundsTotal, setSoloRoundsTotal] = useState<5 | 7 | 9>(7);
  const [soloCategoryIds, setSoloCategoryIds] = useState<string[]>([]);
  const [soloPhase, setSoloPhase] = useState<SoloPhase>("setup");
  const [soloDeck, setSoloDeck] = useState<CifraQuestion[]>([]);
  const [soloIdx, setSoloIdx] = useState(0);
  const [soloInput, setSoloInput] = useState("");
  const [soloHistory, setSoloHistory] = useState<SoloRoundRecord[]>([]);

  const soloPoolCount = useMemo(
    () => collectCifraQuestions(soloCategoryIds).length,
    [soloCategoryIds]
  );

  const toggleSoloCategory = (catId: string) => {
    playGlobalSound("tap");
    setSoloCategoryIds((prev) =>
      prev.includes(catId) ? prev.filter((id) => id !== catId) : [...prev, catId]
    );
  };

  const handleStartSolo = () => {
    const pool = collectCifraQuestions(soloCategoryIds);
    const deck = shuffleQuestions(pool).slice(0, soloRoundsTotal);
    setError(null);
    setSoloDeck(deck);
    setSoloIdx(0);
    setSoloInput("");
    setSoloHistory([]);
    setSoloPhase("guessing");
    playGlobalSound("tap");
  };

  const handleSubmitSoloGuess = (e: FormEvent) => {
    e.preventDefault();
    const currentQ = soloDeck[soloIdx];
    if (!currentQ) return;
    const parsed = parseNumericInput(soloInput);
    if (parsed === null) {
      setError("Escribe una cifra numérica válida (ej. 1995 o 9.58).");
      return;
    }
    setError(null);
    const result = scoreSoloGuess(parsed, currentQ.answer);
    const record: SoloRoundRecord = {
      question: currentQ,
      guess: parsed,
      ...result,
    };
    setSoloHistory((prev) => [...prev, record]);
    setSoloPhase("reveal");
    playGlobalSound(result.points >= 70 ? "success" : "tap");
    triggerHaptic(20);
  };

  const handleNextSoloRound = () => {
    if (soloIdx + 1 >= soloDeck.length) {
      playGlobalSound("win");
      setSoloPhase("finished");
    } else {
      playGlobalSound("tap");
      setSoloIdx((i) => i + 1);
      setSoloInput("");
      setSoloPhase("guessing");
    }
  };

  const soloTotalScore = useMemo(
    () => soloHistory.reduce((sum, r) => sum + r.points, 0),
    [soloHistory]
  );

  const soloAvgPrecision = useMemo(() => {
    if (soloHistory.length === 0) return 0;
    const maxScore = soloHistory.length * 100;
    return Math.round((soloTotalScore / maxScore) * 100);
  }, [soloHistory.length, soloTotalScore]);

  const handleCreateRoom = async (e: FormEvent) => {
    e.preventDefault();
    const cleanName = creatorName.trim() || pickRandomNick();
    setError(null);
    setIsCreating(true);
    try {
      const res = await fetch("/api/cifra/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: cleanName }),
      });
      const data = (await res.json()) as {
        code?: string;
        playerToken?: string;
        partySession?: AutoPartySessionPayload;
        error?: string;
      };
      if (!res.ok || !data.code || !data.playerToken) {
        setError(data.error ?? "No se pudo crear la sala.");
        setIsCreating(false);
        return;
      }
      saveAutoPartySession(data.partySession);
      setClientStorageItem(
        `jogo-cifra-player-${data.code}`,
        data.playerToken
      );
      playGlobalSound("success");
      router.push(`/games/cifra/${data.code}`);
    } catch {
      setError("Error de conexión al crear la sala.");
      setIsCreating(false);
    }
  };

  const handleJoinByCode = async (e: FormEvent) => {
    e.preventDefault();
    const code = joinCode
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "");
    if (code.length !== 4) {
      setError("Ingresa un código de sala válido de 4 caracteres.");
      return;
    }
    setError(null);
    playGlobalSound("tap");
    try {
      const res = await fetch(`/api/rooms/lookup/${encodeURIComponent(code)}`);
      if (res.ok) {
        const found = (await res.json()) as {
          kind: "party" | "room";
          code: string;
          route: string;
        };
        if (found.kind === "party") {
          openDrawer("members", found.code);
          return;
        }
        router.push(found.route);
        return;
      }
    } catch {
      // Fallback to direct route
    }
    router.push(`/games/cifra/${code}`);
  };

  const currentSoloQ = soloDeck[soloIdx];
  const lastSoloRecord = soloHistory[soloHistory.length - 1];

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <TopNav title="Adivina la Cifra" showBackToLobby />

      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6 sm:py-10">
        <PartyGameBanner gameId="cifra">

        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-[#71717A] shadow-sm">
              <Hash className="h-3.5 w-3.5 text-[#2563EB]" />
              <span>1 a 10 jugadores · Reto Solo o Apuestas Online</span>
            </div>
            <h1 className="mt-4 text-2xl font-bold tracking-tight text-[#09090B] sm:text-3xl">
              Adivina la Cifra
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#71717A]">
              Pon a prueba tu intuición numérica en solitario o juega Wits &amp;
              Wagers en grupo apostando fichas al valor más cercano sin pasarse.
            </p>
          </div>

          {/* Mode switcher */}
          <div className="inline-flex rounded-xl border border-zinc-200 bg-white p-1 shadow-sm">
            <button
              type="button"
              onClick={() => {
                playGlobalSound("tap");
                setActiveTab("solo");
                setError(null);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                activeTab === "solo"
                  ? "bg-[#18181B] text-white"
                  : "text-[#71717A] hover:text-[#09090B]"
              }`}
            >
              <User className="h-3.5 w-3.5" />
              <span>1 Jugador (Solo)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                playGlobalSound("tap");
                setActiveTab("online");
                setError(null);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                activeTab === "online"
                  ? "bg-[#18181B] text-white"
                  : "text-[#71717A] hover:text-[#09090B]"
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              <span>Grupo / Online</span>
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
            {error}
          </div>
        )}

        {/* ==================== SOLO MODE ==================== */}
        {activeTab === "solo" ? (
          soloPhase === "setup" ? (
            <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-[#09090B]">
                    Reto de Precisión (1 Jugador)
                  </h2>
                  <p className="mt-0.5 text-xs text-[#71717A]">
                    Suma hasta 100 puntos por pregunta según qué tan cerca
                    quedes de la cifra real.
                  </p>
                </div>
                <span className="rounded-md border border-zinc-200 bg-[#F8FAFC] px-2.5 py-1 text-xs font-medium text-[#71717A]">
                  {soloPoolCount} preguntas disponibles
                </span>
              </div>

              <div className="mt-5">
                <p className="text-xs font-semibold text-[#09090B]">
                  Número de preguntas
                </p>
                <div className="mt-2 grid max-w-xs grid-cols-3 gap-2 rounded-lg bg-[#F4F4F5] p-1">
                  {([5, 7, 9] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setSoloRoundsTotal(r)}
                      className={`rounded-md py-1.5 text-xs font-semibold transition-colors ${
                        soloRoundsTotal === r
                          ? "bg-white text-[#09090B] shadow-sm"
                          : "text-[#71717A] hover:text-[#09090B]"
                      }`}
                    >
                      {r} rondas
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-[#09090B]">
                    Categorías{" "}
                    <span className="font-normal text-[#71717A]">
                      (
                      {soloCategoryIds.length === 0
                        ? "Todas activas"
                        : `${soloCategoryIds.length} elegida(s)`}
                      )
                    </span>
                  </p>
                  {soloCategoryIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSoloCategoryIds([])}
                      className="text-xs font-medium text-[#2563EB] hover:underline"
                    >
                      Usar todas
                    </button>
                  )}
                </div>

                <div className="mt-2 grid grid-cols-2 gap-2 rounded-xl border border-zinc-200/90 bg-[#F8FAFC] p-2 sm:grid-cols-4">
                  {CIFRA_CATEGORY_PACKS.map((cat) => {
                    const active = soloCategoryIds.includes(cat.id);
                    const count = CIFRA_QUESTIONS.filter(
                      (q) => q.categoryId === cat.id
                    ).length;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => toggleSoloCategory(cat.id)}
                        className={`flex items-center justify-between rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors ${
                          active
                            ? "border-[#18181B] bg-[#18181B] text-white"
                            : "border-zinc-200/80 bg-white text-[#09090B] hover:border-zinc-300"
                        }`}
                      >
                        <span className="truncate">{cat.shortLabel}</span>
                        <span
                          className={`ml-1.5 text-[10px] tabular-nums ${
                            active ? "text-zinc-300" : "text-zinc-400"
                          }`}
                        >
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-6 flex justify-end border-t border-zinc-100 pt-4">
                <button
                  type="button"
                  onClick={handleStartSolo}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#18181B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800"
                >
                  <Play className="h-4 w-4" />
                  <span>Empezar Reto Solo</span>
                </button>
              </div>
            </section>
          ) : soloPhase === "guessing" && currentSoloQ ? (
            <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="rounded-full border border-zinc-200 bg-[#F8FAFC] px-3 py-1 text-xs font-medium text-[#71717A]">
                  {getCifraCategoryLabel(currentSoloQ.categoryId)}
                </span>
                <div className="flex items-center gap-2 text-xs font-semibold">
                  <span className="text-[#71717A]">
                    Pregunta {soloIdx + 1} / {soloDeck.length}
                  </span>
                  <span className="rounded-md bg-blue-50 px-2.5 py-1 text-[#2563EB] tabular-nums">
                    {soloTotalScore} pts
                  </span>
                </div>
              </div>

              <h2 className="mt-5 text-xl font-bold leading-snug text-[#09090B] sm:text-2xl">
                {currentSoloQ.question}
              </h2>

              <form
                onSubmit={handleSubmitSoloGuess}
                className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-end"
              >
                <div className="flex-1">
                  <label className="block text-xs font-medium text-[#09090B]">
                    Tu estimación ({currentSoloQ.unit})
                  </label>
                  <div className="mt-1.5 flex items-center gap-2 rounded-xl border border-zinc-200 bg-[#F8FAFC] px-3.5 py-2.5 focus-within:border-[#2563EB] focus-within:bg-white">
                    <input
                      type="text"
                      inputMode="decimal"
                      autoFocus
                      value={soloInput}
                      onChange={(e) => setSoloInput(e.target.value)}
                      placeholder="Escribe un número..."
                      className="w-full bg-transparent text-lg font-bold tabular-nums text-[#09090B] outline-none"
                    />
                    <span className="shrink-0 text-xs font-medium text-[#71717A]">
                      {currentSoloQ.unit}
                    </span>
                  </div>
                </div>

                <button
                  type="submit"
                  className="inline-flex h-[50px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[#18181B] px-6 text-sm font-semibold text-white hover:bg-zinc-800"
                >
                  <span>Comprobar</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>
            </section>
          ) : soloPhase === "reveal" && lastSoloRecord ? (
            <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#71717A]">
                  Pregunta {soloIdx + 1} / {soloDeck.length}
                </span>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-bold ${
                    lastSoloRecord.points >= 70
                      ? "bg-emerald-50 text-emerald-700"
                      : lastSoloRecord.points > 0
                        ? "bg-blue-50 text-[#2563EB]"
                        : "bg-zinc-100 text-[#71717A]"
                  }`}
                >
                  +{lastSoloRecord.points} pts
                </span>
              </div>

              <p className="mt-2 text-sm text-[#71717A]">
                {lastSoloRecord.question.question}
              </p>

              <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-zinc-200 bg-[#F8FAFC] p-4">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-[#71717A]">
                    Tu respuesta
                  </p>
                  <p className="mt-1 text-2xl font-bold tabular-nums text-[#09090B]">
                    {formatCifraValue(
                      lastSoloRecord.guess,
                      lastSoloRecord.question.decimals ?? 0,
                      lastSoloRecord.question.unit
                    )}{" "}
                    <span className="text-xs font-medium text-[#71717A]">
                      {lastSoloRecord.question.unit}
                    </span>
                  </p>
                  <p className="mt-1 text-xs text-[#71717A]">
                    {lastSoloRecord.exact
                      ? "¡Exacto!"
                      : `Error: ${lastSoloRecord.errorPct.toFixed(1)}% · ${
                          lastSoloRecord.notOver ? "Sin pasarte" : "Te pasaste"
                        }`}
                  </p>
                </div>

                <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-emerald-800">
                    Cifra real
                  </p>
                  <p className="mt-1 text-2xl font-bold tabular-nums text-[#09090B]">
                    {formatCifraValue(
                      lastSoloRecord.question.answer,
                      lastSoloRecord.question.decimals ?? 0,
                      lastSoloRecord.question.unit
                    )}{" "}
                    <span className="text-xs font-medium text-[#71717A]">
                      {lastSoloRecord.question.unit}
                    </span>
                  </p>
                  <p className="mt-1 text-xs text-emerald-900/80">
                    {lastSoloRecord.question.fact}
                  </p>
                </div>
              </div>

              <div className="mt-6 flex justify-end">
                <button
                  type="button"
                  onClick={handleNextSoloRound}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#18181B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800"
                >
                  <span>
                    {soloIdx + 1 >= soloDeck.length
                      ? "Ver resumen final"
                      : "Siguiente pregunta"}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </section>
          ) : (
            <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">
              <div className="text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-[#2563EB]">
                  <Target className="h-6 w-6" />
                </div>
                <h2 className="mt-4 text-2xl font-bold text-[#09090B]">
                  {soloTotalScore} / {soloHistory.length * 100} puntos
                </h2>
                <p className="mt-1 text-sm text-[#71717A]">
                  Precisión global: <strong>{soloAvgPrecision}%</strong> ·{" "}
                  {soloHistory.filter((r) => r.exact).length} exacto(s)
                </p>
              </div>

              <div className="mt-6 divide-y divide-zinc-100 rounded-xl border border-zinc-200">
                {soloHistory.map((item, idx) => (
                  <div
                    key={item.question.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-[#09090B]">
                        {idx + 1}. {item.question.question}
                      </p>
                      <p className="mt-0.5 text-[#71717A]">
                        Dijiste{" "}
                        <strong className="text-[#09090B]">
                          {formatCifraValue(
                            item.guess,
                            item.question.decimals ?? 0,
                            item.question.unit
                          )}
                        </strong>{" "}
                        · Real:{" "}
                        <strong className="text-emerald-700">
                          {formatCifraValue(
                            item.question.answer,
                            item.question.decimals ?? 0,
                            item.question.unit
                          )}{" "}
                          {item.question.unit}
                        </strong>
                      </p>
                    </div>
                    <span className="shrink-0 rounded bg-[#F4F4F5] px-2 py-1 font-bold tabular-nums text-[#09090B]">
                      +{item.points}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={handleStartSolo}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#18181B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800"
                >
                  <Trophy className="h-4 w-4" />
                  <span>Nuevo intento</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSoloPhase("setup")}
                  className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-5 py-2.5 text-sm font-semibold text-[#09090B] hover:bg-zinc-50"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Cambiar configuración</span>
                </button>
              </div>
            </section>
          )
        ) : (
          /* ==================== ONLINE MODE ==================== */
          <>
            <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#09090B]">
                  <Hash className="h-4 w-4 text-[#2563EB]" />
                  <span>1. Estima en secreto</span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[#71717A]">
                  Todos envían una cifra numérica desde su celular antes de que
                  termine el reloj.
                </p>
              </div>
              <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#09090B]">
                  <ListOrdered className="h-4 w-4 text-[#2563EB]" />
                  <span>2. Orden de cuotas</span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[#71717A]">
                  Se ordenan de menor a mayor: las del centro pagan ×2 por
                  ficha, los extremos hasta ×5 y «Menor que todas» paga ×6.
                </p>
              </div>
              <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#09090B]">
                  <Coins className="h-4 w-4 text-[#2563EB]" />
                  <span>3. Apuesta fichas</span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[#71717A]">
                  Tienes 2 fichas gratis sin riesgo cada ronda, y puedes
                  arriesgar hasta 5 de tus propios puntos para multiplicar más.
                </p>
              </div>
            </section>

            <section className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <form
                onSubmit={handleCreateRoom}
                className="flex flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm"
              >
                <div>
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-200 bg-[#F8FAFC] text-[#09090B]">
                    <Tv className="h-5 w-5" />
                  </div>
                  <h2 className="mt-4 text-lg font-semibold text-[#09090B]">
                    Crear sala nueva
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-[#71717A]">
                    Genera un código de 4 letras y un QR para que todos se unan
                    desde sus celulares.
                  </p>

                  <label className="mt-5 block text-xs font-medium text-[#09090B]">
                    Tu nombre (anfitrión)
                  </label>
                  <div className="mt-1.5 flex items-center gap-1.5">
                    <input
                      type="text"
                      maxLength={20}
                      value={creatorName}
                      onChange={(e) => setCreatorName(e.target.value)}
                      placeholder="Ej. Andrés (o vacío = aleatorio)"
                      className="w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2.5 text-sm text-[#09090B] outline-none transition-colors focus:border-[#2563EB]"
                    />
                    <RandomNickButton
                      currentValue={creatorName}
                      onPick={setCreatorName}
                      compact
                      className="h-[42px] w-[42px]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isCreating}
                  className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#18181B] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-zinc-800 disabled:opacity-60"
                >
                  {isCreating ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <>
                      <span>Crear sala</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </form>

              <form
                onSubmit={handleJoinByCode}
                className="flex flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm"
              >
                <div>
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-200 bg-[#F8FAFC] text-[#09090B]">
                    <Users className="h-5 w-5" />
                  </div>
                  <h2 className="mt-4 text-lg font-semibold text-[#09090B]">
                    Unirme con código
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-[#71717A]">
                    Si ya hay una sala abierta en pantalla, escribe su código de
                    4 caracteres.
                  </p>

                  <label className="mt-5 block text-xs font-medium text-[#09090B]">
                    Código de sala
                  </label>
                  <input
                    type="text"
                    maxLength={4}
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    placeholder="AB12"
                    className="mt-1.5 w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2.5 font-mono text-sm uppercase tracking-[0.25em] text-[#09090B] outline-none transition-colors focus:border-[#2563EB]"
                  />
                </div>

                <button
                  type="submit"
                  className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-zinc-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#09090B] transition-colors hover:bg-zinc-50"
                >
                  <span>Entrar a la sala</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>
            </section>
          </>
        )}

        <GameHowToPlay gameId="cifra" />
        </PartyGameBanner>
      </main>
    </div>
  );
}
