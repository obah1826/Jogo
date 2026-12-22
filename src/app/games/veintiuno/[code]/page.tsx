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
  Coins,
  Copy,
  Crown,
  EyeOff,
  Layers,
  Loader2,
  Lock,
  LogOut,
  Play,
  RotateCcw,
  Settings2,
  Spade,
  Trash2,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from "lucide-react";
import { TopNav } from "@/components/layout/TopNav";
import { GameHowToPlay } from "@/components/layout/GameHowToPlay";
import { useParty } from "@/components/party/PartyProvider";
import { RandomNickButton } from "@/components/ui/RandomNickButton";
import {
  AceValueSelectorBar,
  formatCredits,
  HandStatusBadge,
  OutcomeBadge,
  PlayingCardView,
} from "@/components/veintiuno/PlayingCardView";
import { pickRandomNick } from "@/data/randomNicks";
import {
  playBlackjackBustSound,
  playBlackjackWinSound,
  playCardDealSound,
  playChipClickSound,
} from "@/lib/blackjackAudio";
import {
  clampPlayerBet,
  getBetBounds,
  InitialCreditsOption,
  MaxRoundsOption,
  MinBetOption,
} from "@/lib/blackjackEngine";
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
import {
  VeintiunoActionPayload,
  VeintiunoPlayerPublic,
  VeintiunoPlayerView,
  VeintiunoRoomConfig,
} from "@/lib/veintiunoTypes";

function rankPlayersForPodium(
  players: VeintiunoPlayerPublic[]
): VeintiunoPlayerPublic[] {
  return [...players].sort((a, b) => {
    if (b.credits !== a.credits) return b.credits - a.credits;
    const elimA = a.eliminatedAtRound ?? Number.MAX_SAFE_INTEGER;
    const elimB = b.eliminatedAtRound ?? Number.MAX_SAFE_INTEGER;
    if (elimB !== elimA) return elimB - elimA;
    if (b.biggestWin !== a.biggestWin) return b.biggestWin - a.biggestWin;
    if (b.blackjacksCount !== a.blackjacksCount) {
      return b.blackjacksCount - a.blackjacksCount;
    }
    return b.bestStreak - a.bestStreak;
  });
}

export default function VeintiunoRoomPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
          <TopNav title="21 (Blackjack)" showBackToLobby />
          <div className="flex flex-1 items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" />
          </div>
        </div>
      }
    >
      <VeintiunoRoomContent />
    </Suspense>
  );
}

