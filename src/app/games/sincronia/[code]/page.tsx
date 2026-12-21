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
  AlertTriangle,
  ArrowRight,
  Check,
  Clock,
  Copy,
  Flame,
  Loader2,
  Lock,
  LogOut,
  Play,
  RefreshCw,
  RotateCcw,
  Send,
  Skull,
  Trash2,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { TopNav } from "@/components/layout/TopNav";
import { GameHowToPlay } from "@/components/layout/GameHowToPlay";
import { useParty } from "@/components/party/PartyProvider";
import {
  AutoPartySessionPayload,
  saveAutoPartySession,
} from "@/lib/partyClientHelper";
import {
  playCountdownTone,
  playMissPenaltyTone,
  playSyncSuccessTone,
  playTickTone,
  playZeroCreditsTone,
} from "@/lib/sincroniaAudio";
import {
  SincroniaActionPayload,
  SincroniaConfig,
  SincroniaPenaltyLevel,
  SincroniaPlayerView,
} from "@/lib/sincroniaTypes";
import {
  setClientStorageItem,
  useClientStorageItem,
  useSseRoomSync,
} from "@/lib/useImpostorSync";

const PENALTY_OPTIONS: Array<{ id: SincroniaPenaltyLevel; label: string }> = [
  { id: "suave", label: "Suave" },
  { id: "picante", label: "Picante" },
  { id: "absurda", label: "Absurda" },
];

export default function SincroniaRoomPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
          <TopNav title="Sincronía Mental" showBackToLobby />
          <div className="flex flex-1 items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" />
          </div>
        </div>
      }
    >
      <SincroniaRoomContent />
    </Suspense>
  );
}

