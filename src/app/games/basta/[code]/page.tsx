"use client";

import {
  FormEvent,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useParams, useRouter } from "next/navigation";
import QRCode from "qrcode";
import {
  AlertCircle,
  ArrowRight,
  Check,
  Clock,
  Crown,
  Flag,
  Heart,
  Keyboard,
  Loader2,
  LogOut,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Send,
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
import { useParty } from "@/components/party/PartyProvider";
import { RandomNickButton } from "@/components/ui/RandomNickButton";
import {
  BASTA_CATEGORY_PACKS,
  BastaPackId,
  getActiveBastaLetters,
} from "@/data/bastaCategories";
import {
  playBastaBuzzer,
  playBastaChime,
  playBastaClick,
  playBastaTick,
} from "@/lib/bastaAudio";
import {
  BastaActionPayload,
  BastaFiestaRoundsOption,
  BastaLivesOption,
  BastaPlayerView,
  BastaRoomConfig,
  BastaTurnSeconds,
} from "@/lib/bastaTypes";
import { triggerHaptic } from "@/lib/globalAudio";
import {
  AutoPartySessionPayload,
  saveAutoPartySession,
} from "@/lib/partyClientHelper";
import {
  setClientStorageItem,
  useClientStorageItem,
  useSseRoomSync,
} from "@/lib/useImpostorSync";

function normalizeFirstLetter(raw: string): string {
  const trimmed = raw.trim().toUpperCase();
  if (!trimmed) return "";
  const first = trimmed[0];
  if (first === "Ñ") return "Ñ";
  return first.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

export default function BastaRoomPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
          <TopNav title="Basta!" showBackToLobby />
          <div className="flex flex-1 items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" />
          </div>
        </div>
      }
    >
      <BastaRoomContent />
    </Suspense>
  );
}

