"use client";

import { FormEvent, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import QRCode from "qrcode";
import {
  AlertCircle,
  Check,
  Copy,
  Eye,
  EyeOff,
  HelpCircle,
  Loader2,
  LogOut,
  MessageSquare,
  Play,
  RotateCcw,
  Send,
  Sparkles,
  Swords,
  Trash2,
  Trophy,
  X,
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
  DueloActionPayload,
  DueloConfig,
  DueloPlayerView,
} from "@/lib/dueloTypes";
import {
  setClientStorageItem,
  useClientStorageItem,
  useSseRoomSync,
} from "@/lib/useImpostorSync";

export default function DueloRoomPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
          <TopNav title="Duelo de Preguntas" showBackToLobby />
          <div className="flex flex-1 items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" />
          </div>
        </div>
      }
    >
      <DueloRoomContent />
    </Suspense>
  );
}

function DueloRoomContent() {
  const params = useParams<{ code: string }>();
  const router = useRouter();
  const { party, returnPartyToLobby } = useParty();
  const code = (params.code ?? "").toUpperCase();

  const storageKey = `jogo-duelo-player-${code}`;
  const { value: playerToken, hydrated: tokenChecked } =
    useClientStorageItem(storageKey);

  // Join form
  const [nickname, setNickname] = useState("");
  const [isJoining, setIsJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);

  // QR + link copy
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  // Gameplay inputs
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  const [questionText, setQuestionText] = useState("");
  const [guessText, setGuessText] = useState("");
  const [isActing, setIsActing] = useState(false);
  const [isPoolLoading, setIsPoolLoading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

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
  } = useSseRoomSync<DueloPlayerView>({
    fetchUrl: code ? `/api/duelo/rooms/${encoded}` : "",
    eventsUrl: code ? `/api/duelo/rooms/${encoded}/events` : "",
    token: playerToken,
    enabled: tokenChecked && Boolean(playerToken) && Boolean(code),
    onAuthInvalid: handleAuthInvalid,
  });

  const joinUrl = useMemo(() => {
    if (typeof window === "undefined") return "";
    return `${window.location.origin}/games/duelo/${code}`;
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

  const phaseRoundKey = room ? `${room.phase}-${room.round}` : "";
  const isCharacterRevealed =
    revealedKey === phaseRoundKey && phaseRoundKey !== "";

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
      const res = await fetch(`/api/duelo/rooms/${encoded}/join`, {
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
        err instanceof Error ? err.message : "Error al entrar al duelo."
      );
    } finally {
      setIsJoining(false);
    }
  };

  const sendAction = useCallback(
    async (action: DueloActionPayload) => {
      if (!playerToken) return;
      setActionError(null);
      setIsActing(true);
      try {
        const res = await fetch(`/api/duelo/rooms/${encoded}/action`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-room-token": playerToken,
          },
          body: JSON.stringify({ action }),
        });
        const payload = (await res.json()) as
          | (DueloPlayerView & { error?: string })
          | { left: true; error?: string };
        if (!res.ok) {
          throw new Error(
            ("error" in payload && payload.error) ||
              "No se pudo ejecutar la acción."
          );
        }
        if ("left" in payload && payload.left) {
          setClientStorageItem(storageKey, null);
          router.push("/games/duelo");
          return;
        }
        setData(payload as DueloPlayerView);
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

  if (!tokenChecked || (playerToken && isLoading)) {
    return (
      <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
        <TopNav title={`Duelo · ${code}`} showBackToLobby />
        <div className="flex flex-1 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" />
        </div>
      </div>
    );
  }

  // Join prompt for Player 2
  if (!playerToken) {
    return (
      <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
        <TopNav title={`Duelo · ${code}`} showBackToLobby />
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-8">
          <form
            onSubmit={handleJoin}
            className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm"
          >
            <span className="inline-flex items-center rounded-lg bg-[#18181B] px-3 py-1 font-mono text-sm font-bold tracking-widest text-white">
              {code}
            </span>
            <h1 className="mt-4 text-xl font-bold tracking-tight text-[#09090B]">
              Entrar al Duelo
            </h1>
            <p className="mt-1 text-xs text-[#71717A]">
              Escribe tu nombre para entrar a la sala y recibir tu personaje.
            </p>

            {joinError ? (
              <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {joinError}
              </p>
            ) : null}

            <div className="mt-4">
              <label
                htmlFor="duelo-player-name"
                className="block text-xs font-medium text-[#09090B]"
              >
                Tu nombre
              </label>
              <input
                id="duelo-player-name"
                type="text"
                maxLength={20}
                autoFocus
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="Ej: Luis"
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
                <span>Entrar al Duelo</span>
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
        <TopNav title={`Duelo · ${code}`} showBackToLobby />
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
                router.push("/games/duelo");
              }}
              className="mt-5 inline-flex items-center justify-center rounded-lg bg-[#18181B] px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800"
            >
              Volver a Duelo de Preguntas
            </button>
          </div>
        </main>
      </div>
    );
  }

  const updateConfig = (patch: Partial<DueloConfig>) => {
    sendAction({ type: "update_config", config: patch });
  };

  const handleAskQuestion = async (e: FormEvent) => {
    e.preventDefault();
    if (questionText.trim().length < 2) return;
    const text = questionText;
    setQuestionText("");
    await sendAction({ type: "ask_question", text });
  };

  const handleSubmitGuess = async (e: FormEvent) => {
    e.preventDefault();
    if (guessText.trim().length < 2) return;
    const text = guessText;
    setGuessText("");
    await sendAction({ type: "submit_guess", guessText: text });
  };

  const isOwnSecretMode = room.config.visibilityMode === "own_secret";
  const minRequiredChars =
    room.config.playMode === "teams" &&
    room.config.visibilityMode === "own_secret"
      ? 2
      : Math.max(2, room.players.length);
  const canStart =
    !isPoolLoading &&
    room.players.length >= 2 &&
    room.wordPoolCount >= minRequiredChars;
  const remainingAttempts =
    room.config.maxWrongGuesses > 0
      ? Math.max(
          0,
          room.config.maxWrongGuesses - room.me.wrongGuessesThisRound
        )
      : null;

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <TopNav
        title={`Duelo · ${room.code}`}
        showBackToLobby
        onResetGame={
          room.phase !== "lobby" && room.me.isCreator
            ? () => sendAction({ type: "reset_to_lobby" })
            : undefined
        }
        resetLabel="Volver al Lobby"
      />

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-5 sm:px-6">
        {/* Top Room Strip */}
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
          <GameHowToPlay gameId="duelo" className="mb-4" />
        ) : null}

        {/* LOBBY PHASE */}
        {room.phase === "lobby" ? (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Left column: Players + Invite */}
            <div className="space-y-5 lg:col-span-5">
              {/* Players Card */}
              <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
                  <div className="flex items-center gap-2">
                    <Swords className="h-4 w-4 text-[#2563EB]" />
                    <h2 className="text-sm font-semibold text-[#09090B]">
                      Jugadores (2 a 8)
                    </h2>
                  </div>
                  <span className="rounded-full bg-[#F8FAFC] px-2.5 py-0.5 text-xs font-semibold text-[#09090B]">
                    {room.players.length} / 8
                  </span>
                </div>

                <div className="mt-3 max-h-60 space-y-2 overflow-y-auto pr-1">
                  {room.players.map((p) => (
                    <div
                      key={p.id}
                      className={`flex items-center justify-between rounded-lg border px-3.5 py-2 ${
                        p.isMe
                          ? "border-blue-200 bg-blue-50/40"
                          : "border-zinc-200 bg-[#F8FAFC]"
                      }`}
                    >
                      <div>
                        <p className="text-sm font-semibold text-[#09090B]">
                          {p.name}
                          {p.isMe ? " (Tú)" : ""}
                        </p>
                        <p className="text-[11px] text-[#71717A]">
                          {p.isCreator ? "Anfitrión de sala" : "Jugador"}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {room.config.playMode === "teams" ? (
                          <button
                            type="button"
                            disabled={!p.isMe || isActing}
                            onClick={() => sendAction({ type: "switch_team" })}
                            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                              p.team === "A"
                                ? "border-blue-200 bg-blue-50 text-[#2563EB]"
                                : "border-amber-200 bg-amber-50 text-amber-800"
                            } ${p.isMe ? "cursor-pointer hover:opacity-80" : "cursor-default"}`}
                            title={
                              p.isMe ? "Clic para cambiar de equipo" : undefined
                            }
                          >
                            Equipo {p.team}
                          </button>
                        ) : (
                          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                            Listo
                          </span>
                        )}
                        {room.me.isCreator && !p.isMe ? (
                          <button
                            type="button"
                            onClick={() =>
                              sendAction({
                                type: "kick_player",
                                targetId: p.id,
                              })
                            }
                            title="Quitar jugador"
                            className="rounded p-1 text-zinc-400 hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        ) : null}
                      </div>
                    </div>
                  ))}

                  {room.players.length < 2 ? (
                    <div className="rounded-lg border border-dashed border-zinc-300 bg-[#F8FAFC] px-3.5 py-4 text-center text-xs text-[#71717A]">
                      Esperando jugadores con el código{" "}
                      <strong className="font-mono text-[#09090B]">
                        {room.code}
                      </strong>
                      …
                    </div>
                  ) : null}
                </div>
              </div>

              {/* Invite QR Card */}
              <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium text-[#71717A]">
                      Invita jugadores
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

                {room.players.length < 8 ? (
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
                ) : null}
              </div>
            </div>

            {/* Right column: Theme + Rules */}
            <div className="space-y-5 lg:col-span-7">
              {room.me.isCreator ? (
                <ImpostorThemeSelector
                  currentThemeLabel={room.themeLabel}
                  wordPoolCount={room.wordPoolCount}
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
                    <span>Temática elegida por {room.creatorName}</span>
                  </div>
                  <p className="mt-2 text-sm text-[#71717A]">
                    <strong className="text-[#09090B]">{room.themeLabel}</strong>{" "}
                    ({room.wordPoolCount} personajes disponibles)
                  </p>
                </div>
              )}

              {/* Rules */}
              <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
                <h2 className="border-b border-zinc-100 pb-3 text-sm font-semibold text-[#09090B]">
                  Reglas del Duelo
                </h2>

                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {/* Play Mode (FFA vs Teams) */}
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-[#71717A]">
                      Modalidad de Juego
                    </label>
                    <div className="mt-1.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <button
                        type="button"
                        disabled={!room.me.isCreator}
                        onClick={() => updateConfig({ playMode: "ffa" })}
                        className={`rounded-lg border p-3 text-left transition-colors ${
                          room.config.playMode === "ffa"
                            ? "border-[#2563EB] bg-blue-50/60"
                            : "border-zinc-200 bg-white hover:bg-zinc-50"
                        } disabled:cursor-default`}
                      >
                        <p className="text-xs font-semibold text-[#09090B]">
                          Todos contra Todos
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#71717A]">
                          Cada jugador suma puntos de forma individual.
                        </p>
                      </button>

                      <button
                        type="button"
                        disabled={!room.me.isCreator}
                        onClick={() => updateConfig({ playMode: "teams" })}
                        className={`rounded-lg border p-3 text-left transition-colors ${
                          room.config.playMode === "teams"
                            ? "border-[#2563EB] bg-blue-50/60"
                            : "border-zinc-200 bg-white hover:bg-zinc-50"
                        } disabled:cursor-default`}
                      >
                        <p className="text-xs font-semibold text-[#09090B]">
                          Equipos A vs B
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#71717A]">
                          Compiten por equipos sumando puntos juntos.
                        </p>
                      </button>
                    </div>
                  </div>

                  {/* Visibility Mode */}
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-[#71717A]">
                      Modalidad de Personajes
                    </label>
                    <div className="mt-1.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <button
                        type="button"
                        disabled={!room.me.isCreator}
                        onClick={() =>
                          updateConfig({ visibilityMode: "own_secret" })
                        }
                        className={`rounded-lg border p-3 text-left transition-colors ${
                          room.config.visibilityMode === "own_secret"
                            ? "border-[#2563EB] bg-blue-50/60"
                            : "border-zinc-200 bg-white hover:bg-zinc-50"
                        } disabled:cursor-default`}
                      >
                        <p className="text-xs font-semibold text-[#09090B]">
                          Adivinar el del rival (Secreto)
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#71717A]">
                          Ves tu personaje y descubres el de tu rival o equipo contrario.
                        </p>
                      </button>

                      <button
                        type="button"
                        disabled={!room.me.isCreator}
                        onClick={() =>
                          updateConfig({ visibilityMode: "headband" })
                        }
                        className={`rounded-lg border p-3 text-left transition-colors ${
                          room.config.visibilityMode === "headband"
                            ? "border-[#2563EB] bg-blue-50/60"
                            : "border-zinc-200 bg-white hover:bg-zinc-50"
                        } disabled:cursor-default`}
                      >
                        <p className="text-xs font-semibold text-[#09090B]">
                          Modo Frente (Cabezas Arriba)
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#71717A]">
                          Ves los personajes de los demás y debes descubrir el tuyo.
                        </p>
                      </button>
                    </div>
                  </div>

                  {/* Target Wins */}
                  <div>
                    <label className="block text-xs font-medium text-[#71717A]">
                      Meta de Puntos
                    </label>
                    <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { val: 1, label: "1 punto" },
                          { val: 2, label: "Al mejor de 3" },
                          { val: 3, label: "Al mejor de 5" },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.val}
                          type="button"
                          disabled={!room.me.isCreator}
                          onClick={() => updateConfig({ targetWins: opt.val })}
                          className={`rounded-lg border px-2 py-2 text-xs font-semibold transition-colors ${
                            room.config.targetWins === opt.val
                              ? "border-[#2563EB] bg-blue-50 text-[#2563EB]"
                              : "border-zinc-200 bg-white text-[#09090B] hover:bg-zinc-50"
                          } disabled:cursor-default`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Wrong Guess Limit */}
                  <div>
                    <label className="block text-xs font-medium text-[#71717A]">
                      Intentos de Adivinar / Ronda
                    </label>
                    <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { val: 0, label: "Libres" },
                          { val: 3, label: "3 máx" },
                          { val: 1, label: "1 (Muerte)" },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.val}
                          type="button"
                          disabled={!room.me.isCreator}
                          onClick={() =>
                            updateConfig({ maxWrongGuesses: opt.val })
                          }
                          className={`rounded-lg border px-2 py-2 text-xs font-semibold transition-colors ${
                            room.config.maxWrongGuesses === opt.val
                              ? "border-[#2563EB] bg-blue-50 text-[#2563EB]"
                              : "border-zinc-200 bg-white text-[#09090B] hover:bg-zinc-50"
                          } disabled:cursor-default`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Franchise Hint */}
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-[#71717A]">
                      Pista de Franquicia / Categoría
                    </label>
                    <div className="mt-1.5 grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={!room.me.isCreator}
                        onClick={() =>
                          updateConfig({ showFranchiseHint: false })
                        }
                        className={`rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                          !room.config.showFranchiseHint
                            ? "border-[#2563EB] bg-blue-50 text-[#2563EB]"
                            : "border-zinc-200 bg-white text-[#09090B] hover:bg-zinc-50"
                        } disabled:cursor-default`}
                      >
                        Sin pista (puro interrogatorio)
                      </button>
                      <button
                        type="button"
                        disabled={!room.me.isCreator}
                        onClick={() =>
                          updateConfig({ showFranchiseHint: true })
                        }
                        className={`rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                          room.config.showFranchiseHint
                            ? "border-[#2563EB] bg-blue-50 text-[#2563EB]"
                            : "border-zinc-200 bg-white text-[#09090B] hover:bg-zinc-50"
                        } disabled:cursor-default`}
                      >
                        Mostrar franquicia del personaje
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
                          : room.wordPoolCount < minRequiredChars
                            ? `Carga una temática con al menos ${minRequiredChars} personajes.`
                            : `${room.players.length} jugadores listos para empezar.`}
                    </span>
                    <button
                      type="button"
                      disabled={isActing || !canStart}
                      onClick={() => sendAction({ type: "start_match" })}
                      className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-500"
                    >
                      <Play className="h-4 w-4" />
                      <span>
                        {isPoolLoading ? "Cargando…" : "¡Empezar Duelo!"}
                      </span>
                    </button>
                  </div>
                ) : (
                  <p className="mt-5 border-t border-zinc-100 pt-4 text-center text-xs text-[#71717A]">
                    Esperando a que {room.creatorName} inicie la partida…
                  </p>
                )}
              </div>
            </div>
          </div>
        ) : null}

        {/* PLAYING PHASE */}
        {room.phase === "playing" ? (
          <div className="space-y-5">
            {/* Scoreboard */}
            {room.teamScores ? (
              <div className="grid grid-cols-3 items-center rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
                <div>
                  <p className="text-xs font-semibold text-[#2563EB]">Equipo A</p>
                  <p className="truncate text-[11px] text-[#71717A]">
                    {room.players
                      .filter((p) => p.team === "A")
                      .map((p) => p.name)
                      .join(", ")}
                  </p>
                  <p className="font-mono text-2xl font-bold text-[#2563EB]">
                    {room.teamScores.A}
                  </p>
                </div>

                <div className="text-center">
                  <span className="rounded-full border border-zinc-200 bg-[#F8FAFC] px-3 py-1 text-xs font-semibold text-[#09090B]">
                    Ronda {room.round}
                  </span>
                  <p className="mt-1.5 text-[11px] text-[#71717A]">
                    Meta: {room.config.targetWins}{" "}
                    {room.config.targetWins === 1 ? "pto" : "ptos"}
                  </p>
                </div>

                <div className="text-right">
                  <p className="text-xs font-semibold text-amber-800">Equipo B</p>
                  <p className="truncate text-[11px] text-[#71717A]">
                    {room.players
                      .filter((p) => p.team === "B")
                      .map((p) => p.name)
                      .join(", ")}
                  </p>
                  <p className="font-mono text-2xl font-bold text-[#09090B]">
                    {room.teamScores.B}
                  </p>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
                <div className="mb-2.5 flex items-center justify-between text-xs text-[#71717A]">
                  <span className="rounded-full border border-zinc-200 bg-[#F8FAFC] px-2.5 py-0.5 font-semibold text-[#09090B]">
                    Ronda {room.round}
                  </span>
                  <span>
                    Meta: {room.config.targetWins}{" "}
                    {room.config.targetWins === 1 ? "pto" : "ptos"}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {room.players.map((p) => (
                    <div
                      key={p.id}
                      className={`flex min-w-[115px] flex-1 items-baseline justify-between rounded-lg border px-3 py-2 ${
                        p.isMe
                          ? "border-blue-200 bg-blue-50/40"
                          : "border-zinc-200 bg-[#F8FAFC]"
                      }`}
                    >
                      <span className="truncate text-xs font-bold text-[#09090B]">
                        {p.name}
                        {p.isMe ? " (Tú)" : ""}
                      </span>
                      <span className="ml-2 font-mono text-base font-bold text-[#2563EB]">
                        {p.score}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {/* Left: Secret Character + Guess Box */}
              <div className="space-y-5">
                {/* Character Card (tap to toggle) */}
                <button
                  type="button"
                  onClick={() =>
                    setRevealedKey((prev) =>
                      prev === phaseRoundKey ? null : phaseRoundKey
                    )
                  }
                  className="w-full select-none rounded-xl border border-zinc-200 bg-white p-5 text-center shadow-sm transition-colors active:bg-zinc-50"
                >
                  {!isCharacterRevealed ? (
                    <div className="py-5">
                      <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-zinc-200 bg-[#F8FAFC] text-[#09090B]">
                        <Eye className="h-5 w-5" />
                      </div>
                      <h2 className="mt-3 text-base font-bold text-[#09090B]">
                        {isOwnSecretMode
                          ? room.config.playMode === "teams"
                            ? `Toca para ver el personaje de tu Equipo (${room.me.team})`
                            : "Toca para ver TU personaje secreto"
                          : room.me.visibleCards.length > 1
                            ? `Toca para ver los ${room.me.visibleCards.length} personajes rivales`
                            : `Toca para ver el personaje de ${room.opponent?.name}`}
                      </h2>
                      <p className="mt-1 text-xs text-[#71717A]">
                        {isOwnSecretMode
                          ? "Responde Sí o No sin que vean tu pantalla."
                          : "Úsalo para responder las preguntas de los demás."}
                      </p>
                    </div>
                  ) : isOwnSecretMode ? (
                    <div>
                      <div className="mb-3 flex items-center justify-center gap-1.5 text-xs font-medium text-[#71717A]">
                        <EyeOff className="h-3.5 w-3.5" />
                        <span>Toca de nuevo para ocultar</span>
                      </div>
                      <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-4">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#2563EB]">
                          {room.config.playMode === "teams"
                            ? `Personaje de tu Equipo (${room.me.team})`
                            : "Tu personaje (protegido)"}
                        </span>
                        {room.me.visibleCharacter?.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={room.me.visibleCharacter.imageUrl}
                            alt={room.me.visibleCharacter.name}
                            className="mx-auto mt-3 h-28 w-28 rounded-xl border border-zinc-200 bg-white object-cover shadow-sm"
                          />
                        ) : null}
                        <p className="mt-3 text-xl font-bold text-[#09090B]">
                          {room.me.visibleCharacter?.name}
                        </p>
                        <p className="mt-0.5 text-xs text-[#71717A]">
                          {room.me.visibleCharacter?.franchise}
                          {room.me.visibleCharacter?.subtitle
                            ? ` · ${room.me.visibleCharacter.subtitle}`
                            : ""}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <div className="mb-3 flex items-center justify-center gap-1.5 text-xs font-medium text-[#71717A]">
                        <EyeOff className="h-3.5 w-3.5" />
                        <span>Toca de nuevo para ocultar</span>
                      </div>
                      <div className="grid grid-cols-1 gap-2.5 text-left sm:grid-cols-2">
                        {room.me.visibleCards.map((card) => (
                          <div
                            key={card.playerId}
                            className="flex items-center gap-2.5 rounded-xl border border-blue-200 bg-blue-50/40 p-3"
                          >
                            {card.character.imageUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={card.character.imageUrl}
                                alt={card.character.name}
                                className="h-12 w-12 shrink-0 rounded-lg border border-zinc-200 bg-white object-cover"
                              />
                            ) : null}
                            <div className="min-w-0">
                              <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#2563EB]">
                                {card.playerName}
                                {room.config.playMode === "teams"
                                  ? ` (${card.team})`
                                  : ""}
                              </span>
                              <p className="truncate text-sm font-bold text-[#09090B]">
                                {card.character.name}
                              </p>
                              <p className="truncate text-[11px] text-[#71717A]">
                                {card.character.franchise}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </button>

                {/* Target Hint if enabled */}
                {room.me.targetFranchiseHint ? (
                  <div className="flex items-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 py-3 text-xs shadow-sm">
                    <HelpCircle className="h-4 w-4 shrink-0 text-[#2563EB]" />
                    <span className="text-[#71717A]">
                      Franquicia del personaje que buscas:{" "}
                      <strong className="text-[#09090B]">
                        {room.me.targetFranchiseHint}
                      </strong>
                    </span>
                  </div>
                ) : null}

                {/* Guess Form */}
                <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-[#09090B]">
                      {isOwnSecretMode
                        ? `Adivinar personaje de ${room.me.targetPlayerName ?? room.opponent?.name}`
                        : "Adivinar tu propio personaje"}
                    </h2>
                    {remainingAttempts !== null ? (
                      <span className="text-xs font-medium text-[#71717A]">
                        Intentos: {remainingAttempts}
                      </span>
                    ) : null}
                  </div>

                  {room.me.eliminatedThisRound ? (
                    <p className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                      Agotaste tus intentos en esta ronda. Puedes seguir
                      respondiendo preguntas.
                    </p>
                  ) : (
                    <form onSubmit={handleSubmitGuess} className="mt-3 flex gap-2">
                      <input
                        type="text"
                        value={guessText}
                        onChange={(e) => setGuessText(e.target.value)}
                        placeholder="Nombre exacto o principal…"
                        className="min-w-0 flex-1 rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-2 text-sm text-[#09090B] placeholder:text-zinc-400 focus:border-[#2563EB] focus:bg-white focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={isActing || guessText.trim().length < 2}
                        className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-500"
                      >
                        Arriesgar
                      </button>
                    </form>
                  )}

                  {room.guesses.length > 0 ? (
                    <div className="mt-3 space-y-1.5 border-t border-zinc-100 pt-3">
                      {room.guesses.slice(-4).map((g) => (
                        <div
                          key={g.id}
                          className="flex items-center justify-between text-xs"
                        >
                          <span className="text-[#71717A]">
                            <strong className="text-[#09090B]">
                              {g.guesserName}
                            </strong>{" "}
                            probó: &ldquo;{g.guessText}&rdquo;
                          </span>
                          <span
                            className={
                              g.correct
                                ? "font-semibold text-emerald-700"
                                : "font-medium text-red-600"
                            }
                          >
                            {g.correct ? "✓ Correcto" : "✗ Falló"}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : null}

                  <div className="mt-4 border-t border-zinc-100 pt-3">
                    {room.players.length <= 2 ? (
                      <button
                        type="button"
                        disabled={isActing}
                        onClick={() => sendAction({ type: "concede_round" })}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#09090B] transition-colors hover:bg-zinc-100"
                      >
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                        <span>
                          Mi rival ya adivinó en voz alta (+1 pto para{" "}
                          {room.opponent?.name})
                        </span>
                      </button>
                    ) : (
                      <div>
                        <p className="mb-2 text-[11px] font-medium text-[#71717A]">
                          ¿Alguien adivinó en voz alta? Dar punto a:
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {room.players
                            .filter((p) => !p.isMe)
                            .map((p) => (
                              <button
                                key={p.id}
                                type="button"
                                disabled={isActing}
                                onClick={() =>
                                  sendAction({
                                    type: "concede_round",
                                    winnerId: p.id,
                                  })
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-medium text-[#09090B] hover:bg-zinc-100"
                              >
                                <Check className="h-3 w-3 text-emerald-600" />
                                <span>{p.name}</span>
                              </button>
                            ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Right: Optional In-App Q&A Log */}
              <div className="flex flex-col justify-between rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
                <div>
                  <div className="flex items-center gap-2 border-b border-zinc-100 pb-3">
                    <MessageSquare className="h-4 w-4 text-[#2563EB]" />
                    <h2 className="text-sm font-semibold text-[#09090B]">
                      Registro de Preguntas (Opcional)
                    </h2>
                  </div>
                  <p className="mt-2 text-xs text-[#71717A]">
                    Puedes preguntar hablando en persona o escribir aquí para
                    guardar tus pistas de Sí / No.
                  </p>

                  <div className="minimal-scroll mt-3 max-h-72 space-y-2.5 overflow-y-auto pr-1">
                    {room.questions.length === 0 ? (
                      <p className="rounded-lg border border-dashed border-zinc-200 bg-[#F8FAFC] py-6 text-center text-xs text-[#71717A]">
                        Aún no hay preguntas registradas en esta ronda.
                      </p>
                    ) : (
                      room.questions.map((q) => {
                        const isMine = q.askerId === room.me.id;
                        return (
                          <div
                            key={q.id}
                            className="rounded-lg border border-zinc-200 bg-[#F8FAFC] p-3"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <span className="text-[11px] font-semibold text-[#71717A]">
                                  {isMine ? "Tú" : q.askerName} preguntó:
                                </span>
                                <p className="mt-0.5 text-xs font-medium text-[#09090B]">
                                  {q.text}
                                </p>
                              </div>

                              {q.answer ? (
                                <span
                                  className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                    q.answer === "yes"
                                      ? "bg-emerald-50 text-emerald-700"
                                      : q.answer === "no"
                                        ? "bg-red-50 text-red-700"
                                        : "bg-zinc-200 text-zinc-700"
                                  }`}
                                >
                                  {q.answer === "yes"
                                    ? "Sí"
                                    : q.answer === "no"
                                      ? "No"
                                      : "Depende"}
                                </span>
                              ) : null}
                            </div>

                            {!q.answer && !isMine ? (
                              <div className="mt-2.5 grid grid-cols-3 gap-1.5">
                                <button
                                  type="button"
                                  disabled={isActing}
                                  onClick={() =>
                                    sendAction({
                                      type: "answer_question",
                                      questionId: q.id,
                                      answer: "yes",
                                    })
                                  }
                                  className="inline-flex items-center justify-center gap-1 rounded-md border border-emerald-200 bg-white py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-50"
                                >
                                  <Check className="h-3 w-3" />
                                  Sí
                                </button>
                                <button
                                  type="button"
                                  disabled={isActing}
                                  onClick={() =>
                                    sendAction({
                                      type: "answer_question",
                                      questionId: q.id,
                                      answer: "no",
                                    })
                                  }
                                  className="inline-flex items-center justify-center gap-1 rounded-md border border-red-200 bg-white py-1 text-xs font-semibold text-red-700 hover:bg-red-50"
                                >
                                  <X className="h-3 w-3" />
                                  No
                                </button>
                                <button
                                  type="button"
                                  disabled={isActing}
                                  onClick={() =>
                                    sendAction({
                                      type: "answer_question",
                                      questionId: q.id,
                                      answer: "maybe",
                                    })
                                  }
                                  className="rounded-md border border-zinc-200 bg-white py-1 text-xs font-semibold text-[#71717A] hover:bg-zinc-50"
                                >
                                  Depende
                                </button>
                              </div>
                            ) : !q.answer && isMine ? (
                              <p className="mt-1.5 text-[11px] text-[#71717A]">
                                Esperando respuesta…
                              </p>
                            ) : null}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                <form
                  onSubmit={handleAskQuestion}
                  className="mt-4 flex gap-2 border-t border-zinc-100 pt-3"
                >
                  <input
                    type="text"
                    value={questionText}
                    onChange={(e) => setQuestionText(e.target.value)}
                    placeholder="Ej: ¿Es de los Big Three?"
                    className="min-w-0 flex-1 rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-2 text-xs text-[#09090B] placeholder:text-zinc-400 focus:border-[#2563EB] focus:bg-white focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={isActing || questionText.trim().length < 2}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#18181B] px-3 py-2 text-xs font-semibold text-white hover:bg-zinc-800 disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-500"
                  >
                    <Send className="h-3.5 w-3.5" />
                  </button>
                </form>
              </div>
            </div>
          </div>
        ) : null}

        {/* ROUND OVER / MATCH OVER */}
        {(room.phase === "round_over" || room.phase === "match_over") && (
          <div className="space-y-5">
            <div className="rounded-xl border border-zinc-200 bg-white p-6 text-center shadow-sm">
              <div
                className={`mx-auto flex h-12 w-12 items-center justify-center rounded-xl border ${
                  (room.phase === "match_over"
                    ? room.matchWinnerTeam
                      ? room.matchWinnerTeam === room.me.team
                      : room.matchWinnerId === room.me.id
                    : room.roundWinnerTeam
                      ? room.roundWinnerTeam === room.me.team
                      : room.roundWinnerId === room.me.id)
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-zinc-200 bg-[#F8FAFC] text-[#09090B]"
                }`}
              >
                <Trophy className="h-6 w-6" />
              </div>

              <h1 className="mt-4 text-2xl font-bold tracking-tight text-[#09090B]">
                {room.phase === "match_over"
                  ? room.matchWinnerTeam
                    ? `¡Ganó ${room.matchWinnerName}!`
                    : room.matchWinnerId === room.me.id
                      ? "¡Ganaste el Duelo!"
                      : `${room.matchWinnerName} ganó el Duelo`
                  : room.roundWinnerTeam
                    ? `¡Punto para ${room.roundWinnerName}! (Ronda ${room.round})`
                    : room.roundWinnerId === room.me.id
                      ? `¡Punto para ti! (Ronda ${room.round})`
                      : `Punto para ${room.roundWinnerName} (Ronda ${room.round})`}
              </h1>

              <p className="mt-1.5 text-xs text-[#71717A]">
                {room.roundWinReason === "guessed"
                  ? "Adivinó el personaje correctamente."
                  : room.roundWinReason === "conceded"
                    ? "Se confirmó el acierto en voz alta."
                    : "Sus rivales agotaron los intentos permitidos."}
              </p>

              {room.teamScores ? (
                <div className="mt-4 inline-flex items-center gap-4 rounded-xl border border-zinc-200 bg-[#F8FAFC] px-5 py-2.5 text-sm font-bold text-[#09090B]">
                  <span className="text-[#2563EB]">
                    Equipo A: {room.teamScores.A}
                  </span>
                  <span className="text-zinc-300">—</span>
                  <span className="text-amber-800">
                    Equipo B: {room.teamScores.B}
                  </span>
                </div>
              ) : (
                <div className="mx-auto mt-4 flex max-w-xl flex-wrap justify-center gap-2">
                  {room.players.map((p) => (
                    <span
                      key={p.id}
                      className={`rounded-xl border px-3.5 py-2 text-xs font-bold ${
                        p.isMe
                          ? "border-blue-200 bg-blue-50/40 text-[#2563EB]"
                          : "border-zinc-200 bg-[#F8FAFC] text-[#09090B]"
                      }`}
                    >
                      {p.name}: {p.score}
                    </span>
                  ))}
                </div>
              )}

              {/* Reveal both characters */}
              <div className="mx-auto mt-6 grid max-w-2xl grid-cols-1 gap-4 text-left sm:grid-cols-2">
                {room.revealedCharacters.map((entry) => (
                  <div
                    key={entry.playerId}
                    className="flex items-center gap-3 rounded-xl border border-zinc-200 bg-[#F8FAFC] p-4"
                  >
                    {entry.character.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={entry.character.imageUrl}
                        alt={entry.character.name}
                        className="h-14 w-14 shrink-0 rounded-lg border border-zinc-200 bg-white object-cover"
                      />
                    ) : null}
                    <div className="min-w-0">
                      <p className="text-[11px] font-medium text-[#71717A]">
                        Personaje de{" "}
                        <strong className="text-[#09090B]">
                          {entry.playerId === room.me.id
                            ? `${entry.playerName} (Tú)`
                            : entry.playerName}
                        </strong>
                      </p>
                      <p className="truncate text-base font-bold text-[#09090B]">
                        {entry.character.name}
                      </p>
                      <p className="truncate text-xs text-[#71717A]">
                        {entry.character.franchise}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-6 flex flex-wrap justify-center gap-3">
                {room.phase === "round_over" ? (
                  <button
                    type="button"
                    disabled={isActing}
                    onClick={() => sendAction({ type: "next_round" })}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
                  >
                    <Play className="h-4 w-4" />
                    <span>Siguiente Ronda</span>
                  </button>
                ) : room.me.isCreator ? (
                  <>
                    <button
                      type="button"
                      disabled={isActing}
                      onClick={() => sendAction({ type: "start_match" })}
                      className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
                    >
                      <Play className="h-4 w-4" />
                      <span>Revancha (Misma Sala)</span>
                    </button>
                    <button
                      type="button"
                      disabled={isActing}
                      onClick={() => sendAction({ type: "reset_to_lobby" })}
                      className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-5 py-2.5 text-sm font-semibold text-[#09090B] transition-colors hover:bg-zinc-50"
                    >
                      <RotateCcw className="h-4 w-4" />
                      <span>Cambiar Temática / Lobby</span>
                    </button>
                  </>
                ) : (
                  <p className="text-xs text-[#71717A]">
                    Esperando a que {room.creatorName} inicie la revancha…
                  </p>
                )}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
