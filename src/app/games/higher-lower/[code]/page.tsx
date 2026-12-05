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
  Swords,
  Trash2,
  Trophy,
} from "lucide-react";
import { TopNav } from "@/components/layout/TopNav";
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
        error?: string;
      };
      if (!res.ok || !payload.playerToken) {
        throw new Error(payload.error || "No se pudo unir a la sala.");
      }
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
              Unirse al Duelo 1v1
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

  const categoryMeta = getCategoryMeta(room.config.categoryId);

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
                {categoryMeta.label}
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
            {room.phase === "lobby" ? (
              <button
                type="button"
                disabled={isActing}
                onClick={() => sendAction({ type: "leave" })}
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium text-[#71717A] hover:bg-zinc-50 hover:text-[#09090B]"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Salir</span>
              </button>
            ) : null}
          </div>
        </div>

        {actionError ? (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700">
            {actionError}
          </div>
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
                      Jugadores (1v1)
                    </h2>
                  </div>
                  <span className="rounded-full bg-[#F8FAFC] px-2.5 py-0.5 text-xs font-semibold text-[#09090B]">
                    {room.opponent ? "2 / 2" : "1 / 2"}
                  </span>
                </div>

                <div className="mt-3 space-y-2.5">
                  <div className="flex items-center justify-between rounded-lg border border-blue-200 bg-blue-50/40 px-3.5 py-2.5">
                    <span className="text-sm font-semibold text-[#09090B]">
                      {room.me.name} (Tú)
                    </span>
                    <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#2563EB]">
                      Listo
                    </span>
                  </div>

                  {room.opponent ? (
                    <div className="flex items-center justify-between rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3.5 py-2.5">
                      <span className="text-sm font-semibold text-[#09090B]">
                        {room.opponent.name}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                          Conectado
                        </span>
                        {room.me.isCreator ? (
                          <button
                            type="button"
                            onClick={() =>
                              sendAction({ type: "kick_opponent" })
                            }
                            className="rounded p-1 text-zinc-400 hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        ) : null}
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-lg border border-dashed border-zinc-300 bg-[#F8FAFC] px-3.5 py-4 text-center text-xs text-[#71717A]">
                      Esperando rival con el código{" "}
                      <strong className="font-mono text-[#09090B]">
                        {room.code}
                      </strong>
                      …
                    </div>
                  )}
                </div>
              </div>

              <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium text-[#71717A]">
                      Invitar rival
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

                {!room.opponent ? (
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
              <h2 className="border-b border-zinc-100 pb-3 text-sm font-semibold text-[#09090B]">
                Categoría y Reglas
              </h2>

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

              <div className="mt-5">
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

              {room.me.isCreator ? (
                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-4">
                  <span className="text-xs text-[#71717A]">
                    {!room.opponent
                      ? "Esperando al segundo jugador…"
                      : "Todo listo para competir."}
                  </span>
                  <button
                    type="button"
                    disabled={isActing || !room.opponent}
                    onClick={() => sendAction({ type: "start_match" })}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-500"
                  >
                    <Play className="h-4 w-4" />
                    <span>¡Iniciar Duelo!</span>
                  </button>
                </div>
              ) : (
                <p className="mt-5 border-t border-zinc-100 pt-4 text-center text-xs text-[#71717A]">
                  Esperando a que {room.opponent?.name} inicie la partida…
                </p>
              )}
            </div>
          </div>
        ) : null}

        {/* PLAYING */}
        {room.phase === "playing" ? (
          <div className="space-y-4">
            {/* Live Rival Progress Bar */}
            {room.opponent ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white px-4 py-3 text-xs shadow-sm">
                <span className="text-[#71717A]">
                  Rival:{" "}
                  <strong className="text-[#09090B]">
                    {room.opponent.name}
                  </strong>
                </span>
                <div className="flex items-center gap-4">
                  <span>
                    Mejor racha:{" "}
                    <strong className="font-mono text-[#09090B]">
                      {room.opponent.bestStreak}
                    </strong>
                  </span>
                  <span>
                    Racha actual:{" "}
                    <strong className="font-mono text-[#2563EB]">
                      {room.opponent.currentStreak}
                    </strong>
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-semibold ${
                      room.opponent.finished
                        ? "bg-zinc-100 text-[#71717A]"
                        : "bg-emerald-50 text-emerald-700"
                    }`}
                  >
                    {room.opponent.finished ? "Terminó" : "Jugando…"}
                  </span>
                </div>
              </div>
            ) : null}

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
                  ({room.me.correctCount} aciertos). Esperando a que{" "}
                  {room.opponent?.name} termine…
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
          <div className="mx-auto max-w-xl rounded-xl border border-zinc-200 bg-white p-6 text-center shadow-sm">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700">
              <Trophy className="h-6 w-6" />
            </div>

            <h1 className="mt-4 text-2xl font-bold text-[#09090B]">
              {room.isTie
                ? "¡Empate Técnico!"
                : room.winnerId === room.me.id
                  ? `¡Ganaste el Duelo, ${room.me.name}!`
                  : `¡Ganó ${room.winnerName}!`}
            </h1>
            <p className="mt-1 text-xs text-[#71717A]">
              Criterio: racha más larga (desempate por aciertos totales).
            </p>

            <div className="mt-5 grid grid-cols-1 gap-3 text-left sm:grid-cols-2">
              <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-4">
                <p className="text-xs font-semibold text-[#2563EB]">
                  {room.me.name} (Tú)
                </p>
                <p className="mt-1 font-mono text-2xl font-bold text-[#09090B]">
                  Racha {room.me.bestStreak}
                </p>
                <p className="text-xs text-[#71717A]">
                  {room.me.correctCount} aciertos totales
                </p>
              </div>

              {room.opponent ? (
                <div className="rounded-xl border border-zinc-200 bg-[#F8FAFC] p-4">
                  <p className="text-xs font-semibold text-[#71717A]">
                    {room.opponent.name}
                  </p>
                  <p className="mt-1 font-mono text-2xl font-bold text-[#09090B]">
                    Racha {room.opponent.bestStreak}
                  </p>
                  <p className="text-xs text-[#71717A]">
                    {room.opponent.correctCount} aciertos totales
                  </p>
                </div>
              ) : null}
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
                Esperando a que {room.opponent?.name} inicie la revancha…
              </p>
            )}
          </div>
        ) : null}
      </main>
    </div>
  );
}
