"use client";

import { FormEvent, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import QRCode from "qrcode";
import {
  AlertCircle,
  Check,
  Copy,
  Flame,
  ListOrdered,
  Loader2,
  LogOut,
  Play,
  RotateCcw,
  Sparkles,
  Trash2,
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
import { BlindRankingBoard } from "@/components/blind-ranking/BlindRankingBoard";
import {
  BlindRankingActionPayload,
  BlindRankingConfig,
  BlindRankingPlayerView,
} from "@/lib/blindRankingTypes";
import {
  setClientStorageItem,
  useClientStorageItem,
  useSseRoomSync,
} from "@/lib/useImpostorSync";

export default function BlindRankingRoomPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
          <TopNav title="Blind Ranking" showBackToLobby />
          <div className="flex flex-1 items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" />
          </div>
        </div>
      }
    >
      <BlindRankingRoomContent />
    </Suspense>
  );
}

function BlindRankingRoomContent() {
  const params = useParams<{ code: string }>();
  const router = useRouter();
  const { party, returnPartyToLobby } = useParty();
  const code = (params.code ?? "").toUpperCase();

  const storageKey = `jogo-br-player-${code}`;
  const { value: playerToken, hydrated: tokenChecked } =
    useClientStorageItem(storageKey);

  const [nickname, setNickname] = useState("");
  const [isJoining, setIsJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);

  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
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
  } = useSseRoomSync<BlindRankingPlayerView>({
    fetchUrl: code ? `/api/blind-ranking/rooms/${encoded}` : "",
    eventsUrl: code ? `/api/blind-ranking/rooms/${encoded}/events` : "",
    token: playerToken,
    enabled: tokenChecked && Boolean(playerToken) && Boolean(code),
    onAuthInvalid: handleAuthInvalid,
  });

  const joinUrl = useMemo(() => {
    if (typeof window === "undefined") return "";
    return `${window.location.origin}/games/blind-ranking/${code}`;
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
    async (action: BlindRankingActionPayload) => {
      if (!playerToken) return;
      setActionError(null);
      setIsActing(true);
      try {
        const res = await fetch(`/api/blind-ranking/rooms/${encoded}/action`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-room-token": playerToken,
          },
          body: JSON.stringify({ action }),
        });
        const payload = (await res.json()) as
          | (BlindRankingPlayerView & { error?: string })
          | { left: true; error?: string };
        if (!res.ok) {
          throw new Error(
            ("error" in payload && payload.error) ||
              "No se pudo realizar la acción."
          );
        }
        if ("left" in payload && payload.left) {
          setClientStorageItem(storageKey, null);
          router.push("/games/blind-ranking");
          return;
        }
        setData(payload as BlindRankingPlayerView);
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
      const res = await fetch(`/api/blind-ranking/rooms/${encoded}/join`, {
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
        <TopNav title={`Blind Ranking · ${code}`} showBackToLobby />
        <div className="flex flex-1 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" />
        </div>
      </div>
    );
  }

  if (!playerToken) {
    return (
      <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
        <TopNav title={`Blind Ranking · ${code}`} showBackToLobby />
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-8">
          <form
            onSubmit={handleJoin}
            className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm"
          >
            <span className="inline-flex items-center rounded-lg bg-[#18181B] px-3 py-1 font-mono text-sm font-bold tracking-widest text-white">
              {code}
            </span>
            <h1 className="mt-4 text-xl font-bold tracking-tight text-[#09090B]">
              Entrar a Blind Ranking
            </h1>
            <p className="mt-1 text-xs text-[#71717A]">
              Escribe tu nombre para armar tu ranking a ciegas con el grupo.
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
        <TopNav title={`Blind Ranking · ${code}`} showBackToLobby />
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
                router.push("/games/blind-ranking");
              }}
              className="mt-5 inline-flex items-center justify-center rounded-lg bg-[#18181B] px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800"
            >
              Volver a Blind Ranking
            </button>
          </div>
        </main>
      </div>
    );
  }

  const updateConfig = (patch: Partial<BlindRankingConfig>) => {
    sendAction({ type: "update_config", config: patch });
  };

  const needed = room.config.slotsCount;

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <TopNav
        title={`Blind Ranking · ${room.code}`}
        showBackToLobby
        onResetGame={
          room.phase !== "lobby" && room.me.isCreator
            ? () => sendAction({ type: "reset_to_lobby" })
            : undefined
        }
        resetLabel="Volver al Lobby"
      />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 sm:px-6">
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
            <span className="rounded-full border border-zinc-200 bg-[#F8FAFC] px-2.5 py-0.5 text-xs font-medium text-[#09090B]">
              Top {room.config.slotsCount}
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
          <GameHowToPlay gameId="blind_ranking" className="mb-4" />
        ) : null}

        {/* LOBBY */}
        {room.phase === "lobby" ? (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="space-y-5 lg:col-span-5">
              <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium text-[#71717A]">
                      Invitar amigos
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
                      alt={`QR sala ${room.code}`}
                      className="h-36 w-36 rounded-lg border border-zinc-200 bg-white p-1.5"
                    />
                  ) : null}
                  <p className="mt-2 max-w-full truncate font-mono text-[11px] text-[#71717A]">
                    {joinUrl}
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-[#2563EB]" />
                    <h2 className="text-sm font-semibold text-[#09090B]">
                      Jugadores ({room.players.length} / 12)
                    </h2>
                  </div>
                </div>

                <ul className="mt-3 divide-y divide-zinc-100">
                  {room.players.map((p) => (
                    <li
                      key={p.id}
                      className="flex items-center justify-between py-2.5"
                    >
                      <span className="text-sm font-medium text-[#09090B]">
                        {p.name}
                        {p.id === room.me.id ? " (Tú)" : ""}
                      </span>
                      <div className="flex items-center gap-2">
                        {p.isCreator ? (
                          <span className="rounded-full bg-[#F8FAFC] px-2 py-0.5 text-[10px] font-medium text-[#71717A]">
                            Anfitrión
                          </span>
                        ) : null}
                        {room.me.isCreator && p.id !== room.me.id ? (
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
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="space-y-5 lg:col-span-7">
              {room.me.isCreator ? (
                <ImpostorThemeSelector
                  currentThemeLabel={room.themeLabel}
                  wordPoolCount={room.wordPoolCount}
                  includeMimicryCategory
                  mimicryDescription="Categorías variadas para ordenar del 1 al 5 o del 1 al 10 a ciegas, sin saber qué viene después."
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
                    ({room.wordPoolCount} elementos)
                  </p>
                </div>
              )}

              <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
                <h2 className="border-b border-zinc-100 pb-3 text-sm font-semibold text-[#09090B]">
                  Reglas del Ranking
                </h2>

                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-[#71717A]">
                      Tamaño del Ranking
                    </label>
                    <div className="mt-1.5 grid grid-cols-2 gap-2">
                      {([5, 10] as const).map((count) => (
                        <button
                          key={count}
                          type="button"
                          disabled={!room.me.isCreator}
                          onClick={() => updateConfig({ slotsCount: count })}
                          className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
                            room.config.slotsCount === count
                              ? "border-[#2563EB] bg-blue-50 text-[#2563EB]"
                              : "border-zinc-200 bg-white text-[#09090B]"
                          } disabled:cursor-default`}
                        >
                          Top {count}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#71717A]">
                      Orden de Cartas
                    </label>
                    <div className="mt-1.5 grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={!room.me.isCreator}
                        onClick={() => updateConfig({ deckMode: "shared" })}
                        className={`rounded-lg border px-2.5 py-2 text-xs font-semibold ${
                          room.config.deckMode === "shared"
                            ? "border-[#2563EB] bg-blue-50 text-[#2563EB]"
                            : "border-zinc-200 bg-white text-[#09090B]"
                        } disabled:cursor-default`}
                      >
                        Mismo orden
                      </button>
                      <button
                        type="button"
                        disabled={!room.me.isCreator}
                        onClick={() => updateConfig({ deckMode: "random" })}
                        className={`rounded-lg border px-2.5 py-2 text-xs font-semibold ${
                          room.config.deckMode === "random"
                            ? "border-[#2563EB] bg-blue-50 text-[#2563EB]"
                            : "border-zinc-200 bg-white text-[#09090B]"
                        } disabled:cursor-default`}
                      >
                        Distinto por jugador
                      </button>
                    </div>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-[#71717A]">
                      Criterio de Ranking
                    </label>
                    <input
                      type="text"
                      disabled={!room.me.isCreator}
                      value={room.config.criterion}
                      onChange={(e) =>
                        updateConfig({ criterion: e.target.value })
                      }
                      placeholder="Ej: Favoritos / Más roto / Peor a mejor"
                      className="mt-1.5 w-full rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-2 text-xs text-[#09090B] focus:border-[#2563EB] focus:bg-white focus:outline-none disabled:opacity-75"
                    />
                  </div>
                </div>

                {room.me.isCreator ? (
                  <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-4">
                    <span className="text-xs text-[#71717A]">
                      {isPoolLoading
                        ? "Cargando temática seleccionada…"
                        : room.players.length < 2
                          ? "Esperando al menos 2 jugadores…"
                          : room.wordPoolCount < needed
                            ? `Necesitas al menos ${needed} elementos cargados.`
                            : `Todo listo (${room.players.length} jugadores).`}
                    </span>
                    <button
                      type="button"
                      disabled={
                        isActing ||
                        isPoolLoading ||
                        room.players.length < 2 ||
                        room.wordPoolCount < needed
                      }
                      onClick={() => sendAction({ type: "start_match" })}
                      className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-500"
                    >
                      <Play className="h-4 w-4" />
                      <span>
                        {isPoolLoading ? "Cargando…" : `¡Iniciar Top ${needed}!`}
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

        {/* PLAYING */}
        {room.phase === "playing" ? (
          <div className="space-y-4">
            {/* Live progress pills */}
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 py-3 shadow-sm">
              <span className="text-xs font-semibold text-[#71717A]">
                Progreso:
              </span>
              {room.players.map((p) => (
                <span
                  key={p.id}
                  className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                    p.finished
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                      : p.id === room.me.id
                        ? "border-blue-200 bg-blue-50 text-[#2563EB]"
                        : "border-zinc-200 bg-[#F8FAFC] text-[#09090B]"
                  }`}
                >
                  {p.name}: {p.placedCount}/{needed}
                  {p.finished ? " ✓" : ""}
                </span>
              ))}
            </div>

            {room.me.finished ? (
              <div className="rounded-xl border border-zinc-200 bg-white p-6 text-center shadow-sm">
                <ListOrdered className="mx-auto h-8 w-8 text-[#2563EB]" />
                <h2 className="mt-3 text-lg font-bold text-[#09090B]">
                  ¡Ya completaste tu Top {needed}!
                </h2>
                <p className="mt-1 text-xs text-[#71717A]">
                  Esperando a que los demás terminen para revelar y comparar
                  todas las listas…
                </p>
              </div>
            ) : (
              <BlindRankingBoard
                currentItem={room.me.currentItem}
                slots={room.me.slots}
                placedCount={room.me.placedCount}
                criterion={room.config.criterion}
                disabled={isActing}
                onPlaceInSlot={(slotIndex) =>
                  sendAction({ type: "place_item", slotIndex })
                }
              />
            )}
          </div>
        ) : null}

        {/* FINISHED: Side-by-Side Comparison */}
        {room.phase === "finished" ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white px-5 py-4 shadow-sm">
              <div>
                <h1 className="text-xl font-bold text-[#09090B]">
                  Comparación Final · Top {needed}
                </h1>
                <p className="text-xs text-[#71717A]">
                  {room.themeLabel} · Criterio: {room.config.criterion}
                </p>
              </div>

              {room.me.isCreator ? (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={isActing}
                    onClick={() => sendAction({ type: "start_match" })}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    <Play className="h-3.5 w-3.5" />
                    <span>Otra Ronda</span>
                  </button>
                  <button
                    type="button"
                    disabled={isActing}
                    onClick={() => sendAction({ type: "reset_to_lobby" })}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-4 py-2 text-xs font-semibold text-[#09090B] hover:bg-zinc-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Cambiar Tema</span>
                  </button>
                </div>
              ) : null}
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {room.players.map((p) => {
                const votedThis = room.me.votedDisasterForId === p.id;
                return (
                  <div
                    key={p.id}
                    className="flex flex-col justify-between rounded-xl border border-zinc-200 bg-white p-5 shadow-sm"
                  >
                    <div>
                      <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
                        <h2 className="text-sm font-bold text-[#09090B]">
                          {p.name}
                          {p.id === room.me.id ? " (Tú)" : ""}
                        </h2>
                        {p.disasterVotes > 0 ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                            <Flame className="h-3 w-3" />
                            {p.disasterVotes} voto(s) desastre
                          </span>
                        ) : null}
                      </div>

                      <div className="mt-3 space-y-2">
                        {(p.slots ?? []).map((item, idx) => (
                          <div
                            key={idx}
                            className="flex items-center gap-2.5 rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-2"
                          >
                            <span
                              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded text-[11px] font-bold ${
                                idx === 0
                                  ? "bg-[#2563EB] text-white"
                                  : "border border-zinc-200 bg-white text-[#09090B]"
                              }`}
                            >
                              #{idx + 1}
                            </span>
                            {item?.imageUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={item.imageUrl}
                                alt={item.name}
                                className="h-7 w-7 shrink-0 rounded object-cover"
                              />
                            ) : null}
                            <div className="min-w-0">
                              <p className="truncate text-xs font-semibold text-[#09090B]">
                                {item?.name ?? "—"}
                              </p>
                              <p className="truncate text-[10px] text-[#71717A]">
                                {item?.franchise ?? ""}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={isActing}
                      onClick={() =>
                        sendAction({
                          type: "vote_disaster",
                          targetPlayerId: p.id,
                        })
                      }
                      className={`mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                        votedThis
                          ? "border-amber-300 bg-amber-50 text-amber-800"
                          : "border-zinc-200 bg-white text-[#71717A] hover:bg-zinc-50 hover:text-[#09090B]"
                      }`}
                    >
                      <Flame className="h-3.5 w-3.5" />
                      <span>
                        {votedThis
                          ? "Votado como peor desastre"
                          : "Votar peor desastre"}
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}
      </main>
    </div>
  );
}
