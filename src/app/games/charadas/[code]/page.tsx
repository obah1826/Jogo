"use client";

import { FormEvent, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import QRCode from "qrcode";
import {
  AlertCircle,
  Check,
  Clapperboard,
  Clock,
  Copy,
  Eye,
  EyeOff,
  FastForward,
  Loader2,
  LogOut,
  Play,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
  Trophy,
  Users,
} from "lucide-react";
import { TopNav } from "@/components/layout/TopNav";
import { GameHowToPlay } from "@/components/layout/GameHowToPlay";
import { useParty } from "@/components/party/PartyProvider";
import {
  AutoPartySessionPayload,
  saveAutoPartySession,
} from "@/lib/partyClientHelper";
import { ImpostorThemeSelector } from "@/components/impostor/ImpostorThemeSelector";
import {
  CharadasActionPayload,
  CharadasConfig,
  CharadasPlayerView,
} from "@/lib/charadasTypes";
import {
  formatSecondsClock,
  setClientStorageItem,
  useClientStorageItem,
  useSseRoomSync,
  useSyncedCountdown,
} from "@/lib/useImpostorSync";

export default function CharadasRoomPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
          <TopNav title="Charadas" showBackToLobby />
          <div className="flex flex-1 items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" />
          </div>
        </div>
      }
    >
      <CharadasRoomContent />
    </Suspense>
  );
}

