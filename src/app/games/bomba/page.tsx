"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Flame,
  Heart,
  Loader2,
  Monitor,
  Play,
  Plus,
  RotateCcw,
  Send,
  Shuffle,
  Trash2,
  Trophy,
  User,
  Users,
} from "lucide-react";
import { TopNav } from "@/components/layout/TopNav";
import { PartyGameBanner } from "@/components/party/PartyGameBanner";
import { RandomNickButton } from "@/components/ui/RandomNickButton";
import { pickRandomNick } from "@/data/randomNicks";
import {
  BOMBA_CATEGORY_PACKS,
  collectBombaPrompts,
} from "@/lib/bombaDatasets";
import { BombaPace } from "@/lib/bombaTypes";
import { playGlobalSound, triggerHaptic } from "@/lib/globalAudio";
import { setClientStorageItem } from "@/lib/useImpostorSync";
import {
  AutoPartySessionPayload,
  saveAutoPartySession,
} from "@/lib/partyClientHelper";

interface LocalPlayer {
  id: string;
  name: string;
  lives: number;
  passes: number;
}

function randomIntCrypto(min: number, maxExclusive: number): number {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return min + (arr[0] % (maxExclusive - min));
}

function getFuseDurationMs(pace: BombaPace): number {
  if (pace === "fast") return randomIntCrypto(12000, 23000);
  if (pace === "long") return randomIntCrypto(26000, 46000);
  return randomIntCrypto(18000, 36000);
}

