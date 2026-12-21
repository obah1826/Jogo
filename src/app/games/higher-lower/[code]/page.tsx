"use client";

import { FormEvent, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import QRCode from "qrcode";
import {
  AlertCircle,
  Check,
  Copy,
  Loader2,
  LogOut,
  Play,
  RotateCcw,
  Shuffle,
  Swords,
  Trash2,
  Trophy,
} from "lucide-react";
import { TopNav } from "@/components/layout/TopNav";
import { GameHowToPlay } from "@/components/layout/GameHowToPlay";
import { useParty } from "@/components/party/PartyProvider";
import {
  AutoPartySessionPayload,
  saveAutoPartySession,
} from "@/lib/partyClientHelper";
import { HigherLowerBoard } from "@/components/higher-lower/HigherLowerBoard";
import {
  getCategoryMeta,
  HIGHER_LOWER_CATEGORIES,
} from "@/lib/higherLowerDatasets";
import {
  HigherLowerActionPayload,
  HigherLowerConfig,
  HigherLowerPlayerView,
} from "@/lib/higherLowerTypes";
import {
  setClientStorageItem,
  useClientStorageItem,
  useSseRoomSync,
} from "@/lib/useImpostorSync";

export default function HigherLowerRoomPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
          <TopNav title="Higher or Lower" showBackToLobby />
          <div className="flex flex-1 items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" />
          </div>
        </div>
      }
    >
      <HigherLowerRoomContent />
    </Suspense>
  );
}