function CharadasRoomContent() {
  const params = useParams<{ code: string }>();
  const router = useRouter();
  const { party, returnPartyToLobby } = useParty();
  const code = (params.code ?? "").toUpperCase();

  const storageKey = `jogo-charadas-player-${code}`;
  const { value: playerToken, hydrated: tokenChecked } =
    useClientStorageItem(storageKey);

  const [nickname, setNickname] = useState("");
  const [isJoining, setIsJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);

  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const [isWordHidden, setIsWordHidden] = useState(false);
  const [guessText, setGuessText] = useState("");
  const [guessFeedback, setGuessFeedback] = useState<string | null>(null);
  const [isActing, setIsActing] = useState(false);
  const [isPoolLoading, setIsPoolLoading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const expiredSentForTurnRef = useRef<number | null>(null);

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
  } = useSseRoomSync<CharadasPlayerView>({
    fetchUrl: code ? `/api/charadas/rooms/${encoded}` : "",
    eventsUrl: code ? `/api/charadas/rooms/${encoded}/events` : "",
    token: playerToken,
    enabled: tokenChecked && Boolean(playerToken) && Boolean(code),
    onAuthInvalid: handleAuthInvalid,
  });

  const joinUrl = useMemo(() => {
    if (typeof window === "undefined") return "";
    return `${window.location.origin}/games/charadas/${code}`;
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

  const countdown = useSyncedCountdown(room?.turnEndsAt ?? null, null);

  const sendAction = useCallback(
    async (action: CharadasActionPayload) => {
      if (!playerToken) return;
      setActionError(null);
      setGuessFeedback(null);
      setIsActing(true);
      try {
        const res = await fetch(`/api/charadas/rooms/${encoded}/action`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-room-token": playerToken,
          },
          body: JSON.stringify({ action }),
        });
        const payload = (await res.json()) as
          | (CharadasPlayerView & { error?: string })
          | { left: true; error?: string };
        if (!res.ok) {
          const msg =
            ("error" in payload && payload.error) ||
            "No se pudo realizar la acción.";
          if (res.status === 422) {
            setGuessFeedback(msg);
            return;
          }
          throw new Error(msg);
        }
        if ("left" in payload && payload.left) {
          setClientStorageItem(storageKey, null);
          router.push("/games/charadas");
          return;
        }
        setData(payload as CharadasPlayerView);
      } catch (err) {
        setActionError(
          err instanceof Error ? err.message : "Error de conexión."
        );
      } finally {
        setIsActing(false);
      }
    },
    [encoded, playerToken, router, setData, storageKey]
  );

  // Auto-finalize turn when timer reaches 0 on actor/creator screen
  useEffect(() => {
    if (
      !room ||
      room.phase !== "turn_active" ||
      room.turnEndsAt === null ||
      countdown !== 0
    ) {
      return;
    }
    if (!room.me.isCurrentActor && !room.me.isCreator) return;
    if (expiredSentForTurnRef.current === room.turnEndsAt) return;
    expiredSentForTurnRef.current = room.turnEndsAt;
    sendAction({ type: "end_turn" });
  }, [countdown, room, sendAction]);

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
      const res = await fetch(`/api/charadas/rooms/${encoded}/join`, {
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
        err instanceof Error ? err.message : "Error al unirse a la sala."
      );
    } finally {
      setIsJoining(false);
    }
  };

  const handleSubmitGuess = async (e: FormEvent) => {
    e.preventDefault();
    if (guessText.trim().length < 2) return;
    const text = guessText;
    setGuessText("");
    await sendAction({ type: "submit_guess", guessText: text });
  };

  const updateConfig = (patch: Partial<CharadasConfig>) => {
    sendAction({ type: "update_config", config: patch });
  };

  if (!tokenChecked || (playerToken && isLoading)) {
    return (
      <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
        <TopNav title={`Charadas · ${code}`} showBackToLobby />
        <div className="flex flex-1 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" />
        </div>
      </div>
    );
  }

  if (!playerToken) {
    return (
      <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
        <TopNav title={`Charadas · ${code}`} showBackToLobby />
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-8">
          <form
            onSubmit={handleJoin}
            className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm"
          >
            <span className="inline-flex items-center rounded-lg bg-[#18181B] px-3 py-1 font-mono text-sm font-bold tracking-widest text-white">
              {code}
            </span>
            <h1 className="mt-4 text-xl font-bold tracking-tight text-[#09090B]">
              Entrar a Charadas
            </h1>
            <p className="mt-1 text-xs text-[#71717A]">
              Escribe tu nombre para unirte a la sala y empezar a jugar.
            </p>

            {joinError ? (
              <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {joinError}
              </p>
            ) : null}

            <div className="mt-4">
              <label
                htmlFor="charadas-player-name"
                className="block text-xs font-medium text-[#09090B]"
              >
                Tu nombre
              </label>
              <input
                id="charadas-player-name"
                type="text"
                maxLength={20}
                autoFocus
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="Ej: Sofía"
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

  if (syncError || !room) {
    return (
      <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
        <TopNav title={`Charadas · ${code}`} showBackToLobby />
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-4 text-center">
          <div className="w-full rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
            <AlertCircle className="mx-auto h-8 w-8 text-red-600" />
            <h1 className="mt-4 text-lg font-semibold text-[#09090B]">
              Sala no disponible
            </h1>
            <p className="mt-2 text-xs text-[#71717A]">
              {syncError || "La sala no existe o expiró."}
            </p>
            <button
              type="button"
              onClick={() => {
                setClientStorageItem(storageKey, null);
                router.push("/games/charadas");
              }}
              className="mt-5 inline-flex items-center justify-center rounded-lg bg-[#18181B] px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800"
            >
              Volver a Charadas
            </button>
          </div>
        </main>
      </div>
    );
  }

  const opponentsForActor = room.players.filter((p) => p.id !== room.me.id);
  const sortedLeaderboard = [...room.players].sort(
    (a, b) => b.score - a.score
  );
  const isTeamsMode = room.config.gameMode === "teams";
  const countTeamA = room.players.filter((p) => p.team === "A").length;
  const countTeamB = room.players.filter((p) => p.team === "B").length;

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <TopNav
        title={`Charadas · ${room.code}`}
        showBackToLobby
        onResetGame={
          room.phase !== "lobby" && room.me.isCreator
            ? () => sendAction({ type: "reset_to_lobby" })
            : undefined
        }
        resetLabel="Volver al Lobby"
      />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-5 sm:px-6">
        {/* Status strip */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white px-4 py-3 shadow-sm">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center rounded-lg bg-[#18181B] px-2.5 py-1 font-mono text-xs font-bold tracking-widest text-white">
              {room.code}
            </span>
            <span className="text-xs text-[#71717A]">
              Tema:{" "}
              <strong className="font-semibold text-[#09090B]">
                {room.themeLabel}
              </strong>
            </span>
            {room.round > 0 ? (
              <span className="rounded-full border border-zinc-200 bg-[#F8FAFC] px-2.5 py-0.5 text-xs font-medium text-[#09090B]">
                Ronda {room.round} / {room.config.totalRounds}
              </span>
            ) : null}
          </div>

          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1.5 text-xs text-[#71717A]">
              <span
                className={`h-2 w-2 rounded-full ${
                  isConnected ? "bg-emerald-500" : "bg-amber-500"
                }`}
              />
              <span>{isConnected ? "En vivo" : "Sincronizando…"}</span>
            </span>
            {room.phase === "lobby" && (!party || party.me.isLeader) ? (
              <button
                type="button"
                disabled={isActing}
                onClick={() => {
                  if (party?.me.isLeader) {
                    void returnPartyToLobby();
                  } else {
                    void sendAction({ type: "leave" });
                  }
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium text-[#71717A] hover:bg-zinc-50 hover:text-[#09090B]"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>{party?.me.isLeader ? "Cambiar juego" : "Salir"}</span>
              </button>
            ) : null}
          </div>
        </div>

        {actionError ? (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700">
            {actionError}
          </div>
        ) : null}

        {room.phase === "lobby" ? (
          <GameHowToPlay gameId="charadas" className="mb-4" />
        ) : null}

        {/* LOBBY */}
        {room.phase === "lobby" ? (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Left: Invite + Players */}
            <div className="space-y-5 lg:col-span-5">
              {/* QR + Code */}
              <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium text-[#71717A]">
                      Comparte para que entren
                    </p>
                    <p className="mt-1 font-mono text-3xl font-bold tracking-[0.2em] text-[#09090B]">
                      {room.code}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyJoinUrl}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-1.5 text-xs font-medium text-[#09090B] hover:bg-zinc-100"
                  >
                    {copiedLink ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                        <span>Copiado</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copiar link</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="mt-4 flex flex-col items-center rounded-xl border border-zinc-100 bg-[#F8FAFC] p-3">
                  {qrDataUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={qrDataUrl}
                      alt={`Código QR sala ${room.code}`}
                      className="h-36 w-36 rounded-lg border border-zinc-200 bg-white p-1.5"
                    />
                  ) : null}
                  <p className="mt-2 max-w-full truncate font-mono text-[11px] text-[#71717A]">
                    {joinUrl}
                  </p>
                </div>
              </div>

              {/* Players + Team switcher */}
              <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-[#2563EB]" />
                    <h2 className="text-sm font-semibold text-[#09090B]">
                      Jugadores ({room.players.length} / 12)
                    </h2>
                  </div>

                  {isTeamsMode ? (
                    <button
                      type="button"
                      disabled={isActing}
                      onClick={() => sendAction({ type: "switch_team" })}
                      className="rounded-lg border border-zinc-200 bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-semibold text-[#09090B] hover:bg-zinc-100"
                    >
                      Cambiarme a Equipo {room.me.team === "A" ? "B" : "A"}
                    </button>
                  ) : null}
                </div>

                <ul className="mt-3 divide-y divide-zinc-100">
                  {room.players.map((p) => (
                    <li
                      key={p.id}
                      className="flex items-center justify-between py-2.5"
                    >
                      <div className="flex items-center gap-2">
                        {isTeamsMode ? (
                          <span
                            className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                              p.team === "A"
                                ? "bg-blue-50 text-[#2563EB]"
                                : "bg-zinc-100 text-[#09090B]"
                            }`}
                          >
                            Eq. {p.team}
                          </span>
                        ) : null}
                        <span className="text-sm font-medium text-[#09090B]">
                          {p.name}
                          {p.id === room.me.id ? " (Tú)" : ""}
                        </span>
                        {p.isCreator ? (
                          <span className="rounded-full bg-[#F8FAFC] px-2 py-0.5 text-[10px] font-medium text-[#71717A]">
                            Anfitrión
                          </span>
                        ) : null}
                      </div>

                      {room.me.isCreator && p.id !== room.me.id ? (
                        <button
                          type="button"
                          onClick={() =>
                            sendAction({ type: "kick_player", playerId: p.id })
                          }
                          className="rounded p-1 text-zinc-400 hover:bg-red-50 hover:text-red-600"
                          title="Quitar jugador"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Right: Theme + Rules */}
            <div className="space-y-5 lg:col-span-7">
              {room.me.isCreator ? (
                <ImpostorThemeSelector
                  currentThemeLabel={room.themeLabel}
                  wordPoolCount={room.wordPoolCount}
                  includeMimicryCategory
                  onLoadingChange={setIsPoolLoading}
                  onApplyPool={async (themeLabel, items) => {
                    await sendAction({
                      type: "update_config",
                      themeLabel,
                      wordPool: items,
                    });
                  }}
                />
              ) : (
                <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#09090B]">
                    <Sparkles className="h-4 w-4 text-[#2563EB]" />
                    <span>Temática elegida</span>
                  </div>
                  <p className="mt-2 text-sm text-[#71717A]">
                    <strong className="text-[#09090B]">{room.themeLabel}</strong>{" "}
                    ({room.wordPoolCount} tarjetas)
                  </p>
                </div>
              )}

              <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
                <h2 className="border-b border-zinc-100 pb-3 text-sm font-semibold text-[#09090B]">
                  Reglas de Charadas
                </h2>

                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {/* Game Mode */}
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-[#71717A]">
                      Modalidad de Puntuación
                    </label>
                    <div className="mt-1.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <button
                        type="button"
                        disabled={!room.me.isCreator}
                        onClick={() => updateConfig({ gameMode: "individual" })}
                        className={`rounded-lg border p-3 text-left transition-colors ${
                          room.config.gameMode === "individual"
                            ? "border-[#2563EB] bg-blue-50/60"
                            : "border-zinc-200 bg-white hover:bg-zinc-50"
                        } disabled:cursor-default`}
                      >
                        <p className="text-xs font-semibold text-[#09090B]">
                          Todos contra Todos (2+ jugadores)
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#71717A]">
                          Cada acierto suma +1 al actor y +1 a quien adivine.
                        </p>
                      </button>

                      <button
                        type="button"
                        disabled={!room.me.isCreator}
                        onClick={() => updateConfig({ gameMode: "teams" })}
                        className={`rounded-lg border p-3 text-left transition-colors ${
                          room.config.gameMode === "teams"
                            ? "border-[#2563EB] bg-blue-50/60"
                            : "border-zinc-200 bg-white hover:bg-zinc-50"
                        } disabled:cursor-default`}
                      >
                        <p className="text-xs font-semibold text-[#09090B]">
                          Por Equipos A vs B
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#71717A]">
                          Actúa alguien de tu equipo y solo tu equipo adivina.
                        </p>
                      </button>
                    </div>
                  </div>

                  {/* Turn Style */}
                  <div>
                    <label className="block text-xs font-medium text-[#71717A]">
                      Ritmo del Turno
                    </label>
                    <div className="mt-1.5 grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={!room.me.isCreator}
                        onClick={() => updateConfig({ turnStyle: "streak" })}
                        className={`rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors ${
                          room.config.turnStyle === "streak"
                            ? "border-[#2563EB] bg-blue-50 text-[#2563EB]"
                            : "border-zinc-200 bg-white text-[#09090B] hover:bg-zinc-50"
                        } disabled:cursor-default`}
                      >
                        Racha (varias)
                      </button>
                      <button
                        type="button"
                        disabled={!room.me.isCreator}
                        onClick={() => updateConfig({ turnStyle: "single" })}
                        className={`rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors ${
                          room.config.turnStyle === "single"
                            ? "border-[#2563EB] bg-blue-50 text-[#2563EB]"
                            : "border-zinc-200 bg-white text-[#09090B] hover:bg-zinc-50"
                        } disabled:cursor-default`}
                      >
                        1 por turno
                      </button>
                    </div>
                  </div>

                  {/* Turn Seconds */}
                  <div>
                    <label className="block text-xs font-medium text-[#71717A]">
                      Tiempo por Turno
                    </label>
                    <div className="mt-1.5 grid grid-cols-4 gap-1.5">
                      {([45, 60, 90, 120] as const).map((secs) => (
                        <button
                          key={secs}
                          type="button"
                          disabled={!room.me.isCreator}
                          onClick={() => updateConfig({ turnSeconds: secs })}
                          className={`rounded-lg border px-2 py-2 text-xs font-semibold transition-colors ${
                            room.config.turnSeconds === secs
                              ? "border-[#2563EB] bg-blue-50 text-[#2563EB]"
                              : "border-zinc-200 bg-white text-[#09090B] hover:bg-zinc-50"
                          } disabled:cursor-default`}
                        >
                          {secs}s
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Rounds */}
                  <div>
                    <label className="block text-xs font-medium text-[#71717A]">
                      Vueltas Completas
                    </label>
                    <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                      {([1, 2, 3] as const).map((r) => (
                        <button
                          key={r}
                          type="button"
                          disabled={!room.me.isCreator}
                          onClick={() => updateConfig({ totalRounds: r })}
                          className={`rounded-lg border px-2 py-2 text-xs font-semibold transition-colors ${
                            room.config.totalRounds === r
                              ? "border-[#2563EB] bg-blue-50 text-[#2563EB]"
                              : "border-zinc-200 bg-white text-[#09090B] hover:bg-zinc-50"
                          } disabled:cursor-default`}
                        >
                          {r} {r === 1 ? "vuelta" : "vueltas"}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Allow Skips */}
                  <div>
                    <label className="block text-xs font-medium text-[#71717A]">
                      Saltar Palabra Difícil
                    </label>
                    <div className="mt-1.5 grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={!room.me.isCreator}
                        onClick={() => updateConfig({ allowSkips: true })}
                        className={`rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                          room.config.allowSkips
                            ? "border-[#2563EB] bg-blue-50 text-[#2563EB]"
                            : "border-zinc-200 bg-white text-[#09090B] hover:bg-zinc-50"
                        } disabled:cursor-default`}
                      >
                        Permitido
                      </button>
                      <button
                        type="button"
                        disabled={!room.me.isCreator}
                        onClick={() => updateConfig({ allowSkips: false })}
                        className={`rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                          !room.config.allowSkips
                            ? "border-[#2563EB] bg-blue-50 text-[#2563EB]"
                            : "border-zinc-200 bg-white text-[#09090B] hover:bg-zinc-50"
                        } disabled:cursor-default`}
                      >
                        Bloqueado
                      </button>
                    </div>
                  </div>
                </div>

                {room.me.isCreator ? (
                  <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-4">
                    <span className="text-xs text-[#71717A]">
                      {isPoolLoading
                        ? "Cargando temática seleccionada…"
                        : room.players.length < 2
                          ? "Esperando al menos 2 jugadores…"
                          : isTeamsMode && (countTeamA === 0 || countTeamB === 0)
                            ? "Asegúrate de tener jugadores en Equipo A y B."
                            : room.wordPoolCount < 3
                              ? "Carga una temática con al menos 3 palabras."
                              : `Listos (${room.players.length} jugadores · ${room.wordPoolCount} tarjetas).`}
                    </span>
                    <button
                      type="button"
                      disabled={
                        isActing ||
                        isPoolLoading ||
                        room.players.length < 2 ||
                        room.wordPoolCount < 3 ||
                        (isTeamsMode && (countTeamA === 0 || countTeamB === 0))
                      }
                      onClick={() => sendAction({ type: "start_match" })}
                      className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-500"
                    >
                      <Play className="h-4 w-4" />
                      <span>
                        {isPoolLoading ? "Cargando…" : "¡Empezar Charadas!"}
                      </span>
                    </button>
                  </div>
                ) : (
                  <p className="mt-5 border-t border-zinc-100 pt-4 text-center text-xs text-[#71717A]">
                    Esperando a que el anfitrión inicie la partida…
                  </p>
                )}
              </div>
            </div>
          </div>
        ) : null}

        {/* TURN READY */}
        {room.phase === "turn_ready" ? (
          <div className="mx-auto max-w-xl space-y-5">
            <ScoreboardCard room={room} />

            <div className="rounded-xl border border-zinc-200 bg-white p-6 text-center shadow-sm">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-zinc-200 bg-blue-50 text-[#2563EB]">
                <Clapperboard className="h-6 w-6" />
              </div>

              <p className="mt-4 text-xs font-medium uppercase tracking-wider text-[#71717A]">
                Turno {room.turnIndex + 1} de {room.totalTurnsInRound} · Ronda{" "}
                {room.round}
              </p>
              <h1 className="mt-1.5 text-2xl font-bold text-[#09090B]">
                {room.me.isCurrentActor
                  ? "¡Es tu turno de actuar!"
                  : `Actúa: ${room.currentActor?.name}`}
              </h1>
              {isTeamsMode && room.currentActor ? (
                <p className="mt-1 text-xs font-semibold text-[#2563EB]">
                  Turno del Equipo {room.currentActor.team}
                </p>
              ) : null}

              <p className="mt-2 text-xs text-[#71717A]">
                {room.me.isCurrentActor
                  ? "Acomódate frente al grupo o frente a tu cámara y presiona el botón cuando estés listo."
                  : `Prepárate para adivinar lo que va a actuar ${room.currentActor?.name}.`}
              </p>

              {(room.me.isCurrentActor || room.me.isCreator) && (
                <button
                  type="button"
                  disabled={isActing}
                  onClick={() => sendAction({ type: "begin_turn" })}
                  className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
                >
                  <Play className="h-4 w-4" />
                  <span>
                    ¡Comenzar Turno! ({room.config.turnSeconds}s)
                  </span>
                </button>
              )}
            </div>
          </div>
        ) : null}

        {/* TURN ACTIVE */}
        {room.phase === "turn_active" ? (
          <div className="mx-auto max-w-2xl space-y-5">
            {/* Timer & Actor Strip */}
            <div className="flex items-center justify-between rounded-xl border border-zinc-200 bg-white px-5 py-4 shadow-sm">
              <div>
                <p className="text-xs text-[#71717A]">
                  {room.me.isCurrentActor
                    ? "Tú estás actuando"
                    : `Actuando: ${room.currentActor?.name}`}
                  {isTeamsMode && room.currentActor
                    ? ` (Equipo ${room.currentActor.team})`
                    : ""}
                </p>
                <p className="mt-0.5 text-sm font-semibold text-[#09090B]">
                  Aciertos en este turno:{" "}
                  <span className="text-[#2563EB]">
                    {
                      room.activeTurnLogs.filter((l) => l.status === "guessed")
                        .length
                    }
                  </span>
                </p>
              </div>

              <div className="flex items-center gap-2 rounded-xl border border-zinc-200 bg-[#F8FAFC] px-4 py-2">
                <Clock
                  className={`h-4 w-4 ${
                    (countdown ?? 99) <= 10
                      ? "text-red-600"
                      : "text-[#2563EB]"
                  }`}
                />
                <span
                  className={`font-mono text-2xl font-bold ${
                    (countdown ?? 99) <= 10
                      ? "text-red-600"
                      : "text-[#09090B]"
                  }`}
                >
                  {countdown !== null ? formatSecondsClock(countdown) : "--"}
                </span>
              </div>
            </div>

            {/* ACTOR VIEW */}
            {room.me.isCurrentActor ? (
              <div className="space-y-4">
                <div className="rounded-xl border border-zinc-200 bg-white p-6 text-center shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#2563EB]">
                      Palabra a actuar
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsWordHidden((v) => !v)}
                      className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-[#F8FAFC] px-2.5 py-1 text-xs font-medium text-[#71717A] hover:text-[#09090B]"
                    >
                      {isWordHidden ? (
                        <>
                          <Eye className="h-3.5 w-3.5" />
                          <span>Mostrar</span>
                        </>
                      ) : (
                        <>
                          <EyeOff className="h-3.5 w-3.5" />
                          <span>Ocultar</span>
                        </>
                      )}
                    </button>
                  </div>

                  {isWordHidden ? (
                    <p className="py-8 text-sm font-medium text-[#71717A]">
                      Palabra oculta (toca &ldquo;Mostrar&rdquo; para verla)
                    </p>
                  ) : (
                    <div className="py-4">
                      {room.me.currentWord?.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={room.me.currentWord.imageUrl}
                          alt={room.me.currentWord.name}
                          className="mx-auto mb-3 h-24 w-24 rounded-xl border border-zinc-200 object-cover"
                        />
                      ) : null}
                      <h2 className="text-3xl font-bold tracking-tight text-[#09090B]">
                        {room.me.currentWord?.name}
                      </h2>
                      <p className="mt-1 text-xs text-[#71717A]">
                        {room.me.currentWord?.franchise}
                      </p>
                    </div>
                  )}
                </div>

                {/* Actor controls for Presencial / Voice */}
                <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
                  <p className="text-xs font-medium text-[#71717A]">
                    ¿Alguien la adivinó en voz alta?
                  </p>

                  {isTeamsMode || opponentsForActor.length === 1 ? (
                    <button
                      type="button"
                      disabled={isActing}
                      onClick={() =>
                        sendAction({
                          type: "mark_guessed",
                          guesserId:
                            !isTeamsMode && opponentsForActor[0]
                              ? opponentsForActor[0].id
                              : undefined,
                        })
                      }
                      className="mt-2.5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3.5 text-sm font-bold text-white transition-colors hover:bg-emerald-700"
                    >
                      <Check className="h-5 w-5" />
                      <span>
                        ¡Acertaron! (+1 pto
                        {!isTeamsMode && opponentsForActor[0]
                          ? ` para ti y ${opponentsForActor[0].name}`
                          : ` Equipo ${room.me.team}`}
                        )
                      </span>
                    </button>
                  ) : (
                    <div className="mt-2.5 grid grid-cols-2 gap-2">
                      {opponentsForActor.map((opp) => (
                        <button
                          key={opp.id}
                          type="button"
                          disabled={isActing}
                          onClick={() =>
                            sendAction({
                              type: "mark_guessed",
                              guesserId: opp.id,
                            })
                          }
                          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2.5 text-xs font-bold text-white transition-colors hover:bg-emerald-700"
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>Adivinó {opp.name}</span>
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="mt-3 grid grid-cols-2 gap-2.5">
                    {room.config.allowSkips ? (
                      <button
                        type="button"
                        disabled={isActing || room.me.skipsLeft <= 0}
                        onClick={() => sendAction({ type: "skip_word" })}
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-2.5 text-xs font-semibold text-[#09090B] hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <FastForward className="h-3.5 w-3.5" />
                        <span>
                          {room.me.skipsLeft > 0
                            ? `Pasar (${room.me.skipsLeft}/${room.me.maxSkips})`
                            : `Sin skips (0/${room.me.maxSkips})`}
                        </span>
                      </button>
                    ) : (
                      <div />
                    )}

                    <button
                      type="button"
                      disabled={isActing}
                      onClick={() => sendAction({ type: "end_turn" })}
                      className="inline-flex items-center justify-center rounded-lg border border-zinc-200 bg-white px-3 py-2.5 text-xs font-semibold text-[#71717A] hover:bg-zinc-50 hover:text-[#09090B]"
                    >
                      Terminar turno
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              /* GUESSER / SPECTATOR VIEW */
              <div className="space-y-4">
                {room.me.canGuess ? (
                  <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
                    <h2 className="text-base font-bold text-[#09090B]">
                      ¡Adivina qué está actuando {room.currentActor?.name}!
                    </h2>
                    <p className="mt-1 text-xs text-[#71717A]">
                      Dilo en voz alta o escríbelo aquí abajo (se valida
                      automáticamente sin importar tildes o mayúsculas).
                    </p>

                    <form
                      onSubmit={handleSubmitGuess}
                      className="mt-4 flex gap-2"
                    >
                      <input
                        type="text"
                        value={guessText}
                        onChange={(e) => setGuessText(e.target.value)}
                        placeholder="Escribe tu respuesta…"
                        className="min-w-0 flex-1 rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#09090B] placeholder:text-zinc-400 focus:border-[#2563EB] focus:bg-white focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={isActing || guessText.trim().length < 2}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-500"
                      >
                        <Send className="h-3.5 w-3.5" />
                        <span>Enviar</span>
                      </button>
                    </form>

                    {guessFeedback ? (
                      <p className="mt-2.5 text-xs font-medium text-amber-700">
                        {guessFeedback}
                      </p>
                    ) : null}
                  </div>
                ) : (
                  <div className="rounded-xl border border-zinc-200 bg-white p-6 text-center shadow-sm">
                    <p className="text-sm font-semibold text-[#09090B]">
                      Turno del Equipo {room.currentActor?.team}
                    </p>
                    <p className="mt-1 text-xs text-[#71717A]">
                      Eres del Equipo {room.me.team}. Observa el reloj mientras
                      el equipo rival intenta adivinar.
                    </p>
                  </div>
                )}

                {room.activeTurnLogs.length > 0 ? (
                  <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
                    <p className="text-xs font-semibold text-[#71717A]">
                      Palabras de este turno
                    </p>
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {room.activeTurnLogs.map((log, i) => (
                        <span
                          key={`${log.word.id}-${i}`}
                          className={`rounded-full border px-3 py-1 text-xs font-medium ${
                            log.status === "guessed"
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : "border-zinc-200 bg-zinc-50 text-[#71717A]"
                          }`}
                        >
                          {log.status === "guessed" ? "✓ " : "↷ "}
                          {log.word.name}
                          {log.guessedByName ? ` (${log.guessedByName})` : ""}
                        </span>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
            )}
          </div>
        ) : null}

        {/* TURN SUMMARY */}
        {room.phase === "turn_summary" && room.lastTurnSummary ? (
          <div className="mx-auto max-w-xl space-y-5">
            <ScoreboardCard room={room} />

            <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
              <div className="text-center">
                <span className="text-xs font-medium uppercase tracking-wider text-[#71717A]">
                  Fin del turno · Ronda {room.lastTurnSummary.round}
                </span>
                <h2 className="mt-2 text-2xl font-bold text-[#09090B]">
                  {room.lastTurnSummary.actorName} logró{" "}
                  {room.lastTurnSummary.pointsEarned}{" "}
                  {room.lastTurnSummary.pointsEarned === 1
                    ? "acierto"
                    : "aciertos"}
                </h2>
              </div>

              {room.lastTurnSummary.words.length > 0 ? (
                <div className="mt-5 space-y-2">
                  {room.lastTurnSummary.words.map((item, idx) => (
                    <div
                      key={`${item.word.id}-${idx}`}
                      className="flex items-center justify-between rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3.5 py-2.5 text-xs"
                    >
                      <div>
                        <span className="font-semibold text-[#09090B]">
                          {item.word.name}
                        </span>
                        <span className="ml-2 text-[#71717A]">
                          ({item.word.franchise})
                        </span>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-semibold ${
                          item.status === "guessed"
                            ? "bg-emerald-50 text-emerald-700"
                            : item.status === "skipped"
                              ? "bg-amber-50 text-amber-700"
                              : "bg-zinc-200 text-zinc-700"
                        }`}
                      >
                        {item.status === "guessed"
                          ? item.guessedByName
                            ? `✓ ${item.guessedByName}`
                            : "✓ Acertada"
                          : item.status === "skipped"
                            ? "Pasada"
                            : "Tiempo"}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-4 text-center text-xs text-[#71717A]">
                  No se completaron palabras en este turno.
                </p>
              )}

              {(room.me.isCreator ||
                room.lastTurnSummary.actorId === room.me.id) && (
                <button
                  type="button"
                  disabled={isActing}
                  onClick={() => sendAction({ type: "next_turn" })}
                  className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700"
                >
                  <Play className="h-4 w-4" />
                  <span>Siguiente Turno</span>
                </button>
              )}
            </div>
          </div>
        ) : null}

        {/* GAME OVER */}
        {room.phase === "game_over" ? (
          <div className="mx-auto max-w-xl space-y-5">
            <div className="rounded-xl border border-zinc-200 bg-white p-6 text-center shadow-sm">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700">
                <Trophy className="h-6 w-6" />
              </div>

              <h1 className="mt-4 text-2xl font-bold text-[#09090B]">
                {isTeamsMode
                  ? room.teamScores.A === room.teamScores.B
                    ? "¡Empate entre Equipos!"
                    : room.teamScores.A > room.teamScores.B
                      ? "¡Gana el Equipo A!"
                      : "¡Gana el Equipo B!"
                  : sortedLeaderboard[0]
                    ? `¡Ganador: ${sortedLeaderboard[0].name}!`
                    : "¡Fin de la Partida!"}
              </h1>

              {isTeamsMode ? (
                <div className="mt-4 inline-flex items-center gap-4 rounded-xl border border-zinc-200 bg-[#F8FAFC] px-5 py-2.5 text-sm font-bold text-[#09090B]">
                  <span className="text-[#2563EB]">
                    Equipo A: {room.teamScores.A}
                  </span>
                  <span className="text-zinc-300">—</span>
                  <span>Equipo B: {room.teamScores.B}</span>
                </div>
              ) : null}

              <div className="mt-5 space-y-2 text-left">
                {sortedLeaderboard.map((p, idx) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between rounded-lg border border-zinc-200 bg-[#F8FAFC] px-4 py-2.5 text-sm"
                  >
                    <span className="font-semibold text-[#09090B]">
                      #{idx + 1} · {p.name}
                      {p.id === room.me.id ? " (Tú)" : ""}
                    </span>
                    <span className="font-mono font-bold text-[#2563EB]">
                      {p.score} pts
                    </span>
                  </div>
                ))}
              </div>

              {room.me.isCreator ? (
                <div className="mt-6 flex flex-wrap justify-center gap-3">
                  <button
                    type="button"
                    disabled={isActing}
                    onClick={() => sendAction({ type: "start_match" })}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
                  >
                    <Play className="h-4 w-4" />
                    <span>Revancha (Misma Sala)</span>
                  </button>
                  <button
                    type="button"
                    disabled={isActing}
                    onClick={() => sendAction({ type: "reset_to_lobby" })}
                    className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-5 py-2.5 text-sm font-semibold text-[#09090B] hover:bg-zinc-50"
                  >
                    <RotateCcw className="h-4 w-4" />
                    <span>Cambiar Temática / Lobby</span>
                  </button>
                </div>
              ) : (
                <p className="mt-5 text-xs text-[#71717A]">
                  Esperando a que el anfitrión inicie la revancha…
                </p>
              )}
            </div>
          </div>
        ) : null}
      </main>
    </div>
  );
}

function ScoreboardCard({ room }: { room: CharadasPlayerView }) {
  if (room.config.gameMode === "teams") {
    return (
      <div className="grid grid-cols-2 gap-3 rounded-xl border border-zinc-200 bg-white p-4 text-center shadow-sm">
        <div className="rounded-lg border border-blue-200 bg-blue-50/40 py-2">
          <p className="text-xs font-medium text-[#2563EB]">Equipo A</p>
          <p className="font-mono text-2xl font-bold text-[#09090B]">
            {room.teamScores.A}
          </p>
        </div>
        <div className="rounded-lg border border-zinc-200 bg-[#F8FAFC] py-2">
          <p className="text-xs font-medium text-[#71717A]">Equipo B</p>
          <p className="font-mono text-2xl font-bold text-[#09090B]">
            {room.teamScores.B}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 py-3 shadow-sm">
      {room.players.map((p) => (
        <span
          key={p.id}
          className={`rounded-full border px-3 py-1 text-xs font-semibold ${
            p.id === room.me.id
              ? "border-[#2563EB] bg-blue-50 text-[#2563EB]"
              : "border-zinc-200 bg-[#F8FAFC] text-[#09090B]"
          }`}
        >
          {p.name}: {p.score}
        </span>
      ))}
    </div>
  );
}
