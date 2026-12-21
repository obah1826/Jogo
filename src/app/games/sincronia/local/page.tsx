"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Clock,
  Flame,
  Play,
  RefreshCw,
  RotateCcw,
  Skull,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
  Zap,
} from "lucide-react";
import { TopNav } from "@/components/layout/TopNav";
import { PartyGameBanner } from "@/components/party/PartyGameBanner";
import {
  playCountdownTone,
  playMissPenaltyTone,
  playSyncSuccessTone,
  playTickTone,
  playZeroCreditsTone,
} from "@/lib/sincroniaAudio";
import { pickRandomPenalty } from "@/lib/sincroniaDatasets";
import {
  SincroniaGameMode,
  SincroniaPenaltyLevel,
} from "@/lib/sincroniaTypes";

type LocalPhase =
  | "setup"
  | "countdown"
  | "active"
  | "round_won"
  | "handoff"
  | "finished";

interface TeamResultEntry {
  index: number;
  name: string;
  score: number;
  syncs: number;
  misses: number;
}

const MODE_CARDS: Array<{
  id: SincroniaGameMode;
  title: string;
  desc: string;
  defaultCredits: number;
}> = [
  {
    id: "coop",
    title: "Cooperativo (2 Jugadores)",
    desc: "Sobrevivan la mayor cantidad de rondas seguidas con una única bolsa de 2.000 cr.",
    defaultCredits: 2000,
  },
  {
    id: "teams",
    title: "Liga por Parejas (Hasta 4)",
    desc: "2 a 4 parejas juegan contrarreloj: cada palabra adivinada suma puntos y gana quien acumule más.",
    defaultCredits: 1000,
  },
  {
    id: "versus",
    title: "Duelo 2 vs 2 (Marca)",
    desc: "La Pareja 1 deja una marca de créditos salvados; la Pareja 2 debe superarla.",
    defaultCredits: 1000,
  },
  {
    id: "quick",
    title: "Ronda Rápida",
    desc: "Una partida directa con 1.000 cr para romper el hielo al instante.",
    defaultCredits: 1000,
  },
];

const PENALTY_LEVELS: Array<{
  id: SincroniaPenaltyLevel;
  label: string;
  desc: string;
}> = [
  { id: "suave", label: "Suave", desc: "Retos físicos o graciosos ligeros" },
  { id: "picante", label: "Picante", desc: "Confesiones, chats y retos sociales" },
  { id: "absurda", label: "Absurda", desc: "Actuación ridícula y comedia pura" },
];