function HigherLowerRoomContent() {
  const params = useParams<{ code: string }>();
  const router = useRouter();
  const { party, returnPartyToLobby } = useParty();
  const code = (params.code ?? "").toUpperCase();

  const storageKey = `jogo-hl-player-${code}`;
  const { value: playerToken, hydrated: tokenChecked } =
    useClientStorageItem(storageKey);

  const [nickname, setNickname] = useState("");
  const [isJoining, setIsJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);

  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isActing, setIsActing] = useState(false);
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
  } = useSseRoomSync<HigherLowerPlayerView>({
    fetchUrl: code ? `/api/higher-lower/rooms/${encoded}` : "",
    eventsUrl: code ? `/api/higher-lower/rooms/${encoded}/events` : "",
    token: playerToken,
    enabled: tokenChecked && Boolean(playerToken) && Boolean(code),
    onAuthInvalid: handleAuthInvalid,
  });

  const joinUrl = useMemo(() => {
    if (typeof window === "undefined") return "";
    return `${window.location.origin}/games/higher-lower/${code}`;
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
    async (action: HigherLowerActionPayload) => {
      if (!playerToken) return;
      setActionError(null);
      setIsActing(true);
      try {
        const res = await fetch(`/api/higher-lower/rooms/${encoded}/action`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-room-token": playerToken,
          },
          body: JSON.stringify({ action }),
        });
        const payload = (await res.json()) as
          | (HigherLowerPlayerView & { error?: string })
          | { left: true; error?: string };
        if (!res.ok) {
          throw new Error(
            ("error" in payload && payload.error) ||
              "No se pudo realizar la acción."
          );
        }
        if ("left" in payload && payload.left) {
          setClientStorageItem(storageKey, null);
          router.push("/games/higher-lower");
          return;
        }
        setData(payload as HigherLowerPlayerView);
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
      const res = await fetch(`/api/higher-lower/rooms/${encoded}/join`, {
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

  if (!tokenChecked || (playerToken && isLoading)) {
    return (
      <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
        <TopNav title={`Higher or Lower · ${code}`} showBackToLobby />
        <div className="flex flex-1 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" />
        </div>
      </div>
    );
  }

  if (!playerToken) {
    return (
      <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
        <TopNav title={`Higher or Lower · ${code}`} showBackToLobby />
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-8">
          <form
            onSubmit={handleJoin}
            className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm"
          >
            <span className="inline-flex items-center rounded-lg bg-[#18181B] px-3 py-1 font-mono text-sm font-bold tracking-widest text-white">
              {code}
            </span>
            <h1 className="mt-4 text-xl font-bold tracking-tight text-[#09090B]">
              Unirse a Higher or Lower
            </h1>
            <p className="mt-1 text-xs text-[#71717A]">
              Escribe tu nombre para competir en la misma secuencia de datos.
            </p>

            {joinError ? (
              <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {joinError}
              </p>
            ) : null}

            <input
              type="text"
              maxLength={20}
              autoFocus
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder="Tu nombre"
              className="mt-4 w-full rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#09090B] placeholder:text-zinc-400 focus:border-[#2563EB] focus:bg-white focus:outline-none"
            />

            <button
              type="submit"
              disabled={isJoining || nickname.trim().length < 2}
              className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-500"
            >
              {isJoining ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Entrando…</span>
                </>
              ) : (
                <span>Entrar a la Sala</span>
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
        <TopNav title={`Higher or Lower · ${code}`} showBackToLobby />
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
                router.push("/games/higher-lower");
              }}
              className="mt-5 inline-flex items-center justify-center rounded-lg bg-[#18181B] px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800"
            >
              Volver a Higher or Lower
            </button>
          </div>
        </main>
      </div>
    );
  }

  const updateConfig = (patch: Partial<HigherLowerConfig>) => {
    sendAction({ type: "update_config", config: patch });
  };

  const categoryMeta = room.config.categoryId
    ? getCategoryMeta(room.config.categoryId)
    : null;
  const canStart =
    room.players.length >= 2 && Boolean(room.config.categoryId);

  const handlePickRandomCategory = () => {
    const pool =
      HIGHER_LOWER_CATEGORIES.length > 1 && room.config.categoryId
        ? HIGHER_LOWER_CATEGORIES.filter(
            (c) => c.id !== room.config.categoryId
          )
        : HIGHER_LOWER_CATEGORIES;
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    const picked = pool[buf[0] % pool.length];
    if (picked) updateConfig({ categoryId: picked.id });
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <TopNav
        title={`Higher or Lower · ${room.code}`}
        showBackToLobby
        onResetGame={
          room.phase !== "lobby" && room.me.isCreator
            ? () => sendAction({ type: "reset_to_lobby" })
            : undefined
        }
        resetLabel="Volver al Lobby"
      />

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-5 sm:px-6">
        {/* Status Bar */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white px-4 py-3 shadow-sm">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center rounded-lg bg-[#18181B] px-2.5 py-1 font-mono text-xs font-bold tracking-widest text-white">
              {room.code}
            </span>
            <span className="text-xs text-[#71717A]">
              Categoría:{" "}
              <strong className="font-semibold text-[#09090B]">
                {categoryMeta ? categoryMeta.label : "Sin categoría"}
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
          <GameHowToPlay gameId="higher_lower" className="mb-4" />
        ) : null}

        {/* LOBBY */}
        {room.phase === "lobby" ? (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="space-y-5 lg:col-span-5">
              <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
                  <div className="flex items-center gap-2">
                    <Swords className="h-4 w-4 text-[#2563EB]" />
                    <h2 className="text-sm font-semibold text-[#09090B]">
                      Jugadores (1v1v1… / Equipos)
                    </h2>
                  </div>
                  <span className="rounded-full bg-[#F8FAFC] px-2.5 py-0.5 text-xs font-semibold text-[#09090B]">
                    {room.players.length} / 12
                  </span>
                </div>

                <div className="mt-3 max-h-64 space-y-2 overflow-y-auto pr-1">
                  {room.players.map((p) => (
                    <div
                      key={p.id}
                      className={`flex items-center justify-between rounded-lg border px-3.5 py-2 ${
                        p.isMe
                          ? "border-blue-200 bg-blue-50/40"
                          : "border-zinc-200 bg-[#F8FAFC]"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-[#09090B]">
                          {p.name}
                          {p.isMe ? " (Tú)" : ""}
                        </span>
                        {p.isCreator ? (
                          <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-semibold text-[#71717A]">
                            Anfitrión
                          </span>
                        ) : null}
                      </div>

                      <div className="flex items-center gap-2">
                        {room.config.playMode === "teams" ? (
                          <button
                            type="button"
                            disabled={!p.isMe || isActing}
                            onClick={() => sendAction({ type: "switch_team" })}
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition-colors ${
                              p.team === "A"
                                ? "bg-blue-50 text-[#2563EB] border border-blue-200"
                                : "bg-amber-50 text-amber-800 border border-amber-200"
                            } ${p.isMe ? "hover:opacity-80 cursor-pointer" : "cursor-default"}`}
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
                            className="rounded p-1 text-zinc-400 hover:bg-red-50 hover:text-red-600"
                            title="Expulsar jugador"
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

              <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium text-[#71717A]">
                      Invitar jugadores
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

                {room.players.length < 12 ? (
                  <div className="mt-4 flex flex-col items-center rounded-xl border border-zinc-100 bg-[#F8FAFC] p-3">
                    {qrDataUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={qrDataUrl}
                        alt={`QR sala ${room.code}`}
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

            <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 pb-3">
                <h2 className="text-sm font-semibold text-[#09090B]">
                  Categoría y Reglas
                </h2>
                {room.me.isCreator ? (
                  <button
                    type="button"
                    disabled={isActing}
                    onClick={handlePickRandomCategory}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs font-semibold text-[#09090B] hover:border-[#2563EB] hover:bg-blue-50/50 hover:text-[#2563EB]"
                  >
                    <Shuffle className="h-3.5 w-3.5" />
                    <span>Aleatorio</span>
                  </button>
                ) : null}
              </div>

              <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {HIGHER_LOWER_CATEGORIES.map((cat) => {
                  const active = room.config.categoryId === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      disabled={!room.me.isCreator}
                      onClick={() => updateConfig({ categoryId: cat.id })}
                      className={`rounded-lg border p-3 text-left transition-colors ${
                        active
                          ? "border-[#2563EB] bg-blue-50/50"
                          : "border-zinc-200 bg-white hover:bg-zinc-50"
                      } disabled:cursor-default`}
                    >
                      <p className="text-xs font-semibold text-[#09090B]">
                        {cat.label}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#71717A]">
                        {cat.description}
                      </p>
                    </button>
                  );
                })}
              </div>

              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#71717A]">
                    Modalidad
                  </label>
                  <div className="mt-1.5 grid grid-cols-2 gap-2">
                    {(
                      [
                        { id: "ffa", label: "Todos vs Todos" },
                        { id: "teams", label: "Equipos A vs B" },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        disabled={!room.me.isCreator}
                        onClick={() => updateConfig({ playMode: m.id })}
                        className={`rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                          room.config.playMode === m.id
                            ? "border-[#2563EB] bg-blue-50 text-[#2563EB]"
                            : "border-zinc-200 bg-white text-[#09090B] hover:bg-zinc-50"
                        } disabled:cursor-default`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#71717A]">
                    Vidas por Jugador
                  </label>
                  <div className="mt-1.5 grid grid-cols-2 gap-2">
                    {([1, 3] as const).map((lives) => (
                      <button
                        key={lives}
                        type="button"
                        disabled={!room.me.isCreator}
                        onClick={() => updateConfig({ lives })}
                        className={`rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                          room.config.lives === lives
                            ? "border-[#2563EB] bg-blue-50 text-[#2563EB]"
                            : "border-zinc-200 bg-white text-[#09090B] hover:bg-zinc-50"
                        } disabled:cursor-default`}
                      >
                        {lives === 1 ? "1 vida (Muerte súbita)" : "3 vidas"}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {room.me.isCreator ? (
                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-4">
                  <span className="text-xs text-[#71717A]">
                    {room.players.length < 2
                      ? "Esperando al menos 2 jugadores…"
                      : !room.config.categoryId
                        ? "Elige una categoría o pulsa Aleatorio para empezar."
                        : room.config.playMode === "teams"
                          ? "Equipos listos (toca tu etiqueta para cambiar de equipo)."
                          : `${room.players.length} jugadores listos para competir.`}
                  </span>
                  <button
                    type="button"
                    disabled={isActing || !canStart}
                    onClick={() => sendAction({ type: "start_match" })}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-500"
                  >
                    <Play className="h-4 w-4" />
                    <span>¡Iniciar Duelo!</span>
                  </button>
                </div>
              ) : (
                <p className="mt-5 border-t border-zinc-100 pt-4 text-center text-xs text-[#71717A]">
                  Esperando a que {room.creatorName} inicie la partida…
                </p>
              )}
            </div>
          </div>
        ) : null}

        {/* PLAYING */}
        {room.phase === "playing" ? (
          <div className="space-y-4">
            {/* Live Leaderboard Strip */}
            <div className="rounded-xl border border-zinc-200 bg-white px-4 py-3 shadow-sm">
              {room.teamScores ? (
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 pb-2 text-xs">
                  <span className="font-semibold text-[#2563EB]">
                    Equipo A: {room.teamScores.A.totalBestStreak} racha acumulada
                  </span>
                  <span className="font-semibold text-amber-700">
                    Equipo B: {room.teamScores.B.totalBestStreak} racha acumulada
                  </span>
                </div>
              ) : null}
              <div className="flex flex-wrap gap-2">
                {room.players.map((p) => (
                  <div
                    key={p.id}
                    className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs ${
                      p.isMe
                        ? "border-blue-200 bg-blue-50/50"
                        : "border-zinc-200 bg-[#F8FAFC]"
                    }`}
                  >
                    {room.config.playMode === "teams" ? (
                      <span
                        className={`rounded px-1 text-[10px] font-bold ${
                          p.team === "A"
                            ? "bg-blue-100 text-[#2563EB]"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {p.team}
                      </span>
                    ) : null}
                    <span className="font-semibold text-[#09090B]">
                      {p.name}
                    </span>
                    <span className="font-mono text-[#2563EB]">
                      {p.bestStreak}
                    </span>
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                        p.finished
                          ? "bg-zinc-200 text-[#71717A]"
                          : "bg-emerald-50 text-emerald-700"
                      }`}
                    >
                      {p.finished ? "Fin" : "En juego"}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {room.me.finished || !room.me.currentItem || !room.me.nextItem ? (
              <div className="rounded-xl border border-zinc-200 bg-white p-6 text-center shadow-sm">
                <h2 className="text-xl font-bold text-[#09090B]">
                  ¡Terminaste tu recorrido!
                </h2>
                <p className="mt-1 text-xs text-[#71717A]">
                  Tu mejor racha fue{" "}
                  <strong className="text-[#2563EB]">
                    {room.me.bestStreak}
                  </strong>{" "}
                  ({room.me.correctCount} aciertos). Esperando a que los demás
                  jugadores terminen…
                </p>
              </div>
            ) : (
              <HigherLowerBoard
                currentItem={room.me.currentItem}
                nextItem={room.me.nextItem}
                currentStreak={room.me.currentStreak}
                bestStreak={room.me.bestStreak}
                livesLeft={room.me.livesLeft}
                maxLives={room.config.lives}
                progressLabel={`Carta ${room.me.currentIndex + 1} / ${room.deckLength - 1}`}
                lastAnswer={room.me.lastAnswer}
                disabled={isActing}
                onChoose={(choice) => sendAction({ type: "answer", choice })}
              />
            )}
          </div>
        ) : null}

        {/* FINISHED */}
        {room.phase === "finished" ? (
          <div className="mx-auto max-w-2xl rounded-xl border border-zinc-200 bg-white p-6 text-center shadow-sm">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700">
              <Trophy className="h-6 w-6" />
            </div>

            <h1 className="mt-4 text-2xl font-bold text-[#09090B]">
              {room.isTie
                ? "¡Empate Técnico!"
                : room.winnerTeam
                  ? `¡Ganó el ${room.winnerName}!`
                  : room.winnerId === room.me.id
                    ? `¡Ganaste el Duelo, ${room.me.name}!`
                    : `¡Ganó ${room.winnerName}!`}
            </h1>
            <p className="mt-1 text-xs text-[#71717A]">
              Criterio: mejor racha (desempate por aciertos totales).
            </p>

            {room.teamScores ? (
              <div className="mt-5 grid grid-cols-1 gap-3 text-left sm:grid-cols-2">
                <div
                  className={`rounded-xl border p-4 ${
                    room.winnerTeam === "A"
                      ? "border-blue-300 bg-blue-50/50"
                      : "border-zinc-200 bg-[#F8FAFC]"
                  }`}
                >
                  <p className="text-xs font-semibold text-[#2563EB]">
                    Equipo A ({room.teamScores.A.members} jug.)
                  </p>
                  <p className="mt-1 font-mono text-2xl font-bold text-[#09090B]">
                    Racha {room.teamScores.A.totalBestStreak}
                  </p>
                  <p className="text-xs text-[#71717A]">
                    {room.teamScores.A.totalCorrect} aciertos acumulados
                  </p>
                </div>
                <div
                  className={`rounded-xl border p-4 ${
                    room.winnerTeam === "B"
                      ? "border-amber-300 bg-amber-50/50"
                      : "border-zinc-200 bg-[#F8FAFC]"
                  }`}
                >
                  <p className="text-xs font-semibold text-amber-800">
                    Equipo B ({room.teamScores.B.members} jug.)
                  </p>
                  <p className="mt-1 font-mono text-2xl font-bold text-[#09090B]">
                    Racha {room.teamScores.B.totalBestStreak}
                  </p>
                  <p className="text-xs text-[#71717A]">
                    {room.teamScores.B.totalCorrect} aciertos acumulados
                  </p>
                </div>
              </div>
            ) : null}

            <div className="mt-5 space-y-2 text-left">
              {room.players.map((p, idx) => (
                <div
                  key={p.id}
                  className={`flex items-center justify-between rounded-xl border px-4 py-3 ${
                    p.isMe
                      ? "border-blue-200 bg-blue-50/40"
                      : "border-zinc-200 bg-[#F8FAFC]"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-sm font-bold text-[#71717A]">
                      #{idx + 1}
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-[#09090B]">
                        {p.name}
                        {p.isMe ? " (Tú)" : ""}
                      </p>
                      <p className="text-[11px] text-[#71717A]">
                        {p.correctCount} aciertos totales
                        {room.config.playMode === "teams"
                          ? ` · Equipo ${p.team}`
                          : ""}
                      </p>
                    </div>
                  </div>
                  <p className="font-mono text-lg font-bold text-[#09090B]">
                    Racha {p.bestStreak}
                  </p>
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
                  <span>Revancha (Mazo Nuevo)</span>
                </button>
                <button
                  type="button"
                  disabled={isActing}
                  onClick={() => sendAction({ type: "reset_to_lobby" })}
                  className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-5 py-2.5 text-sm font-semibold text-[#09090B] hover:bg-zinc-50"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Cambiar Categoría</span>
                </button>
              </div>
            ) : (
              <p className="mt-5 text-xs text-[#71717A]">
                Esperando a que {room.creatorName} inicie la revancha…
              </p>
            )}
          </div>
        ) : null}
      </main>
    </div>
  );
}