function BastaRoomContent() {
  const params = useParams<{ code: string }>();
  const router = useRouter();
  const { party, returnPartyToLobby } = useParty();
  const code = (params.code ?? "").toUpperCase();

  const storageKey = `jogo-basta-player-${code}`;
  const { value: playerToken, hydrated: tokenChecked } =
    useClientStorageItem(storageKey);

  const [nickname, setNickname] = useState("");
  const [isJoining, setIsJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isActing, setIsActing] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [customInput, setCustomInput] = useState("");
  const [showCustomInput, setShowCustomInput] = useState(false);
  const [wordDraft, setWordDraft] = useState("");
  const [nowServerMs, setNowServerMs] = useState<number>(() => Date.now());

  const serverOffsetRef = useRef<number>(0);
  const prevPhaseRef = useRef<string | null>(null);
  const prevIsMyTurnRef = useRef<boolean>(false);
  const lastTickSecRef = useRef<number | null>(null);
  const lastClockCheckRef = useRef<number>(0);
  const wordInputRef = useRef<HTMLInputElement | null>(null);

  const handleAuthInvalid = useCallback(() => {
    setClientStorageItem(storageKey, null);
  }, [storageKey]);

  const encoded = encodeURIComponent(code);
  const {
    data: room,
    setData,
    error: syncError,
    isLoading,
    isConnected,
  } = useSseRoomSync<BastaPlayerView>({
    fetchUrl: code ? `/api/basta/rooms/${encoded}` : "",
    eventsUrl: code ? `/api/basta/rooms/${encoded}/events` : "",
    token: playerToken,
    enabled: tokenChecked && Boolean(playerToken) && Boolean(code),
    onAuthInvalid: handleAuthInvalid,
  });

  const joinUrl = useMemo(() => {
    if (typeof window === "undefined") return "";
    return `${window.location.origin}/games/basta/${code}`;
  }, [code]);

  useEffect(() => {
    if (!joinUrl) return;
    QRCode.toDataURL(joinUrl, {
      width: 220,
      margin: 1,
      color: { dark: "#09090B", light: "#FFFFFF" },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(null));
  }, [joinUrl]);

  // Sync server clock offset whenever room updates arrive
  useEffect(() => {
    if (!room) return;
    serverOffsetRef.current = room.serverNow - Date.now();
  }, [room]);

  const sendAction = useCallback(
    async (action: BastaActionPayload, silent = false) => {
      if (!playerToken) return;
      if (!silent) {
        setActionError(null);
        setIsActing(true);
      }
      try {
        const res = await fetch(`/api/basta/rooms/${encoded}/action`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-room-token": playerToken,
          },
          body: JSON.stringify({ action }),
        });
        const payload = (await res.json()) as BastaPlayerView & {
          error?: string;
        };
        if (!res.ok) {
          throw new Error(payload.error || "No se pudo realizar la acción.");
        }
        if (action.type === "leave") {
          setClientStorageItem(storageKey, null);
          router.push("/games/basta");
          return;
        }
        setData(payload);
      } catch (err) {
        if (!silent) {
          setActionError(
            err instanceof Error ? err.message : "Error de conexión."
          );
        }
      } finally {
        if (!silent) {
          setIsActing(false);
        }
      }
    },
    [encoded, playerToken, router, setData, storageKey]
  );

  // Audio feedback, haptic alert & auto-focus when turn changes
  useEffect(() => {
    if (!room) return;
    const prevPhase = prevPhaseRef.current;
    prevPhaseRef.current = room.phase;

    if (prevPhase === "playing" && room.phase === "round_end") {
      if (room.roundEnd?.kind === "board_cleared") {
        playBastaChime(soundEnabled);
        triggerHaptic([30, 30, 50]);
      } else {
        playBastaBuzzer(soundEnabled);
        triggerHaptic([60, 40, 80]);
      }
    } else if (prevPhase !== "results" && room.phase === "results") {
      playBastaChime(soundEnabled);
    }

    const nowMyTurn =
      room.phase === "playing" && !room.isPaused && room.me.isMyTurn;
    const wasMyTurn = prevIsMyTurnRef.current;
    prevIsMyTurnRef.current = nowMyTurn;

    if (nowMyTurn && !wasMyTurn) {
      lastTickSecRef.current = null;
      triggerHaptic([45, 30, 45]);
      setTimeout(() => wordInputRef.current?.focus(), 40);
    }

    if (typeof document !== "undefined") {
      document.title = nowMyTurn
        ? "¡TU TURNO! · Basta!"
        : `Basta! (${room.code}) · Jogo`;
    }
  }, [room, soundEnabled]);

  // Smooth local countdown ticker + server expiration check
  useEffect(() => {
    if (
      !room ||
      room.phase !== "playing" ||
      room.isPaused ||
      room.turnEndsAt === null
    ) {
      return;
    }

    const turnEndsAt = room.turnEndsAt;
    const interval = setInterval(() => {
      const estServerNow = Date.now() + serverOffsetRef.current;
      setNowServerMs(estServerNow);
      const remaining = Math.max(0, turnEndsAt - estServerNow);
      const secCeil = Math.ceil(remaining / 1000);

      if (remaining > 0 && secCeil <= 3 && secCeil !== lastTickSecRef.current) {
        lastTickSecRef.current = secCeil;
        playBastaTick(soundEnabled, secCeil);
        if (room.me.isMyTurn) {
          triggerHaptic(18);
        }
      }

      if (
        remaining <= 0 &&
        Date.now() - lastClockCheckRef.current > 450
      ) {
        lastClockCheckRef.current = Date.now();
        void sendAction({ type: "check_clock" }, true);
      }
    }, 100);

    const safetyPoll = setInterval(() => {
      void sendAction({ type: "check_clock" }, true);
    }, 2000);

    return () => {
      clearInterval(interval);
      clearInterval(safetyPoll);
    };
  }, [room, sendAction, soundEnabled]);

  const handlePressLetter = useCallback(
    (letter: string, word?: string) => {
      if (!room || room.phase !== "playing" || room.isPaused || !room.me.isMyTurn) {
        return;
      }
      if (isActing) return;
      const normalized = normalizeFirstLetter(letter);
      if (!room.activeLetters.includes(normalized)) return;
      if (room.usedLetters.includes(normalized)) return;

      playBastaClick(soundEnabled);
      triggerHaptic(12);
      lastTickSecRef.current = null;
      const cleanWord = word?.trim() || undefined;
      setWordDraft("");
      void sendAction({
        type: "press_letter",
        letter: normalized,
        word: cleanWord,
      });
    },
    [isActing, room, sendAction, soundEnabled]
  );

  // Physical keyboard support (A-Z / Ñ) only when it's your turn and not typing in an input
  useEffect(() => {
    if (!room || room.phase !== "playing" || room.isPaused || !room.me.isMyTurn) {
      return;
    }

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
      const key = normalizeFirstLetter(e.key);
      if (e.key.length === 1 && room.activeLetters.includes(key)) {
        e.preventDefault();
        handlePressLetter(key);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handlePressLetter, room]);

  const handleWordSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = wordDraft.trim();
    if (!trimmed) return;
    const first = normalizeFirstLetter(trimmed);
    handlePressLetter(first, trimmed);
  };

  const handleJoinSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setJoinError(null);
    const trimmed = nickname.trim();
    if (trimmed.length < 2) {
      setJoinError("Escribe un nombre de al menos 2 caracteres.");
      return;
    }
    setIsJoining(true);
    try {
      const res = await fetch(`/api/basta/rooms/${encoded}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });
      const data = (await res.json()) as {
        playerToken?: string;
        view?: BastaPlayerView;
        partySession?: AutoPartySessionPayload;
        error?: string;
      };
      if (!res.ok || !data.playerToken || !data.view) {
        throw new Error(data.error || "No se pudo unir a la sala.");
      }
      playBastaClick(soundEnabled);
      saveAutoPartySession(data.partySession);
      setClientStorageItem(storageKey, data.playerToken);
      setData(data.view);
    } catch (err) {
      setJoinError(err instanceof Error ? err.message : "Error al unirse.");
    } finally {
      setIsJoining(false);
    }
  };

  const handleCopyLink = () => {
    if (!joinUrl) return;
    navigator.clipboard.writeText(joinUrl).catch(() => {});
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleUpdateConfig = (partial: Partial<BastaRoomConfig>) => {
    if (!room || !room.me.isCreator) return;
    playBastaClick(soundEnabled);
    void sendAction({ type: "update_config", config: partial });
  };

  const togglePack = (packId: BastaPackId) => {
    if (!room || !room.me.isCreator) return;
    const current = room.config.selectedPacks;
    const next = current.includes(packId)
      ? current.filter((id) => id !== packId)
      : [...current, packId];
    handleUpdateConfig({ selectedPacks: next });
  };

  const handleAddCustomCategory = (e: FormEvent) => {
    e.preventDefault();
    if (!room || !room.me.isCreator) return;
    const clean = customInput.trim();
    if (!clean) return;
    if (
      room.config.customCategories.some(
        (c) => c.toLowerCase() === clean.toLowerCase()
      )
    ) {
      setCustomInput("");
      return;
    }
    handleUpdateConfig({
      customCategories: [...room.config.customCategories, clean],
    });
    setCustomInput("");
  };

  const rankedPlayers = useMemo(() => {
    if (!room) return [];
    const copy = [...room.players];
    if (room.config.mode === "lives") {
      return copy.sort((a, b) => {
        if (b.lives !== a.lives) return b.lives - a.lives;
        return b.wordsCount - a.wordsCount;
      });
    }
    return copy.sort((a, b) => {
      if (a.penalties !== b.penalties) return a.penalties - b.penalties;
      return b.wordsCount - a.wordsCount;
    });
  }, [room]);

  const mostUsedLetter = useMemo(() => {
    if (!room) return null;
    let bestLetter = "—";
    let bestCount = 0;
    for (const [letter, count] of Object.entries(room.letterUsage)) {
      if (count > bestCount) {
        bestCount = count;
        bestLetter = letter;
      }
    }
    return bestCount > 0 ? { letter: bestLetter, count: bestCount } : null;
  }, [room]);

  if (!tokenChecked || (playerToken && isLoading && !room)) {
    return (
      <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
        <TopNav title={`Basta! · ${code}`} showBackToLobby />
        <div className="flex flex-1 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" />
        </div>
      </div>
    );
  }

  if (!playerToken || !room) {
    return (
      <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
        <TopNav title={`Basta! · ${code}`} showBackToLobby />
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-10">
          <form
            onSubmit={handleJoinSubmit}
            className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm"
          >
            <div className="flex items-center justify-between">
              <span className="rounded-lg bg-[#18181B] px-2.5 py-1 font-mono text-xs font-bold tracking-widest text-white">
                {code}
              </span>
              <span className="text-xs font-medium text-[#71717A]">
                Basta! Online
              </span>
            </div>

            <h1 className="mt-4 text-xl font-bold text-[#09090B]">
              Unirme a la Sala
            </h1>
            <p className="mt-1 text-xs text-[#71717A]">
              Cada jugador verá el tablero y el reloj en tiempo real en su
              propia pantalla.
            </p>

            {syncError || joinError ? (
              <div className="mt-4 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-[#DC2626]">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{joinError || syncError}</span>
              </div>
            ) : null}

            <label className="mt-4 block text-xs font-semibold text-[#09090B]">
              Tu nombre
            </label>
            <div className="mt-1.5 flex items-center gap-1.5">
              <input
                type="text"
                maxLength={20}
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="Ej. Mariana"
                className="w-full rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-2.5 text-sm text-[#09090B] focus:border-[#2563EB] focus:bg-white focus:outline-none"
              />
              <RandomNickButton
                currentValue={nickname}
                onPick={setNickname}
                compact
              />
            </div>

            <button
              type="submit"
              disabled={isJoining}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#18181B] px-4 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-60"
            >
              {isJoining ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ArrowRight className="h-4 w-4" />
              )}
              <span>Entrar</span>
            </button>
          </form>
        </main>
      </div>
    );
  }

  // Compute synchronized remaining time cleanly from server timestamps
  const turnTotalMs = room.config.turnSeconds * 1000;
  const timeLeftMs = room.isPaused
    ? room.pausedRemainingMs ?? turnTotalMs
    : room.turnEndsAt !== null
      ? Math.max(0, room.turnEndsAt - Math.max(nowServerMs, room.serverNow - 1500))
      : turnTotalMs;
  const secondsDisplay = Math.ceil(timeLeftMs / 1000);
  const progressPct = Math.max(
    0,
    Math.min(100, (timeLeftMs / turnTotalMs) * 100)
  );
  const isCriticalTime =
    room.phase === "playing" && !room.isPaused && secondsDisplay <= 3;

  const draftPreviewLetter = wordDraft.trim()
    ? normalizeFirstLetter(wordDraft)
    : "";
  const draftLetterValid = Boolean(
    draftPreviewLetter &&
      room.activeLetters.includes(draftPreviewLetter) &&
      !room.usedLetters.includes(draftPreviewLetter)
  );

  const canChallenge =
    room.phase === "playing" &&
    Boolean(room.lastMove) &&
    room.lastMove?.playerId !== room.me.id &&
    (room.config.mode === "fiesta" ||
      (!room.me.eliminated && room.me.lives > 0));

  const activePlayer =
    room.players.find((p) => p.id === room.currentPlayerId) ?? null;

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <TopNav title={`Basta! · ${code}`} showBackToLobby />

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-5 px-4 py-6 sm:px-6">
        {/* Live Room Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white px-4 py-3 shadow-sm">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center rounded-lg bg-[#18181B] px-2.5 py-1 font-mono text-xs font-bold tracking-widest text-white">
              {room.code}
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#71717A]">
              <span
                className={`h-2 w-2 rounded-full ${
                  isConnected ? "bg-emerald-500" : "bg-amber-500"
                }`}
              />
              {isConnected ? "En vivo" : "Reconectando"}
            </span>
            <span className="text-xs font-medium text-[#09090B]">
              {room.me.name}
              {room.roundNumber > 0
                ? room.config.mode === "fiesta"
                  ? ` · Ronda ${room.roundNumber}/${room.config.fiestaRounds}`
                  : ` · Ronda #${room.roundNumber}`
                : ""}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSoundEnabled((v) => !v)}
              title={soundEnabled ? "Silenciar sonidos" : "Activar sonidos"}
              className="inline-flex items-center justify-center rounded-lg border border-zinc-200 bg-white p-1.5 text-[#71717A] hover:text-[#09090B]"
            >
              {soundEnabled ? (
                <Volume2 className="h-3.5 w-3.5 text-[#2563EB]" />
              ) : (
                <VolumeX className="h-3.5 w-3.5" />
              )}
            </button>

            {room.phase !== "lobby" && room.me.isCreator ? (
              <button
                type="button"
                onClick={() => sendAction({ type: "reset_to_lobby" })}
                disabled={isActing}
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-[#71717A] hover:text-[#09090B] disabled:opacity-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Lobby</span>
              </button>
            ) : null}

            {!party || party.me.isLeader ? (
              <button
                type="button"
                onClick={() => {
                  if (party?.me.isLeader) {
                    void returnPartyToLobby();
                  } else {
                    void sendAction({ type: "leave" });
                  }
                }}
                disabled={isActing}
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-[#71717A] hover:text-[#DC2626] disabled:opacity-50"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Salir</span>
              </button>
            ) : null}
          </div>
        </div>

        {actionError ? (
          <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-[#DC2626]">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{actionError}</span>
          </div>
        ) : null}

        {/* ==================== PHASE: LOBBY ==================== */}
        {room.phase === "lobby" && (
          <>
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* LEFT: Rules & Packs */}
              <section className="space-y-5 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-6 lg:col-span-7">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold text-[#09090B]">
                      Packs de Categorías y Reglas
                    </h2>
                    <p className="mt-0.5 text-xs text-[#71717A]">
                      {room.me.isCreator
                        ? "Combina los packs que prefieras o añade categorías propias."
                        : "El anfitrión está configurando la partida."}
                    </p>
                  </div>
                  <span className="rounded-md border border-zinc-200 bg-[#F8FAFC] px-2.5 py-1 text-xs font-semibold tabular-nums text-[#09090B]">
                    {room.availableCategoriesCount} categorías
                  </span>
                </div>

                {/* Packs Grid */}
                <div className="space-y-2.5">
                  <div className="grid grid-cols-1 gap-2 rounded-xl border border-zinc-200/90 bg-[#F8FAFC] p-2 sm:grid-cols-2">
                    {BASTA_CATEGORY_PACKS.map((pack) => {
                      const active = room.config.selectedPacks.includes(pack.id);
                      return (
                        <button
                          key={pack.id}
                          type="button"
                          disabled={!room.me.isCreator}
                          onClick={() => togglePack(pack.id)}
                          className={`flex items-start justify-between gap-2 rounded-lg border px-3 py-2.5 text-left transition-all disabled:cursor-default ${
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

                  {room.me.isCreator && (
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
                      {room.config.customCategories.length > 0 && (
                        <span className="text-[11px] text-[#71717A]">
                          {room.config.customCategories.length} personalizada(s)
                        </span>
                      )}
                    </div>
                  )}

                  {room.me.isCreator && showCustomInput && (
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

                  {room.config.customCategories.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {room.config.customCategories.map((cat) => (
                        <span
                          key={cat}
                          className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-medium text-[#2563EB]"
                        >
                          <span>{cat}</span>
                          {room.me.isCreator && (
                            <button
                              type="button"
                              onClick={() =>
                                handleUpdateConfig({
                                  customCategories:
                                    room.config.customCategories.filter(
                                      (c) => c !== cat
                                    ),
                                })
                              }
                              className="rounded-full p-0.5 hover:bg-blue-100"
                              aria-label={`Quitar ${cat}`}
                            >
                              <X className="h-3 w-3" />
                            </button>
                          )}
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
                        { sec: 8 as BastaTurnSeconds, label: "8s · Pánico" },
                        { sec: 10 as BastaTurnSeconds, label: "10s · Clásico" },
                        { sec: 15 as BastaTurnSeconds, label: "15s · Relajado" },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.sec}
                        type="button"
                        disabled={!room.me.isCreator}
                        onClick={() =>
                          handleUpdateConfig({ turnSeconds: opt.sec })
                        }
                        className={`rounded-md py-2 text-xs font-semibold transition-colors disabled:cursor-default ${
                          room.config.turnSeconds === opt.sec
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
                        disabled={!room.me.isCreator}
                        onClick={() => handleUpdateConfig({ mode: "lives" })}
                        className={`inline-flex items-center justify-center gap-1 rounded-md py-2 text-xs font-semibold transition-colors disabled:cursor-default ${
                          room.config.mode === "lives"
                            ? "bg-white text-[#09090B] shadow-sm"
                            : "text-[#71717A] hover:text-[#09090B]"
                        }`}
                      >
                        <Heart className="h-3.5 w-3.5" />
                        <span>Vidas</span>
                      </button>
                      <button
                        type="button"
                        disabled={!room.me.isCreator}
                        onClick={() => handleUpdateConfig({ mode: "fiesta" })}
                        className={`inline-flex items-center justify-center gap-1 rounded-md py-2 text-xs font-semibold transition-colors disabled:cursor-default ${
                          room.config.mode === "fiesta"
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
                      {room.config.mode === "lives"
                        ? "Vidas por jugador"
                        : "Cantidad de rondas"}
                    </p>
                    <div className="mt-2 grid grid-cols-3 gap-1.5 rounded-lg bg-[#F4F4F5] p-1">
                      {room.config.mode === "lives"
                        ? ([1, 3, 5] as BastaLivesOption[]).map((v) => (
                            <button
                              key={v}
                              type="button"
                              disabled={!room.me.isCreator}
                              onClick={() =>
                                handleUpdateConfig({ livesCount: v })
                              }
                              className={`rounded-md py-2 text-xs font-semibold transition-colors disabled:cursor-default ${
                                room.config.livesCount === v
                                  ? "bg-white text-[#09090B] shadow-sm"
                                  : "text-[#71717A] hover:text-[#09090B]"
                              }`}
                            >
                              {v} {v === 1 ? "vida" : "vidas"}
                            </button>
                          ))
                        : ([5, 10, 15] as BastaFiestaRoundsOption[]).map(
                            (r) => (
                              <button
                                key={r}
                                type="button"
                                disabled={!room.me.isCreator}
                                onClick={() =>
                                  handleUpdateConfig({ fiestaRounds: r })
                                }
                                className={`rounded-md py-2 text-xs font-semibold transition-colors disabled:cursor-default ${
                                  room.config.fiestaRounds === r
                                    ? "bg-white text-[#09090B] shadow-sm"
                                    : "text-[#71717A] hover:text-[#09090B]"
                                }`}
                              >
                                {r} rondas
                              </button>
                            )
                          )}
                    </div>
                  </div>
                </div>

                {/* Exclude Difficult */}
                <label
                  className={`flex items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-[#F8FAFC] px-4 py-3 ${
                    room.me.isCreator ? "cursor-pointer" : "opacity-80"
                  }`}
                >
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
                    disabled={!room.me.isCreator}
                    checked={room.config.excludeDifficult}
                    onChange={(e) =>
                      handleUpdateConfig({ excludeDifficult: e.target.checked })
                    }
                    className="h-4 w-4 rounded border-zinc-300 text-[#2563EB] focus:ring-[#2563EB]"
                  />
                </label>
              </section>

              {/* RIGHT: Players + QR + Start */}
              <aside className="flex flex-col justify-between gap-5 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-6 lg:col-span-5">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="flex items-center gap-2 text-base font-semibold text-[#09090B]">
                      <Users className="h-4 w-4 text-[#2563EB]" />
                      <span>Jugadores ({room.players.length}/12)</span>
                    </h2>
                    <button
                      type="button"
                      onClick={handleCopyLink}
                      className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-[#F8FAFC] px-2.5 py-1 text-xs font-semibold text-[#09090B] hover:bg-zinc-100"
                    >
                      {copiedLink ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                          <span>Copiado</span>
                        </>
                      ) : (
                        <>
                          <Keyboard className="h-3.5 w-3.5 text-[#71717A]" />
                          <span>Copiar link</span>
                        </>
                      )}
                    </button>
                  </div>

                  {qrDataUrl && (
                    <div className="flex flex-col items-center rounded-xl border border-zinc-200 bg-[#F8FAFC] p-3">
                      <img
                        src={qrDataUrl}
                        alt={`QR para sala ${room.code}`}
                        className="h-36 w-36 rounded-lg bg-white p-1"
                      />
                      <p className="mt-2 font-mono text-xs font-bold tracking-widest text-[#09090B]">
                        {room.code}
                      </p>
                      <p className="text-[11px] text-[#71717A]">
                        Escanea para unirte desde otro celular
                      </p>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    {room.players.map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-2"
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-[#09090B]">
                            {p.name}
                          </span>
                          {p.isCreator && (
                            <span className="inline-flex items-center gap-1 rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                              <Crown className="h-2.5 w-2.5" />
                              <span>Host</span>
                            </span>
                          )}
                          {p.id === room.me.id && (
                            <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-[#2563EB]">
                              Tú
                            </span>
                          )}
                        </div>

                        {room.me.isCreator && p.id !== room.me.id && (
                          <button
                            type="button"
                            onClick={() =>
                              sendAction({
                                type: "kick_player",
                                playerId: p.id,
                              })
                            }
                            title="Expulsar jugador"
                            className="rounded p-1 text-zinc-400 hover:bg-zinc-200/70 hover:text-[#DC2626]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="border-t border-zinc-100 pt-4">
                  {room.me.isCreator ? (
                    <>
                      <button
                        type="button"
                        disabled={
                          isActing || room.availableCategoriesCount === 0
                        }
                        onClick={() => sendAction({ type: "start_match" })}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#18181B] px-5 py-3 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
                      >
                        <Play className="h-4 w-4" />
                        <span>Iniciar Basta!</span>
                      </button>
                      {room.players.length < 2 && (
                        <p className="mt-2 text-center text-[11px] text-[#71717A]">
                          Puedes probar en solitario o esperar a más jugadores.
                        </p>
                      )}
                    </>
                  ) : (
                    <div className="rounded-xl border border-zinc-200 bg-[#F8FAFC] px-4 py-3 text-center text-xs font-medium text-[#71717A]">
                      Esperando a que el anfitrión inicie la partida…
                    </div>
                  )}
                </div>
              </aside>
            </div>

            <GameHowToPlay gameId="basta" />
          </>
        )}

        {/* ==================== PHASE: RESULTS ==================== */}
        {room.phase === "results" && (
          <section className="mx-auto w-full max-w-3xl rounded-2xl border border-zinc-200 bg-white p-6 text-center shadow-sm sm:p-8">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-zinc-200 bg-[#F8FAFC] text-[#2563EB]">
              <Trophy className="h-6 w-6" />
            </div>
            <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-[#71717A]">
              {room.config.mode === "lives"
                ? "Último sobreviviente"
                : `Podio Modo Fiesta (${room.config.fiestaRounds} rondas)`}
            </p>
            <h1 className="mt-1 text-3xl font-bold tracking-tight text-[#09090B]">
              {rankedPlayers[0]?.name ?? "Partida finalizada"}
            </h1>
            {rankedPlayers[0] && (
              <p className="mt-1.5 text-sm text-[#71717A]">
                {room.config.mode === "lives"
                  ? `Ganó con ${rankedPlayers[0].lives} ${rankedPlayers[0].lives === 1 ? "vida" : "vidas"} y ${rankedPlayers[0].wordsCount} palabras.`
                  : `Terminó en 1.er lugar con ${rankedPlayers[0].penalties} ${rankedPlayers[0].penalties === 1 ? "penitencia" : "penitencias"} y ${rankedPlayers[0].wordsCount} palabras.`}
              </p>
            )}

            <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-zinc-200 bg-[#F8FAFC] p-4">
                <p className="text-[11px] font-medium text-[#71717A]">
                  Palabras acertadas
                </p>
                <p className="mt-1 text-2xl font-bold tabular-nums text-[#09090B]">
                  {room.totalWords}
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
                  {room.longestRound.count > 0
                    ? `${room.longestRound.count} letras`
                    : "—"}
                </p>
                {room.longestRound.category && (
                  <p className="mt-0.5 truncate text-[10px] text-[#71717A]">
                    {room.longestRound.category}
                  </p>
                )}
              </div>
            </div>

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
                    {room.config.mode === "lives"
                      ? `${p.lives} ${p.lives === 1 ? "vida" : "vidas"}`
                      : `${p.penalties} ${p.penalties === 1 ? "trago" : "tragos"}`}
                  </span>
                </div>
              ))}
            </div>

            {room.me.isCreator ? (
              <div className="mt-7 flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  disabled={isActing}
                  onClick={() => sendAction({ type: "start_match" })}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#18181B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800"
                >
                  <Play className="h-4 w-4" />
                  <span>Revancha Rápida</span>
                </button>
                <button
                  type="button"
                  disabled={isActing}
                  onClick={() => sendAction({ type: "reset_to_lobby" })}
                  className="inline-flex items-center gap-2 rounded-xl border border-zinc-200 bg-white px-5 py-2.5 text-sm font-semibold text-[#09090B] hover:bg-zinc-50"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Volver al Lobby</span>
                </button>
              </div>
            ) : (
              <p className="mt-6 text-xs text-[#71717A]">
                Esperando a que el anfitrión inicie la revancha o vuelva al
                lobby…
              </p>
            )}
          </section>
        )}

        {/* ==================== PHASE: PLAYING / ROUND END ==================== */}
        {(room.phase === "playing" || room.phase === "round_end") && (
          <>
            <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded-md border border-zinc-200 bg-[#F8FAFC] px-2.5 py-1 font-mono text-xs font-semibold text-[#71717A]">
                    {room.config.mode === "fiesta"
                      ? `Ronda ${room.roundNumber} / ${room.config.fiestaRounds}`
                      : `Ronda #${room.roundNumber}`}
                  </span>
                  <span className="text-xs font-medium text-[#71717A]">
                    {room.usedLetters.length} / {room.activeLetters.length}{" "}
                    letras usadas
                  </span>
                </div>

                {(room.me.isCreator || room.me.isMyTurn) && (
                  <button
                    type="button"
                    disabled={
                      room.usedLetters.length > 0 ||
                      room.phase !== "playing" ||
                      isActing
                    }
                    onClick={() => sendAction({ type: "skip_category" })}
                    title={
                      room.usedLetters.length > 0
                        ? "Solo se puede saltar antes de usar la primera letra"
                        : "Cambiar a otra categoría"
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-[#71717A] transition-colors hover:border-zinc-300 hover:text-[#09090B] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <SkipForward className="h-3.5 w-3.5" />
                    <span>Saltar categoría</span>
                  </button>
                )}
              </div>

              <h1 className="mt-4 text-center text-2xl font-bold tracking-tight text-[#09090B] sm:text-3xl">
                {room.currentCategory}
              </h1>

              {/* Turn + Timer Bar */}
              <div
                className={`mt-5 rounded-xl border p-4 transition-colors ${
                  room.me.isMyTurn && room.phase === "playing" && !room.isPaused
                    ? "border-[#2563EB] bg-blue-50/40"
                    : "border-zinc-200 bg-[#F8FAFC]"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-wider text-[#71717A]">
                      {room.me.isMyTurn && room.phase === "playing"
                        ? "¡Es tu turno!"
                        : "Turno actual"}
                    </p>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2.5">
                      <span
                        className={`text-xl font-bold sm:text-2xl ${
                          room.me.isMyTurn && room.phase === "playing"
                            ? "text-[#2563EB]"
                            : "text-[#09090B]"
                        }`}
                      >
                        {room.me.isMyTurn && room.phase === "playing"
                          ? `${room.me.name}, responde ahora`
                          : `Turno de ${activePlayer?.name ?? "—"}`}
                      </span>
                      {activePlayer && room.config.mode === "lives" ? (
                        <span className="inline-flex items-center gap-1">
                          {Array.from({ length: room.config.livesCount }).map(
                            (_, idx) => (
                              <Heart
                                key={idx}
                                className={`h-4 w-4 ${
                                  idx < activePlayer.lives
                                    ? "fill-[#DC2626] text-[#DC2626]"
                                    : "text-zinc-300"
                                }`}
                              />
                            )
                          )}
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

                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-zinc-200">
                  <div
                    className={`h-full rounded-full transition-all duration-100 ${
                      isCriticalTime ? "bg-[#DC2626]" : "bg-[#2563EB]"
                    }`}
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>

              {/* Players Strip */}
              <div className="mt-4 flex flex-wrap gap-1.5">
                {room.players.map((p) => {
                  const isCurrent = p.id === room.currentPlayerId;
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
                      <span>
                        {p.name}
                        {p.id === room.me.id ? " (Tú)" : ""}
                      </span>
                      <span
                        className={`font-mono text-[10px] font-bold ${
                          isCurrent ? "text-zinc-200" : "text-[#71717A]"
                        }`}
                      >
                        {room.config.mode === "lives"
                          ? `♥${p.lives}`
                          : `${p.penalties}p`}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Letter Board */}
            <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-6">
              {/* Optional Word Input when it's your turn */}
              {room.phase === "playing" && room.me.isMyTurn && (
                <form
                  onSubmit={handleWordSubmit}
                  className="mb-4 flex flex-col gap-2 rounded-xl border border-zinc-200 bg-[#F8FAFC] p-3 sm:flex-row sm:items-center"
                >
                  <input
                    ref={wordInputRef}
                    type="text"
                    maxLength={48}
                    disabled={room.isPaused || isActing}
                    value={wordDraft}
                    onChange={(e) => setWordDraft(e.target.value)}
                    placeholder="Opcional: escribe tu palabra (Enter bloquea su letra inicial)"
                    className="flex-1 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-[#09090B] placeholder:text-zinc-400 focus:border-[#2563EB] focus:outline-none disabled:opacity-60"
                  />
                  <button
                    type="submit"
                    disabled={room.isPaused || isActing || !draftLetterValid}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#18181B] px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>
                      {draftPreviewLetter && draftLetterValid
                        ? `Enviar (${draftPreviewLetter})`
                        : "Enviar"}
                    </span>
                  </button>
                </form>
              )}

              <div className="grid grid-cols-5 gap-2 sm:grid-cols-7 sm:gap-2.5">
                {room.activeLetters.map((letter) => {
                  const isUsed = room.usedLetters.includes(letter);
                  const isLast = room.lastMove?.letter === letter;
                  const isHighlighted =
                    room.me.isMyTurn &&
                    room.phase === "playing" &&
                    !room.isPaused &&
                    !isUsed &&
                    draftPreviewLetter === letter;
                  const disabled =
                    isUsed ||
                    room.phase !== "playing" ||
                    room.isPaused ||
                    !room.me.isMyTurn ||
                    isActing;

                  return (
                    <button
                      key={letter}
                      type="button"
                      disabled={disabled}
                      onClick={() => handlePressLetter(letter)}
                      className={`flex aspect-square items-center justify-center rounded-xl border text-xl font-bold transition-all sm:text-2xl ${
                        isUsed
                          ? isLast
                            ? "border-zinc-300 bg-[#F4F4F5] text-[#A1A1AA] line-through"
                            : "border-zinc-200/70 bg-[#F4F4F5] text-[#A1A1AA] line-through"
                          : isHighlighted
                            ? "border-[#2563EB] bg-[#2563EB] text-white"
                            : room.me.isMyTurn && room.phase === "playing"
                              ? "border-[#E4E4E7] bg-white text-[#09090B] hover:border-[#2563EB] hover:bg-blue-50/40 active:scale-95 disabled:opacity-60"
                              : "border-zinc-200 bg-white text-[#71717A] opacity-75"
                      }`}
                    >
                      {letter}
                    </button>
                  );
                })}
              </div>

              {/* Controls Footer */}
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-4">
                <div className="text-xs text-[#71717A]">
                  {room.isPaused ? (
                    <span className="font-semibold text-[#2563EB]">
                      Reloj en pausa
                      {room.pausedByName ? ` por ${room.pausedByName}` : ""}…
                    </span>
                  ) : room.lastMove ? (
                    <span>
                      Última jugada:{" "}
                      <strong className="text-[#09090B]">
                        {room.lastMove.letter}
                      </strong>{" "}
                      por{" "}
                      <strong className="text-[#09090B]">
                        {room.lastMove.playerName}
                      </strong>
                      {room.lastMove.word ? (
                        <>
                          {" "}
                          — «
                          <strong className="text-[#09090B]">
                            {room.lastMove.word}
                          </strong>
                          »
                        </>
                      ) : null}
                    </span>
                  ) : room.me.isMyTurn ? (
                    <span>
                      Di una palabra y toca su letra (o presiona A–Z en PC).
                    </span>
                  ) : (
                    <span>
                      Esperando a{" "}
                      <strong className="text-[#09090B]">
                        {activePlayer?.name ?? "—"}
                      </strong>
                      …
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={room.phase !== "playing" || isActing}
                    onClick={() => sendAction({ type: "toggle_pause" })}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#09090B] hover:bg-zinc-50 disabled:opacity-45"
                  >
                    {room.isPaused ? (
                      <>
                        <Play className="h-3.5 w-3.5 text-[#2563EB]" />
                        <span>Reanudar</span>
                      </>
                    ) : (
                      <>
                        <Pause className="h-3.5 w-3.5" />
                        <span>Pausar</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={!canChallenge || isActing}
                    onClick={() => sendAction({ type: "challenge_last_move" })}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-[#DC2626] hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Flag className="h-3.5 w-3.5" />
                    <span>
                      {room.hasChallengedLastMove
                        ? `Impugnado (${room.challengeVoteCount}/${room.challengeRequiredCount})`
                        : room.challengeVoteCount > 0
                          ? `¡Impugnar! (${room.challengeVoteCount}/${room.challengeRequiredCount})`
                          : "¡Impugnar última!"}
                    </span>
                  </button>
                </div>
              </div>
            </section>
          </>
        )}
      </main>

      {/* ==================== ROUND END MODAL ==================== */}
      {room.phase === "round_end" && room.roundEnd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4">
          <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 text-center shadow-lg">
            {room.roundEnd.kind === "timeout" && (
              <>
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-[#DC2626]">
                  <Clock className="h-6 w-6" />
                </div>
                <h2 className="mt-4 text-xl font-bold text-[#09090B]">
                  ¡Se acabó el tiempo para {room.roundEnd.loserName}!
                </h2>
                <p className="mt-1.5 text-sm text-[#71717A]">
                  {room.config.mode === "lives"
                    ? `${room.roundEnd.loserName} pierde 1 vida.`
                    : `${room.roundEnd.loserName} suma +1 penitencia / trago.`}
                </p>
              </>
            )}

            {room.roundEnd.kind === "board_cleared" && (
              <>
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-[#2563EB]">
                  <Sparkles className="h-6 w-6" />
                </div>
                <h2 className="mt-4 text-xl font-bold text-[#09090B]">
                  ¡Tablero completado!
                </h2>
                <p className="mt-1.5 text-sm text-[#71717A]">
                  Completaron las {room.roundEnd.wordsInRound} letras de «
                  {room.currentCategory}». Nadie pierde vida ni suma
                  penitencia.
                </p>
              </>
            )}

            {room.roundEnd.kind === "challenge" && (
              <>
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-[#DC2626]">
                  <Flag className="h-6 w-6" />
                </div>
                <h2 className="mt-4 text-xl font-bold text-[#09090B]">
                  Letra {room.roundEnd.letter} anulada
                </h2>
                <p className="mt-1.5 text-sm text-[#71717A]">
                  {room.roundEnd.word ? `«${room.roundEnd.word}» · ` : ""}
                  {room.roundEnd.offenderName}{" "}
                  {room.config.mode === "lives"
                    ? "perdió 1 vida"
                    : "sumó +1 penitencia / trago"}
                  .
                </p>
              </>
            )}

            {room.me.isCreator ? (
              <button
                type="button"
                disabled={isActing}
                onClick={() => sendAction({ type: "next_round" })}
                className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#18181B] px-5 py-3 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
              >
                <Play className="h-4 w-4" />
                <span>
                  {room.roundEnd.kind !== "board_cleared" &&
                  room.roundEnd.matchWillEnd
                    ? "Ver Resultados"
                    : room.roundEnd.kind === "board_cleared"
                      ? "Nueva Categoría"
                      : "Siguiente Ronda"}
                </span>
              </button>
            ) : (
              <p className="mt-6 rounded-xl border border-zinc-200 bg-[#F8FAFC] px-4 py-3 text-xs font-medium text-[#71717A]">
                Esperando a que el anfitrión continúe…
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