export default function SincroniaLocalPage() {
  // Setup config
  const [mode, setMode] = useState<SincroniaGameMode>("coop");
  const [initialCredits, setInitialCredits] = useState<number>(2000);
  const [drainPerSec, setDrainPerSec] = useState<10 | 15 | 25>(15);
  const [missPenalty, setMissPenalty] = useState<0 | 50 | 100 | 150>(100);
  const [acceleratePerRound, setAcceleratePerRound] = useState<boolean>(true);
  const [penaltyLevel, setPenaltyLevel] =
    useState<SincroniaPenaltyLevel>("suave");
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);

  // Teams & 2v2 config
  const [teamCount, setTeamCount] = useState<2 | 3 | 4>(3);
  const [teamNames, setTeamNames] = useState<string[]>([
    "Pareja 1",
    "Pareja 2",
    "Pareja 3",
    "Pareja 4",
  ]);
  const [teamsDurationSec, setTeamsDurationSec] = useState<60 | 90 | 120>(90);
  const [teamsMissPenalty, setTeamsMissPenalty] = useState<0 | 25 | 50>(25);

  // Runtime state (Credits modes)
  const [phase, setPhase] = useState<LocalPhase>("setup");
  const [round, setRound] = useState(1);
  const [roundsWon, setRoundsWon] = useState(0);
  const [missesThisRound, setMissesThisRound] = useState(0);
  const [creditsAnchor, setCreditsAnchor] = useState(2000);
  const [anchorTime, setAnchorTime] = useState<number>(0);
  const [countdownStep, setCountdownStep] = useState<number>(3);
  const [nowMs, setNowMs] = useState<number>(0);
  const [penaltyText, setPenaltyText] = useState<string | null>(null);

  // Runtime state (Versus 2v2 & Teams up to 4)
  const [activeTeamIdx, setActiveTeamIdx] = useState<number>(0);
  const [pair1SavedCredits, setPair1SavedCredits] = useState<number | null>(
    null
  );
  const [pair2SavedCredits, setPair2SavedCredits] = useState<number | null>(
    null
  );
  const [teamScore, setTeamScore] = useState<number>(0);
  const [teamSyncs, setTeamSyncs] = useState<number>(0);
  const [teamMisses, setTeamMisses] = useState<number>(0);
  const [missesOnWord, setMissesOnWord] = useState<number>(0);
  const [lastHitBanner, setLastHitBanner] = useState<string | null>(null);
  const [teamResults, setTeamResults] = useState<TeamResultEntry[]>([]);

  // Optional scratchpad
  const [baseWordA, setBaseWordA] = useState("");
  const [baseWordB, setBaseWordB] = useState("");

  const activeDrain =
    mode === "coop" && acceleratePerRound
      ? drainPerSec + (round - 1) * 5
      : drainPerSec;

  const liveCredits =
    phase === "active" && mode !== "teams"
      ? Math.max(
          0,
          Math.round(
            creditsAnchor - ((nowMs - anchorTime) / 1000) * activeDrain
          )
        )
      : creditsAnchor;

  const liveTimeLeftSec =
    phase === "active" && mode === "teams"
      ? Math.max(
          0,
          Math.ceil(teamsDurationSec - (nowMs - anchorTime) / 1000)
        )
      : teamsDurationSec;

  const pct =
    mode === "teams"
      ? Math.max(
          0,
          Math.min(100, Math.round((liveTimeLeftSec / teamsDurationSec) * 100))
        )
      : initialCredits > 0
        ? Math.max(
            0,
            Math.min(100, Math.round((liveCredits / initialCredits) * 100))
          )
        : 0;

  const soundEnabledRef = useRef(soundEnabled);
  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  // Countdown timer (3 -> 2 -> 1 -> ¡YA!)
  useEffect(() => {
    if (phase !== "countdown") return;

    if (soundEnabledRef.current) {
      playCountdownTone(false);
    }

    const t1 = setTimeout(() => {
      setCountdownStep(2);
      if (soundEnabledRef.current) playCountdownTone(false);
    }, 900);

    const t2 = setTimeout(() => {
      setCountdownStep(1);
      if (soundEnabledRef.current) playCountdownTone(false);
    }, 1800);

    const t3 = setTimeout(() => {
      const start = Date.now();
      setAnchorTime(start);
      setNowMs(start);
      setPhase("active");
      if (soundEnabledRef.current) playCountdownTone(true);
    }, 2700);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [phase]);

  // Live 50ms clock tick + timeout check
  const zeroHandledRef = useRef(false);
  useEffect(() => {
    if (phase !== "active") {
      zeroHandledRef.current = false;
      return;
    }

    const id = setInterval(() => {
      const now = Date.now();
      setNowMs(now);

      if (mode === "teams") {
        const remainingMs = teamsDurationSec * 1000 - (now - anchorTime);
        if (remainingMs <= 0 && !zeroHandledRef.current) {
          zeroHandledRef.current = true;
          if (soundEnabledRef.current) playZeroCreditsTone();

          const finishedEntry: TeamResultEntry = {
            index: activeTeamIdx,
            name: teamNames[activeTeamIdx]?.trim() || `Pareja ${activeTeamIdx + 1}`,
            score: teamScore,
            syncs: teamSyncs,
            misses: teamMisses,
          };
          const nextResults = [...teamResults, finishedEntry];
          setTeamResults(nextResults);

          if (activeTeamIdx + 1 < teamCount) {
            setPhase("handoff");
          } else {
            setPenaltyText(pickRandomPenalty(penaltyLevel));
            setPhase("finished");
          }
        }
        return;
      }

      const current = Math.max(
        0,
        Math.round(creditsAnchor - ((now - anchorTime) / 1000) * activeDrain)
      );
      if (current <= 0 && !zeroHandledRef.current) {
        zeroHandledRef.current = true;
        setCreditsAnchor(0);
        if (soundEnabledRef.current) playZeroCreditsTone();

        if (mode === "versus" && activeTeamIdx === 0) {
          setPair1SavedCredits(0);
          setPhase("handoff");
        } else if (mode === "versus" && activeTeamIdx === 1) {
          setPair2SavedCredits(0);
          setPenaltyText(pickRandomPenalty(penaltyLevel));
          setPhase("finished");
        } else {
          setPenaltyText(pickRandomPenalty(penaltyLevel));
          setPhase("finished");
        }
      }
    }, 50);

    return () => clearInterval(id);
  }, [
    activeDrain,
    activeTeamIdx,
    anchorTime,
    creditsAnchor,
    mode,
    penaltyLevel,
    phase,
    teamCount,
    teamMisses,
    teamNames,
    teamResults,
    teamScore,
    teamSyncs,
    teamsDurationSec,
  ]);

  // Progressive audio tick-tock
  const lastTickAtRef = useRef(0);
  useEffect(() => {
    if (phase !== "active") return;

    const id = setInterval(() => {
      if (!soundEnabledRef.current) return;
      const now = Date.now();
      const ratio =
        mode === "teams"
          ? Math.max(0, (teamsDurationSec * 1000 - (now - anchorTime)) / (teamsDurationSec * 1000))
          : initialCredits > 0
            ? Math.max(
                0,
                creditsAnchor - ((now - anchorTime) / 1000) * activeDrain
              ) / initialCredits
            : 0;

      const intervalMs = ratio > 0.5 ? 1000 : ratio > 0.2 ? 550 : 280;
      const urgency =
        ratio > 0.5 ? "calm" : ratio > 0.2 ? "medium" : "critical";

      if (now - lastTickAtRef.current >= intervalMs) {
        lastTickAtRef.current = now;
        playTickTone(urgency);
      }
    }, 80);

    return () => clearInterval(id);
  }, [
    activeDrain,
    anchorTime,
    creditsAnchor,
    initialCredits,
    mode,
    phase,
    teamsDurationSec,
  ]);

  const handleSelectMode = (nextMode: SincroniaGameMode) => {
    setMode(nextMode);
    const preset = MODE_CARDS.find((m) => m.id === nextMode);
    if (preset) setInitialCredits(preset.defaultCredits);
  };

  const startRoundCountdown = (nextRound: number, creditsToUse: number) => {
    setRound(nextRound);
    setMissesThisRound(0);
    setCreditsAnchor(creditsToUse);
    setTeamScore(0);
    setTeamSyncs(0);
    setTeamMisses(0);
    setMissesOnWord(0);
    setLastHitBanner(null);
    setBaseWordA("");
    setBaseWordB("");
    setCountdownStep(3);
    setPhase("countdown");
  };

  const handleStartMatch = () => {
    setRoundsWon(0);
    setActiveTeamIdx(0);
    setPair1SavedCredits(null);
    setPair2SavedCredits(null);
    setTeamResults([]);
    setPenaltyText(null);
    startRoundCountdown(1, initialCredits);
  };

  const handleMissRound = () => {
    if (phase !== "active") return;

    if (mode === "teams") {
      setTeamMisses((m) => m + 1);
      setMissesOnWord((w) => w + 1);
      if (teamsMissPenalty > 0) {
        setTeamScore((s) => Math.max(0, s - teamsMissPenalty));
      }
      setLastHitBanner(null);
      if (soundEnabled) playMissPenaltyTone();
      return;
    }

    const now = Date.now();
    const current = Math.max(
      0,
      Math.round(creditsAnchor - ((now - anchorTime) / 1000) * activeDrain)
    );
    const nextCredits = Math.max(0, current - missPenalty);

    setMissesThisRound((m) => m + 1);
    setCreditsAnchor(nextCredits);
    setAnchorTime(now);
    setNowMs(now);

    if (nextCredits <= 0) {
      if (soundEnabled) playZeroCreditsTone();
      if (mode === "versus" && activeTeamIdx === 0) {
        setPair1SavedCredits(0);
        setPhase("handoff");
      } else {
        setPair2SavedCredits(mode === "versus" ? 0 : null);
        setPenaltyText(pickRandomPenalty(penaltyLevel));
        setPhase("finished");
      }
    } else if (soundEnabled) {
      playMissPenaltyTone();
    }
  };

  const handleSyncHit = () => {
    if (phase !== "active") return;
    if (soundEnabled) playSyncSuccessTone();

    if (mode === "teams") {
      const bonus = missesOnWord === 0 ? 25 : 0;
      const gained = 100 + bonus;
      setTeamScore((s) => s + gained);
      setTeamSyncs((c) => c + 1);
      setMissesOnWord(0);
      setBaseWordA("");
      setBaseWordB("");
      setLastHitBanner(
        bonus > 0
          ? `¡Sincronía al 1er intento! +${gained} pts`
          : `¡Sincronía lograda! +${gained} pts`
      );
      return;
    }

    const now = Date.now();
    const saved = Math.max(
      0,
      Math.round(creditsAnchor - ((now - anchorTime) / 1000) * activeDrain)
    );
    setCreditsAnchor(saved);
    setNowMs(now);

    if (mode === "coop") {
      setRoundsWon((w) => w + 1);
      setPhase("round_won");
      return;
    }

    if (mode === "versus") {
      if (activeTeamIdx === 0) {
        setPair1SavedCredits(saved);
        setPhase("handoff");
      } else {
        setPair2SavedCredits(saved);
        const p1 = pair1SavedCredits ?? 0;
        if (saved <= p1) {
          setPenaltyText(pickRandomPenalty(penaltyLevel));
        }
        setPhase("finished");
      }
      return;
    }

    setRoundsWon(1);
    setPhase("finished");
  };

  const barColor =
    pct > 50 ? "bg-[#2563EB]" : pct > 20 ? "bg-amber-500" : "bg-[#DC2626]";

  const currentPairLabel =
    teamNames[activeTeamIdx]?.trim() || `Pareja ${activeTeamIdx + 1}`;
  const sortedTeamResults = [...teamResults].sort((a, b) => b.score - a.score);

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <TopNav
        title="Sincronía · Cara a Cara"
        showBackToLobby
        onResetGame={phase !== "setup" ? () => setPhase("setup") : undefined}
        resetLabel="Configurar"
      />

      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 py-6 sm:px-6">
        <PartyGameBanner gameId="sincronia">
        {/* Top Utility Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white px-4 py-3 shadow-sm">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#18181B] px-2.5 py-1 text-xs font-semibold text-white">
              <Zap className="h-3.5 w-3.5" />
              <span>
                {mode === "coop"
                  ? "Cooperativo"
                  : mode === "teams"
                    ? `Liga ${teamCount} Parejas`
                    : mode === "versus"
                      ? "Versus 2 vs 2"
                      : "Ronda Rápida"}
              </span>
            </span>
            {phase !== "setup" ? (
              <span className="text-xs font-medium text-[#71717A]">
                {mode === "versus" || mode === "teams"
                  ? currentPairLabel
                  : `Ronda ${round}`}
                {mode === "coop" ? ` · Superadas: ${roundsWon}` : ""}
              </span>
            ) : null}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSoundEnabled((s) => !s)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-1.5 text-xs font-medium text-[#09090B] hover:bg-zinc-100"
            >
              {soundEnabled ? (
                <>
                  <Volume2 className="h-3.5 w-3.5 text-[#2563EB]" />
                  <span>Sonido ON</span>
                </>
              ) : (
                <>
                  <VolumeX className="h-3.5 w-3.5 text-zinc-400" />
                  <span>Silencio</span>
                </>
              )}
            </button>
            <Link
              href="/games/sincronia"
              className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-[#71717A] hover:text-[#09090B]"
            >
              Modos
            </Link>
          </div>
        </div>

        {/* ==================== SETUP ==================== */}
        {phase === "setup" ? (
          <div className="mt-5 space-y-5">
            <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
              <h2 className="text-sm font-semibold text-[#09090B]">
                1. Elige la modalidad
              </h2>
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {MODE_CARDS.map((card) => {
                  const active = mode === card.id;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => handleSelectMode(card.id)}
                      className={`rounded-xl border p-4 text-left transition-colors ${
                        active
                          ? "border-[#2563EB] bg-blue-50/50"
                          : "border-zinc-200 bg-white hover:border-zinc-300"
                      }`}
                    >
                      <p className="text-xs font-bold text-[#09090B]">
                        {card.title}
                      </p>
                      <p className="mt-1 text-[11px] leading-relaxed text-[#71717A]">
                        {card.desc}
                      </p>
                    </button>
                  );
                })}
              </div>

              {mode === "teams" ? (
                <div className="mt-4 space-y-4 border-t border-zinc-100 pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-[#09090B]">
                      Cantidad de parejas (hasta 4)
                    </p>
                    <div className="flex gap-2">
                      {([2, 3, 4] as const).map((cnt) => (
                        <button
                          key={cnt}
                          type="button"
                          onClick={() => setTeamCount(cnt)}
                          className={`rounded-lg border px-3.5 py-1.5 text-xs font-semibold ${
                            teamCount === cnt
                              ? "border-[#18181B] bg-[#18181B] text-white"
                              : "border-zinc-200 bg-white text-[#71717A]"
                          }`}
                        >
                          {cnt} Parejas
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {Array.from({ length: teamCount }).map((_, idx) => (
                      <div key={idx}>
                        <label className="block text-[11px] font-medium text-[#71717A]">
                          Nombre Pareja {idx + 1}
                        </label>
                        <input
                          type="text"
                          maxLength={24}
                          value={teamNames[idx] ?? ""}
                          onChange={(e) =>
                            setTeamNames((prev) =>
                              prev.map((n, i) => (i === idx ? e.target.value : n))
                            )
                          }
                          className="mt-1 w-full rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#09090B] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              {mode === "versus" ? (
                <div className="mt-4 grid grid-cols-1 gap-3 border-t border-zinc-100 pt-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-[#09090B]">
                      Nombre Pareja 1
                    </label>
                    <input
                      type="text"
                      maxLength={24}
                      value={teamNames[0] ?? ""}
                      onChange={(e) =>
                        setTeamNames((prev) =>
                          prev.map((n, i) => (i === 0 ? e.target.value : n))
                        )
                      }
                      className="mt-1 w-full rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#09090B] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#09090B]">
                      Nombre Pareja 2
                    </label>
                    <input
                      type="text"
                      maxLength={24}
                      value={teamNames[1] ?? ""}
                      onChange={(e) =>
                        setTeamNames((prev) =>
                          prev.map((n, i) => (i === 1 ? e.target.value : n))
                        )
                      }
                      className="mt-1 w-full rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#09090B] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>
              ) : null}
            </div>

            <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
              <h2 className="text-sm font-semibold text-[#09090B]">
                {mode === "teams"
                  ? "2. Tiempo por Pareja, Puntos y Penitencia"
                  : "2. Créditos, Velocidad del Reloj y Penitencia"}
              </h2>

              {mode === "teams" ? (
                <div className="mt-4 space-y-4">
                  <div>
                    <div className="flex items-baseline justify-between">
                      <p className="text-xs font-semibold text-[#09090B]">
                        Tiempo límite por pareja
                      </p>
                      <span className="text-[11px] text-[#71717A]">
                        +100 pts por palabra (+25 bonus al 1er intento)
                      </span>
                    </div>
                    <div className="mt-2 grid grid-cols-3 gap-2">
                      {([60, 90, 120] as const).map((secs) => (
                        <button
                          key={secs}
                          type="button"
                          onClick={() => setTeamsDurationSec(secs)}
                          className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
                            teamsDurationSec === secs
                              ? "border-[#18181B] bg-[#18181B] text-white"
                              : "border-zinc-200 bg-white text-[#71717A]"
                          }`}
                        >
                          {secs} segundos
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="flex items-baseline justify-between">
                      <p className="text-xs font-semibold text-[#09090B]">
                        Castigo por intento fallido
                      </p>
                      <span className="text-[11px] text-[#71717A]">
                        Descuento al presionar &ldquo;No Coincidimos&rdquo;
                      </span>
                    </div>
                    <div className="mt-2 grid grid-cols-3 gap-2">
                      {([0, 25, 50] as const).map((pen) => (
                        <button
                          key={pen}
                          type="button"
                          onClick={() => setTeamsMissPenalty(pen)}
                          className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
                            teamsMissPenalty === pen
                              ? "border-[#18181B] bg-[#18181B] text-white"
                              : "border-zinc-200 bg-white text-[#71717A]"
                          }`}
                        >
                          {pen === 0 ? "Sin castigo" : `-${pen} pts`}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="mt-4 space-y-4">
                  <div>
                    <div className="flex items-baseline justify-between">
                      <p className="text-xs font-semibold text-[#09090B]">
                        Bolsa inicial de créditos
                      </p>
                      <span className="text-[11px] text-[#71717A]">
                        Puntos con los que arrancan
                      </span>
                    </div>
                    <div className="mt-2 grid grid-cols-3 gap-2">
                      {[1000, 1500, 2000].map((val) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => setInitialCredits(val)}
                          className={`rounded-lg border px-3 py-2 text-xs font-semibold whitespace-nowrap ${
                            initialCredits === val
                              ? "border-[#18181B] bg-[#18181B] text-white"
                              : "border-zinc-200 bg-white text-[#71717A] hover:text-[#09090B]"
                          }`}
                        >
                          {val.toLocaleString("es-CO")} cr
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="flex items-baseline justify-between">
                      <p className="text-xs font-semibold text-[#09090B]">
                        Velocidad del reloj
                      </p>
                      <span className="text-[11px] text-[#71717A]">
                        Créditos que caen cada segundo
                      </span>
                    </div>
                    <div className="mt-2 grid grid-cols-3 gap-2">
                      {(
                        [
                          { rate: 10, label: "Lento", sub: "-10 cr/s" },
                          { rate: 15, label: "Normal", sub: "-15 cr/s" },
                          { rate: 25, label: "Rápido", sub: "-25 cr/s" },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.rate}
                          type="button"
                          onClick={() => setDrainPerSec(opt.rate)}
                          className={`rounded-lg border px-3 py-2 text-center ${
                            drainPerSec === opt.rate
                              ? "border-[#18181B] bg-[#18181B] text-white"
                              : "border-zinc-200 bg-white text-[#71717A] hover:text-[#09090B]"
                          }`}
                        >
                          <span className="block text-xs font-semibold">
                            {opt.label}
                          </span>
                          <span
                            className={`block text-[10px] ${
                              drainPerSec === opt.rate
                                ? "text-zinc-300"
                                : "text-[#71717A]"
                            }`}
                          >
                            {opt.sub}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="flex items-baseline justify-between">
                      <p className="text-xs font-semibold text-[#09090B]">
                        Castigo al fallar intento
                      </p>
                      <span className="text-[11px] text-[#71717A]">
                        Descuento fijo al presionar &ldquo;No Coincidimos&rdquo;
                      </span>
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {([0, 50, 100, 150] as const).map((pen) => (
                        <button
                          key={pen}
                          type="button"
                          onClick={() => setMissPenalty(pen)}
                          className={`rounded-lg border px-3 py-2 text-xs font-semibold whitespace-nowrap ${
                            missPenalty === pen
                              ? "border-[#18181B] bg-[#18181B] text-white"
                              : "border-zinc-200 bg-white text-[#71717A] hover:text-[#09090B]"
                          }`}
                        >
                          {pen === 0 ? "Sin castigo" : `-${pen} cr`}
                        </button>
                      ))}
                    </div>
                  </div>

                  {mode === "coop" ? (
                    <button
                      type="button"
                      onClick={() => setAcceleratePerRound((a) => !a)}
                      className="flex w-full items-center justify-between rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3.5 py-2.5 text-left"
                    >
                      <div>
                        <p className="text-xs font-semibold text-[#09090B]">
                          Acelerar drenaje en rondas avanzadas
                        </p>
                        <p className="text-[11px] text-[#71717A]">
                          Suma +5 créditos/s en cada ronda superada
                        </p>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          acceleratePerRound
                            ? "bg-blue-50 text-[#2563EB]"
                            : "bg-zinc-200 text-zinc-600"
                        }`}
                      >
                        {acceleratePerRound ? "Activado" : "Fijo"}
                      </span>
                    </button>
                  ) : null}
                </div>
              )}

              <div className="mt-4 border-t border-zinc-100 pt-4">
                <p className="text-xs font-semibold text-[#09090B]">
                  {mode === "teams"
                    ? "Penitencia para el último lugar"
                    : "Penitencia si llegan a 0 créditos"}
                </p>
                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {PENALTY_LEVELS.map((lvl) => (
                    <button
                      key={lvl.id}
                      type="button"
                      onClick={() => setPenaltyLevel(lvl.id)}
                      className={`rounded-lg border p-3 text-left ${
                        penaltyLevel === lvl.id
                          ? "border-[#2563EB] bg-blue-50/50"
                          : "border-zinc-200 bg-white hover:bg-zinc-50"
                      }`}
                    >
                      <p className="text-xs font-bold text-[#09090B]">
                        {lvl.label}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#71717A]">
                        {lvl.desc}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleStartMatch}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#18181B] px-6 py-4 text-base font-bold text-white transition-colors hover:bg-zinc-800"
            >
              <Play className="h-5 w-5" />
              <span>Comenzar Cuenta Regresiva (3, 2, 1… ¡YA!)</span>
            </button>
          </div>
        ) : null}

        {/* ==================== COUNTDOWN ==================== */}
        {phase === "countdown" ? (
          <div className="mt-8 flex flex-1 flex-col items-center justify-center rounded-2xl border border-zinc-200 bg-white p-8 text-center shadow-sm">
            <span className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-[#2563EB]">
              {mode === "versus" || mode === "teams"
                ? `Turno de ${currentPairLabel}`
                : `Ronda ${round}`}
            </span>
            <p className="mt-6 font-mono text-7xl font-bold tracking-tight text-[#09090B]">
              {countdownStep}
            </p>
            <h2 className="mt-4 text-lg font-bold text-[#09090B]">
              Mírense a los ojos y preparen su primera palabra…
            </h2>
            <p className="mt-1 text-xs text-[#71717A]">
              {mode === "teams"
                ? `Tienen ${teamsDurationSec} segundos para sumar la mayor cantidad de puntos.`
                : `Al terminar la cuenta regresiva arranca el drenaje (${creditsAnchor} créditos).`}
            </p>
          </div>
        ) : null}

        {/* ==================== ACTIVE ==================== */}
        {phase === "active" ? (
          <div className="mt-5 space-y-5">
            {mode === "versus" && activeTeamIdx === 1 && pair1SavedCredits !== null ? (
              <div className="flex items-center justify-between rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-3 text-xs">
                <span className="font-medium text-[#09090B]">
                  Meta a superar ({teamNames[0] || "Pareja 1"}):
                </span>
                <span className="font-mono text-sm font-bold text-[#2563EB]">
                  {pair1SavedCredits} créditos salvados
                </span>
              </div>
            ) : null}

            {/* Live Meter Card (Time for teams, Credits for coop/versus/quick) */}
            <div
              className={`rounded-2xl border bg-white p-6 shadow-sm transition-colors ${
                pct <= 20 ? "border-red-300 bg-red-50/30" : "border-zinc-200"
              }`}
            >
              {mode === "teams" ? (
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wider text-[#71717A]">
                      Puntaje de {currentPairLabel}
                    </p>
                    <p className="mt-1 font-mono text-5xl font-bold tracking-tight text-[#2563EB] sm:text-6xl">
                      {teamScore} <span className="text-2xl">pts</span>
                    </p>
                    <p className="mt-1 text-xs text-[#71717A]">
                      Palabras adivinadas: <strong>{teamSyncs}</strong> ·
                      Fallos: {teamMisses}
                    </p>
                  </div>

                  <div className="text-right">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 font-mono text-2xl font-bold ${
                        pct <= 20
                          ? "bg-red-100 text-[#DC2626]"
                          : "bg-[#F8FAFC] text-[#09090B] ring-1 ring-zinc-200"
                      }`}
                    >
                      <Clock className="h-5 w-5" />
                      <span>{liveTimeLeftSec}s</span>
                    </span>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wider text-[#71717A]">
                      Bolsa restante · -{activeDrain} cr/s
                    </p>
                    <p
                      className={`mt-1 font-mono text-5xl font-bold tracking-tight sm:text-6xl ${
                        pct <= 20 ? "text-[#DC2626]" : "text-[#09090B]"
                      }`}
                    >
                      {liveCredits}
                    </p>
                  </div>

                  <div className="text-right">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${
                        pct > 50
                          ? "bg-blue-50 text-[#2563EB]"
                          : pct > 20
                            ? "bg-amber-50 text-amber-800"
                            : "bg-red-100 text-[#DC2626]"
                      }`}
                    >
                      {pct <= 20 ? (
                        <AlertTriangle className="h-3.5 w-3.5" />
                      ) : null}
                      <span>{pct}% disponible</span>
                    </span>
                    <p className="mt-2 text-xs text-[#71717A]">
                      Intentos fallidos: {missesThisRound}
                    </p>
                  </div>
                </div>
              )}

              <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-zinc-100">
                <div
                  className={`h-full rounded-full transition-all duration-75 ${barColor}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>

            {lastHitBanner && mode === "teams" ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-center text-xs font-bold text-emerald-800">
                {lastHitBanner} — ¡Digan una nueva pareja de palabras!
              </div>
            ) : null}

            {/* Giant Simultaneous Action Buttons */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
              <button
                type="button"
                onClick={handleSyncHit}
                className="flex flex-col items-center justify-center gap-1.5 rounded-2xl bg-[#18181B] px-6 py-7 text-white shadow-sm transition-colors hover:bg-zinc-800 active:scale-[0.99] sm:col-span-7"
              >
                <span className="inline-flex items-center gap-2 text-xl font-bold tracking-tight sm:text-2xl">
                  <Check className="h-6 w-6 text-emerald-400" />
                  <span>¡COINCIDIMOS!</span>
                </span>
                <span className="text-xs text-zinc-300">
                  {mode === "teams"
                    ? `Sumar +${missesOnWord === 0 ? 125 : 100} puntos y seguir`
                    : `Detener reloj y guardar ${liveCredits} créditos`}
                </span>
              </button>

              <button
                type="button"
                onClick={handleMissRound}
                className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-zinc-200 bg-white px-5 py-7 text-[#09090B] shadow-sm transition-colors hover:border-red-300 hover:bg-red-50/60 active:scale-[0.99] sm:col-span-5"
              >
                <span className="inline-flex items-center gap-2 text-base font-bold sm:text-lg">
                  <X className="h-5 w-5 text-[#DC2626]" />
                  <span>No Coincidimos</span>
                </span>
                <span className="text-xs font-medium text-[#71717A]">
                  {mode === "teams"
                    ? teamsMissPenalty > 0
                      ? `Castigo -${teamsMissPenalty} pts`
                      : "Registrar fallo (pierde bonus)"
                    : missPenalty > 0
                      ? `Castigo inmediato -${missPenalty} créditos`
                      : "Registrar nuevo intento sin bloqueo"}
                </span>
              </button>
            </div>

            {/* Optional quick scratchpad */}
            <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
              <p className="text-xs font-medium text-[#71717A]">
                Anotador opcional de las 2 últimas palabras dichas
              </p>
              <div className="mt-2 grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={baseWordA}
                  onChange={(e) => setBaseWordA(e.target.value)}
                  placeholder="Palabra A (ej: Playa)"
                  className="rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#09090B] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                />
                <input
                  type="text"
                  value={baseWordB}
                  onChange={(e) => setBaseWordB(e.target.value)}
                  placeholder="Palabra B (ej: Computador)"
                  className="rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#09090B] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          </div>
        ) : null}

        {/* ==================== COOP ROUND WON ==================== */}
        {phase === "round_won" ? (
          <div className="mt-6 rounded-2xl border border-emerald-200 bg-white p-8 text-center shadow-sm">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              <Flame className="h-6 w-6" />
            </div>
            <h2 className="mt-4 text-2xl font-bold text-[#09090B]">
              ¡Sincronía en la Ronda {round}!
            </h2>
            <p className="mt-1 text-sm text-[#71717A]">
              Conservan{" "}
              <strong className="font-mono text-[#09090B]">
                {creditsAnchor} créditos
              </strong>{" "}
              para la siguiente ronda.
              {acceleratePerRound
                ? ` Siguiente velocidad: -${drainPerSec + round * 5} cr/s.`
                : ""}
            </p>

            <button
              type="button"
              onClick={() => startRoundCountdown(round + 1, creditsAnchor)}
              className="mt-6 inline-flex items-center justify-center gap-2 rounded-xl bg-[#18181B] px-6 py-3.5 text-sm font-semibold text-white hover:bg-zinc-800"
            >
              <span>Siguiente Ronda (#{round + 1})</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        ) : null}

        {/* ==================== HANDOFF (VERSUS 2v2 / TEAMS UP TO 4) ==================== */}
        {phase === "handoff" ? (
          <div className="mt-6 space-y-5">
            <div className="rounded-2xl border border-zinc-200 bg-white p-8 text-center shadow-sm">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-[#2563EB]">
                <Users className="h-6 w-6" />
              </div>
              <h2 className="mt-4 text-2xl font-bold text-[#09090B]">
                Turno de {currentPairLabel} completado
              </h2>

              {mode === "teams" ? (
                <p className="mt-2 text-sm text-[#71717A]">
                  Sumaron{" "}
                  <strong className="font-mono text-[#2563EB]">
                    {teamScore} puntos
                  </strong>{" "}
                  ({teamSyncs} palabras adivinadas).
                </p>
              ) : (
                <p className="mt-2 text-sm text-[#71717A]">
                  {teamNames[0] || "Pareja 1"} dejó una marca de{" "}
                  <strong className="font-mono text-[#2563EB]">
                    {pair1SavedCredits ?? 0} créditos salvados
                  </strong>
                  .
                </p>
              )}

              <button
                type="button"
                onClick={() => {
                  const nextIdx = activeTeamIdx + 1;
                  setActiveTeamIdx(nextIdx);
                  startRoundCountdown(1, initialCredits);
                }}
                className="mt-6 inline-flex items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-6 py-3.5 text-sm font-semibold text-white hover:bg-blue-700"
              >
                <Play className="h-4 w-4" />
                <span>
                  Iniciar Turno de{" "}
                  {teamNames[activeTeamIdx + 1]?.trim() ||
                    `Pareja ${activeTeamIdx + 2}`}
                </span>
              </button>
            </div>

            {mode === "teams" && teamResults.length > 0 ? (
              <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#71717A]">
                  Tabla parcial
                </h3>
                <div className="mt-3 space-y-2">
                  {sortedTeamResults.map((entry, idx) => (
                    <div
                      key={entry.index}
                      className="flex items-center justify-between rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3.5 py-2.5"
                    >
                      <span className="text-xs font-semibold text-[#09090B]">
                        #{idx + 1} · {entry.name} ({entry.syncs} aciertos)
                      </span>
                      <span className="font-mono text-xs font-bold text-[#2563EB]">
                        {entry.score} pts
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        ) : null}

        {/* ==================== FINISHED / PODIUM ==================== */}
        {phase === "finished" ? (
          <div className="mt-6 space-y-5">
            {mode === "teams" ? (
              <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB]">
                    <Trophy className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-[#09090B]">
                      ¡Ganador: {sortedTeamResults[0]?.name}!
                    </h2>
                    <p className="text-xs text-[#71717A]">
                      Podio final · {teamCount} parejas ({teamsDurationSec}s por
                      turno)
                    </p>
                  </div>
                </div>

                <div className="mt-4 space-y-2.5">
                  {sortedTeamResults.map((entry, idx) => (
                    <div
                      key={entry.index}
                      className={`flex items-center justify-between rounded-xl border px-4 py-3 ${
                        idx === 0
                          ? "border-blue-200 bg-blue-50/50"
                          : "border-zinc-200 bg-[#F8FAFC]"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${
                            idx === 0
                              ? "bg-[#2563EB] text-white"
                              : "bg-white text-[#09090B] ring-1 ring-zinc-200"
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <div>
                          <p className="text-sm font-bold text-[#09090B]">
                            {entry.name}
                          </p>
                          <p className="text-xs text-[#71717A]">
                            {entry.syncs} palabras adivinadas · {entry.misses}{" "}
                            fallos
                          </p>
                        </div>
                      </div>
                      <span className="font-mono text-base font-bold text-[#2563EB]">
                        {entry.score} pts
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : mode === "versus" ? (
              <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB]">
                    <Trophy className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-[#09090B]">
                      {(pair2SavedCredits ?? 0) > (pair1SavedCredits ?? 0)
                        ? `¡Gana ${teamNames[1] || "Pareja 2"}!`
                        : (pair1SavedCredits ?? 0) > (pair2SavedCredits ?? 0)
                          ? `¡Gana ${teamNames[0] || "Pareja 1"}!`
                          : "¡Empate exacto!"}
                    </h2>
                    <p className="text-xs text-[#71717A]">
                      Resultado del duelo 2 vs 2
                    </p>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-zinc-200 bg-[#F8FAFC] p-4">
                    <p className="text-xs font-semibold text-[#71717A]">
                      {teamNames[0] || "Pareja 1"}
                    </p>
                    <p className="mt-1 font-mono text-2xl font-bold text-[#09090B]">
                      {pair1SavedCredits ?? 0} cr
                    </p>
                  </div>
                  <div className="rounded-xl border border-zinc-200 bg-[#F8FAFC] p-4">
                    <p className="text-xs font-semibold text-[#71717A]">
                      {teamNames[1] || "Pareja 2"}
                    </p>
                    <p className="mt-1 font-mono text-2xl font-bold text-[#09090B]">
                      {pair2SavedCredits ?? 0} cr
                    </p>
                  </div>
                </div>
              </div>
            ) : creditsAnchor > 0 ? (
              <div className="rounded-2xl border border-emerald-200 bg-white p-8 text-center shadow-sm">
                <Trophy className="mx-auto h-10 w-10 text-emerald-600" />
                <h2 className="mt-3 text-2xl font-bold text-[#09090B]">
                  ¡Sincronía Lograda!
                </h2>
                <p className="mt-1 text-sm text-[#71717A]">
                  Puntaje final:{" "}
                  <strong className="font-mono text-[#2563EB]">
                    {creditsAnchor} créditos
                  </strong>
                </p>
              </div>
            ) : (
              <div className="rounded-2xl border border-red-200 bg-white p-8 text-center shadow-sm">
                <Skull className="mx-auto h-10 w-10 text-[#DC2626]" />
                <h2 className="mt-3 text-2xl font-bold text-[#09090B]">
                  ¡Créditos Agotados (0)!
                </h2>
                <p className="mt-1 text-sm text-[#71717A]">
                  {mode === "coop"
                    ? `Superaron ${roundsWon} ronda(s) consecutiva(s) antes de quedarse sin bolsa.`
                    : "El reloj llegó a 0 antes de conectar."}
                </p>
              </div>
            )}

            {penaltyText ? (
              <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-6 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-amber-800 ring-1 ring-amber-200">
                    {mode === "teams"
                      ? `Penitencia para ${sortedTeamResults[sortedTeamResults.length - 1]?.name ?? "último lugar"} · ${penaltyLevel}`
                      : `Penitencia · Nivel ${penaltyLevel}`}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setPenaltyText((prev) =>
                        pickRandomPenalty(penaltyLevel, prev)
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-white px-2.5 py-1 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                  >
                    <RefreshCw className="h-3 w-3" />
                    <span>Otra penitencia</span>
                  </button>
                </div>
                <p className="mt-3 text-base font-bold text-[#09090B]">
                  {penaltyText}
                </p>
              </div>
            ) : null}

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleStartMatch}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#18181B] px-5 py-3.5 text-sm font-semibold text-white hover:bg-zinc-800"
              >
                <Play className="h-4 w-4" />
                <span>Jugar Otra Vez</span>
              </button>
              <button
                type="button"
                onClick={() => setPhase("setup")}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-white px-5 py-3.5 text-sm font-semibold text-[#09090B] hover:bg-zinc-50"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Cambiar Reglas</span>
              </button>
            </div>
          </div>
        ) : null}
        </PartyGameBanner>
      </main>
    </div>
  );
}
