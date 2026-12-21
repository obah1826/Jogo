"use client";

import { FormEvent, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import QRCode from "qrcode";
import {
  AlertCircle,
  Check,
  Clock,
  Copy,
  Grid3X3,
  Loader2,
  LogOut,
  Play,
  RotateCcw,
  Shuffle,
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
import { GridBoard } from "@/components/grid/GridBoard";
import { getGridUniverse, GRID_UNIVERSES } from "@/lib/gridDatasets";
import { GridActionPayload, GridConfig, GridPlayerView } from "@/lib/gridTypes";
import {
  formatSecondsClock,
  setClientStorageItem,
  useClientStorageItem,
  useSseRoomSync,
  useSyncedCountdown,
} from "@/lib/useImpostorSync";

export default function GridRoomPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
          <TopNav title="Grid 3x3" showBackToLobby />
          <div className="flex flex-1 items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" />
          </div>
        </div>
      }
    >
      <GridRoomContent />
    </Suspense>
  );
}

function GridRoomContent() {
  const params = useParams<{ code: string }>();
  const router = useRouter();
  const { party, returnPartyToLobby } = useParty();
  const code = (params.code ?? "").toUpperCase();

  const storageKey = `jogo-grid-player-${code}`;
  const { value: playerToken, hydrated: tokenChecked } =
    useClientStorageItem(storageKey);

  const [nickname, setNickname] = useState("");
  const [isJoining, setIsJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);

  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isActing, setIsActing] = useState(false);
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
  } = useSseRoomSync<GridPlayerView>({
    fetchUrl: code ? `/api/grid/rooms/${encoded}` : "",
    eventsUrl: code ? `/api/grid/rooms/${encoded}/events` : "",
    token: playerToken,
    enabled: tokenChecked && Boolean(playerToken) && Boolean(code),
    onAuthInvalid: handleAuthInvalid,
  });

  const joinUrl = useMemo(() => {
    if (typeof window === "undefined") return "";
    return `${window.location.origin}/games/grid/${code}`;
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
    async (action: GridActionPayload, silent = false) => {
      if (!playerToken) return;
      if (!silent) {
        setActionError(null);
        setIsActing(true);
      }
      try {
        const res = await fetch(`/api/grid/rooms/${encoded}/action`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-room-token": playerToken,
          },
          body: JSON.stringify({ action }),
        });
        const payload = (await res.json()) as
          | (GridPlayerView & { error?: string })
          | { left: true; error?: string };
        if (!res.ok) {
          throw new Error(
            ("error" in payload && payload.error) ||
              "No se pudo realizar la acción."
          );
        }
        if ("left" in payload && payload.left) {
          setClientStorageItem(storageKey, null);
          router.push("/games/grid");
          return;
        }
        setData(payload as GridPlayerView);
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

  // Auto-sync clock expiration
  useEffect(() => {
    if (!room || room.phase !== "playing" || room.turnEndsAt === null) return;
    if (countdown !== 0) return;
    if (expiredSentForTurnRef.current === room.turnEndsAt) return;
    expiredSentForTurnRef.current = room.turnEndsAt;
    sendAction({ type: "timeout_turn" }, true);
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
      const res = await fetch(`/api/grid/rooms/${encoded}/join`, {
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
        <TopNav title={`Grid 3x3 · ${code}`} showBackToLobby />
        <div className="flex flex-1 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" />
        </div>
      </div>
    );
  }

  if (!playerToken) {
    return (
      <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
        <TopNav title={`Grid 3x3 · ${code}`} showBackToLobby />
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-8">
          <form
            onSubmit={handleJoin}
            className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm"
          >
            <span className="inline-flex items-center rounded-lg bg-[#18181B] px-3 py-1 font-mono text-sm font-bold tracking-widest text-white">
              {code}
            </span>
            <h1 className="mt-4 text-xl font-bold tracking-tight text-[#09090B]">
              Unirse al Grid 3×3
            </h1>
            <p className="mt-1 text-xs text-[#71717A]">
              Jugarás como <strong>O</strong> contra el anfitrión (
              <strong>X</strong>).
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
        <TopNav title={`Grid 3x3 · ${code}`} showBackToLobby />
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
                router.push("/games/grid");
              }}
              className="mt-5 inline-flex items-center justify-center rounded-lg bg-[#18181B] px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800"
            >
              Volver a Grid 3×3
            </button>
          </div>
        </main>
      </div>
    );
  }

  const updateConfig = (patch: Partial<GridConfig>) => {
    sendAction({ type: "update_config", config: patch });
  };

  const universe = room.config.universeId
    ? getGridUniverse(room.config.universeId)
    : null;
  const isMyTurn =
    room.phase === "playing" &&
    (room.currentTurnPlayerId
      ? room.me.id === room.currentTurnPlayerId
      : room.me.mark === room.currentTurnMark);
  const canStart =
    Boolean(room.config.universeId) &&
    room.players.length >= 2 &&
    (room.config.playMode === "teams" || room.players.length <= 4);

  const handlePickRandomUniverse = () => {
    const pool =
      GRID_UNIVERSES.length > 1 && room.config.universeId
        ? GRID_UNIVERSES.filter((u) => u.id !== room.config.universeId)
        : GRID_UNIVERSES;
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    const picked = pool[buf[0] % pool.length];
    if (picked) updateConfig({ universeId: picked.id });
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <TopNav
        title={`Grid 3x3 · ${room.code}`}
        showBackToLobby
        onResetGame={
          room.phase !== "lobby" && room.me.isCreator
            ? () => sendAction({ type: "reset_to_lobby" })
            : undefined
        }
        resetLabel="Volver al Lobby"
      />

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-5 sm:px-6">
        {/* Status strip */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white px-4 py-3 shadow-sm">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center rounded-lg bg-[#18181B] px-2.5 py-1 font-mono text-xs font-bold tracking-widest text-white">
              {room.code}
            </span>
            <span className="text-xs text-[#71717A]">
              Universo:{" "}
              <strong className="font-semibold text-[#09090B]">
                {universe ? universe.label : "Sin universo"}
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
          <GameHowToPlay gameId="grid" className="mb-4" />
        ) : null}

        {/* LOBBY */}
        {room.phase === "lobby" ? (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="space-y-5 lg:col-span-5">
              <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
                  <div className="flex items-center gap-2">
                    <Grid3X3 className="h-4 w-4 text-[#2563EB]" />
                    <h2 className="text-sm font-semibold text-[#09090B]">
                      Jugadores ({room.config.playMode === "ffa" ? "FFA 2-4" : "Equipos X vs O"})
                    </h2>
                  </div>
                  <span className="rounded-full bg-[#F8FAFC] px-2.5 py-0.5 text-xs font-semibold text-[#09090B]">
                    {room.players.length} / {room.config.playMode === "ffa" ? 4 : 8}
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
                      <div className="flex items-center gap-2">
                        {room.config.playMode === "teams" ? (
                          <button
                            type="button"
                            disabled={!p.isMe || isActing}
                            onClick={() => sendAction({ type: "switch_team" })}
                            className={`rounded px-1.5 py-0.5 text-xs font-extrabold ${
                              p.mark === "X"
                                ? "bg-blue-100 text-[#2563EB]"
                                : "bg-zinc-200 text-[#09090B]"
                            } ${p.isMe ? "cursor-pointer hover:opacity-80" : "cursor-default"}`}
                            title={
                              p.isMe ? "Clic para cambiar entre X y O" : undefined
                            }
                          >
                            {p.mark}
                          </button>
                        ) : (
                          <span className="rounded bg-white px-1.5 py-0.5 text-xs font-extrabold text-[#09090B] border border-zinc-200">
                            {p.mark}
                          </span>
                        )}
                        <span className="text-sm font-semibold text-[#09090B]">
                          {p.name}
                          {p.isMe ? " (Tú)" : ""}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#2563EB]">
                          {p.score} pts
                        </span>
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

                {room.players.length < (room.config.playMode === "ffa" ? 4 : 8) ? (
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
                  Universo y Reglas
                </h2>
                {room.me.isCreator ? (
                  <button
                    type="button"
                    disabled={isActing}
                    onClick={handlePickRandomUniverse}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs font-semibold text-[#09090B] hover:border-[#2563EB] hover:bg-blue-50/50 hover:text-[#2563EB]"
                  >
                    <Shuffle className="h-3.5 w-3.5" />
                    <span>Aleatorio</span>
                  </button>
                ) : null}
              </div>

              <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {GRID_UNIVERSES.map((u) => {
                  const active = room.config.universeId === u.id;
                  return (
                    <button
                      key={u.id}
                      type="button"
                      disabled={!room.me.isCreator}
                      onClick={() => updateConfig({ universeId: u.id })}
                      className={`rounded-lg border p-3 text-left transition-colors ${
                        active
                          ? "border-[#2563EB] bg-blue-50/50"
                          : "border-zinc-200 bg-white hover:bg-zinc-50"
                      } disabled:cursor-default`}
                    >
                      <p className="text-xs font-semibold text-[#09090B]">
                        {u.label} ({u.entities.length})
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#71717A]">
                        {u.description}
                      </p>
                    </button>
                  );
                })}
              </div>

              <div className="mt-4">
                <label className="block text-xs font-medium text-[#71717A]">
                  Modalidad
                </label>
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={!room.me.isCreator}
                    onClick={() => updateConfig({ playMode: "teams" })}
                    className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
                      room.config.playMode === "teams"
                        ? "border-[#2563EB] bg-blue-50 text-[#2563EB]"
                        : "border-zinc-200 bg-white text-[#09090B]"
                    } disabled:cursor-default`}
                  >
                    Equipos X vs O (2-8 jug.)
                  </button>
                  <button
                    type="button"
                    disabled={!room.me.isCreator || room.players.length > 4}
                    onClick={() => updateConfig({ playMode: "ffa" })}
                    className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
                      room.config.playMode === "ffa"
                        ? "border-[#2563EB] bg-blue-50 text-[#2563EB]"
                        : "border-zinc-200 bg-white text-[#09090B]"
                    } disabled:cursor-default disabled:opacity-50`}
                  >
                    Todos vs Todos (2-4 jug.)
                  </button>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#71717A]">
                    Tiempo por Turno
                  </label>
                  <div className="mt-1.5 grid grid-cols-4 gap-1.5">
                    {([0, 20, 30, 45] as const).map((secs) => (
                      <button
                        key={secs}
                        type="button"
                        disabled={!room.me.isCreator}
                        onClick={() => updateConfig({ turnSeconds: secs })}
                        className={`rounded-lg border px-2 py-2 text-xs font-semibold ${
                          room.config.turnSeconds === secs
                            ? "border-[#2563EB] bg-blue-50 text-[#2563EB]"
                            : "border-zinc-200 bg-white text-[#09090B]"
                        } disabled:cursor-default`}
                      >
                        {secs === 0 ? "Libre" : `${secs}s`}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#71717A]">
                    Sugerencias al escribir
                  </label>
                  <div className="mt-1.5 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={!room.me.isCreator}
                      onClick={() => updateConfig({ showSuggestions: true })}
                      className={`rounded-lg border px-2.5 py-2 text-xs font-semibold ${
                        room.config.showSuggestions
                          ? "border-[#2563EB] bg-blue-50 text-[#2563EB]"
                          : "border-zinc-200 bg-white text-[#09090B]"
                      } disabled:cursor-default`}
                    >
                      Activadas
                    </button>
                    <button
                      type="button"
                      disabled={!room.me.isCreator}
                      onClick={() => updateConfig({ showSuggestions: false })}
                      className={`rounded-lg border px-2.5 py-2 text-xs font-semibold ${
                        !room.config.showSuggestions
                          ? "border-[#2563EB] bg-blue-50 text-[#2563EB]"
                          : "border-zinc-200 bg-white text-[#09090B]"
                      } disabled:cursor-default`}
                    >
                      Modo Pro
                    </button>
                  </div>
                </div>
              </div>

              {room.me.isCreator ? (
                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-4">
                  <span className="text-xs text-[#71717A]">
                    {room.players.length < 2
                      ? "Esperando al menos 2 jugadores…"
                      : !room.config.universeId
                        ? "Elige un universo o pulsa Aleatorio."
                        : "Todo listo para generar el Grid 3×3."}
                  </span>
                  <button
                    type="button"
                    disabled={isActing || !canStart}
                    onClick={() => sendAction({ type: "start_match" })}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-500"
                  >
                    <Play className="h-4 w-4" />
                    <span>¡Empezar Partida!</span>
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

        {/* PLAYING & FINISHED */}
        {(room.phase === "playing" || room.phase === "finished") &&
        room.board ? (
          <div className="mx-auto max-w-2xl space-y-4">
            {/* Score & Turn Strip */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white px-4 py-3 shadow-sm">
              {room.teamScores ? (
                <div className="flex items-center gap-4 text-xs">
                  <span className="font-bold text-[#2563EB]">
                    [X] Equipo X ({room.players.filter((p) => p.mark === "X").map((p) => p.name).join(", ")}): {room.teamScores.X}
                  </span>
                  <span className="text-zinc-300">|</span>
                  <span className="font-bold text-[#09090B]">
                    [O] Equipo O ({room.players.filter((p) => p.mark === "O").map((p) => p.name).join(", ")}): {room.teamScores.O}
                  </span>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  {room.players.map((p) => (
                    <span
                      key={p.id}
                      className={`font-bold ${
                        p.mark === "X"
                          ? "text-[#2563EB]"
                          : p.mark === "▲"
                            ? "text-emerald-700"
                            : p.mark === "◆"
                              ? "text-amber-700"
                              : "text-[#09090B]"
                      }`}
                    >
                      [{p.mark}] {p.name}: {p.score}
                    </span>
                  ))}
                </div>
              )}

              {room.phase === "playing" ? (
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      isMyTurn
                        ? "bg-blue-50 text-[#2563EB]"
                        : "bg-zinc-100 text-[#71717A]"
                    }`}
                  >
                    {isMyTurn
                      ? `Tu turno (${room.me.mark})`
                      : `Turno de ${room.currentTurnPlayerName ?? room.currentTurnMark} [${room.currentTurnMark}]`}
                  </span>
                  {countdown !== null ? (
                    <span
                      className={`inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-[#F8FAFC] px-2.5 py-1 font-mono text-xs font-bold ${
                        countdown <= 6 ? "text-red-600" : "text-[#09090B]"
                      }`}
                    >
                      <Clock className="h-3.5 w-3.5" />
                      {formatSecondsClock(countdown)}
                    </span>
                  ) : null}
                </div>
              ) : null}
            </div>

            {/* Event Toast */}
            {room.lastEvent ? (
              <div
                className={`rounded-xl border px-4 py-2.5 text-xs font-medium ${
                  room.lastEvent.ok
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-amber-200 bg-amber-50 text-amber-800"
                }`}
              >
                {room.lastEvent.text}
              </div>
            ) : null}

            {/* Winner Banner */}
            {room.phase === "finished" ? (
              <div className="rounded-xl border border-zinc-200 bg-white p-5 text-center shadow-sm">
                <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700">
                  <Trophy className="h-5 w-5" />
                </div>
                <h2 className="mt-3 text-xl font-bold text-[#09090B]">
                  {room.winnerMark === "DRAW"
                    ? "¡Empate! Tablero completo sin 3 en línea"
                    : room.winnerMark === room.me.mark
                      ? `¡Ganaste el Grid 3×3, ${room.me.name}!`
                      : `¡Ganó ${room.winnerName}!`}
                </h2>
                <p className="mt-1 text-xs text-[#71717A]">
                  Toca cualquier casilla del tablero abajo para ver respuestas
                  válidas.
                </p>

                {room.me.isCreator ? (
                  <div className="mt-4 flex flex-wrap justify-center gap-2.5">
                    <button
                      type="button"
                      disabled={isActing}
                      onClick={() => sendAction({ type: "start_match" })}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                    >
                      <Play className="h-3.5 w-3.5" />
                      <span>Nuevo Tablero</span>
                    </button>
                    <button
                      type="button"
                      disabled={isActing}
                      onClick={() => sendAction({ type: "reset_to_lobby" })}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-4 py-2 text-xs font-semibold text-[#09090B] hover:bg-zinc-50"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Cambiar Universo</span>
                    </button>
                  </div>
                ) : (
                  <p className="mt-3 text-xs text-[#71717A]">
                    Esperando a que {room.creatorName} genere otro tablero…
                  </p>
                )}
              </div>
            ) : null}

            <GridBoard
              board={room.board}
              canPlay={isMyTurn}
              currentTurnMark={room.currentTurnMark}
              winningLine={room.winningLine}
              candidateNames={room.candidateNames}
              candidateEntries={
                room.candidateNames.length > 0 && universe
                  ? universe.entities.map((e) => ({
                      name: e.name,
                      aliases: e.aliases,
                    }))
                  : undefined
              }
              cellExamples={room.cellExamples}
              disabled={isActing}
              passesLeft={room.me.passesLeft}
              onClaimCell={(row, col, answer) =>
                sendAction({ type: "claim_cell", row, col, answer })
              }
              onPassTurn={() => sendAction({ type: "pass_turn" })}
            />
          </div>
        ) : null}
      </main>
    </div>
  );
}