function SincroniaRoomContent() {
  const params = useParams<{ code: string }>();
  const router = useRouter();
  const { party, returnPartyToLobby } = useParty();
  const code = (params.code ?? "").toUpperCase();

  const storageKey = `jogo-sincronia-player-${code}`;
  const { value: playerToken, hydrated: tokenChecked } =
    useClientStorageItem(storageKey);

  const [nickname, setNickname] = useState("");
  const [isJoining, setIsJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);

  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const [wordInput, setWordInput] = useState("");
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [isActing, setIsActing] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(0);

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
  } = useSseRoomSync<SincroniaPlayerView>({
    fetchUrl: code ? `/api/sincronia/rooms/${encoded}` : "",
    eventsUrl: code ? `/api/sincronia/rooms/${encoded}/events` : "",
    token: playerToken,
    enabled: tokenChecked && Boolean(playerToken) && Boolean(code),
    onAuthInvalid: handleAuthInvalid,
  });

  const joinUrl = useMemo(() => {
    if (typeof window === "undefined") return "";
    return `${window.location.origin}/games/sincronia/${code}`;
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

  const sendAction = useCallback(
    async (action: SincroniaActionPayload, silent = false) => {
      if (!playerToken) return;
      if (!silent) {
        setActionError(null);
        setIsActing(true);
      }
      try {
        const res = await fetch(`/api/sincronia/rooms/${encoded}/action`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-room-token": playerToken,
          },
          body: JSON.stringify({ action }),
        });
        const payload = (await res.json()) as
          | (SincroniaPlayerView & { error?: string })
          | { left: true; error?: string };
        if (!res.ok) {
          throw new Error(
            ("error" in payload && payload.error) ||
              "No se pudo ejecutar la acción."
          );
        }
        if ("left" in payload && payload.left) {
          setClientStorageItem(storageKey, null);
          router.push("/games/sincronia");
          return;
        }
        setData(payload as SincroniaPlayerView);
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

  const soundEnabledRef = useRef(soundEnabled);
  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  // Countdown tick & trigger active phase
  useEffect(() => {
    if (!room || room.phase !== "countdown" || !room.countdownEndsAt) return;
    if (soundEnabledRef.current) playCountdownTone(false);

    const id = setInterval(() => {
      const now = Date.now();
      setNowMs(now);
      if (room.countdownEndsAt && now >= room.countdownEndsAt) {
        clearInterval(id);
        if (soundEnabledRef.current) playCountdownTone(true);
        if (room.me.isCreator) {
          sendAction({ type: "begin_active_phase" }, true);
        }
      }
    }, 100);

    return () => clearInterval(id);
  }, [room, sendAction]);

  // Live credit interpolation + progressive tick-tock + timeout sync
  const zeroSentRef = useRef(false);
  const lastTickRef = useRef(0);
  useEffect(() => {
    if (!room || room.phase !== "active") {
      zeroSentRef.current = false;
      return;
    }

    const id = setInterval(() => {
      const now = Date.now();
      setNowMs(now);

      if (room.config.mode === "teams" && room.teamsEndsAt) {
        const remainingMs = Math.max(0, room.teamsEndsAt - now);
        const totalMs = room.config.teamsDurationSeconds * 1000;
        if (soundEnabledRef.current && remainingMs > 0) {
          const ratio = totalMs > 0 ? remainingMs / totalMs : 0;
          const intervalMs = ratio > 0.5 ? 1000 : ratio > 0.2 ? 550 : 280;
          const urgency =
            ratio > 0.5 ? "calm" : ratio > 0.2 ? "medium" : "critical";
          if (now - lastTickRef.current >= intervalMs) {
            lastTickRef.current = now;
            playTickTone(urgency);
          }
        }
        if (remainingMs <= 0 && !zeroSentRef.current) {
          zeroSentRef.current = true;
          if (soundEnabledRef.current) playZeroCreditsTone();
          sendAction({ type: "teams_time_up" }, true);
        }
        return;
      }

      const elapsedSec = Math.max(0, (now - room.anchorTimestamp) / 1000);
      const current = Math.max(
        0,
        Math.round(room.creditsAtAnchor - elapsedSec * room.activeDrainPerSecond)
      );

      const isReadingGrace =
        room.graceEndsAt !== null && now < room.graceEndsAt;
      if (soundEnabledRef.current && current > 0 && !isReadingGrace) {
        const ratio =
          room.config.initialCredits > 0
            ? current / room.config.initialCredits
            : 0;
        const intervalMs = ratio > 0.5 ? 1000 : ratio > 0.2 ? 550 : 280;
        const urgency =
          ratio > 0.5 ? "calm" : ratio > 0.2 ? "medium" : "critical";
        if (now - lastTickRef.current >= intervalMs) {
          lastTickRef.current = now;
          playTickTone(urgency);
        }
      }

      if (current <= 0 && !zeroSentRef.current) {
        zeroSentRef.current = true;
        if (soundEnabledRef.current) playZeroCreditsTone();
        sendAction({ type: "timeout_zero" }, true);
      }
    }, 80);

    return () => clearInterval(id);
  }, [room, sendAction]);

  // Phase/pair audio feedback
  const prevPhaseRef = useRef<string | null>(null);
  const prevHistoryLenRef = useRef<number>(0);
  useEffect(() => {
    if (!room) return;
    if (soundEnabledRef.current) {
      if (room.phase === "round_won" && prevPhaseRef.current !== "round_won") {
        playSyncSuccessTone();
      } else if (
        room.phase === "game_over" &&
        prevPhaseRef.current !== "game_over"
      ) {
        playZeroCreditsTone();
      } else if (
        room.phase === "active" &&
        room.pairHistory.length > prevHistoryLenRef.current
      ) {
        const last = room.pairHistory[room.pairHistory.length - 1];
        if (last && !last.matched && last.penaltyApplied > 0) {
          playMissPenaltyTone();
        }
      }
    }
    prevPhaseRef.current = room.phase;
    prevHistoryLenRef.current = room.pairHistory.length;
  }, [room]);

  const handleCopyJoinUrl = async () => {
    if (!joinUrl) return;
    try {
      await navigator.clipboard.writeText(joinUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleJoin = async (e: FormEvent) => {
    e.preventDefault();
    setJoinError(null);
    setIsJoining(true);
    try {
      const res = await fetch(`/api/sincronia/rooms/${encoded}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: nickname,
          playerToken: playerToken ?? undefined,
        }),
      });
      const payload = (await res.json()) as {
        playerToken?: string;
        partySession?: AutoPartySessionPayload;
        error?: string;
      };
      if (!res.ok || !payload.playerToken) {
        throw new Error(payload.error || "No se pudo unir a la sala.");
      }

      saveAutoPartySession(payload.partySession);
      setClientStorageItem(storageKey, payload.playerToken);
    } catch (err) {
      setJoinError(
        err instanceof Error ? err.message : "Error al entrar a la sala."
      );
    } finally {
      setIsJoining(false);
    }
  };

  const handleSubmitWord = async (e: FormEvent) => {
    e.preventDefault();
    const clean = wordInput.trim();
    if (!clean || isActing) return;
    setWordInput("");
    await sendAction({ type: "submit_word", word: clean });
  };

  const handleUpdateConfig = (partial: Partial<SincroniaConfig>) => {
    sendAction({ type: "update_config", config: partial });
  };

  if (!tokenChecked || (playerToken && isLoading)) {
    return (
      <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
        <TopNav title={`Sincronía · ${code}`} showBackToLobby />
        <div className="flex flex-1 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" />
        </div>
      </div>
    );
  }

  if (!playerToken) {
    return (
      <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
        <TopNav title={`Sincronía · ${code}`} showBackToLobby />
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-8">
          <form
            onSubmit={handleJoin}
            className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm"
          >
            <span className="inline-flex items-center rounded-lg bg-[#18181B] px-3 py-1 font-mono text-sm font-bold tracking-widest text-white">
              {code}
            </span>
            <h1 className="mt-4 text-xl font-bold tracking-tight text-[#09090B]">
              Entrar a Sincronía Mental
            </h1>
            <p className="mt-1 text-xs text-[#71717A]">
              Escribe tu nombre para enviar palabras en secreto desde tu celular.
            </p>

            {joinError ? (
              <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {joinError}
              </p>
            ) : null}

            <div className="mt-4">
              <label
                htmlFor="sincronia-player-name"
                className="block text-xs font-medium text-[#09090B]"
              >
                Tu nombre
              </label>
              <input
                id="sincronia-player-name"
                type="text"
                maxLength={20}
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="Ej: Camilo"
                className="mt-1.5 w-full rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#09090B] placeholder:text-zinc-400 focus:border-[#2563EB] focus:bg-white focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={isJoining || nickname.trim().length < 2}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-500"
            >
              {isJoining ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Entrando…</span>
                </>
              ) : (
                <span>Unirme a la Sala</span>
              )}
            </button>
          </form>
        </main>
      </div>
    );
  }

  if (!room) {
    return (
      <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
        <TopNav title={`Sincronía · ${code}`} showBackToLobby />
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-4 text-center">
          <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
            <AlertCircle className="mx-auto h-7 w-7 text-red-500" />
            <h1 className="mt-3 text-base font-semibold text-[#09090B]">
              No pudimos conectar con la sala
            </h1>
            <p className="mt-1 text-xs text-[#71717A]">
              {syncError || "La sala pudo haber expirado."}
            </p>
            <button
              type="button"
              onClick={() => {
                setClientStorageItem(storageKey, null);
                router.push("/games/sincronia");
              }}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#18181B] px-4 py-2 text-xs font-semibold text-white"
            >
              Volver al inicio
            </button>
          </div>
        </main>
      </div>
    );
  }

  const liveCredits =
    room.phase === "active" && room.config.mode !== "teams"
      ? Math.max(
          0,
          Math.round(
            room.creditsAtAnchor -
              (Math.max(0, (nowMs || room.anchorTimestamp) - room.anchorTimestamp) /
                1000) *
                room.activeDrainPerSecond
          )
        )
      : room.creditsAtAnchor;

  const liveTimeLeftSec =
    room.phase === "active" && room.config.mode === "teams" && room.teamsEndsAt
      ? Math.max(
          0,
          Math.ceil((room.teamsEndsAt - (nowMs || room.anchorTimestamp)) / 1000)
        )
      : room.config.teamsDurationSeconds;

  const pct =
    room.config.mode === "teams"
      ? Math.max(
          0,
          Math.min(
            100,
            Math.round((liveTimeLeftSec / room.config.teamsDurationSeconds) * 100)
          )
        )
      : room.config.initialCredits > 0
        ? Math.max(
            0,
            Math.min(100, Math.round((liveCredits / room.config.initialCredits) * 100))
          )
        : 0;

  const sortedPlayers = [...room.players].sort((a, b) => b.score - a.score);
  const canStartTeams = room.players.length >= 2 && room.players.length <= 4;
  const canStartSecret = room.players.length === 2;
  const canStartMatch =
    room.config.mode === "teams" ? canStartTeams : canStartSecret;

  const barColor =
    pct > 50 ? "bg-[#2563EB]" : pct > 20 ? "bg-amber-500" : "bg-[#DC2626]";

  const countdownSec =
    room.phase === "countdown" && room.countdownEndsAt
      ? Math.max(
          1,
          Math.ceil((room.countdownEndsAt - (nowMs || room.anchorTimestamp)) / 1000)
        )
      : 3;

  const latestPair =
    room.pairHistory.length > 0
      ? room.pairHistory[room.pairHistory.length - 1]
      : null;

  const currentClock = nowMs || room.anchorTimestamp;
  const graceRemainingMs =
    room.phase === "active" &&
    room.config.mode !== "teams" &&
    room.graceEndsAt !== null
      ? Math.max(0, room.graceEndsAt - currentClock)
      : 0;
  const isInGracePause = graceRemainingMs > 0;

  const manualSyncRemainingMs =
    room.phase === "active" &&
    room.config.mode !== "teams" &&
    room.manualSyncEndsAt !== null
      ? Math.max(0, room.manualSyncEndsAt - currentClock)
      : 0;
  const canShowManualSync =
    latestPair !== null &&
    latestPair.step >= 2 &&
    !latestPair.matched &&
    (room.manualSyncEndsAt === null || manualSyncRemainingMs > 0);

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <TopNav title={`Sincronía · ${code}`} showBackToLobby />

      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 py-6 sm:px-6">
        {/* Top Bar */}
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
              {isConnected ? "En vivo" : "Sincronizando"}
            </span>
            <span className="text-xs font-medium text-[#09090B]">
              {room.me.name}
              {room.round > 0 ? ` · Ronda ${room.round} · Superadas: ${room.roundsWon}` : ""}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSoundEnabled((s) => !s)}
              className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-medium text-[#09090B]"
            >
              {soundEnabled ? (
                <Volume2 className="h-3.5 w-3.5 text-[#2563EB]" />
              ) : (
                <VolumeX className="h-3.5 w-3.5 text-zinc-400" />
              )}
            </button>

            {room.phase !== "lobby" && room.me.isCreator ? (
              <button
                type="button"
                onClick={() => sendAction({ type: "reset_to_lobby" })}
                disabled={isActing}
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-[#71717A] hover:text-[#09090B]"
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
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-[#71717A] hover:border-red-200 hover:bg-red-50 hover:text-red-700"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>{party?.me.isLeader ? "Cambiar juego" : "Salir"}</span>
              </button>
            ) : null}
          </div>
        </div>

        {!isConnected ? (
          <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-semibold text-amber-900">
            <span className="inline-flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-amber-500" />
              Reconectando a la sala en vivo…
            </span>
            <span className="font-normal text-amber-800">
              Mantén esta pantalla abierta
            </span>
          </div>
        ) : null}

        {actionError ? (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
            {actionError}
          </div>
        ) : null}

        {room.phase === "lobby" ? (
          <GameHowToPlay gameId="sincronia" className="mt-4" />
        ) : null}

        {/* ==================== LOBBY ==================== */}
        {room.phase === "lobby" ? (
          <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm lg:col-span-7">
              <h2 className="text-sm font-semibold text-[#09090B]">
                Configuración de la Partida
              </h2>

              <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
                <button
                  type="button"
                  disabled={!room.me.isCreator || isActing}
                  onClick={() =>
                    handleUpdateConfig({ mode: "coop", initialCredits: 2000 })
                  }
                  className={`rounded-lg border p-3 text-left ${
                    room.config.mode === "coop"
                      ? "border-[#2563EB] bg-blue-50/50"
                      : "border-zinc-200 bg-white"
                  }`}
                >
                  <p className="text-xs font-semibold text-[#09090B]">
                    Cooperativo (2 Jugadores)
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#71717A]">
                    Bolsa única de créditos con palabras secretas
                  </p>
                </button>

                <button
                  type="button"
                  disabled={!room.me.isCreator || isActing}
                  onClick={() => handleUpdateConfig({ mode: "teams" })}
                  className={`rounded-lg border p-3 text-left ${
                    room.config.mode === "teams"
                      ? "border-[#2563EB] bg-blue-50/50"
                      : "border-zinc-200 bg-white"
                  }`}
                >
                  <p className="text-xs font-semibold text-[#09090B]">
                    Liga de Parejas (Hasta 4)
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#71717A]">
                    2 a 4 parejas suman puntos por palabra en el tiempo
                  </p>
                </button>

                <button
                  type="button"
                  disabled={!room.me.isCreator || isActing}
                  onClick={() =>
                    handleUpdateConfig({ mode: "quick", initialCredits: 1000 })
                  }
                  className={`rounded-lg border p-3 text-left ${
                    room.config.mode === "quick"
                      ? "border-[#2563EB] bg-blue-50/50"
                      : "border-zinc-200 bg-white"
                  }`}
                >
                  <p className="text-xs font-semibold text-[#09090B]">
                    Ronda Rápida (2 Jugadores)
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#71717A]">
                    Bolsa fresca en cada ronda
                  </p>
                </button>
              </div>

              {room.config.mode === "teams" ? (
                <div className="mt-4 space-y-4 border-t border-zinc-100 pt-4">
                  <div>
                    <div className="flex items-baseline justify-between">
                      <p className="text-xs font-semibold text-[#09090B]">
                        Duración de la partida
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
                          disabled={!room.me.isCreator || isActing}
                          onClick={() =>
                            handleUpdateConfig({ teamsDurationSeconds: secs })
                          }
                          className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
                            room.config.teamsDurationSeconds === secs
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
                          disabled={!room.me.isCreator || isActing}
                          onClick={() =>
                            handleUpdateConfig({ teamsMissPenalty: pen })
                          }
                          className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
                            room.config.teamsMissPenalty === pen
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
                <div className="mt-4 space-y-4 border-t border-zinc-100 pt-4">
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
                    {([1000, 1500, 2000] as const).map((val) => (
                      <button
                        key={val}
                        type="button"
                        disabled={!room.me.isCreator || isActing}
                        onClick={() =>
                          handleUpdateConfig({ initialCredits: val })
                        }
                        className={`rounded-lg border px-3 py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
                          room.config.initialCredits === val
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
                        { val: 10, label: "Lento", sub: "-10 cr/s" },
                        { val: 15, label: "Normal", sub: "-15 cr/s" },
                        { val: 25, label: "Rápido", sub: "-25 cr/s" },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.val}
                        type="button"
                        disabled={!room.me.isCreator || isActing}
                        onClick={() =>
                          handleUpdateConfig({ drainPerSecond: opt.val })
                        }
                        className={`rounded-lg border px-2.5 py-2 text-center transition-colors ${
                          room.config.drainPerSecond === opt.val
                            ? "border-[#18181B] bg-[#18181B] text-white"
                            : "border-zinc-200 bg-white text-[#71717A] hover:text-[#09090B]"
                        }`}
                      >
                        <span className="block text-xs font-semibold">
                          {opt.label}
                        </span>
                        <span
                          className={`block text-[10px] ${
                            room.config.drainPerSecond === opt.val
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
                      Castigo por intento fallido
                    </p>
                    <span className="text-[11px] text-[#71717A]">
                      Descuento extra si no coinciden
                    </span>
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {([0, 50, 100, 150] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        disabled={!room.me.isCreator || isActing}
                        onClick={() => handleUpdateConfig({ missPenalty: m })}
                        className={`rounded-lg border px-2.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
                          room.config.missPenalty === m
                            ? "border-[#18181B] bg-[#18181B] text-white"
                            : "border-zinc-200 bg-white text-[#71717A] hover:text-[#09090B]"
                        }`}
                      >
                        {m === 0 ? "Sin castigo" : `-${m} cr`}
                      </button>
                    ))}
                  </div>
                </div>

                {room.config.mode === "coop" ? (
                  <button
                    type="button"
                    disabled={!room.me.isCreator || isActing}
                    onClick={() =>
                      handleUpdateConfig({
                        acceleratePerRound: !room.config.acceleratePerRound,
                      })
                    }
                    className="flex w-full items-center justify-between rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3.5 py-2.5 text-left"
                  >
                    <div>
                      <p className="text-xs font-semibold text-[#09090B]">
                        Acelerar reloj cada ronda
                      </p>
                      <p className="text-[11px] text-[#71717A]">
                        Suma +5 cr/s en cada ronda superada
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        room.config.acceleratePerRound
                          ? "bg-blue-50 text-[#2563EB]"
                          : "bg-zinc-200 text-zinc-600"
                      }`}
                    >
                      {room.config.acceleratePerRound ? "Activado" : "Fijo"}
                    </span>
                  </button>
                ) : null}
                </div>
              )}

              <div className="mt-4 border-t border-zinc-100 pt-4">
                <p className="text-xs font-semibold text-[#09090B]">
                  {room.config.mode === "teams"
                    ? "Penitencia para el último lugar"
                    : "Penitencia si llegan a 0 créditos"}
                </p>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {PENALTY_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={!room.me.isCreator || isActing}
                      onClick={() =>
                        handleUpdateConfig({ penaltyLevel: opt.id })
                      }
                      className={`flex-1 rounded-lg border px-3 py-2 text-xs font-semibold ${
                        room.config.penaltyLevel === opt.id
                          ? "border-[#2563EB] bg-blue-50 text-[#2563EB]"
                          : "border-zinc-200 bg-white text-[#71717A]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm lg:col-span-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-[#2563EB]" />
                  <h2 className="text-sm font-semibold text-[#09090B]">
                    {room.config.mode === "teams"
                      ? `Parejas (${room.players.length}/4)`
                      : `Jugadores (${room.players.length}/2)`}
                  </h2>
                </div>
              </div>

              <div className="mt-3 space-y-2">
                {room.players.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-2"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-[#09090B]">
                        {p.name} {p.id === room.me.id ? "(Tú)" : ""}
                      </span>
                      {p.isCreator ? (
                        <span className="rounded bg-zinc-200 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-700">
                          Anfitrión
                        </span>
                      ) : null}
                    </div>
                    {room.me.isCreator && !p.isCreator ? (
                      <button
                        type="button"
                        onClick={() =>
                          sendAction({ type: "kick_player", playerId: p.id })
                        }
                        className="rounded p-1 text-zinc-400 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                  </div>
                ))}

                {room.players.length < (room.config.mode === "teams" ? 4 : 2) ? (
                  <div className="rounded-lg border border-dashed border-zinc-300 bg-[#F8FAFC] px-3 py-3 text-center text-xs text-[#71717A]">
                    {room.config.mode === "teams"
                      ? "Pueden unirse hasta 4 parejas con el código o QR…"
                      : "Esperando al segundo jugador…"}
                  </div>
                ) : null}
              </div>

              {room.players.length < (room.config.mode === "teams" ? 4 : 2) ? (
                <div className="mt-4 border-t border-zinc-100 pt-4">
                  <div className="flex items-center gap-3">
                    {qrDataUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={qrDataUrl}
                        alt={`QR sala ${room.code}`}
                        className="h-24 w-24 rounded-lg border border-zinc-200 bg-white p-1"
                      />
                    ) : null}
                    <div className="flex-1 space-y-2">
                      <p className="font-mono text-lg font-bold tracking-widest text-[#09090B]">
                        {room.code}
                      </p>
                      <button
                        type="button"
                        onClick={handleCopyJoinUrl}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-[#09090B]"
                      >
                        {copiedLink ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                            <span>Copiado</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            <span>Copiar enlace</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              ) : null}

              {room.config.mode !== "teams" && room.players.length > 2 ? (
                <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                  Hay {room.players.length} conectados. El modo palabras secretas
                  es para 2 jugadores; selecciona &ldquo;Liga de Parejas&rdquo; o
                  expulsa participantes extra.
                </p>
              ) : null}

              {room.me.isCreator ? (
                <button
                  type="button"
                  disabled={isActing || !canStartMatch}
                  onClick={() => sendAction({ type: "start_match" })}
                  className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#18181B] px-4 py-3 text-sm font-semibold text-white hover:bg-zinc-800 disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-500"
                >
                  <Play className="h-4 w-4" />
                  <span>
                    {canStartMatch
                      ? "Iniciar Partida"
                      : room.config.mode === "teams"
                        ? "Esperando al menos 2 parejas…"
                        : "Requiere 2 jugadores…"}
                  </span>
                </button>
              ) : (
                <p className="mt-5 rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-2.5 text-center text-xs text-[#71717A]">
                  Esperando a que el anfitrión inicie…
                </p>
              )}
            </div>
          </div>
        ) : null}

        {/* ==================== COUNTDOWN ==================== */}
        {room.phase === "countdown" ? (
          <div className="mt-8 flex flex-1 flex-col items-center justify-center rounded-2xl border border-zinc-200 bg-white p-8 text-center shadow-sm">
            <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-[#2563EB]">
              Ronda {room.round}
            </span>
            <p className="mt-6 font-mono text-7xl font-bold text-[#09090B]">
              {countdownSec}
            </p>
            <p className="mt-3 text-sm font-medium text-[#71717A]">
              Prepárense para escribir su primera palabra en secreto…
            </p>
          </div>
        ) : null}

        {/* ==================== ACTIVE ==================== */}
        {room.phase === "active" && room.config.mode === "teams" ? (
          <div className="mt-5 space-y-5">
            <div
              className={`rounded-2xl border bg-white p-5 shadow-sm ${
                pct <= 20 ? "border-red-300 bg-red-50/30" : "border-zinc-200"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-[#71717A]">
                    Puntaje de {room.me.name}
                  </p>
                  <p className="mt-1 font-mono text-4xl font-bold text-[#2563EB] sm:text-5xl">
                    {room.me.score} <span className="text-xl">pts</span>
                  </p>
                  <p className="mt-1 text-xs text-[#71717A]">
                    Aciertos: <strong>{room.me.syncCount}</strong> · Fallos:{" "}
                    {room.me.missCount}
                  </p>
                </div>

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
              <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-zinc-100">
                <div
                  className={`h-full rounded-full transition-all duration-75 ${barColor}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
              <button
                type="button"
                disabled={isActing}
                onClick={() => sendAction({ type: "team_sync_hit" })}
                className="flex flex-col items-center justify-center gap-1.5 rounded-2xl bg-[#18181B] px-6 py-7 text-white shadow-sm transition-colors hover:bg-zinc-800 active:scale-[0.99] sm:col-span-7"
              >
                <span className="inline-flex items-center gap-2 text-xl font-bold tracking-tight sm:text-2xl">
                  <Check className="h-6 w-6 text-emerald-400" />
                  <span>¡COINCIDIMOS!</span>
                </span>
                <span className="text-xs text-zinc-300">
                  Sumar +{room.me.missesThisWord === 0 ? 125 : 100} puntos
                </span>
              </button>

              <button
                type="button"
                disabled={isActing}
                onClick={() => sendAction({ type: "team_miss" })}
                className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-zinc-200 bg-white px-5 py-7 text-[#09090B] shadow-sm transition-colors hover:border-red-300 hover:bg-red-50/60 active:scale-[0.99] sm:col-span-5"
              >
                <span className="inline-flex items-center gap-2 text-base font-bold sm:text-lg">
                  <X className="h-5 w-5 text-[#DC2626]" />
                  <span>No Coincidimos</span>
                </span>
                <span className="text-xs font-medium text-[#71717A]">
                  {room.config.teamsMissPenalty > 0
                    ? `Castigo -${room.config.teamsMissPenalty} pts`
                    : "Registrar fallo"}
                </span>
              </button>
            </div>

            <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#71717A]">
                Marcador en Vivo ({room.players.length} Parejas)
              </h3>
              <div className="mt-3 space-y-2">
                {sortedPlayers.map((p, idx) => (
                  <div
                    key={p.id}
                    className={`flex items-center justify-between rounded-lg border px-3.5 py-2.5 ${
                      p.id === room.me.id
                        ? "border-blue-200 bg-blue-50/50"
                        : "border-zinc-200 bg-[#F8FAFC]"
                    }`}
                  >
                    <span className="text-xs font-semibold text-[#09090B]">
                      #{idx + 1} · {p.name} ({p.syncCount} palabras)
                    </span>
                    <span className="font-mono text-xs font-bold text-[#2563EB]">
                      {p.score} pts
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : room.phase === "active" ? (
          <div className="mt-5 space-y-5">
            {/* Credits Drain Card */}
            <div
              className={`rounded-2xl border bg-white p-5 shadow-sm ${
                pct <= 20
                  ? "border-red-300 bg-red-50/30"
                  : isInGracePause
                    ? "border-blue-200"
                    : "border-zinc-200"
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-[#71717A]">
                    Bolsa compartida · -{room.activeDrainPerSecond} cr/s
                  </p>
                  <p
                    className={`mt-1 font-mono text-4xl font-bold sm:text-5xl ${
                      pct <= 20 ? "text-[#DC2626]" : "text-[#09090B]"
                    }`}
                  >
                    {liveCredits.toLocaleString("es-CO")} cr
                  </p>
                </div>

                <div className="flex flex-col items-end gap-1.5">
                  {isInGracePause ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-[#2563EB]">
                      <Clock className="h-3.5 w-3.5" />
                      <span>
                        Leyendo palabras… {Math.ceil(graceRemainingMs / 1000)}s
                      </span>
                    </span>
                  ) : null}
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
                    <span>{pct}%</span>
                  </span>
                </div>
              </div>
              <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-zinc-100">
                <div
                  className={`h-full rounded-full transition-all duration-75 ${barColor}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>

            {/* Latest revealed pair */}
            {latestPair ? (
              <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[#71717A]">
                    Última pareja revelada (Intento #{latestPair.step})
                  </p>
                  {latestPair.penaltyApplied > 0 ? (
                    <span className="rounded bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-[#DC2626]">
                      -{latestPair.penaltyApplied} cr
                    </span>
                  ) : null}
                </div>

                <div className="mt-3 grid grid-cols-2 gap-3">
                  <div className="rounded-xl border border-zinc-200 bg-[#F8FAFC] p-3.5 text-center">
                    <p className="text-[11px] font-medium text-[#71717A]">
                      {latestPair.playerAName}
                    </p>
                    <p className="mt-1 text-lg font-bold text-[#09090B]">
                      {latestPair.wordA}
                    </p>
                  </div>
                  <div className="rounded-xl border border-zinc-200 bg-[#F8FAFC] p-3.5 text-center">
                    <p className="text-[11px] font-medium text-[#71717A]">
                      {latestPair.playerBName}
                    </p>
                    <p className="mt-1 text-lg font-bold text-[#09090B]">
                      {latestPair.wordB}
                    </p>
                  </div>
                </div>

                {canShowManualSync ? (
                  <button
                    type="button"
                    disabled={isActing || room.me.acceptedManualSync}
                    onClick={() => sendAction({ type: "accept_manual_sync" })}
                    className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50/60 px-3 py-2 text-xs font-semibold text-[#09090B] hover:bg-blue-50 disabled:opacity-60"
                  >
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    <span>
                      {room.me.acceptedManualSync
                        ? "Aceptaste que son equivalentes (esperando al rival)"
                        : `¡Es lo mismo! Validar Sincronía (${Math.ceil(manualSyncRemainingMs / 1000)}s)`}
                    </span>
                  </button>
                ) : null}
              </div>
            ) : null}

            {/* Secret Input Card */}
            <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
              {room.currentPairInputs.myWord !== null ? (
                <div className="py-3 text-center">
                  <Lock className="mx-auto h-6 w-6 text-[#2563EB]" />
                  <p className="mt-2 text-sm font-bold text-[#09090B]">
                    Palabra enviada en secreto: &ldquo;
                    {room.currentPairInputs.myWord}&rdquo;
                  </p>
                  <p className="mt-1 text-xs text-[#71717A]">
                    Esperando a que {room.opponent?.name} envíe la suya para
                    revelarlas a la vez…
                  </p>
                </div>
              ) : (
                <form onSubmit={handleSubmitWord} className="space-y-3">
                  <div>
                    <p className="text-xs font-semibold text-[#09090B]">
                      {room.pairStep === 1
                        ? "Paso 1 · Escribe cualquier palabra aleatoria en secreto"
                        : `Paso ${room.pairStep} · Escribe una palabra que conecte "${latestPair?.wordA}" y "${latestPair?.wordB}"`}
                    </p>
                    {room.currentPairInputs.opponentSubmitted ? (
                      <p className="mt-1 text-xs font-medium text-[#2563EB]">
                        ¡{room.opponent?.name} ya envió su palabra! Dispara la
                        tuya.
                      </p>
                    ) : null}
                  </div>

                  <div className="flex gap-2">
                    <input
                      type="text"
                      maxLength={40}
                      autoFocus
                      value={wordInput}
                      onChange={(e) => setWordInput(e.target.value)}
                      placeholder="Tu palabra secreta…"
                      className="flex-1 rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#09090B] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={isActing || !wordInput.trim()}
                      className="inline-flex items-center gap-2 rounded-lg bg-[#18181B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800 disabled:bg-zinc-200 disabled:text-zinc-500"
                    >
                      <Send className="h-4 w-4" />
                      <span>Enviar</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        ) : null}

        {/* ==================== ROUND WON ==================== */}
        {room.phase === "round_won" ? (
          <div className="mt-6 rounded-2xl border border-emerald-200 bg-white p-8 text-center shadow-sm">
            <Flame className="mx-auto h-10 w-10 text-emerald-600" />
            <h2 className="mt-3 text-2xl font-bold text-[#09090B]">
              ¡Sincronía Perfecta!
            </h2>
            {room.lastSyncedWord ? (
              <p className="mt-1 text-base font-semibold text-emerald-700">
                &ldquo;{room.lastSyncedWord}&rdquo;
              </p>
            ) : null}
            <p className="mt-2 text-sm text-[#71717A]">
              Créditos salvados:{" "}
              <strong className="font-mono text-[#09090B]">
                {room.creditsAtAnchor}
              </strong>
            </p>

            <button
              type="button"
              disabled={isActing}
              onClick={() => sendAction({ type: "next_round" })}
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#18181B] px-6 py-3.5 text-sm font-semibold text-white hover:bg-zinc-800"
            >
              <span>Siguiente Ronda (#{room.round + 1})</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        ) : null}

        {/* ==================== GAME OVER ==================== */}
        {room.phase === "game_over" ? (
          <div className="mt-6 space-y-5">
            {room.config.mode === "teams" ? (
              <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB]">
                    <Trophy className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-[#09090B]">
                      ¡Ganador: {sortedPlayers[0]?.name}!
                    </h2>
                    <p className="text-xs text-[#71717A]">
                      Podio final · {room.config.teamsDurationSeconds}s
                    </p>
                  </div>
                </div>

                <div className="mt-4 space-y-2.5">
                  {sortedPlayers.map((p, idx) => (
                    <div
                      key={p.id}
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
                            {p.name}
                          </p>
                          <p className="text-xs text-[#71717A]">
                            {p.syncCount} aciertos · {p.missCount} fallos
                          </p>
                        </div>
                      </div>
                      <span className="font-mono text-base font-bold text-[#2563EB]">
                        {p.score} pts
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-red-200 bg-white p-8 text-center shadow-sm">
                <Skull className="mx-auto h-10 w-10 text-[#DC2626]" />
                <h2 className="mt-3 text-2xl font-bold text-[#09090B]">
                  ¡Se agotó la bolsa (0 créditos)!
                </h2>
                <p className="mt-1 text-sm text-[#71717A]">
                  Rondas superadas: <strong>{room.roundsWon}</strong>
                </p>
              </div>
            )}

            {room.assignedPenalty ? (
              <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-6 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-amber-800 ring-1 ring-amber-200">
                    {room.config.mode === "teams"
                      ? `Penitencia para ${sortedPlayers[sortedPlayers.length - 1]?.name ?? "último lugar"} · ${room.config.penaltyLevel}`
                      : `Penitencia · Nivel ${room.config.penaltyLevel}`}
                  </span>
                  <button
                    type="button"
                    disabled={isActing}
                    onClick={() => sendAction({ type: "reroll_penalty" })}
                    className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-white px-2.5 py-1 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                  >
                    <RefreshCw className="h-3 w-3" />
                    <span>Otra penitencia</span>
                  </button>
                </div>
                <p className="mt-3 text-base font-bold text-[#09090B]">
                  {room.assignedPenalty}
                </p>
              </div>
            ) : null}

            {room.me.isCreator ? (
              <button
                type="button"
                disabled={isActing}
                onClick={() => sendAction({ type: "start_match" })}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#18181B] px-5 py-3.5 text-sm font-semibold text-white hover:bg-zinc-800"
              >
                <Play className="h-4 w-4" />
                <span>Jugar Otra Vez</span>
              </button>
            ) : null}
          </div>
        ) : null}
      </main>
    </div>
  );
}
