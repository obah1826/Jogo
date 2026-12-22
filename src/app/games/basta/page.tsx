"use client";

import {
  FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Check,
  Clock,
  Flag,
  Heart,
  Keyboard,
  Loader2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SkipForward,
  Sparkles,
  Trash2,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Wine,
  X,
} from "lucide-react";
import { TopNav } from "@/components/layout/TopNav";
import { GameHowToPlay } from "@/components/layout/GameHowToPlay";
import { PartyGameBanner } from "@/components/party/PartyGameBanner";
import { RandomNickButton } from "@/components/ui/RandomNickButton";
import { pickRandomNick } from "@/data/randomNicks";
import {
  AutoPartySessionPayload,
  saveAutoPartySession,
} from "@/lib/partyClientHelper";
import {
  BASTA_CATEGORY_PACKS,
  BastaPackId,
  collectBastaCategories,
  getActiveBastaLetters,
} from "@/data/bastaCategories";
import {
  playBastaBuzzer,
  playBastaChime,
  playBastaClick,
  playBastaTick,
} from "@/lib/bastaAudio";
import { triggerHaptic } from "@/lib/globalAudio";
import {
  setClientStorageItem,
  useClientStorageItem,
} from "@/lib/useImpostorSync";

type BastaPhase = "lobby" | "playing" | "results";
type BastaMode = "lives" | "fiesta";
type TurnSecondsOption = 8 | 10 | 15;
type LivesOption = 1 | 3 | 5;
type FiestaRoundsOption = 5 | 10 | 15;

interface BastaPlayer {
  id: string;
  name: string;
  lives: number;
  penalties: number;
  wordsCount: number;
  eliminated: boolean;
}

interface LastMove {
  playerId: string;
  playerName: string;
  letter: string;
}

type RoundOverlay =
  | null
  | { kind: "timeout"; loserName: string; loserId: string; matchWillEnd: boolean }
  | { kind: "board_cleared"; wordsInRound: number }
  | { kind: "challenge_confirm"; move: LastMove }
  | {
      kind: "challenge_applied";
      offenderName: string;
      letter: string;
      matchWillEnd: boolean;
    };

const PLAYERS_STORAGE_KEY = "jogo-basta-players";