function VeintiunoRoomContent() {
  const params = useParams<{ code: string }>();
  const router = useRouter();
  const { party, returnPartyToLobby } = useParty();
  const code = (params.code ?? "").toUpperCase();

  const storageKey = `jogo-veintiuno-player-${code}`;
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
  const [betOverride, setBetOverride] = useState<{
    round: number;
    amount: number;
  } | null>(null);

  const prevPhaseRef = useRef<string | null>(null);
  const prevCardCountRef = useRef<number>(0);
  const prevHandStatusRef = useRef<string | null>(null);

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
  } = useSseRoomSync<VeintiunoPlayerView>({
    fetchUrl: code ? `/api/veintiuno/rooms/${encoded}` : "",
    eventsUrl: code ? `/api/veintiuno/rooms/${encoded}/events` : "",
    token: playerToken,
    enabled: tokenChecked && Boolean(playerToken) && Boolean(code),
    onAuthInvalid: handleAuthInvalid,
  });

  const joinUrl = useMemo(() => {
    if (typeof window === "undefined") return "";
    return `${window.location.origin}/games/veintiuno/${code}`;
  }, [code]);

  useEffect(() => {
    if (!joinUrl) return;
    QRCode.toDataURL(joinUrl, {
      width: 220,
      margin: 1,
      color: { dark: "#09090B", light: "#FFFFFF" },
    })
      .then(setQrDataUrl)
      .catch(() => {});
  }, [joinUrl]);

  // Audio feedback on phase, status & card transitions
  useEffect(() => {
    if (!room) return;
    const prevPhase = prevPhaseRef.current;
    const myCardCount = room.me.hand?.cardCount ?? 0;
    const myStatus = room.me.hand?.status ?? null;

    if (prevPhase && prevPhase !== room.phase) {
      if (room.phase === "playing") {
        if (myStatus === "blackjack") {
          playBlackjackWinSound(soundEnabled, true);
        } else {
          playCardDealSound(soundEnabled);
        }
      } else if (room.phase === "settlement") {
        const outcome = room.me.hand?.outcome;
        if (outcome === "blackjack") {
          playBlackjackWinSound(soundEnabled, true);
        } else if (outcome === "win") {
          playBlackjackWinSound(soundEnabled, false);
        } else if (outcome === "lose") {
          playBlackjackBustSound(soundEnabled);
        }
      }
    } else if (room.phase === "playing") {
      if (myStatus === "bust" && prevHandStatusRef.current !== "bust") {
        playBlackjackBustSound(soundEnabled);
      } else if (myCardCount > prevCardCountRef.current) {
        playCardDealSound(soundEnabled);
      }
    }

    prevPhaseRef.current = room.phase;
    prevCardCountRef.current = myCardCount;
    prevHandStatusRef.current = myStatus;
  }, [room, soundEnabled]);

  const sendAction = useCallback(
    async (action: VeintiunoActionPayload) => {
      if (!playerToken || !code) return;
      setActionError(null);
      setIsActing(true);
      try {
        const res = await fetch(`/api/veintiuno/rooms/${encoded}/action`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-room-token": playerToken,
          },
          body: JSON.stringify({ action }),
        });
        const data = (await res.json()) as VeintiunoPlayerView & {
          error?: string;
          left?: boolean;
        };
        if (!res.ok) {
          throw new Error(data.error || "No se pudo ejecutar la acción.");
        }
        if (data.left) {
          setClientStorageItem(storageKey, null);
          router.push("/games/veintiuno");
          return;
        }
        setData(data);
      } catch (err) {
        setActionError(
          err instanceof Error ? err.message : "Error de conexión."
        );
      } finally {
        setIsActing(false);
      }
    },
    [code, encoded, playerToken, router, setData, storageKey]
  );

  const isMyTurn = Boolean(
    room &&
      room.phase === "playing" &&
      room.activeTurnPlayerId === room.me.id &&
      room.me.hand?.status === "playing"
  );

  const canMyHandDouble = Boolean(
    room &&
      isMyTurn &&
      room.config.allowDoubleDown &&
      room.me.hand &&
      room.me.hand.cards.length === 2 &&
      room.me.credits >= room.me.hand.bet
  );

  // Keyboard shortcuts during player's active turn (H = Hit, S = Stand, D = Double)
  useEffect(() => {
    if (!isMyTurn || isActing) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey
      ) {
        return;
      }
      const key = e.key.toUpperCase();
      if (key === "H") {
        e.preventDefault();
        triggerHaptic(12);
        void sendAction({ type: "hit" });
      } else if (key === "S") {
        e.preventDefault();
        triggerHaptic(12);
        void sendAction({ type: "stand" });
      } else if (key === "D" && canMyHandDouble) {
        e.preventDefault();
        playChipClickSound(soundEnabled);
        triggerHaptic(14);
        void sendAction({ type: "double_down" });
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [canMyHandDouble, isActing, isMyTurn, sendAction, soundEnabled]);

  const handleJoinRoom = async (e: FormEvent) => {
    e.preventDefault();
    setJoinError(null);
    const chosenName = nickname.trim() || pickRandomNick();
    if (!nickname.trim()) setNickname(chosenName);
    setIsJoining(true);
    try {
      const res = await fetch(`/api/veintiuno/rooms/${encoded}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: chosenName }),
      });
      const data = (await res.json()) as {
        playerToken?: string;
        view?: VeintiunoPlayerView;
        partySession?: AutoPartySessionPayload;
        error?: string;
      };
      if (!res.ok || !data.playerToken) {
        throw new Error(data.error || "No se pudo entrar a la sala.");
      }
      saveAutoPartySession(data.partySession);
      setClientStorageItem(storageKey, data.playerToken);
      if (data.view) setData(data.view);
    } catch (err) {
      setJoinError(err instanceof Error ? err.message : "Error al unirse.");
    } finally {
      setIsJoining(false);
    }
  };

  const handleCopyInviteLink = async () => {
    if (!joinUrl) return;
    try {
      await navigator.clipboard.writeText(joinUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleUpdateConfig = (patch: Partial<VeintiunoRoomConfig>) => {
    playChipClickSound(soundEnabled);
    void sendAction({ type: "update_config", config: patch });
  };

  const handleLeaveOrPartyReturn = async () => {
    if (party) {
      if (party.me.isLeader) {
        await returnPartyToLobby();
      }
      return;
    }
    await sendAction({ type: "leave" });
  };

  // =========================================================================
  // LOADING / JOIN GATE
  // =========================================================================
  if (!tokenChecked) {
    return (
      <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
        <TopNav title={`Sala ${code}`} showBackToLobby />
        <div className="flex flex-1 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" />
        </div>
      </div>
    );
  }

  if (!playerToken) {
    return (
      <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
        <TopNav title={`Sala ${code}`} showBackToLobby />
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-12">
          <form
            onSubmit={handleJoinRoom}
            className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-7"
          >
            <div className="flex items-center justify-between">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-zinc-200 bg-[#F8FAFC] text-[#09090B]">
                <Spade className="h-5 w-5" />
              </div>
              <span className="rounded-lg border border-zinc-200 bg-[#F8FAFC] px-2.5 py-1 font-mono text-xs font-bold tracking-widest text-[#09090B]">
                {code}
              </span>
            </div>

            <h1 className="mt-5 text-xl font-bold tracking-tight text-[#09090B]">
              Entrar a Mesa de 21
            </h1>
            <p className="mt-1.5 text-xs leading-relaxed text-[#71717A]">
              Escribe tu nombre para sentarte en la mesa online desde tu
              dispositivo.
            </p>

            {joinError ? (
              <div className="mt-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-[#DC2626]">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{joinError}</span>
              </div>
            ) : null}

            <div className="mt-5">
              <label className="block text-xs font-semibold text-[#09090B]">
                Tu nombre (o déjalo vacío para uno aleatorio)
              </label>
              <div className="mt-1.5 flex items-center gap-2">
                <input
                  type="text"
                  maxLength={20}
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  placeholder="Ej. Juanito 6 Brazos"
                  className="flex-1 rounded-xl border border-zinc-200 bg-[#F8FAFC] px-3.5 py-2.5 text-sm font-medium text-[#09090B] placeholder:text-zinc-400 focus:border-[#2563EB] focus:bg-white focus:outline-none"
                />
                <RandomNickButton
                  currentValue={nickname}
                  onPick={setNickname}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isJoining}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#18181B] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-zinc-800 disabled:opacity-50"
            >
              {isJoining ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  <span>Entrar a la mesa</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>
        </main>
      </div>
    );
  }

  if (isLoading && !room) {
    return (
      <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
        <TopNav title={`Sala ${code}`} showBackToLobby />
        <div className="flex flex-1 flex-col items-center justify-center gap-2">
          <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" />
          <p className="text-xs text-[#71717A]">Conectando con la mesa…</p>
        </div>
      </div>
    );
  }

  if (!room) {
    return (
      <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
        <TopNav title={`Sala ${code}`} showBackToLobby />
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-12">
          <div className="rounded-2xl border border-zinc-200 bg-white p-6 text-center shadow-sm">
            <AlertCircle className="mx-auto h-8 w-8 text-[#DC2626]" />
            <h1 className="mt-3 text-lg font-bold text-[#09090B]">
              Mesa no disponible
            </h1>
            <p className="mt-1.5 text-xs text-[#71717A]">
              {syncError ||
                "Esta sala no existe o expiró después de un periodo de inactividad."}
            </p>
            <button
              type="button"
              onClick={() => router.push("/games/veintiuno")}
              className="mt-5 inline-flex items-center justify-center rounded-xl bg-[#18181B] px-4 py-2.5 text-xs font-semibold text-white hover:bg-zinc-800"
            >
              Volver a 21 (Blackjack)
            </button>
          </div>
        </main>
      </div>
    );
  }

  const { me, config } = room;
  const activePlayers = room.players.filter(
    (p) => !p.eliminated && p.credits > 0
  );
  const activePlayersCount = activePlayers.length;
  const confirmedPlayersCount = activePlayers.filter(
    (p) => p.betConfirmed
  ).length;
  const pendingPlayerNames = activePlayers
    .filter((p) => !p.betConfirmed)
    .map((p) => p.name);
  const activeTurnPlayer =
    room.players.find((p) => p.id === room.activeTurnPlayerId) ?? null;

  const effectiveBetDraft =
    betOverride && betOverride.round === room.roundNumber
      ? clampPlayerBet(betOverride.amount, me.credits, config.minBet)
      : me.betDraft;
  const myBetBounds = getBetBounds(me.credits, config.minBet);

  const potVoting = room.potVoting;
  const rawPotVote =
    betOverride && betOverride.round === room.roundNumber
      ? betOverride.amount
      : me.betDraft;
  const effectivePotVote = potVoting
    ? Math.max(
        potVoting.minStake,
        Math.min(potVoting.maxStake, Math.floor(rawPotVote))
      )
    : me.betDraft;

  const phaseLabel =
    room.phase === "lobby"
      ? "Sala de espera"
      : room.phase === "betting"
        ? config.victoryMode === "rounds"
          ? `Ronda ${room.roundNumber}/${config.maxRounds} · Apuestas`
          : `Ronda ${room.roundNumber} · Apuestas`
        : room.phase === "playing"
          ? config.victoryMode === "rounds"
            ? `Ronda ${room.roundNumber}/${config.maxRounds} · En juego`
            : `Ronda ${room.roundNumber} · En juego`
          : room.phase === "settlement"
            ? `Ronda ${room.roundNumber} · Liquidación`
            : "Resultados finales";

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <TopNav title="21 (Blackjack)" showBackToLobby />

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-5 px-4 py-6 sm:px-6 sm:py-8">
        {/* TOP ROOM STATUS BAR */}
        <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-200 bg-white px-4 py-3 shadow-sm">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="rounded-lg border border-zinc-200 bg-[#F8FAFC] px-2.5 py-1 font-mono text-xs font-bold tracking-widest text-[#09090B]">
              {room.code}
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#71717A]">
              <span
                className={`h-2 w-2 rounded-full ${
                  isConnected ? "bg-emerald-500" : "bg-amber-400"
                }`}
              />
              <span>{phaseLabel}</span>
            </span>
            <span className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-[#2563EB]">
              <Coins className="h-3.5 w-3.5" />
              <span>{formatCredits(me.credits)} cr.</span>
            </span>
            {room.phase !== "lobby" ? (
              <span className="hidden items-center gap-1 rounded-md border border-zinc-200 bg-[#F8FAFC] px-2.5 py-1 text-xs font-medium text-[#71717A] sm:inline-flex">
                <Layers className="h-3.5 w-3.5" />
                <span>Mazo: {room.shoeRemaining}</span>
              </span>
            ) : null}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSoundEnabled((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-medium text-[#09090B] hover:bg-zinc-100"
            >
              {soundEnabled ? (
                <Volume2 className="h-3.5 w-3.5 text-[#2563EB]" />
              ) : (
                <VolumeX className="h-3.5 w-3.5 text-[#71717A]" />
              )}
              <span className="hidden sm:inline">Sonido</span>
            </button>

            {party ? (
              party.me.isLeader ? (
                <button
                  type="button"
                  onClick={handleLeaveOrPartyReturn}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#09090B] hover:bg-zinc-50"
                >
                  <LogOut className="h-3.5 w-3.5 text-[#71717A]" />
                  <span>Cambiar juego (Party)</span>
                </button>
              ) : null
            ) : (
              <button
                type="button"
                disabled={isActing}
                onClick={handleLeaveOrPartyReturn}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#09090B] hover:bg-zinc-50 disabled:opacity-50"
              >
                <LogOut className="h-3.5 w-3.5 text-[#71717A]" />
                <span>Salir</span>
              </button>
            )}
          </div>
        </header>

        {actionError ? (
          <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-[#DC2626]">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{actionError}</span>
          </div>
        ) : null}

        {room.reshuffledThisRound &&
        (room.phase === "playing" || room.phase === "settlement") ? (
          <div className="rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-center text-xs font-medium text-[#71717A]">
            Mazo de 4 barajas rebarajado automáticamente para esta mano.
          </div>
        ) : null}

        {/* ================================================================= */}
        {/* PHASE 1: LOBBY (WAITING ROOM & TABLE CONFIG)                      */}
        {/* ================================================================= */}
        {room.phase === "lobby" ? (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* LEFT: INVITE + PLAYERS */}
            <div className="space-y-5 lg:col-span-7">
              <section className="flex flex-col justify-between gap-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:p-6">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
                    Código de Mesa Online
                  </p>
                  <p className="mt-1 font-mono text-3xl font-bold tracking-[0.22em] text-[#09090B]">
                    {room.code}
                  </p>
                  <p className="mt-1.5 text-xs text-[#71717A]">
                    Cada jugador entra desde su celular o PC para ver sus cartas
                    y elegir sus apuestas.
                  </p>
                  <button
                    type="button"
                    onClick={handleCopyInviteLink}
                    className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#09090B] hover:bg-zinc-100"
                  >
                    {copiedLink ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#2563EB]" />
                        <span>Enlace copiado</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5 text-[#71717A]" />
                        <span>Copiar enlace</span>
                      </>
                    )}
                  </button>
                </div>

                {qrDataUrl ? (
                  <div className="shrink-0 self-start rounded-xl border border-zinc-200 bg-white p-2 sm:self-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={qrDataUrl}
                      alt={`QR Sala ${room.code}`}
                      className="h-28 w-28"
                    />
                  </div>
                ) : null}
              </section>

              <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-[#2563EB]" />
                    <h2 className="text-sm font-bold text-[#09090B]">
                      Jugadores en la mesa ({room.players.length}/8)
                    </h2>
                  </div>
                  <span className="text-xs text-[#71717A]">
                    {config.gameMode === "pot"
                      ? "Mínimo 2 jugadores"
                      : "1 a 8 jugadores"}
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {room.players.map((p) => (
                    <div
                      key={p.id}
                      className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 ${
                        p.id === me.id
                          ? "border-blue-200 bg-blue-50/40"
                          : "border-zinc-200 bg-[#F8FAFC]"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-zinc-200 bg-white font-mono text-[11px] font-bold text-[#71717A]">
                          {p.seat}
                        </span>
                        <span className="truncate text-xs font-semibold text-[#09090B]">
                          {p.name}
                        </span>
                        {p.isCreator ? (
                          <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-[#2563EB]">
                            Host
                          </span>
                        ) : null}
                        {p.id === me.id ? (
                          <span className="text-[11px] text-[#71717A]">
                            (tú)
                          </span>
                        ) : null}
                      </div>

                      {me.isCreator && p.id !== me.id && !party ? (
                        <button
                          type="button"
                          onClick={() =>
                            sendAction({ type: "kick_player", targetId: p.id })
                          }
                          title={`Retirar a ${p.name}`}
                          className="rounded-md p-1 text-[#71717A] hover:bg-red-50 hover:text-[#DC2626]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      ) : null}
                    </div>
                  ))}
                </div>
              </section>
            </div>

            {/* RIGHT: RULES CONFIG */}
            <section className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-6 lg:col-span-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Settings2 className="h-4 w-4 text-[#2563EB]" />
                  <h2 className="text-sm font-bold text-[#09090B]">
                    Reglas de la Mesa
                  </h2>
                </div>
                {!me.isCreator ? (
                  <span className="text-[11px] text-[#71717A]">
                    Configura el anfitrión
                  </span>
                ) : null}
              </div>

              {/* Game Mode */}
              <div>
                <p className="text-xs font-semibold text-[#09090B]">
                  Modalidad
                </p>
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={!me.isCreator || isActing}
                    onClick={() => handleUpdateConfig({ gameMode: "dealer" })}
                    className={`rounded-xl border p-3 text-left transition-colors ${
                      config.gameMode === "dealer"
                        ? "border-[#18181B] bg-[#18181B] text-white"
                        : "border-zinc-200 bg-[#F8FAFC] text-[#09090B] hover:bg-zinc-100"
                    } disabled:cursor-default`}
                  >
                    <p className="text-xs font-bold">Contra la Banca</p>
                    <p
                      className={`mt-0.5 text-[11px] ${
                        config.gameMode === "dealer"
                          ? "text-zinc-300"
                          : "text-[#71717A]"
                      }`}
                    >
                      Banca 17+ · Manos privadas
                    </p>
                  </button>

                  <button
                    type="button"
                    disabled={!me.isCreator || isActing}
                    onClick={() => handleUpdateConfig({ gameMode: "pot" })}
                    className={`rounded-xl border p-3 text-left transition-colors ${
                      config.gameMode === "pot"
                        ? "border-[#18181B] bg-[#18181B] text-white"
                        : "border-zinc-200 bg-[#F8FAFC] text-[#09090B] hover:bg-zinc-100"
                    } disabled:cursor-default`}
                  >
                    <p className="text-xs font-bold">Pozo Común</p>
                    <p
                      className={`mt-0.5 text-[11px] ${
                        config.gameMode === "pot"
                          ? "text-zinc-300"
                          : "text-[#71717A]"
                      }`}
                    >
                      Todos vs Todos · Cartas ocultas
                    </p>
                  </button>
                </div>
              </div>

              {/* Initial Credits */}
              <div>
                <p className="text-xs font-semibold text-[#09090B]">
                  Créditos iniciales
                </p>
                <div className="mt-1.5 grid grid-cols-3 gap-2 rounded-xl bg-[#F4F4F5] p-1">
                  {([500, 1000, 2500] as InitialCreditsOption[]).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      disabled={!me.isCreator || isActing}
                      onClick={() => handleUpdateConfig({ initialCredits: opt })}
                      className={`rounded-lg py-1.5 text-xs font-semibold transition-colors ${
                        config.initialCredits === opt
                          ? "bg-white text-[#09090B] shadow-xs"
                          : "text-[#71717A] hover:text-[#09090B]"
                      }`}
                    >
                      {formatCredits(opt)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Min Bet */}
              <div>
                <p className="text-xs font-semibold text-[#09090B]">
                  Apuesta mínima
                </p>
                <div className="mt-1.5 grid grid-cols-3 gap-2 rounded-xl bg-[#F4F4F5] p-1">
                  {([50, 100, 250] as MinBetOption[]).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      disabled={!me.isCreator || isActing}
                      onClick={() => handleUpdateConfig({ minBet: opt })}
                      className={`rounded-lg py-1.5 text-xs font-semibold transition-colors ${
                        config.minBet === opt
                          ? "bg-white text-[#09090B] shadow-xs"
                          : "text-[#71717A] hover:text-[#09090B]"
                      }`}
                    >
                      {opt} cr.
                    </button>
                  ))}
                </div>
              </div>

              {/* Victory Mode */}
              <div>
                <p className="text-xs font-semibold text-[#09090B]">
                  Condición de victoria
                </p>
                <div className="mt-1.5 grid grid-cols-2 gap-2 rounded-xl bg-[#F4F4F5] p-1">
                  <button
                    type="button"
                    disabled={!me.isCreator || isActing}
                    onClick={() =>
                      handleUpdateConfig({ victoryMode: "survival" })
                    }
                    className={`rounded-lg py-1.5 text-xs font-semibold transition-colors ${
                      config.victoryMode === "survival"
                        ? "bg-white text-[#09090B] shadow-xs"
                        : "text-[#71717A] hover:text-[#09090B]"
                    }`}
                  >
                    Supervivencia
                  </button>
                  <button
                    type="button"
                    disabled={!me.isCreator || isActing}
                    onClick={() => handleUpdateConfig({ victoryMode: "rounds" })}
                    className={`rounded-lg py-1.5 text-xs font-semibold transition-colors ${
                      config.victoryMode === "rounds"
                        ? "bg-white text-[#09090B] shadow-xs"
                        : "text-[#71717A] hover:text-[#09090B]"
                    }`}
                  >
                    Por Rondas
                  </button>
                </div>

                {config.victoryMode === "rounds" ? (
                  <div className="mt-2 grid grid-cols-3 gap-2 rounded-xl bg-[#F4F4F5] p-1">
                    {([5, 10, 15] as MaxRoundsOption[]).map((r) => (
                      <button
                        key={r}
                        type="button"
                        disabled={!me.isCreator || isActing}
                        onClick={() => handleUpdateConfig({ maxRounds: r })}
                        className={`rounded-lg py-1 text-xs font-semibold ${
                          config.maxRounds === r
                            ? "bg-white text-[#09090B] shadow-xs"
                            : "text-[#71717A]"
                        }`}
                      >
                        {r} rondas
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>

              {/* Allow Double Down */}
              <div className="flex items-center justify-between rounded-xl border border-zinc-200 bg-[#F8FAFC] px-3.5 py-2.5">
                <div>
                  <p className="text-xs font-semibold text-[#09090B]">
                    Permitir Doblar (×2)
                  </p>
                  <p className="text-[11px] text-[#71717A]">
                    Duplica apuesta con 2 cartas y pide 1 sola
                  </p>
                </div>
                <button
                  type="button"
                  disabled={!me.isCreator || isActing}
                  onClick={() =>
                    handleUpdateConfig({
                      allowDoubleDown: !config.allowDoubleDown,
                    })
                  }
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                    config.allowDoubleDown ? "bg-[#2563EB]" : "bg-zinc-300"
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      config.allowDoubleDown ? "translate-x-6" : "translate-x-1"
                    }`}
                  />
                </button>
              </div>

              {me.isCreator ? (
                <button
                  type="button"
                  disabled={
                    isActing ||
                    (config.gameMode === "pot" && room.players.length < 2)
                  }
                  onClick={() => sendAction({ type: "start_match" })}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#18181B] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Play className="h-4 w-4" />
                  <span>
                    {config.gameMode === "pot" && room.players.length < 2
                      ? "Esperando al menos 2 jugadores…"
                      : "Iniciar Mesa de 21"}
                  </span>
                </button>
              ) : (
                <div className="rounded-xl border border-zinc-200 bg-[#F8FAFC] px-4 py-3 text-center text-xs font-medium text-[#71717A]">
                  Esperando a que el anfitrión inicie la partida…
                </div>
              )}
            </section>
          </div>
        ) : null}

        {/* ================================================================= */}
        {/* PHASE 2: SIMULTANEOUS BETTING                                     */}
        {/* ================================================================= */}
        {room.phase === "betting" ? (
          <div className="space-y-5">
            {me.lastRoundResult ? (
              <div
                className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-3 text-xs shadow-xs ${
                  me.lastRoundResult.netDelta > 0
                    ? "border-blue-200 bg-blue-50/70 text-[#09090B]"
                    : me.lastRoundResult.netDelta < 0
                      ? "border-red-200 bg-red-50/70 text-[#09090B]"
                      : "border-zinc-200 bg-white text-[#09090B]"
                }`}
              >
                <span className="font-semibold">
                  Resultado Ronda {me.lastRoundResult.roundNumber}:{" "}
                  {me.lastRoundResult.outcome === "blackjack"
                    ? "¡Ganaste con Blackjack (21)!"
                    : me.lastRoundResult.outcome === "win"
                      ? `¡Ganaste la mano (${me.lastRoundResult.scoreLabel} pts)!`
                      : me.lastRoundResult.outcome === "push"
                        ? `Empataste (${me.lastRoundResult.scoreLabel} pts)`
                        : `Perdiste la mano (${me.lastRoundResult.scoreLabel} pts)`}
                </span>
                <span
                  className={`font-mono font-bold ${
                    me.lastRoundResult.netDelta > 0
                      ? "text-[#2563EB]"
                      : me.lastRoundResult.netDelta < 0
                        ? "text-[#DC2626]"
                        : "text-[#71717A]"
                  }`}
                >
                  {me.lastRoundResult.netDelta > 0
                    ? `+${formatCredits(me.lastRoundResult.netDelta)} cr.`
                    : me.lastRoundResult.netDelta < 0
                      ? `-${formatCredits(Math.abs(me.lastRoundResult.netDelta))} cr.`
                      : "0 cr."}
                </span>
              </div>
            ) : null}

            <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-[#2563EB]">
                    {config.gameMode === "pot"
                      ? `Votación del Pozo · Ronda ${room.roundNumber}`
                      : `Fase de apuestas · Ronda ${room.roundNumber}`}
                  </span>
                  <h2 className="mt-2 text-xl font-bold text-[#09090B]">
                    {me.eliminated
                      ? "Sin créditos disponibles"
                      : config.gameMode === "pot"
                        ? "Voten la cuota pareja de esta ronda"
                        : "Elige cuánto apostar de tu saldo"}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-[#71717A]">
                    {config.gameMode === "pot"
                      ? "Todos ponen exactamente el mismo monto al pozo común. Gana la cuota más votada (en empate gana la menor para proteger el saldo)."
                      : `Cada jugador apuesta libremente su dinero contra la Banca (mín. ${formatCredits(config.minBet)} cr. · tu saldo: ${formatCredits(me.credits)} cr.). Se reparte en cuanto todos confirmen.`}
                  </p>
                </div>

                {!me.eliminated ? (
                  <div className="rounded-xl border border-zinc-200 bg-[#F8FAFC] px-4 py-2.5 text-right">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
                      {config.gameMode === "pot" ? "Tu voto" : "Tu apuesta"}
                    </p>
                    <p className="font-mono text-2xl font-bold text-[#09090B]">
                      {formatCredits(
                        config.gameMode === "pot"
                          ? effectivePotVote
                          : effectiveBetDraft
                      )}{" "}
                      <span className="text-xs font-semibold text-[#71717A]">
                        cr.
                      </span>
                    </p>
                  </div>
                ) : null}
              </div>

              {/* POT MODE: DEMOCRATIC STAKE VOTING WITH LOWEST-STACK CAP */}
              {!me.eliminated && config.gameMode === "pot" && potVoting ? (
                <div className="mt-5 space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-200 bg-[#F8FAFC] px-3.5 py-2.5 text-xs">
                    <span className="font-semibold text-[#09090B]">
                      Tope máximo permitido:{" "}
                      <span className="font-mono text-[#2563EB]">
                        {formatCredits(potVoting.maxStake)} cr.
                      </span>{" "}
                      por jugador
                    </span>
                    <span className="text-[11px] text-[#71717A]">
                      Limitado por el menor saldo en mesa (
                      {potVoting.limitingPlayerNames.join(", ")})
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3">
                    {potVoting.options.map((opt) => {
                      const selected =
                        !opt.locked && effectivePotVote === opt.amount;
                      return (
                        <button
                          key={opt.amount}
                          type="button"
                          disabled={opt.locked || me.betConfirmed || isActing}
                          title={opt.lockedReason ?? undefined}
                          onClick={() => {
                            if (opt.locked) return;
                            playChipClickSound(soundEnabled);
                            setBetOverride({
                              round: room.roundNumber,
                              amount: opt.amount,
                            });
                          }}
                          className={`flex flex-col justify-between rounded-xl border p-3 text-left transition-colors ${
                            opt.locked
                              ? "cursor-not-allowed border-zinc-200 bg-zinc-100/70 text-zinc-400 opacity-75"
                              : selected
                                ? "border-[#2563EB] bg-blue-50/50 text-[#09090B] ring-1 ring-[#2563EB]/20"
                                : "border-zinc-200 bg-white text-[#09090B] hover:border-zinc-300 hover:bg-[#F8FAFC]"
                          } disabled:cursor-default`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 font-mono text-sm font-bold">
                              {opt.locked ? (
                                <Lock className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                              ) : null}
                              <span>{opt.label}</span>
                            </span>
                            {!opt.locked ? (
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                  opt.votes > 0
                                    ? "bg-[#2563EB] text-white"
                                    : "bg-[#F4F4F5] text-[#71717A]"
                                }`}
                              >
                                {opt.votes} {opt.votes === 1 ? "voto" : "votos"}
                              </span>
                            ) : null}
                          </div>

                          {opt.locked && opt.lockedReason ? (
                            <p className="mt-1 text-[11px] text-zinc-400">
                              {opt.lockedReason}
                            </p>
                          ) : opt.voterNames.length > 0 ? (
                            <p className="mt-1 truncate text-[11px] font-medium text-[#2563EB]">
                              {opt.voterNames.join(", ")}
                            </p>
                          ) : (
                            <p className="mt-1 text-[11px] text-[#71717A]">
                              Pozo total:{" "}
                              {formatCredits(opt.amount * activePlayersCount)}{" "}
                              cr.
                            </p>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              {/* DEALER MODE: INDIVIDUAL FREE BET CONTROLS */}
              {!me.eliminated && config.gameMode === "dealer" ? (
                <div className="mt-5 space-y-3">
                  {myBetBounds.isForcedAllIn ? (
                    <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
                      Tienes menos de la apuesta mínima: entras en All-in
                      automático ({formatCredits(me.credits)} cr.).
                    </p>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={me.betConfirmed || isActing}
                        onClick={() => {
                          playChipClickSound(soundEnabled);
                          setBetOverride({
                            round: room.roundNumber,
                            amount: myBetBounds.minAllowed,
                          });
                        }}
                        className="rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#09090B] hover:bg-zinc-100 disabled:opacity-50"
                      >
                        Mín ({formatCredits(myBetBounds.minAllowed)})
                      </button>
                      <button
                        type="button"
                        disabled={
                          me.betConfirmed ||
                          isActing ||
                          effectiveBetDraft <= myBetBounds.minAllowed
                        }
                        onClick={() => {
                          playChipClickSound(soundEnabled);
                          setBetOverride({
                            round: room.roundNumber,
                            amount: clampPlayerBet(
                              effectiveBetDraft - 50,
                              me.credits,
                              config.minBet
                            ),
                          });
                        }}
                        className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#71717A] hover:text-[#09090B] disabled:opacity-45"
                      >
                        -50
                      </button>
                      {[50, 100, 250].map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          disabled={
                            me.betConfirmed ||
                            isActing ||
                            effectiveBetDraft >= myBetBounds.maxAllowed
                          }
                          onClick={() => {
                            playChipClickSound(soundEnabled);
                            setBetOverride({
                              round: room.roundNumber,
                              amount: clampPlayerBet(
                                effectiveBetDraft + chip,
                                me.credits,
                                config.minBet
                              ),
                            });
                          }}
                          className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#09090B] hover:border-[#2563EB] hover:bg-blue-50/40 disabled:opacity-45"
                        >
                          +{chip}
                        </button>
                      ))}
                      <button
                        type="button"
                        disabled={me.betConfirmed || isActing}
                        onClick={() => {
                          playChipClickSound(soundEnabled);
                          setBetOverride({
                            round: room.roundNumber,
                            amount: clampPlayerBet(
                              me.lastBet,
                              me.credits,
                              config.minBet
                            ),
                          });
                        }}
                        className="rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#71717A] hover:text-[#09090B] disabled:opacity-50"
                      >
                        Repetir ({formatCredits(me.lastBet)})
                      </button>
                      <button
                        type="button"
                        disabled={me.betConfirmed || isActing}
                        onClick={() => {
                          playChipClickSound(soundEnabled);
                          setBetOverride({
                            round: room.roundNumber,
                            amount: myBetBounds.maxAllowed,
                          });
                        }}
                        className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-[#2563EB] hover:bg-blue-100/70 disabled:opacity-50"
                      >
                        All-in ({formatCredits(myBetBounds.maxAllowed)})
                      </button>
                    </div>
                  )}
                </div>
              ) : null}

              {/* Confirm Bet / Vote CTA (Equal for Everyone, No Host Cut-Off!) */}
              {!me.eliminated ? (
                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-4">
                  {!me.betConfirmed ? (
                    <button
                      type="button"
                      disabled={isActing}
                      onClick={() => {
                        playChipClickSound(soundEnabled);
                        triggerHaptic(12);
                        const chosenAmount =
                          config.gameMode === "pot"
                            ? effectivePotVote
                            : effectiveBetDraft;
                        void sendAction({
                          type: "set_bet",
                          amount: chosenAmount,
                          confirm: true,
                        });
                      }}
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#18181B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
                    >
                      <Check className="h-4 w-4" />
                      <span>
                        {config.gameMode === "pot"
                          ? `Votar cuota (${formatCredits(effectivePotVote)} cr.)`
                          : `Confirmar mi apuesta (${formatCredits(effectiveBetDraft)} cr.)`}
                      </span>
                    </button>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2 text-xs font-semibold text-[#2563EB]">
                        <Check className="h-4 w-4" />
                        <span>
                          {config.gameMode === "pot"
                            ? `Votaste ${formatCredits(me.betDraft)} cr.`
                            : `Apuesta confirmada (${formatCredits(me.betDraft)} cr.)`}
                        </span>
                      </span>
                      <button
                        type="button"
                        disabled={isActing}
                        onClick={() =>
                          sendAction({
                            type: "set_bet",
                            amount: me.betDraft,
                            confirm: false,
                          })
                        }
                        className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-[#71717A] hover:text-[#09090B]"
                      >
                        {config.gameMode === "pot"
                          ? "Cambiar voto"
                          : "Cambiar apuesta"}
                      </button>
                    </div>
                  )}

                  <span className="text-xs font-medium text-[#71717A]">
                    {pendingPlayerNames.length > 0
                      ? `Listos ${confirmedPlayersCount}/${activePlayersCount} · Falta: ${pendingPlayerNames.join(", ")}`
                      : "Todos listos · Repartiendo…"}
                  </span>
                </div>
              ) : null}
            </section>

            {/* Players Readiness Status */}
            <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#71717A]">
                  Estado de la mesa
                </h3>
                <span className="text-xs font-semibold text-[#09090B]">
                  {config.gameMode === "pot" && potVoting
                    ? `Cuota ganando votación: ${formatCredits(potVoting.leadingStake)} cr. (Pozo: ${formatCredits(room.totalPot)} cr.)`
                    : `Total apostado en mesa: ${formatCredits(room.totalPot)} cr.`}
                </span>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3">
                {room.players.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between rounded-xl border border-zinc-200 bg-[#F8FAFC] px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-[#09090B]">
                        {p.seat}. {p.name} {p.id === me.id ? "(tú)" : ""}
                      </p>
                      <p className="text-[11px] text-[#71717A]">
                        Saldo: {formatCredits(p.credits)} cr.
                      </p>
                    </div>
                    {p.eliminated ? (
                      <span className="rounded bg-zinc-200/70 px-2 py-0.5 text-[10px] font-bold text-[#71717A]">
                        ELIMINADO
                      </span>
                    ) : p.betConfirmed ? (
                      <span className="rounded bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-[#2563EB]">
                        {config.gameMode === "pot" ? "Votó" : "Listo"} ·{" "}
                        {formatCredits(p.betDraft)}
                      </span>
                    ) : (
                      <span className="text-[11px] text-[#71717A]">
                        {config.gameMode === "pot"
                          ? "Votando…"
                          : "Eligiendo…"}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </section>
          </div>
        ) : null}

        {/* ================================================================= */}
        {/* PHASE 3 & 4: PLAYING & SETTLEMENT                                 */}
        {/* ================================================================= */}
        {room.phase === "playing" || room.phase === "settlement" ? (
          <div className="space-y-5">
            {/* #1 AT SETTLEMENT: UNMISTAKABLE PERSONAL VERDICT BANNER AT VERY TOP */}
            {room.phase === "settlement" ? (
              <section
                className={`rounded-2xl border p-5 shadow-sm sm:p-6 ${
                  me.hand?.outcome === "blackjack" || me.hand?.outcome === "win"
                    ? "border-2 border-[#2563EB] bg-white"
                    : me.hand?.outcome === "lose"
                      ? "border-2 border-red-200 bg-white"
                      : "border-zinc-200 bg-white"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    {me.hand && me.hand.outcome && me.hand.netDelta !== null ? (
                      <>
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center rounded-md px-2.5 py-0.5 text-xs font-bold ${
                              me.hand.outcome === "blackjack"
                                ? "bg-[#18181B] text-white"
                                : me.hand.outcome === "win"
                                  ? "bg-blue-50 text-[#2563EB]"
                                  : me.hand.outcome === "lose"
                                    ? "bg-red-50 text-[#DC2626]"
                                    : "bg-[#F4F4F5] text-[#09090B]"
                            }`}
                          >
                            {me.hand.outcome === "blackjack"
                              ? "¡BLACKJACK NATURAL (21)!"
                              : me.hand.outcome === "win"
                                ? "¡GANASTE LA MANO!"
                                : me.hand.outcome === "lose"
                                  ? "PERDISTE ESTA MANO"
                                  : "EMPATE EN LA MANO"}
                          </span>
                          <span className="text-xs font-medium text-[#71717A]">
                            Ronda {room.roundNumber} finalizada
                          </span>
                        </div>

                        <h2
                          className={`text-xl font-bold sm:text-2xl ${
                            me.hand.netDelta > 0
                              ? "text-[#2563EB]"
                              : me.hand.netDelta < 0
                                ? "text-[#DC2626]"
                                : "text-[#09090B]"
                          }`}
                        >
                          {me.hand.netDelta > 0
                            ? `+${formatCredits(me.hand.netDelta)} créditos ganados`
                            : me.hand.netDelta < 0
                              ? `-${formatCredits(Math.abs(me.hand.netDelta))} créditos`
                              : "Recuperas tu apuesta (0 cr.)"}
                        </h2>

                        <p className="text-xs leading-relaxed text-[#71717A]">
                          {(() => {
                            if (me.hand.status === "bust") {
                              return `Te pasaste de 21 (${me.hand.displayScore} pts). Nuevo saldo: ${formatCredits(me.credits)} cr.`;
                            }
                            if (config.gameMode === "dealer" && room.dealer) {
                              if (me.hand.outcome === "blackjack") {
                                return `Tu 21 natural venció a la Banca (${room.dealer.displayScore} pts) con pago especial 3:2. Nuevo saldo: ${formatCredits(me.credits)} cr.`;
                              }
                              if (me.hand.outcome === "win") {
                                return room.dealer.isBust
                                  ? `La Banca se pasó con ${room.dealer.displayScore} pts y ganaste con ${me.hand.displayScore} pts. Nuevo saldo: ${formatCredits(me.credits)} cr.`
                                  : `Tus ${me.hand.displayScore} pts superaron los ${room.dealer.displayScore} pts de la Banca. Nuevo saldo: ${formatCredits(me.credits)} cr.`;
                              }
                              if (me.hand.outcome === "push") {
                                return `Empataste a ${me.hand.displayScore} pts con la Banca. Conservas tus ${formatCredits(me.credits)} cr.`;
                              }
                              return room.dealer.isNaturalBlackjack
                                ? `La Banca sacó 21 natural contra tus ${me.hand.displayScore} pts. Saldo restante: ${formatCredits(me.credits)} cr.`
                                : `La Banca hizo ${room.dealer.displayScore} pts contra tus ${me.hand.displayScore} pts. Saldo restante: ${formatCredits(me.credits)} cr.`;
                            }
                            if (
                              me.hand.outcome === "blackjack" ||
                              me.hand.outcome === "win"
                            ) {
                              return `Te llevaste el pozo común con ${me.hand.displayScore} pts. Nuevo saldo: ${formatCredits(me.credits)} cr.`;
                            }
                            if (me.hand.outcome === "push") {
                              return `Empate en el pozo con ${me.hand.displayScore} pts. Nuevo saldo: ${formatCredits(me.credits)} cr.`;
                            }
                            return `Otro jugador quedó más cerca de 21 que tus ${me.hand.displayScore} pts. Saldo restante: ${formatCredits(me.credits)} cr.`;
                          })()}
                        </p>
                      </>
                    ) : (
                      <>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">
                          Liquidación · Ronda {room.roundNumber}
                        </p>
                        <h2 className="text-lg font-bold text-[#09090B]">
                          Resultados de la mano
                        </h2>
                      </>
                    )}
                  </div>

                  {me.isCreator ? (
                    <button
                      type="button"
                      disabled={isActing}
                      onClick={() => sendAction({ type: "next_round" })}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#18181B] px-5 py-3 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
                    >
                      <span>
                        {room.isRoundFinal
                          ? "Ver Podio Final"
                          : "Siguiente Ronda"}
                      </span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  ) : (
                    <span className="rounded-xl border border-zinc-200 bg-[#F8FAFC] px-3.5 py-2 text-xs font-medium text-[#71717A]">
                      Esperando al anfitrión para la siguiente ronda…
                    </span>
                  )}
                </div>
              </section>
            ) : null}

            {/* TOP PANEL: DEALER OR POT BANNER */}
            {config.gameMode === "dealer" && room.dealer ? (
              <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
                      Banca Automática · Se planta en 17+
                    </p>
                    <div className="mt-1 flex items-center gap-2">
                      <h2 className="text-base font-bold text-[#09090B]">
                        Mano de la Banca
                      </h2>
                      {room.dealer.revealed && room.dealer.isNaturalBlackjack ? (
                        <span className="rounded-md bg-[#18181B] px-2 py-0.5 text-[11px] font-bold text-white">
                          BLACKJACK
                        </span>
                      ) : room.dealer.revealed && room.dealer.isBust ? (
                        <span className="rounded-md border border-red-200 bg-red-50 px-2 py-0.5 text-[11px] font-bold text-[#DC2626]">
                          SE PASÓ
                        </span>
                      ) : null}
                    </div>
                  </div>

                  <div className="rounded-xl border border-zinc-200 bg-[#F8FAFC] px-3.5 py-2 text-center">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
                      {room.dealer.revealed ? "Puntaje" : "Visible"}
                    </p>
                    <p className="font-mono text-xl font-bold text-[#09090B]">
                      {room.dealer.displayScore}
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2.5">
                  {room.dealer.visibleCards.map((c, idx) => (
                    <PlayingCardView
                      key={c ? c.id : `dealer-hidden-${idx}`}
                      card={c ?? undefined}
                      hidden={!c}
                      size="md"
                      index={idx}
                    />
                  ))}
                </div>
              </section>
            ) : (
              <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-200 bg-white px-5 py-4 shadow-sm">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB]">
                    <EyeOff className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-[#09090B]">
                      Pozo / Todos contra Todos ·{" "}
                      <span className="text-[#2563EB]">
                        {formatCredits(room.totalPot)} cr. en juego
                      </span>{" "}
                      <span className="text-xs font-medium text-[#71717A]">
                        (Cuota votada: {formatCredits(room.potStake)} cr. c/u)
                      </span>
                    </p>
                    <p className="text-xs text-[#71717A]">
                      {room.phase === "playing"
                        ? "Tus cartas son secretas en tu pantalla. Las manos rivales se voltean al liquidar la ronda."
                        : "Manos reveladas: gana el pozo quien quedó más cerca de 21 sin pasarse."}
                    </p>
                  </div>
                </div>
              </section>
            )}

            {/* MY PERSONAL HAND PANEL (ALWAYS CLEAR & INTERACTIVE ON MY DEVICE) */}
            {me.hand ? (
              <section
                className={`rounded-2xl border bg-white p-5 shadow-sm transition-colors sm:p-6 ${
                  isMyTurn
                    ? "border-2 border-[#2563EB]"
                    : "border-zinc-200"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          isMyTurn
                            ? "bg-[#2563EB] text-white"
                            : "bg-[#F4F4F5] text-[#09090B]"
                        }`}
                      >
                        {isMyTurn ? "Es tu turno" : `Tu mano · Asiento ${me.seat}`}
                      </span>
                      <span className="text-xs text-[#71717A]">
                        Apuesta:{" "}
                        <strong className="text-[#09090B]">
                          {formatCredits(me.hand.bet)} cr.
                        </strong>
                        {me.hand.doubled ? " (Doblada)" : ""} · Saldo libre:{" "}
                        <strong className="text-[#09090B]">
                          {formatCredits(me.credits)} cr.
                        </strong>
                      </span>
                    </div>

                    <h3 className="mt-2 text-xl font-bold text-[#09090B]">
                      {me.name}
                    </h3>
                  </div>

                  {/* Single exact integer score — NEVER ambiguous "9 / 19" */}
                  <div className="flex items-center gap-2.5">
                    {room.phase === "settlement" &&
                    me.hand.outcome &&
                    me.hand.netDelta !== null ? (
                      <OutcomeBadge
                        outcome={me.hand.outcome}
                        netDelta={me.hand.netDelta}
                      />
                    ) : (
                      <HandStatusBadge
                        status={me.hand.status}
                        isTurn={isMyTurn}
                      />
                    )}
                    <div className="min-w-[74px] rounded-xl border border-zinc-200 bg-[#F8FAFC] px-3.5 py-2 text-center">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
                        Puntaje
                      </p>
                      <p
                        className={`font-mono text-2xl font-bold ${
                          me.hand.status === "bust"
                            ? "text-[#DC2626]"
                            : "text-[#09090B]"
                        }`}
                      >
                        {me.hand.displayScore ?? "0"}
                      </p>
                    </div>
                  </div>
                </div>

                {/* My Cards */}
                <div className="mt-4 flex flex-wrap items-center gap-3 pb-1">
                  {me.hand.cards.map((card, idx) => {
                    const aceVal = me.hand?.aceChoices[card.id];
                    const opt = me.hand?.aceOptions.find(
                      (o) => o.cardId === card.id
                    );
                    const canToggleThisAce = Boolean(
                      room.phase === "playing" &&
                        me.hand?.status === "playing" &&
                        card.rank === "A" &&
                        opt &&
                        (opt.chosenValue === 11 || opt.canChoose11)
                    );
                    return (
                      <PlayingCardView
                        key={card.id}
                        card={card}
                        size="lg"
                        index={idx}
                        aceChoiceValue={aceVal}
                        canToggleAce={canToggleThisAce}
                        onToggleAce={() => {
                          if (!opt) return;
                          const nextVal: 1 | 11 =
                            opt.chosenValue === 11 ? 1 : 11;
                          if (nextVal === 11 && !opt.canChoose11) return;
                          playChipClickSound(soundEnabled);
                          void sendAction({
                            type: "set_ace_value",
                            cardId: card.id,
                            value: nextVal,
                          });
                        }}
                      />
                    );
                  })}
                </div>

                {/* EXPLICIT ACE (1 vs 11) SELECTOR BAR */}
                {room.phase === "playing" &&
                me.hand.status === "playing" &&
                me.hand.aceOptions.length > 0 ? (
                  <div className="mt-4">
                    <AceValueSelectorBar
                      aceOptions={me.hand.aceOptions}
                      disabled={isActing}
                      onSelectValue={(cardId, value) => {
                        playChipClickSound(soundEnabled);
                        triggerHaptic(10);
                        void sendAction({
                          type: "set_ace_value",
                          cardId,
                          value,
                        });
                      }}
                    />
                  </div>
                ) : null}

                {/* Turn Action Buttons */}
                {room.phase === "playing" ? (
                  isMyTurn ? (
                    <div className="mt-5 flex flex-wrap items-center gap-2.5 border-t border-zinc-100 pt-4">
                      <button
                        type="button"
                        disabled={isActing}
                        onClick={() => {
                          triggerHaptic(12);
                          void sendAction({ type: "hit" });
                        }}
                        className="inline-flex items-center gap-2 rounded-xl bg-[#18181B] px-5 py-3 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
                      >
                        <span>Pedir carta</span>
                        <kbd className="rounded bg-zinc-700 px-1.5 py-0.5 font-mono text-[10px] text-zinc-200">
                          H
                        </kbd>
                      </button>

                      <button
                        type="button"
                        disabled={isActing}
                        onClick={() => {
                          triggerHaptic(12);
                          void sendAction({ type: "stand" });
                        }}
                        className="inline-flex items-center gap-2 rounded-xl border border-zinc-300 bg-white px-5 py-3 text-sm font-semibold text-[#09090B] hover:bg-zinc-50 disabled:opacity-50"
                      >
                        <span>Plantarse</span>
                        <kbd className="rounded border border-zinc-200 bg-[#F4F4F5] px-1.5 py-0.5 font-mono text-[10px] text-[#71717A]">
                          S
                        </kbd>
                      </button>

                      {canMyHandDouble ? (
                        <button
                          type="button"
                          disabled={isActing}
                          onClick={() => {
                            playChipClickSound(soundEnabled);
                            triggerHaptic(14);
                            void sendAction({ type: "double_down" });
                          }}
                          className="inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm font-semibold text-[#2563EB] hover:bg-blue-100/70 disabled:opacity-50"
                        >
                          <span>
                            Doblar (×2 · +{formatCredits(me.hand.bet)})
                          </span>
                          <kbd className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] text-[#2563EB]">
                            D
                          </kbd>
                        </button>
                      ) : null}
                    </div>
                  ) : (
                    <div className="mt-4 border-t border-zinc-100 pt-3.5">
                      {me.hand.status === "blackjack" ? (
                        <div className="rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-3">
                          <p className="text-xs font-bold text-[#2563EB]">
                            ¡Sacaste 21 Natural (Blackjack)!
                          </p>
                          <p className="mt-0.5 text-xs text-[#09090B]">
                            {config.gameMode === "dealer"
                              ? `Ya tienes la mejor jugada posible (ganas +${formatCredits(Math.floor((me.hand.bet * 3) / 2))} cr. con pago 3:2 salvo empate a 21 con la Banca).`
                              : "Ya tienes la mejor jugada posible (21 Natural) para competir por el pozo."}
                          </p>
                          <p className="mt-1 text-[11px] text-[#71717A]">
                            {activeTurnPlayer
                              ? `Esperando a que ${activeTurnPlayer.name} termine su turno para revelar y pagar la ronda…`
                              : "Cerrando la ronda…"}
                          </p>
                        </div>
                      ) : me.hand.status === "bust" ? (
                        <div className="rounded-xl border border-red-200 bg-red-50/70 px-4 py-3">
                          <p className="text-xs font-bold text-[#DC2626]">
                            Te pasaste de 21 ({me.hand.displayScore} pts)
                          </p>
                          <p className="mt-0.5 text-[11px] text-[#71717A]">
                            {activeTurnPlayer
                              ? `Perdiste esta mano (-${formatCredits(me.hand.bet)} cr.). Esperando a que termine ${activeTurnPlayer.name}…`
                              : "Revelando resultados de la mesa…"}
                          </p>
                        </div>
                      ) : me.hand.status === "stood" ? (
                        <div className="rounded-xl border border-zinc-200 bg-[#F8FAFC] px-4 py-3">
                          <p className="text-xs font-semibold text-[#09090B]">
                            Te plantaste en {me.hand.displayScore} pts
                          </p>
                          <p className="mt-0.5 text-[11px] text-[#71717A]">
                            {activeTurnPlayer
                              ? `Esperando a que ${activeTurnPlayer.name} termine su turno para revelar las cartas…`
                              : "Revelando resultados de la mesa…"}
                          </p>
                        </div>
                      ) : (
                        <p className="text-xs font-medium text-[#71717A]">
                          {activeTurnPlayer
                            ? `Esperando tu turno · Ahora juega ${activeTurnPlayer.name}…`
                            : "Cerrando la mano…"}
                        </p>
                      )}
                    </div>
                  )
                ) : null}
              </section>
            ) : null}

            {/* TABLE OVERVIEW: RIVALS DURING PLAYING (HIDDEN CARDS), ALL REVEALED AT SETTLEMENT */}
            {(() => {
              const tablePlayers =
                room.phase === "playing"
                  ? room.players.filter((p) => p.id !== me.id)
                  : room.players;
              if (tablePlayers.length === 0) return null;

              return (
                <section className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#71717A]">
                      {room.phase === "playing"
                        ? `Otros jugadores en la mesa (${tablePlayers.length}) · Cartas secretas`
                        : `Manos reveladas de la mesa (${tablePlayers.length})`}
                    </h3>
                  </div>

                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {tablePlayers.map((p) => {
                      const isTurn =
                        room.phase === "playing" &&
                        room.activeTurnPlayerId === p.id;
                      const hand = p.hand;
                      return (
                        <div
                          key={p.id}
                          className={`rounded-2xl border bg-white p-4 shadow-xs transition-colors ${
                            isTurn
                              ? "border-[#2563EB] ring-1 ring-[#2563EB]/20"
                              : "border-zinc-200"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="flex h-5 w-5 items-center justify-center rounded border border-zinc-200 bg-[#F8FAFC] font-mono text-[11px] font-bold text-[#71717A]">
                                  {p.seat}
                                </span>
                                <span className="text-sm font-bold text-[#09090B]">
                                  {p.name}
                                </span>
                                {p.id === me.id ? (
                                  <span className="text-xs text-[#71717A]">
                                    (tú)
                                  </span>
                                ) : null}
                              </div>
                              <p className="mt-0.5 text-xs text-[#71717A]">
                                {hand
                                  ? `Apuesta: ${formatCredits(hand.bet)} · `
                                  : ""}
                                Saldo:{" "}
                                <strong className="text-[#09090B]">
                                  {formatCredits(p.credits)} cr.
                                </strong>
                              </p>
                            </div>

                            <div className="flex items-center gap-2">
                              {p.eliminated && !hand ? (
                                <span className="rounded bg-zinc-200/80 px-2 py-0.5 text-[10px] font-bold text-[#71717A]">
                                  ELIMINADO
                                </span>
                              ) : hand ? (
                                <>
                                  {room.phase === "settlement" &&
                                  hand.outcome &&
                                  hand.netDelta !== null ? (
                                    <OutcomeBadge
                                      outcome={hand.outcome}
                                      netDelta={hand.netDelta}
                                    />
                                  ) : (
                                    <HandStatusBadge
                                      status={hand.status}
                                      isTurn={isTurn}
                                      cardsHidden={hand.cardsHidden}
                                    />
                                  )}

                                  {!hand.cardsHidden ? (
                                    <span className="rounded-lg border border-zinc-200 bg-[#F8FAFC] px-2.5 py-1 font-mono text-xs font-bold text-[#09090B]">
                                      {hand.displayScore ?? "0"}
                                    </span>
                                  ) : null}
                                </>
                              ) : null}
                            </div>
                          </div>

                          {hand ? (
                            <div className="mt-3 flex flex-wrap items-center gap-2">
                              {hand.cardsHidden
                                ? Array.from({ length: hand.cardCount }).map(
                                    (_, idx) => (
                                      <PlayingCardView
                                        key={`${p.id}-hidden-${idx}`}
                                        hidden
                                        size="sm"
                                        index={idx}
                                      />
                                    )
                                  )
                                : hand.cards.map((c, idx) => (
                                    <PlayingCardView
                                      key={c.id}
                                      card={c}
                                      size="sm"
                                      index={idx}
                                    />
                                  ))}
                              {hand.cardsHidden ? (
                                <span className="ml-1 text-[11px] font-medium text-[#71717A]">
                                  {hand.cardCount} cartas ocultas
                                </span>
                              ) : null}
                            </div>
                          ) : null}

                          {room.phase === "settlement" &&
                          hand?.newlyEliminated ? (
                            <p className="mt-2.5 text-[11px] font-semibold text-[#71717A]">
                              Quedó en 0 créditos (Eliminado)
                            </p>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            })()}
          </div>
        ) : null}

        {/* ================================================================= */}
        {/* PHASE 5: FINISHED PODIUM                                          */}
        {/* ================================================================= */}
        {room.phase === "finished" ? (
          <div className="space-y-5">
            {(() => {
              const ranked = rankPlayersForPodium(room.players);
              const champion = ranked[0];
              const totalBlackjacks = room.players.reduce(
                (s, p) => s + p.blackjacksCount,
                0
              );
              const biggestWin = Math.max(
                0,
                ...room.players.map((p) => p.biggestWin)
              );
              const bestStreak = Math.max(
                0,
                ...room.players.map((p) => p.bestStreak)
              );

              return (
                <>
                  <section className="rounded-2xl border border-zinc-200 bg-white p-6 text-center shadow-sm sm:p-8">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-blue-200 bg-blue-50 text-[#2563EB]">
                      <Trophy className="h-6 w-6" />
                    </div>
                    <p className="mt-3 text-xs font-bold uppercase tracking-wider text-[#2563EB]">
                      Campeón de la Mesa
                    </p>
                    <h2 className="mt-1 text-2xl font-bold text-[#09090B] sm:text-3xl">
                      {champion?.name ?? "Mesa finalizada"}
                    </h2>
                    {champion ? (
                      <p className="mt-1 font-mono text-sm font-semibold text-[#71717A]">
                        {formatCredits(champion.credits)} créditos finales ·{" "}
                        {champion.handsWon} mano(s) ganada(s)
                      </p>
                    ) : null}

                    <div className="mx-auto mt-6 grid max-w-xl grid-cols-3 gap-3">
                      <div className="rounded-xl border border-zinc-200 bg-[#F8FAFC] p-3">
                        <p className="text-[11px] text-[#71717A]">
                          Blackjacks 21
                        </p>
                        <p className="mt-0.5 font-mono text-lg font-bold text-[#09090B]">
                          {totalBlackjacks}
                        </p>
                      </div>
                      <div className="rounded-xl border border-zinc-200 bg-[#F8FAFC] p-3">
                        <p className="text-[11px] text-[#71717A]">
                          Mayor ganancia
                        </p>
                        <p className="mt-0.5 font-mono text-lg font-bold text-[#09090B]">
                          +{formatCredits(biggestWin)}
                        </p>
                      </div>
                      <div className="rounded-xl border border-zinc-200 bg-[#F8FAFC] p-3">
                        <p className="text-[11px] text-[#71717A]">
                          Mejor racha
                        </p>
                        <p className="mt-0.5 font-mono text-lg font-bold text-[#09090B]">
                          {bestStreak}
                        </p>
                      </div>
                    </div>

                    <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                      {me.isCreator ? (
                        <>
                          <button
                            type="button"
                            disabled={isActing}
                            onClick={() => sendAction({ type: "rematch" })}
                            className="inline-flex items-center gap-2 rounded-xl bg-[#18181B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
                          >
                            <RotateCcw className="h-4 w-4" />
                            <span>Revancha Rápida</span>
                          </button>
                          <button
                            type="button"
                            disabled={isActing}
                            onClick={() =>
                              sendAction({ type: "reset_to_lobby" })
                            }
                            className="inline-flex items-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#09090B] hover:bg-zinc-50 disabled:opacity-50"
                          >
                            <Settings2 className="h-4 w-4" />
                            <span>Cambiar reglas</span>
                          </button>
                        </>
                      ) : (
                        <span className="text-xs font-medium text-[#71717A]">
                          Esperando al anfitrión para revancha o cambio de
                          juego…
                        </span>
                      )}

                      {party && party.me.isLeader ? (
                        <button
                          type="button"
                          onClick={handleLeaveOrPartyReturn}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm font-semibold text-[#2563EB] hover:bg-blue-100/70"
                        >
                          <Crown className="h-4 w-4" />
                          <span>Volver al Lobby con la Party</span>
                        </button>
                      ) : null}
                    </div>
                  </section>

                  <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#71717A]">
                      Clasificación Final
                    </h3>
                    <div className="mt-3 divide-y divide-zinc-100">
                      {ranked.map((p, idx) => (
                        <div
                          key={p.id}
                          className="flex items-center justify-between py-2.5"
                        >
                          <div className="flex items-center gap-3">
                            <span
                              className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                                idx === 0
                                  ? "bg-[#18181B] text-white"
                                  : "bg-[#F4F4F5] text-[#71717A]"
                              }`}
                            >
                              {idx + 1}
                            </span>
                            <div>
                              <p className="text-sm font-semibold text-[#09090B]">
                                {p.name} {p.id === me.id ? "(tú)" : ""}
                              </p>
                              <p className="text-[11px] text-[#71717A]">
                                {p.handsWon} ganadas · {p.blackjacksCount}{" "}
                                Blackjack(s)
                                {p.eliminated && p.eliminatedAtRound
                                  ? ` · Eliminado en ronda ${p.eliminatedAtRound}`
                                  : ""}
                              </p>
                            </div>
                          </div>
                          <span className="font-mono text-sm font-bold text-[#09090B]">
                            {formatCredits(p.credits)} cr.
                          </span>
                        </div>
                      ))}
                    </div>
                  </section>
                </>
              );
            })()}
          </div>
        ) : null}

        <GameHowToPlay gameId="veintiuno" />
      </main>
    </div>
  );
}