function shufflePrompts(list: string[]): string[] {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = randomIntCrypto(0, i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export default function BombaHubPage() {
  const router = useRouter();

  // Pass & Play 1-Screen config (clean on mount & unmount)
  const [localMode, setLocalMode] = useState<"solo" | "group">("group");
  const [playerInputs, setPlayerInputs] = useState<string[]>(["", ""]);
  const [livesPerPlayer, setLivesPerPlayer] = useState<1 | 3>(3);
  const [pace, setPace] = useState<BombaPace>("normal");
  const [selectedPackIds, setSelectedPackIds] = useState<string[]>([]);

  // Solo Contrarreloj state
  const [soloWords, setSoloWords] = useState<string[]>([]);
  const [soloDraft, setSoloDraft] = useState("");
  const [soloWordError, setSoloWordError] = useState<string | null>(null);
  const [soloBestScore, setSoloBestScore] = useState(0);

  // Local Pass & Play session state
  const [localPhase, setLocalPhase] = useState<
    "setup" | "active" | "exploded" | "finished"
  >("setup");
  const [localPlayers, setLocalPlayers] = useState<LocalPlayer[]>([]);
  const [holderIdx, setHolderIdx] = useState(0);
  const [roundNumber, setRoundNumber] = useState(1);
  const [promptDeck, setPromptDeck] = useState<string[]>([]);
  const [promptIdx, setPromptIdx] = useState(0);
  const [lastVictimName, setLastVictimName] = useState<string | null>(null);
  const [fuseStage, setFuseStage] = useState<0 | 1 | 2 | 3>(0);

  const fuseStartRef = useRef<number>(0);
  const fuseEndRef = useRef<number>(0);
  const lastTickRef = useRef<number>(0);
  const holderIdxRef = useRef<number>(0);
  const playersRef = useRef<LocalPlayer[]>([]);

  // Online Room form
  const [creatorName, setCreatorName] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    holderIdxRef.current = holderIdx;
  }, [holderIdx]);

  useEffect(() => {
    playersRef.current = localPlayers;
  }, [localPlayers]);

  useEffect(() => {
    return () => {
      setPlayerInputs(["", ""]);
      setSelectedPackIds([]);
      setCreatorName("");
      setJoinCode("");
      setError(null);
    };
  }, []);

  const availablePrompts = useMemo(
    () => collectBombaPrompts(selectedPackIds),
    [selectedPackIds]
  );

  // Fuse tick + explosion watcher during active Pass & Play round
  useEffect(() => {
    if (localPhase !== "active") return;

    const timer = setInterval(() => {
      const now = Date.now();
      const end = fuseEndRef.current;
      const start = fuseStartRef.current;
      const total = Math.max(1, end - start);
      const elapsed = Math.max(0, now - start);
      const progress = Math.min(1, elapsed / total);

      const stage: 0 | 1 | 2 | 3 =
        progress >= 0.78 ? 3 : progress >= 0.5 ? 2 : progress >= 0.25 ? 1 : 0;
      setFuseStage(stage);

      if (now >= end) {
        playGlobalSound("boom");
        triggerHaptic([120, 60, 220]);

        const currentList = playersRef.current;
        const idx = holderIdxRef.current;
        const victim = currentList[idx];
        const updated = currentList.map((p, i) =>
          i === idx ? { ...p, lives: Math.max(0, p.lives - 1) } : p
        );
        playersRef.current = updated;
        setLocalPlayers(updated);
        setLastVictimName(victim?.name ?? "Jugador");

        const aliveCount = updated.filter((p) => p.lives > 0).length;
        setLocalPhase(aliveCount <= 1 ? "finished" : "exploded");
        return;
      }

      const tickGapMs =
        stage === 3 ? 280 : stage === 2 ? 480 : stage === 1 ? 750 : 1000;
      if (now - lastTickRef.current >= tickGapMs) {
        lastTickRef.current = now;
        playGlobalSound(stage >= 2 ? "urgent_tick" : "tick");
        if (stage >= 2) {
          triggerHaptic(20);
        }
      }
    }, 100);

    return () => clearInterval(timer);
  }, [localPhase]);

  const togglePack = (id: string) => {
    playGlobalSound("tap");
    setSelectedPackIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const pickRandomPack = () => {
    playGlobalSound("tap");
    const chosen =
      BOMBA_CATEGORY_PACKS[
        randomIntCrypto(0, BOMBA_CATEGORY_PACKS.length)
      ];
    if (chosen) {
      setSelectedPackIds([chosen.id]);
    }
  };

  const launchFuseRound = useCallback(
    (playersList: LocalPlayer[], deck: string[], nextCursor: number) => {
      const aliveIndices = playersList
        .map((p, i) => (p.lives > 0 ? i : -1))
        .filter((i) => i >= 0);
      if (aliveIndices.length === 0) return;

      const randomStarter =
        aliveIndices[randomIntCrypto(0, aliveIndices.length)];
      const now = Date.now();
      fuseStartRef.current = now;
      fuseEndRef.current = now + getFuseDurationMs(pace);
      lastTickRef.current = 0;

      setHolderIdx(randomStarter);
      holderIdxRef.current = randomStarter;
      setPromptIdx(nextCursor % Math.max(1, deck.length));
      setFuseStage(0);
      setLastVictimName(null);
      setLocalPhase("active");
    },
    [pace]
  );

  const handleStartLocal = () => {
    setError(null);
    if (selectedPackIds.length === 0 || availablePrompts.length === 0) {
      setError("Elige al menos una categoría o pulsa Aleatorio.");
      return;
    }

    if (localMode === "solo") {
      const soloPlayer: LocalPlayer[] = [
        { id: "solo", name: "Solo", lives: 1, passes: 0 },
      ];
      const deck = shufflePrompts(availablePrompts);
      playGlobalSound("tap");
      playersRef.current = soloPlayer;
      setLocalPlayers(soloPlayer);
      setPromptDeck(deck);
      setRoundNumber(1);
      setSoloWords([]);
      setSoloDraft("");
      setSoloWordError(null);
      launchFuseRound(soloPlayer, deck, 0);
      return;
    }

    const cleanedNames = playerInputs.map(
      (n, idx) => n.trim().slice(0, 20) || `Jugador ${idx + 1}`
    );
    if (cleanedNames.length < 2) {
      setError("Se necesitan al menos 2 jugadores.");
      return;
    }

    const initialized: LocalPlayer[] = cleanedNames.map((name, idx) => ({
      id: `p-${idx}`,
      name,
      lives: livesPerPlayer,
      passes: 0,
    }));
    const deck = shufflePrompts(availablePrompts);

    playGlobalSound("tap");
    playersRef.current = initialized;
    setLocalPlayers(initialized);
    setPromptDeck(deck);
    setRoundNumber(1);
    launchFuseRound(initialized, deck, 0);
  };

  const handleSoloWordSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (localPhase !== "active") return;
    const clean = soloDraft.trim();
    if (!clean) return;
    const normalized = clean
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
    const duplicate = soloWords.some(
      (w) =>
        w
          .toLowerCase()
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "") === normalized
    );
    if (duplicate) {
      setSoloWordError("Ya usaste esa palabra en esta ronda.");
      playGlobalSound("error");
      return;
    }
    setSoloWordError(null);
    const nextWords = [clean, ...soloWords];
    setSoloWords(nextWords);
    setSoloBestScore((best) => Math.max(best, nextWords.length));
    setSoloDraft("");
    playGlobalSound("tap");
    triggerHaptic(15);
  };

  const handlePassLocalBomb = () => {
    if (localPhase !== "active") return;
    playGlobalSound("tap");
    triggerHaptic(15);

    const updated = localPlayers.map((p, idx) =>
      idx === holderIdx ? { ...p, passes: p.passes + 1 } : p
    );
    playersRef.current = updated;
    setLocalPlayers(updated);

    const len = updated.length;
    for (let step = 1; step <= len; step++) {
      const candidate = (holderIdx + step) % len;
      if (updated[candidate] && updated[candidate].lives > 0) {
        holderIdxRef.current = candidate;
        setHolderIdx(candidate);
        break;
      }
    }
  };

  const handleNextLocalRound = () => {
    playGlobalSound("tap");
    setRoundNumber((r) => r + 1);
    launchFuseRound(localPlayers, promptDeck, promptIdx + 1);
  };

  const handleResetLocal = () => {
    setLocalPhase("setup");
    setLocalPlayers([]);
    setLastVictimName(null);
  };

  const handleCreateRoom = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmed = creatorName.trim() || pickRandomNick();
    setIsCreating(true);
    try {
      const res = await fetch("/api/bomba/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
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
      playGlobalSound("tap");
      saveAutoPartySession(data.partySession);
      setClientStorageItem(`jogo-bomba-player-${data.code}`, data.playerToken);
      router.push(`/games/bomba/${data.code}`);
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
      setError("El código de sala debe tener 4 caracteres.");
      return;
    }
    playGlobalSound("tap");
    router.push(`/games/bomba/${clean}`);
  };

  if (localPhase !== "setup") {
    const isSoloSession = localMode === "solo";
    const holder = localPlayers[holderIdx] ?? localPlayers[0];
    const currentPrompt = promptDeck[promptIdx] ?? "Palabra libre";
    const winner =
      localPlayers.find((p) => p.lives > 0) ?? localPlayers[0] ?? null;

    return (
      <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
        <TopNav
          title={
            isSoloSession
              ? "Bomba de Palabras · Modo Solo"
              : "Bomba de Palabras · 1 Pantalla"
          }
          showBackToLobby
          onResetGame={handleResetLocal}
          resetLabel="Configurar"
        />

        <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-4 py-8 sm:px-6">
          <PartyGameBanner gameId="bomba">
          {/* Player Hearts (Group mode only) */}
          {!isSoloSession && (
            <div className="mb-5 flex flex-wrap justify-center gap-2">
              {localPlayers.map((p, idx) => {
                const isCurrent = localPhase === "active" && idx === holderIdx;
                const isOut = p.lives <= 0;
                return (
                  <div
                    key={p.id}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                      isOut
                        ? "border-zinc-200 bg-zinc-100 text-zinc-400 line-through"
                        : isCurrent
                          ? "border-[#18181B] bg-[#18181B] text-white"
                          : "border-zinc-200 bg-white text-[#09090B]"
                    }`}
                  >
                    <span>{p.name}</span>
                    <span className="inline-flex items-center gap-0.5">
                      {Array.from({ length: livesPerPlayer }).map((_, h) => (
                        <Heart
                          key={h}
                          className={`h-3 w-3 ${
                            h < p.lives
                              ? isCurrent
                                ? "fill-red-400 text-red-400"
                                : "fill-red-500 text-red-500"
                              : "text-zinc-300"
                          }`}
                        />
                      ))}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {localPhase === "active" ? (
            <div className="rounded-2xl border border-zinc-200 bg-white p-6 text-center shadow-sm sm:p-8">
              <div className="flex items-center justify-between text-xs font-medium text-[#71717A]">
                <span>
                  {isSoloSession
                    ? `Palabras: ${soloWords.length} · Récord: ${soloBestScore}`
                    : `Ronda ${roundNumber}`}
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-semibold ${
                    fuseStage >= 2
                      ? "bg-red-50 text-[#DC2626]"
                      : "bg-[#F8FAFC] text-[#71717A]"
                  }`}
                >
                  <Flame className="h-3.5 w-3.5" />
                  {fuseStage === 0
                    ? "Mecha larga"
                    : fuseStage === 1
                      ? "Avanzando"
                      : fuseStage === 2
                        ? "¡Rápido!"
                        : "¡A punto de explotar!"}
                </span>
              </div>

              <div className="mt-5 rounded-xl border border-zinc-200 bg-[#F8FAFC] px-4 py-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#71717A]">
                  Categoría
                </p>
                <p className="mt-1 text-2xl font-bold tracking-tight text-[#09090B]">
                  {currentPrompt}
                </p>
              </div>

              {isSoloSession ? (
                <div className="mt-6 text-left">
                  <form onSubmit={handleSoloWordSubmit} className="flex gap-2">
                    <input
                      type="text"
                      autoFocus
                      value={soloDraft}
                      onChange={(e) => {
                        setSoloDraft(e.target.value);
                        if (soloWordError) setSoloWordError(null);
                      }}
                      placeholder="Escribe una palabra y pulsa Enter..."
                      className="flex-1 rounded-xl border border-zinc-200 bg-[#F8FAFC] px-4 py-3 text-sm font-medium text-[#09090B] outline-none focus:border-[#2563EB] focus:bg-white"
                    />
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#18181B] px-5 py-3 text-sm font-semibold text-white hover:bg-zinc-800"
                    >
                      <Send className="h-4 w-4" />
                      <span>Sumar</span>
                    </button>
                  </form>

                  {soloWordError && (
                    <p className="mt-2 text-xs font-medium text-red-600">
                      {soloWordError}
                    </p>
                  )}

                  {soloWords.length > 0 && (
                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {soloWords.map((w, i) => (
                        <span
                          key={`${w}-${i}`}
                          className="rounded-md border border-zinc-200 bg-[#F8FAFC] px-2.5 py-1 text-xs font-medium text-[#09090B]"
                        >
                          {w}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <>
                  <div className="mt-6">
                    <p className="text-xs font-medium text-[#71717A]">
                      Tiene el celular / bomba:
                    </p>
                    <p className="mt-1 text-3xl font-bold text-[#2563EB]">
                      {holder?.name}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handlePassLocalBomb}
                    className="mt-7 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#18181B] px-6 py-4 text-base font-bold text-white transition-colors hover:bg-zinc-800 active:scale-[0.99]"
                  >
                    <span>¡Dije una! Pasar la Bomba</span>
                    <ArrowRight className="h-5 w-5" />
                  </button>
                </>
              )}
            </div>
          ) : localPhase === "exploded" && !isSoloSession ? (
            <div className="rounded-2xl border border-red-200 bg-white p-6 text-center shadow-sm sm:p-8">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-[#DC2626]">
                <Flame className="h-6 w-6" />
              </div>
              <h2 className="mt-3 text-2xl font-bold text-[#09090B]">
                ¡BOOM! Le explotó a {lastVictimName}
              </h2>
              <p className="mt-1 text-sm text-[#71717A]">
                Pierde 1 corazón. Prepárense para la siguiente categoría.
              </p>

              <button
                type="button"
                onClick={handleNextLocalRound}
                className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[#18181B] px-6 py-3 text-sm font-semibold text-white hover:bg-zinc-800"
              >
                <Play className="h-4 w-4" />
                <span>Siguiente Ronda</span>
              </button>
            </div>
          ) : (
            <div className="rounded-2xl border border-zinc-200 bg-white p-6 text-center shadow-sm sm:p-8">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-amber-700">
                <Trophy className="h-6 w-6" />
              </div>
              <h2 className="mt-3 text-2xl font-bold text-[#09090B]">
                {isSoloSession
                  ? `¡BOOM! Lograste ${soloWords.length} ${soloWords.length === 1 ? "palabra" : "palabras"}`
                  : `¡Sobrevivió ${winner?.name}!`}
              </h2>
              <p className="mt-1 text-sm text-[#71717A]">
                {isSoloSession
                  ? `Categoría: ${currentPrompt} · Mejor récord de sesión: ${soloBestScore}`
                  : `Ganó tras ${roundNumber} ${roundNumber === 1 ? "ronda" : "rondas"}.`}
              </p>

              {isSoloSession && soloWords.length > 0 && (
                <div className="mt-4 flex flex-wrap justify-center gap-1.5">
                  {soloWords.map((w, i) => (
                    <span
                      key={`${w}-${i}`}
                      className="rounded-md border border-zinc-200 bg-[#F8FAFC] px-2.5 py-1 text-xs font-medium text-[#09090B]"
                    >
                      {w}
                    </span>
                  ))}
                </div>
              )}

              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={handleStartLocal}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#18181B] px-5 py-2.5 text-xs font-semibold text-white hover:bg-zinc-800"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>{isSoloSession ? "Otra Categoría" : "Jugar de Nuevo"}</span>
                </button>
                <button
                  type="button"
                  onClick={handleResetLocal}
                  className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-5 py-2.5 text-xs font-semibold text-[#09090B] hover:bg-zinc-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Cambiar Configuración</span>
                </button>
              </div>
            </div>
          )}
          </PartyGameBanner>
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <TopNav title="Bomba de Palabras" showBackToLobby />

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 py-10 sm:px-6">
        <PartyGameBanner gameId="bomba">

        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-[#71717A] shadow-sm">
            <Flame className="h-3.5 w-3.5 text-[#2563EB]" />
            <span>1 a 10 Jugadores · Solo, Pass &amp; Play y Salas Online</span>
          </div>

          <h1 className="mt-4 text-3xl font-bold tracking-tight text-[#09090B]">
            Bomba de Palabras (Hot Potato)
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#71717A]">
            Di una palabra válida para la categoría en pantalla y pasa la bomba
            antes de que la mecha oculta estalle. Si te explota en la mano,
            pierdes un corazón.
          </p>
        </div>

        {/* Pass & Play 1-Screen Setup */}
        <section className="mt-7 rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 bg-[#F8FAFC] text-[#2563EB]">
                <Monitor className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#09090B]">
                  Juego Local · 1 Pantalla
                </h2>
                <p className="text-xs text-[#71717A]">
                  {localMode === "solo"
                    ? "Escribe la mayor cantidad de palabras sin repetir antes de que explote."
                    : "Se pasan el mismo celular en círculo mientras suena el tic-tac."}
                </p>
              </div>
            </div>

            <div className="inline-flex rounded-lg border border-zinc-200 bg-[#F8FAFC] p-0.5">
              <button
                type="button"
                onClick={() => {
                  playGlobalSound("tap");
                  setLocalMode("solo");
                }}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                  localMode === "solo"
                    ? "bg-[#18181B] text-white"
                    : "text-[#71717A] hover:text-[#09090B]"
                }`}
              >
                <User className="h-3 w-3" />
                <span>1 Jugador</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  playGlobalSound("tap");
                  setLocalMode("group");
                }}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                  localMode === "group"
                    ? "bg-[#18181B] text-white"
                    : "text-[#71717A] hover:text-[#09090B]"
                }`}
              >
                <Users className="h-3 w-3" />
                <span>Grupo (2–10)</span>
              </button>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* Players & Rules */}
            <div className="space-y-4">
              {localMode === "solo" ? (
                <div className="rounded-xl border border-zinc-200 bg-[#F8FAFC] p-4">
                  <p className="text-xs font-semibold text-[#09090B]">
                    Modo Contrarreloj (Solo)
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[#71717A]">
                    Te saldrá una categoría al azar y una mecha oculta. Escribe
                    todas las respuestas válidas que puedas sin repetir antes de
                    que estalle.
                  </p>
                  {soloBestScore > 0 && (
                    <p className="mt-2 inline-flex items-center gap-1 rounded bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-[#2563EB]">
                      <Trophy className="h-3 w-3" />
                      <span>Tu mejor récord de sesión: {soloBestScore}</span>
                    </p>
                  )}
                </div>
              ) : (
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#09090B]">
                      Jugadores ({playerInputs.length}/10)
                    </span>
                    {playerInputs.length < 10 ? (
                      <button
                        type="button"
                        onClick={() => setPlayerInputs((p) => [...p, ""])}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:underline"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Agregar</span>
                      </button>
                    ) : null}
                  </div>

                  <div className="mt-2 grid grid-cols-2 gap-2">
                    {playerInputs.map((name, idx) => (
                      <div key={idx} className="flex items-center gap-1">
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
                          className="w-full rounded-lg border border-zinc-200 bg-[#F8FAFC] px-2.5 py-2 text-xs text-[#09090B] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                        />
                        {playerInputs.length > 2 ? (
                          <button
                            type="button"
                            onClick={() =>
                              setPlayerInputs((prev) =>
                                prev.filter((_, i) => i !== idx)
                              )
                            }
                            className="p-1 text-zinc-400 hover:text-red-600"
                            title="Quitar"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        ) : null}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div
                className={`grid gap-3 ${
                  localMode === "solo" ? "grid-cols-1" : "grid-cols-2"
                }`}
              >
                {localMode === "group" && (
                  <div>
                    <p className="text-xs font-semibold text-[#09090B]">Vidas</p>
                    <div className="mt-1.5 grid grid-cols-2 gap-2">
                      {([1, 3] as const).map((v) => (
                        <button
                          key={v}
                          type="button"
                          onClick={() => setLivesPerPlayer(v)}
                          className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
                            livesPerPlayer === v
                              ? "border-[#18181B] bg-[#18181B] text-white"
                              : "border-zinc-200 bg-white text-[#71717A]"
                          }`}
                        >
                          {v} {v === 1 ? "vida" : "vidas"}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <p className="text-xs font-semibold text-[#09090B]">
                    Duración mecha
                  </p>
                  <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: "fast", label: "Rápida" },
                        { id: "normal", label: "Media" },
                        { id: "long", label: "Larga" },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setPace(opt.id)}
                        className={`rounded-lg border px-2 py-2 text-xs font-semibold ${
                          pace === opt.id
                            ? "border-[#18181B] bg-[#18181B] text-white"
                            : "border-zinc-200 bg-white text-[#71717A]"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Category Packs (no preselected + Aleatorio) */}
            <div>
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-[#09090B]">
                  Categorías de preguntas ({availablePrompts.length} prompts)
                </p>
                <button
                  type="button"
                  onClick={pickRandomPack}
                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-[#F8FAFC] px-2.5 py-1 text-xs font-semibold text-[#2563EB] hover:bg-blue-50"
                >
                  <Shuffle className="h-3 w-3" />
                  <span>Aleatorio</span>
                </button>
              </div>

              <div className="mt-2 space-y-2">
                {BOMBA_CATEGORY_PACKS.map((pack) => {
                  const selected = selectedPackIds.includes(pack.id);
                  return (
                    <button
                      key={pack.id}
                      type="button"
                      onClick={() => togglePack(pack.id)}
                      className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                        selected
                          ? "border-[#2563EB] bg-blue-50/70 text-[#09090B]"
                          : "border-zinc-200 bg-white text-[#71717A] hover:text-[#09090B]"
                      }`}
                    >
                      <div>
                        <p className="font-semibold text-[#09090B]">
                          {pack.label}
                        </p>
                        <p className="text-[11px] text-[#71717A]">
                          {pack.description}
                        </p>
                      </div>
                      <span className="ml-2 shrink-0 font-mono text-[11px] font-semibold">
                        {pack.prompts.length}
                      </span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                disabled={selectedPackIds.length === 0}
                onClick={handleStartLocal}
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#18181B] px-5 py-3 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
              >
                <Play className="h-4 w-4" />
                <span>Encender la Bomba</span>
              </button>
            </div>
          </div>
        </section>

        {/* Online Rooms */}
        <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
          <form
            onSubmit={handleCreateRoom}
            className="flex flex-col justify-between rounded-xl border border-zinc-200 bg-white p-6 shadow-sm"
          >
            <div>
              <h2 className="text-base font-bold text-[#09090B]">
                Crear Sala Online (Cada uno en su celular)
              </h2>
              <p className="mt-1 text-xs text-[#71717A]">
                La bomba pasa de pantalla en pantalla entre 2 y 10 jugadores.
              </p>

              <label className="mt-4 block text-xs font-semibold text-[#09090B]">
                Tu nombre
              </label>
              <div className="mt-1.5 flex items-center gap-1.5">
                <input
                  type="text"
                  maxLength={20}
                  value={creatorName}
                  onChange={(e) => setCreatorName(e.target.value)}
                  placeholder="Ej. Carlos (o vacío = aleatorio)"
                  className="w-full rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-2 text-sm text-[#09090B] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                />
                <RandomNickButton
                  currentValue={creatorName}
                  onPick={setCreatorName}
                  compact
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isCreating}
              className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#18181B] px-4 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-60"
            >
              {isCreating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Users className="h-4 w-4" />
              )}
              <span>Crear Sala</span>
            </button>
          </form>

          <form
            onSubmit={handleJoinRoom}
            className="flex flex-col justify-between rounded-xl border border-zinc-200 bg-white p-6 shadow-sm"
          >
            <div>
              <h2 className="text-base font-bold text-[#09090B]">
                Unirme a una Sala
              </h2>
              <p className="mt-1 text-xs text-[#71717A]">
                Ingresa el código de 4 caracteres de la partida.
              </p>

              <label className="mt-4 block text-xs font-semibold text-[#09090B]">
                Código de Sala
              </label>
              <input
                type="text"
                maxLength={4}
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="Ej. R4B9"
                className="mt-1.5 w-full rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-2 font-mono text-sm uppercase tracking-widest text-[#09090B] focus:border-[#2563EB] focus:bg-white focus:outline-none"
              />
            </div>

            <button
              type="submit"
              className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-zinc-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#09090B] hover:bg-zinc-50"
            >
              <span>Entrar</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        </div>

        {error ? (
          <div className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
            {error}
          </div>
        ) : null}
        </PartyGameBanner>
      </main>
    </div>
  );
}