function shuffleStrings(items: string[]): string[] {
  const copy = [...items];
  const buf = new Uint32Array(1);
  for (let i = copy.length - 1; i > 0; i--) {
    crypto.getRandomValues(buf);
    const j = buf[0] % (i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function parseStoredPlayers(raw: string | null): string[] | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (
      Array.isArray(parsed) &&
      parsed.length >= 2 &&
      parsed.every((x) => typeof x === "string")
    ) {
      return parsed.slice(0, 12);
    }
    return null;
  } catch {
    return null;
  }
}

export default function BastaPage() {
  const router = useRouter();
  const { value: storedPlayersRaw } = useClientStorageItem(PLAYERS_STORAGE_KEY);
  const storedPlayers = useMemo(
    () => parseStoredPlayers(storedPlayersRaw),
    [storedPlayersRaw]
  );

  // ==================== ONLINE ROOM FORM ====================
  const [creatorName, setCreatorName] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [isCreatingRoom, setIsCreatingRoom] = useState(false);
  const [onlineError, setOnlineError] = useState<string | null>(null);

  // ==================== LOBBY CONFIG ====================
  const [phase, setPhase] = useState<BastaPhase>("lobby");
  const [localPlayerDraft, setLocalPlayerDraft] = useState<string[] | null>(
    null
  );
  const playerInputs = useMemo(
    () => localPlayerDraft ?? storedPlayers ?? ["", "", ""],
    [localPlayerDraft, storedPlayers]
  );

  const updatePlayerInputs = useCallback((next: string[]) => {
    setLocalPlayerDraft(next);
    setClientStorageItem(PLAYERS_STORAGE_KEY, JSON.stringify(next));
  }, []);

  const [selectedPacks, setSelectedPacks] = useState<BastaPackId[]>([
    "clasicas",
    "anime_gaming",
    "cultura_pop",
  ]);
  const [customCategories, setCustomCategories] = useState<string[]>([]);
  const [customInput, setCustomInput] = useState("");
  const [showCustomInput, setShowCustomInput] = useState(false);

  const [turnSeconds, setTurnSeconds] = useState<TurnSecondsOption>(10);
  const [mode, setMode] = useState<BastaMode>("lives");
  const [livesCount, setLivesCount] = useState<LivesOption>(3);
  const [fiestaRounds, setFiestaRounds] = useState<FiestaRoundsOption>(10);
  const [excludeDifficult, setExcludeDifficult] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [lobbyError, setLobbyError] = useState<string | null>(null);

  // ==================== GAMEPLAY STATE ====================
  const [players, setPlayers] = useState<BastaPlayer[]>([]);
  const [currentPlayerIdx, setCurrentPlayerIdx] = useState(0);
  const [roundNumber, setRoundNumber] = useState(1);
  const [categoryDeck, setCategoryDeck] = useState<string[]>([]);
  const [categoryCursor, setCategoryCursor] = useState(0);
  const [usedLetters, setUsedLetters] = useState<string[]>([]);
  const [lastMove, setLastMove] = useState<LastMove | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  const [timeLeftMs, setTimeLeftMs] = useState<number>(10000);
  const [overlay, setOverlay] = useState<RoundOverlay>(null);

  // ==================== MATCH STATS ====================
  const [totalWords, setTotalWords] = useState(0);
  const [letterUsage, setLetterUsage] = useState<Record<string, number>>({});
  const [longestRound, setLongestRound] = useState<{
    count: number;
    category: string;
  }>({ count: 0, category: "" });

  // Strict refs to prevent double-firing turns or stale intervals
  const lastTickSecRef = useRef<number | null>(null);
  const turnLockRef = useRef(false);
  const playersRef = useRef<BastaPlayer[]>([]);
  const currentIdxRef = useRef(0);
  const roundNumberRef = useRef(1);

  useEffect(() => {
    playersRef.current = players;
  }, [players]);

  useEffect(() => {
    currentIdxRef.current = currentPlayerIdx;
  }, [currentPlayerIdx]);

  useEffect(() => {
    roundNumberRef.current = roundNumber;
  }, [roundNumber]);

  const availableCategories = useMemo(
    () => collectBastaCategories(selectedPacks, customCategories),
    [selectedPacks, customCategories]
  );

  const activeLetters = useMemo(
    () => getActiveBastaLetters(excludeDifficult),
    [excludeDifficult]
  );

  const currentCategory =
    categoryDeck[categoryCursor % Math.max(1, categoryDeck.length)] ??
    "Categoría libre";

  const activePlayer = players[currentPlayerIdx] ?? players[0] ?? null;

  const findNextAliveIndex = useCallback(
    (list: BastaPlayer[], fromIdx: number): number => {
      if (list.length === 0) return 0;
      for (let step = 1; step <= list.length; step++) {
        const candidate = (fromIdx + step) % list.length;
        if (!list[candidate]?.eliminated) {
          return candidate;
        }
      }
      return 0;
    },
    []
  );

  const checkMatchFinished = useCallback(
    (list: BastaPlayer[], currentRound: number): boolean => {
      if (mode === "lives") {
        const alive = list.filter((p) => !p.eliminated && p.lives > 0);
        return alive.length <= 1;
      }
      return currentRound >= fiestaRounds;
    },
    [mode, fiestaRounds]
  );

  const applyPenaltyToPlayer = useCallback(
    (targetId: string): { updated: BastaPlayer[]; matchWillEnd: boolean } => {
      const updated = playersRef.current.map((p) => {
        if (p.id !== targetId) return p;
        if (mode === "lives") {
          const nextLives = Math.max(0, p.lives - 1);
          return {
            ...p,
            lives: nextLives,
            penalties: p.penalties + 1,
            eliminated: nextLives <= 0,
          };
        }
        return { ...p, penalties: p.penalties + 1 };
      });
      playersRef.current = updated;
      setPlayers(updated);
      const matchWillEnd = checkMatchFinished(updated, roundNumberRef.current);
      return { updated, matchWillEnd };
    },
    [checkMatchFinished, mode]
  );

  // ==================== TIMER EFFECT (STRICT CLEANUP) ====================
  const timerActive = phase === "playing" && !isPaused && overlay === null;

  useEffect(() => {
    if (!timerActive) return;

    const intervalId = setInterval(() => {
      setTimeLeftMs((prev) => {
        const next = Math.max(0, prev - 100);
        const secCeil = Math.ceil(next / 1000);

        if (next > 0 && secCeil <= 3 && secCeil !== lastTickSecRef.current) {
          lastTickSecRef.current = secCeil;
          playBastaTick(soundEnabled, secCeil);
          triggerHaptic(18);
        }

        if (next <= 0) {
          clearInterval(intervalId);
          playBastaBuzzer(soundEnabled);
          triggerHaptic([60, 40, 80]);

          const loser =
            playersRef.current[currentIdxRef.current] ?? playersRef.current[0];
          if (loser) {
            const { matchWillEnd } = applyPenaltyToPlayer(loser.id);
            setOverlay({
              kind: "timeout",
              loserName: loser.name,
              loserId: loser.id,
              matchWillEnd,
            });
          }
        }
        return next;
      });
    }, 100);

    return () => clearInterval(intervalId);
  }, [applyPenaltyToPlayer, soundEnabled, timerActive]);

  // ==================== LETTER PRESS HANDLER ====================
  const handleLetterPress = useCallback(
    (rawLetter: string) => {
      if (phase !== "playing" || isPaused || overlay !== null) return;
      if (turnLockRef.current) return;

      const letter = rawLetter.toUpperCase();
      if (!activeLetters.includes(letter)) return;
      if (usedLetters.includes(letter)) return;

      const current = playersRef.current[currentIdxRef.current];
      if (!current || current.eliminated) return;

      turnLockRef.current = true;
      setTimeout(() => {
        turnLockRef.current = false;
      }, 90);

      playBastaClick(soundEnabled);
      triggerHaptic(12);

      const nextUsed = [...usedLetters, letter];
      setUsedLetters(nextUsed);
      setLastMove({
        playerId: current.id,
        playerName: current.name,
        letter,
      });

      const updatedPlayers = playersRef.current.map((p) =>
        p.id === current.id ? { ...p, wordsCount: p.wordsCount + 1 } : p
      );
      playersRef.current = updatedPlayers;
      setPlayers(updatedPlayers);

      setTotalWords((w) => w + 1);
      setLetterUsage((prev) => ({
        ...prev,
        [letter]: (prev[letter] ?? 0) + 1,
      }));
      setLongestRound((prev) =>
        nextUsed.length > prev.count
          ? { count: nextUsed.length, category: currentCategory }
          : prev
      );

      // Check if ALL letters on the board were completed
      if (nextUsed.length >= activeLetters.length) {
        playBastaChime(soundEnabled);
        triggerHaptic([30, 30, 50]);
        setOverlay({
          kind: "board_cleared",
          wordsInRound: nextUsed.length,
        });
        return;
      }

      // Reset timer and advance to next active player
      lastTickSecRef.current = null;
      setTimeLeftMs(turnSeconds * 1000);
      const nextIdx = findNextAliveIndex(updatedPlayers, currentIdxRef.current);
      currentIdxRef.current = nextIdx;
      setCurrentPlayerIdx(nextIdx);
    },
    [
      activeLetters,
      currentCategory,
      findNextAliveIndex,
      isPaused,
      overlay,
      phase,
      soundEnabled,
      turnSeconds,
      usedLetters,
    ]
  );

  // ==================== PHYSICAL KEYBOARD LISTENER (A-Z / Ñ) ====================
  useEffect(() => {
    if (phase !== "playing" || isPaused || overlay !== null) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      const key = e.key.toUpperCase();
      if (key.length === 1 && activeLetters.includes(key)) {
        e.preventDefault();
        handleLetterPress(key);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeLetters, handleLetterPress, isPaused, overlay, phase]);

  // ==================== GAME FLOW ACTIONS ====================
  const togglePack = (packId: BastaPackId) => {
    setLobbyError(null);
    setSelectedPacks((prev) =>
      prev.includes(packId)
        ? prev.filter((id) => id !== packId)
        : [...prev, packId]
    );
  };

  const handleAddCustomCategory = (e: FormEvent) => {
    e.preventDefault();
    const clean = customInput.trim();
    if (!clean) return;
    if (
      !customCategories.some((c) => c.toLowerCase() === clean.toLowerCase())
    ) {
      setCustomCategories((prev) => [...prev, clean]);
    }
    setCustomInput("");
  };

  const startFreshMatch = useCallback(() => {
    setLobbyError(null);
    if (availableCategories.length === 0) {
      setLobbyError(
        "Selecciona al menos un pack o agrega una categoría personalizada."
      );
      return;
    }

    const cleanedNames = playerInputs
      .map((n, idx) => n.trim().slice(0, 20) || `Jugador ${idx + 1}`)
      .slice(0, 12);

    if (cleanedNames.length < 2) {
      setLobbyError("Agrega al menos 2 jugadores para iniciar.");
      return;
    }

    const initialized: BastaPlayer[] = cleanedNames.map((name, idx) => ({
      id: `bp-${idx}`,
      name,
      lives: mode === "lives" ? livesCount : 0,
      penalties: 0,
      wordsCount: 0,
      eliminated: false,
    }));

    const deck = shuffleStrings(availableCategories);
    playersRef.current = initialized;
    currentIdxRef.current = 0;
    roundNumberRef.current = 1;
    lastTickSecRef.current = null;

    setPlayers(initialized);
    setCurrentPlayerIdx(0);
    setRoundNumber(1);
    setCategoryDeck(deck);
    setCategoryCursor(0);
    setUsedLetters([]);
    setLastMove(null);
    setIsPaused(false);
    setTimeLeftMs(turnSeconds * 1000);
    setOverlay(null);
    setTotalWords(0);
    setLetterUsage({});
    setLongestRound({ count: 0, category: "" });
    setPhase("playing");
    playBastaClick(soundEnabled);
  }, [
    availableCategories,
    livesCount,
    mode,
    playerInputs,
    soundEnabled,
    turnSeconds,
  ]);

  const handleSkipCategory = () => {
    if (usedLetters.length > 0 || overlay !== null) return;
    playBastaClick(soundEnabled);
    setCategoryCursor((c) => c + 1);
    lastTickSecRef.current = null;
    setTimeLeftMs(turnSeconds * 1000);
  };

  const handleAdvanceNextRound = (incrementRound = true) => {
    const nextRoundNum = incrementRound ? roundNumber + 1 : roundNumber;
    const isFinished =
      incrementRound &&
      ((mode === "lives" &&
        playersRef.current.filter((p) => !p.eliminated && p.lives > 0).length <=
          1) ||
        (mode === "fiesta" && roundNumber >= fiestaRounds));

    if (isFinished) {
      playBastaChime(soundEnabled);
      setOverlay(null);
      setPhase("results");
      return;
    }

    const nextIdx = findNextAliveIndex(
      playersRef.current,
      currentIdxRef.current
    );
    currentIdxRef.current = nextIdx;
    roundNumberRef.current = nextRoundNum;
    lastTickSecRef.current = null;

    setCurrentPlayerIdx(nextIdx);
    setRoundNumber(nextRoundNum);
    setCategoryCursor((c) => c + 1);
    setUsedLetters([]);
    setLastMove(null);
    setIsPaused(false);
    setTimeLeftMs(turnSeconds * 1000);
    setOverlay(null);
    playBastaClick(soundEnabled);
  };

  const handleOpenChallenge = () => {
    if (!lastMove || overlay !== null) return;
    setIsPaused(true);
    setOverlay({ kind: "challenge_confirm", move: lastMove });
  };

  const handleConfirmChallenge = () => {
    if (!overlay || overlay.kind !== "challenge_confirm") return;
    const { move } = overlay;

    // Unlock the letter and revert word credit
    setUsedLetters((prev) => prev.filter((l) => l !== move.letter));
    setTotalWords((w) => Math.max(0, w - 1));
    setLetterUsage((prev) => ({
      ...prev,
      [move.letter]: Math.max(0, (prev[move.letter] ?? 1) - 1),
    }));

    const adjusted = playersRef.current.map((p) =>
      p.id === move.playerId
        ? { ...p, wordsCount: Math.max(0, p.wordsCount - 1) }
        : p
    );
    playersRef.current = adjusted;
    const { matchWillEnd } = applyPenaltyToPlayer(move.playerId);

    playBastaBuzzer(soundEnabled);
    triggerHaptic([40, 30, 50]);
    setLastMove(null);
    setOverlay({
      kind: "challenge_applied",
      offenderName: move.playerName,
      letter: move.letter,
      matchWillEnd,
    });
  };

  const handleCancelChallenge = () => {
    setOverlay(null);
    setIsPaused(false);
  };

  // ==================== RESULTS METRICS ====================
  const rankedPlayers = useMemo(() => {
    const copy = [...players];
    if (mode === "lives") {
      return copy.sort((a, b) => {
        if (b.lives !== a.lives) return b.lives - a.lives;
        return b.wordsCount - a.wordsCount;
      });
    }
    return copy.sort((a, b) => {
      if (a.penalties !== b.penalties) return a.penalties - b.penalties;
      return b.wordsCount - a.wordsCount;
    });
  }, [mode, players]);

  const mostUsedLetter = useMemo(() => {
    let bestLetter = "—";
    let bestCount = 0;
    for (const [letter, count] of Object.entries(letterUsage)) {
      if (count > bestCount) {
        bestCount = count;
        bestLetter = letter;
      }
    }
    return bestCount > 0 ? { letter: bestLetter, count: bestCount } : null;
  }, [letterUsage]);

  const handleCreateOnlineRoom = async (e: FormEvent) => {
    e.preventDefault();
    setOnlineError(null);
    const trimmed = creatorName.trim() || pickRandomNick();
    if (!creatorName.trim()) {
      setCreatorName(trimmed);
    }
    setIsCreatingRoom(true);
    try {
      const res = await fetch("/api/basta/rooms", {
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
      playBastaClick(soundEnabled);
      saveAutoPartySession(data.partySession);
      setClientStorageItem(`jogo-basta-player-${data.code}`, data.playerToken);
      router.push(`/games/basta/${data.code}`);
    } catch (err) {
      setOnlineError(
        err instanceof Error ? err.message : "Error de conexión."
      );
      setIsCreatingRoom(false);
    }
  };

  const handleJoinOnlineRoom = (e: FormEvent) => {
    e.preventDefault();
    setOnlineError(null);
    const clean = joinCode
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "");
    if (clean.length !== 4) {
      setOnlineError("Ingresa un código válido de 4 caracteres.");
      return;
    }
    router.push(`/games/basta/${clean}`);
  };

  // =========================================================
  // PHASE A: LOBBY
  // =========================================================
  if (phase === "lobby") {
    return (
      <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
        <TopNav title="Basta!" showBackToLobby />

        <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6 sm:py-10">
          <PartyGameBanner gameId="basta">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-[#71717A] shadow-sm">
              <Keyboard className="h-3.5 w-3.5 text-[#2563EB]" />
              <span>2 a 12 Jugadores · 1 Pantalla u Online · Contrarreloj</span>
            </div>
            <h1 className="mt-4 text-3xl font-bold tracking-tight text-[#09090B]">
              Basta! · Tablero de Letras
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#71717A]">
              Di en voz alta o escribe una palabra válida de la categoría, toca
              su letra inicial antes de que el reloj llegue a cero y pasa el
              turno. Juega en una sola pantalla o crea una sala online.
            </p>
          </div>

          {lobbyError && (
            <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-[#DC2626]">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{lobbyError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* LEFT COLUMN: Rules & Category Packs */}
            <section className="space-y-5 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-6 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-[#09090B]">
                    1. Packs de Categorías y Reglas
                  </h2>
                  <p className="mt-0.5 text-xs text-[#71717A]">
                    Combina los packs que prefieras o añade categorías propias.
                  </p>
                </div>
                <span className="rounded-md border border-zinc-200 bg-[#F8FAFC] px-2.5 py-1 text-xs font-semibold tabular-nums text-[#09090B]">
                  {availableCategories.length} categorías
                </span>
              </div>

              {/* Category Packs Multi-Select Grid */}
              <div className="space-y-2.5">
                <div className="grid grid-cols-1 gap-2 rounded-xl border border-zinc-200/90 bg-[#F8FAFC] p-2 sm:grid-cols-2">
                  {BASTA_CATEGORY_PACKS.map((pack) => {
                    const active = selectedPacks.includes(pack.id);
                    return (
                      <button
                        key={pack.id}
                        type="button"
                        onClick={() => togglePack(pack.id)}
                        className={`flex items-start justify-between gap-2 rounded-lg border px-3 py-2.5 text-left transition-all ${
                          active
                            ? "border-[#2563EB] bg-white text-[#09090B] shadow-xs"
                            : "border-transparent bg-transparent text-[#71717A] hover:bg-white/80 hover:text-[#09090B]"
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`h-2 w-2 shrink-0 rounded-full ${
                                active ? "bg-[#2563EB]" : "bg-zinc-300"
                              }`}
                            />
                            <span className="truncate text-xs font-semibold">
                              {pack.label}
                            </span>
                          </div>
                          <p className="mt-0.5 line-clamp-1 text-[11px] text-[#71717A]">
                            {pack.description}
                          </p>
                        </div>
                        <span className="shrink-0 rounded bg-[#F4F4F5] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#71717A]">
                          {pack.categories.length}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Discreet Custom Category Adder */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setShowCustomInput((v) => !v)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:underline"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>
                      {showCustomInput
                        ? "Ocultar categoría custom"
                        : "Agregar categoría personalizada"}
                    </span>
                  </button>
                  {customCategories.length > 0 && (
                    <span className="text-[11px] text-[#71717A]">
                      {customCategories.length} personalizada(s)
                    </span>
                  )}
                </div>

                {showCustomInput && (
                  <form
                    onSubmit={handleAddCustomCategory}
                    className="flex gap-2"
                  >
                    <input
                      type="text"
                      maxLength={60}
                      value={customInput}
                      onChange={(e) => setCustomInput(e.target.value)}
                      placeholder="Ej. Cosas que hay en un gimnasio..."
                      className="flex-1 rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-2 text-xs text-[#09090B] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="rounded-lg bg-[#18181B] px-3.5 py-2 text-xs font-semibold text-white hover:bg-zinc-800"
                    >
                      Añadir
                    </button>
                  </form>
                )}

                {customCategories.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {customCategories.map((cat) => (
                      <span
                        key={cat}
                        className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-medium text-[#2563EB]"
                      >
                        <span>{cat}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setCustomCategories((prev) =>
                              prev.filter((c) => c !== cat)
                            )
                          }
                          className="rounded-full p-0.5 hover:bg-blue-100"
                          aria-label={`Quitar ${cat}`}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Turn Timer */}
              <div className="border-t border-zinc-100 pt-4">
                <p className="text-xs font-semibold text-[#09090B]">
                  Tiempo por turno
                </p>
                <div className="mt-2 grid grid-cols-3 gap-2 rounded-lg bg-[#F4F4F5] p-1">
                  {(
                    [
                      { sec: 8 as TurnSecondsOption, label: "8s · Pánico" },
                      { sec: 10 as TurnSecondsOption, label: "10s · Clásico" },
                      { sec: 15 as TurnSecondsOption, label: "15s · Relajado" },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.sec}
                      type="button"
                      onClick={() => setTurnSeconds(opt.sec)}
                      className={`rounded-md py-2 text-xs font-semibold transition-colors ${
                        turnSeconds === opt.sec
                          ? "bg-white text-[#09090B] shadow-sm"
                          : "text-[#71717A] hover:text-[#09090B]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Defeat Mode */}
              <div className="grid grid-cols-1 gap-4 border-t border-zinc-100 pt-4 sm:grid-cols-2">
                <div>
                  <p className="text-xs font-semibold text-[#09090B]">
                    Modalidad de derrota
                  </p>
                  <div className="mt-2 grid grid-cols-2 gap-1.5 rounded-lg bg-[#F4F4F5] p-1">
                    <button
                      type="button"
                      onClick={() => setMode("lives")}
                      className={`inline-flex items-center justify-center gap-1 rounded-md py-2 text-xs font-semibold transition-colors ${
                        mode === "lives"
                          ? "bg-white text-[#09090B] shadow-sm"
                          : "text-[#71717A] hover:text-[#09090B]"
                      }`}
                    >
                      <Heart className="h-3.5 w-3.5" />
                      <span>Vidas</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setMode("fiesta")}
                      className={`inline-flex items-center justify-center gap-1 rounded-md py-2 text-xs font-semibold transition-colors ${
                        mode === "fiesta"
                          ? "bg-white text-[#09090B] shadow-sm"
                          : "text-[#71717A] hover:text-[#09090B]"
                      }`}
                    >
                      <Wine className="h-3.5 w-3.5" />
                      <span>Modo Fiesta</span>
                    </button>
                  </div>
                </div>

                <div>
                  <p className="text-xs font-semibold text-[#09090B]">
                    {mode === "lives"
                      ? "Vidas por jugador"
                      : "Cantidad de rondas"}
                  </p>
                  <div className="mt-2 grid grid-cols-3 gap-1.5 rounded-lg bg-[#F4F4F5] p-1">
                    {mode === "lives"
                      ? ([1, 3, 5] as LivesOption[]).map((v) => (
                          <button
                            key={v}
                            type="button"
                            onClick={() => setLivesCount(v)}
                            className={`rounded-md py-2 text-xs font-semibold transition-colors ${
                              livesCount === v
                                ? "bg-white text-[#09090B] shadow-sm"
                                : "text-[#71717A] hover:text-[#09090B]"
                            }`}
                          >
                            {v} {v === 1 ? "vida" : "vidas"}
                          </button>
                        ))
                      : ([5, 10, 15] as FiestaRoundsOption[]).map((r) => (
                          <button
                            key={r}
                            type="button"
                            onClick={() => setFiestaRounds(r)}
                            className={`rounded-md py-2 text-xs font-semibold transition-colors ${
                              fiestaRounds === r
                                ? "bg-white text-[#09090B] shadow-sm"
                                : "text-[#71717A] hover:text-[#09090B]"
                            }`}
                          >
                            {r} rondas
                          </button>
                        ))}
                  </div>
                </div>
              </div>

              {/* Switches */}
              <div className="space-y-2.5 border-t border-zinc-100 pt-4">
                <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-[#F8FAFC] px-4 py-3">
                  <div>
                    <p className="text-xs font-semibold text-[#09090B]">
                      Excluir letras difíciles (Ñ, Q, W, X, Y, Z)
                    </p>
                    <p className="text-[11px] text-[#71717A]">
                      Deja {getActiveBastaLetters(true).length} letras ágiles en
                      el tablero para mantener ritmo rápido.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={excludeDifficult}
                    onChange={(e) => setExcludeDifficult(e.target.checked)}
                    className="h-4 w-4 rounded border-zinc-300 text-[#2563EB] focus:ring-[#2563EB]"
                  />
                </label>

                <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-[#F8FAFC] px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    {soundEnabled ? (
                      <Volume2 className="h-4 w-4 text-[#2563EB]" />
                    ) : (
                      <VolumeX className="h-4 w-4 text-[#71717A]" />
                    )}
                    <div>
                      <p className="text-xs font-semibold text-[#09090B]">
                        Efectos de sonido
                      </p>
                      <p className="text-[11px] text-[#71717A]">
                        Click al tocar letra, tick en los últimos 3s y buzzer al
                        acabar el tiempo.
                      </p>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={soundEnabled}
                    onChange={(e) => setSoundEnabled(e.target.checked)}
                    className="h-4 w-4 rounded border-zinc-300 text-[#2563EB] focus:ring-[#2563EB]"
                  />
                </label>
              </div>
            </section>

            {/* RIGHT COLUMN: Players Table */}
            <aside className="flex flex-col justify-between gap-5 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-6 lg:col-span-5">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 text-base font-semibold text-[#09090B]">
                    <Users className="h-4 w-4 text-[#2563EB]" />
                    <span>2. Mesa de Jugadores ({playerInputs.length}/12)</span>
                  </h2>
                  {playerInputs.length < 12 && (
                    <button
                      type="button"
                      onClick={() => updatePlayerInputs([...playerInputs, ""])}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:underline"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Agregar</span>
                    </button>
                  )}
                </div>

                <div className="mt-3 space-y-2">
                  {playerInputs.map((name, idx) => (
                    <div key={idx} className="flex items-center gap-1.5">
                      <input
                        type="text"
                        maxLength={20}
                        value={name}
                        onChange={(e) => {
                          const next = [...playerInputs];
                          next[idx] = e.target.value;
                          updatePlayerInputs(next);
                        }}
                        placeholder={`Jugador ${idx + 1}`}
                        className="w-full rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-2 text-sm text-[#09090B] placeholder:text-zinc-400 focus:border-[#2563EB] focus:bg-white focus:outline-none"
                      />
                      <RandomNickButton
                        currentValue={name}
                        onPick={(nick) => {
                          const next = [...playerInputs];
                          next[idx] = nick;
                          updatePlayerInputs(next);
                        }}
                        compact
                      />
                      {playerInputs.length > 2 && (
                        <button
                          type="button"
                          onClick={() =>
                            updatePlayerInputs(
                              playerInputs.filter((_, i) => i !== idx)
                            )
                          }
                          className="rounded-lg p-2 text-zinc-400 hover:bg-zinc-100 hover:text-[#DC2626]"
                          title="Quitar jugador"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="border-t border-zinc-100 pt-4">
                <button
                  type="button"
                  onClick={startFreshMatch}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#18181B] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-zinc-800"
                >
                  <Play className="h-4 w-4" />
                  <span>Iniciar Basta!</span>
                </button>
                <p className="mt-2.5 text-center text-[11px] text-[#71717A]">
                  En PC también puedes presionar las letras directamente en tu
                  teclado físico (A–Z).
                </p>
              </div>
            </aside>
          </div>

          {/* Online Multiplayer Rooms */}
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <form
              onSubmit={handleCreateOnlineRoom}
              className="flex flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm"
            >
              <div>
                <h2 className="text-base font-bold text-[#09090B]">
                  Crear Sala Online (Cada uno en su celular)
                </h2>
                <p className="mt-1 text-xs text-[#71717A]">
                  Tablero y reloj sincronizados en tiempo real entre 2 y 12
                  jugadores. Permite decir en voz alta o escribir la palabra.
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
                disabled={isCreatingRoom}
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#18181B] px-4 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-60"
              >
                {isCreatingRoom ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Users className="h-4 w-4" />
                )}
                <span>Crear Sala Online</span>
              </button>
            </form>

            <form
              onSubmit={handleJoinOnlineRoom}
              className="flex flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm"
            >
              <div>
                <h2 className="text-base font-bold text-[#09090B]">
                  Unirme a una Sala Online
                </h2>
                <p className="mt-1 text-xs text-[#71717A]">
                  Ingresa el código de 4 caracteres compartido por el anfitrión.
                </p>

                <label className="mt-4 block text-xs font-semibold text-[#09090B]">
                  Código de Sala
                </label>
                <input
                  type="text"
                  maxLength={4}
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="Ej. B4ST"
                  className="mt-1.5 w-full rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-2 font-mono text-sm uppercase tracking-widest text-[#09090B] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                />
              </div>

              <button
                type="submit"
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#09090B] hover:bg-zinc-50"
              >
                <span>Entrar</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          </div>

          {onlineError ? (
            <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-[#DC2626]">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{onlineError}</span>
            </div>
          ) : null}

          <GameHowToPlay gameId="basta" />
          </PartyGameBanner>
        </main>
      </div>
    );
  }

  // =========================================================
  // PHASE C: RESULTS
  // =========================================================
  if (phase === "results") {
    const champion = rankedPlayers[0];

    return (
      <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
        <TopNav title="Basta! · Resultados" showBackToLobby />

        <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-6 px-4 py-10 sm:px-6">
          <section className="rounded-2xl border border-zinc-200 bg-white p-6 text-center shadow-sm sm:p-8">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-zinc-200 bg-[#F8FAFC] text-[#2563EB]">
              <Trophy className="h-6 w-6" />
            </div>
            <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-[#71717A]">
              {mode === "lives"
                ? "Último sobreviviente"
                : `Podio Modo Fiesta (${fiestaRounds} rondas)`}
            </p>
            <h1 className="mt-1 text-3xl font-bold tracking-tight text-[#09090B]">
              {champion?.name ?? "Partida finalizada"}
            </h1>
            {champion && (
              <p className="mt-1.5 text-sm text-[#71717A]">
                {mode === "lives"
                  ? `Ganó con ${champion.lives} ${champion.lives === 1 ? "vida" : "vidas"} y ${champion.wordsCount} palabras.`
                  : `Terminó en 1.er lugar con apenas ${champion.penalties} ${champion.penalties === 1 ? "penitencia" : "penitencias"} y ${champion.wordsCount} palabras.`}
              </p>
            )}

            {/* Quick Stats */}
            <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-zinc-200 bg-[#F8FAFC] p-4">
                <p className="text-[11px] font-medium text-[#71717A]">
                  Palabras acertadas
                </p>
                <p className="mt-1 text-2xl font-bold tabular-nums text-[#09090B]">
                  {totalWords}
                </p>
              </div>
              <div className="rounded-xl border border-zinc-200 bg-[#F8FAFC] p-4">
                <p className="text-[11px] font-medium text-[#71717A]">
                  Letra más usada
                </p>
                <p className="mt-1 text-2xl font-bold text-[#2563EB]">
                  {mostUsedLetter
                    ? `${mostUsedLetter.letter} (${mostUsedLetter.count})`
                    : "—"}
                </p>
              </div>
              <div className="rounded-xl border border-zinc-200 bg-[#F8FAFC] p-4">
                <p className="text-[11px] font-medium text-[#71717A]">
                  Ronda más larga
                </p>
                <p className="mt-1 text-2xl font-bold tabular-nums text-[#09090B]">
                  {longestRound.count > 0 ? `${longestRound.count} letras` : "—"}
                </p>
                {longestRound.category && (
                  <p className="mt-0.5 truncate text-[10px] text-[#71717A]">
                    {longestRound.category}
                  </p>
                )}
              </div>
            </div>

            {/* Standings */}
            <div className="mt-6 space-y-2 text-left">
              {rankedPlayers.map((p, idx) => (
                <div
                  key={p.id}
                  className={`flex items-center justify-between rounded-xl border px-4 py-3 ${
                    idx === 0
                      ? "border-[#2563EB] bg-blue-50/40"
                      : "border-zinc-200 bg-[#F8FAFC]"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="w-6 text-center font-mono text-xs font-bold text-[#71717A]">
                      #{idx + 1}
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-[#09090B]">
                        {p.name}
                      </p>
                      <p className="text-[11px] text-[#71717A]">
                        {p.wordsCount} palabras acertadas
                      </p>
                    </div>
                  </div>

                  <span className="text-xs font-bold tabular-nums text-[#09090B]">
                    {mode === "lives"
                      ? `${p.lives} ${p.lives === 1 ? "vida" : "vidas"}`
                      : `${p.penalties} ${p.penalties === 1 ? "trago" : "tragos"}`}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={startFreshMatch}
                className="inline-flex items-center gap-2 rounded-xl bg-[#18181B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800"
              >
                <Play className="h-4 w-4" />
                <span>Revancha Rápida</span>
              </button>
              <button
                type="button"
                onClick={() => setPhase("lobby")}
                className="inline-flex items-center gap-2 rounded-xl border border-zinc-200 bg-white px-5 py-2.5 text-sm font-semibold text-[#09090B] hover:bg-zinc-50"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Volver al Lobby</span>
              </button>
            </div>
          </section>
        </main>
      </div>
    );
  }

  // =========================================================
  // PHASE B: PLAYING (TIMED LETTER BOARD)
  // =========================================================
  const secondsDisplay = Math.ceil(timeLeftMs / 1000);
  const progressPct = Math.max(
    0,
    Math.min(100, (timeLeftMs / (turnSeconds * 1000)) * 100)
  );
  const isCriticalTime = secondsDisplay <= 3;

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <TopNav
        title="Basta!"
        showBackToLobby
        onResetGame={() => setPhase("lobby")}
        resetLabel="Configurar"
      />

      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-5 px-4 py-6 sm:px-6 sm:py-8">
        {/* Round & Category Header */}
        <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="rounded-md border border-zinc-200 bg-[#F8FAFC] px-2.5 py-1 font-mono text-xs font-semibold text-[#71717A]">
                {mode === "fiesta"
                  ? `Ronda ${roundNumber} / ${fiestaRounds}`
                  : `Ronda #${roundNumber}`}
              </span>
              <span className="text-xs font-medium text-[#71717A]">
                {usedLetters.length} / {activeLetters.length} letras usadas
              </span>
            </div>

            <button
              type="button"
              disabled={usedLetters.length > 0 || overlay !== null}
              onClick={handleSkipCategory}
              title={
                usedLetters.length > 0
                  ? "Solo se puede saltar antes de tocar la primera letra"
                  : "Cambiar a otra categoría"
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-[#71717A] transition-colors hover:border-zinc-300 hover:text-[#09090B] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <SkipForward className="h-3.5 w-3.5" />
              <span>Saltar categoría</span>
            </button>
          </div>

          <h1 className="mt-4 text-center text-2xl font-bold tracking-tight text-[#09090B] sm:text-3xl">
            {currentCategory}
          </h1>

          {/* Turn + Timer Bar */}
          <div className="mt-5 rounded-xl border border-zinc-200 bg-[#F8FAFC] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wider text-[#71717A]">
                  Turno actual
                </p>
                <div className="mt-0.5 flex flex-wrap items-center gap-2.5">
                  <span className="text-xl font-bold text-[#2563EB] sm:text-2xl">
                    Turno de {activePlayer?.name}
                  </span>
                  {activePlayer && mode === "lives" ? (
                    <span className="inline-flex items-center gap-1">
                      {Array.from({ length: livesCount }).map((_, idx) => (
                        <Heart
                          key={idx}
                          className={`h-4 w-4 ${
                            idx < activePlayer.lives
                              ? "fill-[#DC2626] text-[#DC2626]"
                              : "text-zinc-300"
                          }`}
                        />
                      ))}
                    </span>
                  ) : activePlayer ? (
                    <span className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-white px-2 py-0.5 text-xs font-semibold text-[#09090B]">
                      <Wine className="h-3 w-3 text-[#2563EB]" />
                      <span>{activePlayer.penalties}</span>
                    </span>
                  ) : null}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Clock
                  className={`h-5 w-5 ${
                    isCriticalTime ? "text-[#DC2626]" : "text-[#09090B]"
                  }`}
                />
                <span
                  className={`font-mono text-3xl font-bold tabular-nums ${
                    isCriticalTime ? "text-[#DC2626]" : "text-[#09090B]"
                  }`}
                >
                  {secondsDisplay}s
                </span>
              </div>
            </div>

            {/* Progress Bar */}
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-zinc-200">
              <div
                className={`h-full rounded-full transition-all duration-100 ${
                  isCriticalTime ? "bg-[#DC2626]" : "bg-[#2563EB]"
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          {/* Compact Players Strip */}
          <div className="mt-4 flex flex-wrap gap-1.5">
            {players.map((p, idx) => {
              const isCurrent = idx === currentPlayerIdx;
              return (
                <div
                  key={p.id}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium ${
                    p.eliminated
                      ? "border-zinc-200 bg-[#F4F4F5] text-zinc-400 line-through"
                      : isCurrent
                        ? "border-[#18181B] bg-[#18181B] text-white"
                        : "border-zinc-200 bg-white text-[#09090B]"
                  }`}
                >
                  <span>{p.name}</span>
                  <span
                    className={`font-mono text-[10px] font-bold ${
                      isCurrent ? "text-zinc-200" : "text-[#71717A]"
                    }`}
                  >
                    {mode === "lives" ? `♥${p.lives}` : `${p.penalties}p`}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Letter Board */}
        <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-6">
          <div className="grid grid-cols-5 gap-2 sm:grid-cols-7 sm:gap-2.5">
            {activeLetters.map((letter) => {
              const isUsed = usedLetters.includes(letter);
              const isLast = lastMove?.letter === letter;
              return (
                <button
                  key={letter}
                  type="button"
                  disabled={isUsed || isPaused || overlay !== null}
                  onClick={() => handleLetterPress(letter)}
                  className={`flex aspect-square items-center justify-center rounded-xl border text-xl font-bold transition-all sm:text-2xl ${
                    isUsed
                      ? isLast
                        ? "border-zinc-300 bg-[#F4F4F5] text-[#A1A1AA] line-through"
                        : "border-zinc-200/70 bg-[#F4F4F5] text-[#A1A1AA] line-through"
                      : "border-[#E4E4E7] bg-white text-[#09090B] hover:border-[#2563EB] hover:bg-blue-50/40 active:scale-95 disabled:opacity-60"
                  }`}
                >
                  {letter}
                </button>
              );
            })}
          </div>

          {/* Table Controls */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-4">
            <div className="text-xs text-[#71717A]">
              {isPaused ? (
                <span className="font-semibold text-[#2563EB]">
                  Reloj en pausa para debatir…
                </span>
              ) : lastMove ? (
                <span>
                  Última letra:{" "}
                  <strong className="text-[#09090B]">{lastMove.letter}</strong>{" "}
                  por{" "}
                  <strong className="text-[#09090B]">
                    {lastMove.playerName}
                  </strong>
                </span>
              ) : (
                <span>
                  Toca una letra o presiona A–Z en el teclado físico.
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={overlay !== null}
                onClick={() => setIsPaused((p) => !p)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#09090B] hover:bg-zinc-50 disabled:opacity-45"
              >
                {isPaused ? (
                  <>
                    <Play className="h-3.5 w-3.5 text-[#2563EB]" />
                    <span>Reanudar reloj</span>
                  </>
                ) : (
                  <>
                    <Pause className="h-3.5 w-3.5" />
                    <span>Pausar reloj</span>
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={!lastMove || overlay !== null}
                onClick={handleOpenChallenge}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-[#DC2626] hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Flag className="h-3.5 w-3.5" />
                <span>¡Impugnar última!</span>
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* ==================== MODALS ==================== */}
      {overlay && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4">
          <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 text-center shadow-lg">
            {overlay.kind === "timeout" && (
              <>
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-[#DC2626]">
                  <Clock className="h-6 w-6" />
                </div>
                <h2 className="mt-4 text-xl font-bold text-[#09090B]">
                  ¡Se acabó el tiempo para {overlay.loserName}!
                </h2>
                <p className="mt-1.5 text-sm text-[#71717A]">
                  {mode === "lives"
                    ? `${overlay.loserName} pierde 1 vida.`
                    : `${overlay.loserName} suma +1 penitencia / trago.`}
                </p>
                <button
                  type="button"
                  onClick={() => handleAdvanceNextRound(true)}
                  className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#18181B] px-5 py-3 text-sm font-semibold text-white hover:bg-zinc-800"
                >
                  <Play className="h-4 w-4" />
                  <span>
                    {overlay.matchWillEnd
                      ? "Ver Resultados"
                      : "Siguiente Ronda"}
                  </span>
                </button>
              </>
            )}

            {overlay.kind === "board_cleared" && (
              <>
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-[#2563EB]">
                  <Sparkles className="h-6 w-6" />
                </div>
                <h2 className="mt-4 text-xl font-bold text-[#09090B]">
                  ¡Tablero completado!
                </h2>
                <p className="mt-1.5 text-sm text-[#71717A]">
                  Lograron completar las {overlay.wordsInRound} letras de «
                  {currentCategory}». Nadie pierde vida ni suma penitencia.
                </p>
                <button
                  type="button"
                  onClick={() => handleAdvanceNextRound(false)}
                  className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#18181B] px-5 py-3 text-sm font-semibold text-white hover:bg-zinc-800"
                >
                  <Play className="h-4 w-4" />
                  <span>Nueva Categoría</span>
                </button>
              </>
            )}

            {overlay.kind === "challenge_confirm" && (
              <>
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-[#DC2626]">
                  <Flag className="h-6 w-6" />
                </div>
                <h2 className="mt-4 text-xl font-bold text-[#09090B]">
                  ¿Anular la letra {overlay.move.letter} de{" "}
                  {overlay.move.playerName}?
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[#71717A]">
                  Si la mesa decide que la palabra era inválida, se desbloquea
                  la letra, {overlay.move.playerName}{" "}
                  {mode === "lives"
                    ? "pierde 1 vida"
                    : "suma +1 penitencia / trago"}{" "}
                  y arranca la siguiente ronda.
                </p>
                <div className="mt-6 grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={handleCancelChallenge}
                    className="rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-xs font-semibold text-[#09090B] hover:bg-zinc-50"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmChallenge}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#DC2626] px-4 py-2.5 text-xs font-semibold text-white hover:bg-red-700"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>Sí, anular</span>
                  </button>
                </div>
              </>
            )}

            {overlay.kind === "challenge_applied" && (
              <>
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-[#DC2626]">
                  <Flag className="h-6 w-6" />
                </div>
                <h2 className="mt-4 text-xl font-bold text-[#09090B]">
                  Letra {overlay.letter} anulada
                </h2>
                <p className="mt-1.5 text-sm text-[#71717A]">
                  {overlay.offenderName}{" "}
                  {mode === "lives"
                    ? "perdió 1 vida"
                    : "sumó +1 penitencia / trago"}
                  .
                </p>
                <button
                  type="button"
                  onClick={() => handleAdvanceNextRound(true)}
                  className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#18181B] px-5 py-3 text-sm font-semibold text-white hover:bg-zinc-800"
                >
                  <Play className="h-4 w-4" />
                  <span>
                    {overlay.matchWillEnd
                      ? "Ver Resultados"
                      : "Siguiente Ronda"}
                  </span>
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
