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
  Copy,
  Flame,
  Heart,
  Loader2,
  LogOut,
  Play,
  RotateCcw,
  Send,
  Shuffle,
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
import { BOMBA_CATEGORY_PACKS } from "@/lib/bombaDatasets";
import {
  BombaActionPayload,
  BombaConfig,
  BombaPlayerView,
} from "@/lib/bombaTypes";
import { playGlobalSound, triggerHaptic } from "@/lib/globalAudio";
import {
  setClientStorageItem,
  useClientStorageItem,
  useSseRoomSync,
} from "@/lib/useImpostorSync";

export default function BombaRoomPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
          <TopNav title="Bomba de Palabras" showBackToLobby />
          <div className="flex flex-1 items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" />
          </div>
        </div>
      }
    >
      <BombaRoomContent />
    </Suspense>
  );
}

function BombaRoomContent() {
  const params = useParams<{ code: string }>();
  const router = useRouter();
  const { party, returnPartyToLobby } = useParty();
  const code = (params.code ?? "").toUpperCase();

  const storageKey = `jogo-bomba-player-${code}`;
  const { value: playerToken, hydrated: tokenChecked } =
    useClientStorageItem(storageKey);

  const [nickname, setNickname] = useState("");
  const [isJoining, setIsJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isActing, setIsActing] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [wordDraft, setWordDraft] = useState("");

  const prevPhaseRef = useRef<string | null>(null);
  const prevIsHolderRef = useRef<boolean>(false);
  const wordInputRef = useRef<HTMLInputElement | null>(null);
  const lastTickRef = useRef<number>(0);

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
  } = useSseRoomSync<BombaPlayerView>({
    fetchUrl: code ? `/api/bomba/rooms/${encoded}` : "",
    eventsUrl: code ? `/api/bomba/rooms/${encoded}/events` : "",
    token: playerToken,
    enabled: tokenChecked && Boolean(playerToken) && Boolean(code),
    onAuthInvalid: handleAuthInvalid,
  });

  const joinUrl = useMemo(() => {
    if (typeof window === "undefined") return "";
    return `${window.location.origin}/games/bomba/${code}`;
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
    async (action: BombaActionPayload, silent = false) => {
      if (!playerToken) return;
      if (!silent) {
        setActionError(null);
        setIsActing(true);
      }
      try {
        const res = await fetch(`/api/bomba/rooms/${encoded}/action`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-room-token": playerToken,
          },
          body: JSON.stringify({ action }),
        });
        const payload = (await res.json()) as BombaPlayerView & {
          error?: string;
        };
        if (!res.ok) {
          throw new Error(payload.error || "No se pudo realizar la acción.");
        }
        if (action.type === "leave") {
          setClientStorageItem(storageKey, null);
          router.push("/games/bomba");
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

  // Escalating tick-tock & server fuse check during active phase
  useEffect(() => {
    if (!room) return;
    const prev = prevPhaseRef.current;
    prevPhaseRef.current = room.phase;

    if (
      prev === "active" &&
      (room.phase === "exploded" || room.phase === "finished")
    ) {
      playGlobalSound("boom");
      triggerHaptic([120, 60, 220]);
    }

    const nowHolder = room.phase === "active" && room.me.isHolder;
    const wasHolder = prevIsHolderRef.current;
    prevIsHolderRef.current = nowHolder;

    if (nowHolder && !wasHolder) {
      playGlobalSound("urgent_tick");
      triggerHaptic([90, 50, 90]);
      setTimeout(() => wordInputRef.current?.focus(), 40);
    }

    if (typeof document !== "undefined") {
      document.title = nowHolder
        ? "¡TIENES LA BOMBA! · Jogo"
        : `Bomba (${room.code}) · Jogo`;
    }
  }, [room]);

  useEffect(() => {
    if (!room || room.phase !== "active") return;

    const fusePoller = setInterval(() => {
      sendAction({ type: "check_fuse" }, true);
    }, 1000);

    const tickLoop = setInterval(() => {
      const now = Date.now();
      const stage = room.fuseStage;
      const gap =
        stage === 3 ? 280 : stage === 2 ? 480 : stage === 1 ? 750 : 1000;
      if (now - lastTickRef.current >= gap) {
        lastTickRef.current = now;
        playGlobalSound(stage >= 2 ? "urgent_tick" : "tick");
        if (stage >= 2 && room.me.isHolder) {
          triggerHaptic(20);
        }
      }
    }, 140);

    return () => {
      clearInterval(fusePoller);
      clearInterval(tickLoop);
    };
  }, [room, sendAction]);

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
      const res = await fetch(`/api/bomba/rooms/${encoded}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });
      const data = (await res.json()) as {
        playerToken?: string;
        view?: BombaPlayerView;
        partySession?: AutoPartySessionPayload;
        error?: string;
      };
      if (!res.ok || !data.playerToken || !data.view) {
        throw new Error(data.error || "No se pudo unir a la sala.");
      }
      playGlobalSound("tap");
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

  const handleUpdateConfig = (partial: Partial<BombaConfig>) => {
    playGlobalSound("tap");
    sendAction({ type: "update_config", config: partial });
  };

  const toggleCategory = (catId: string) => {
    if (!room || !room.me.isCreator) return;
    const current = room.config.categoryIds;
    const next = current.includes(catId)
      ? current.filter((c) => c !== catId)
      : [...current, catId];
    handleUpdateConfig({ categoryIds: next });
  };

  const pickRandomCategory = () => {
    if (!room || !room.me.isCreator) return;
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    const chosen = BOMBA_CATEGORY_PACKS[arr[0] % BOMBA_CATEGORY_PACKS.length];
    if (chosen) {
      handleUpdateConfig({ categoryIds: [chosen.id] });
    }
  };

  const handlePass = (e?: FormEvent) => {
    if (e) e.preventDefault();
    if (!room || !room.me.isHolder || isActing) return;
    playGlobalSound("tap");
    triggerHaptic(15);
    const word = wordDraft.trim();
    setWordDraft("");
    sendAction({ type: "pass_bomb", word: word || undefined });
  };

  if (!tokenChecked || (playerToken && isLoading && !room)) {
    return (
      <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
        <TopNav title={`Bomba · ${code}`} showBackToLobby />
        <div className="flex flex-1 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" />
        </div>
      </div>
    );
  }

  if (!playerToken || !room) {
    return (
      <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
        <TopNav title={`Bomba · ${code}`} showBackToLobby />
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-10">
          <form
            onSubmit={handleJoinSubmit}
            className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm"
          >
            <div className="flex items-center justify-between">
              <span className="rounded-lg bg-[#18181B] px-2.5 py-1 font-mono text-xs font-bold tracking-widest text-white">
                {code}
              </span>
              <span className="text-xs font-medium text-[#71717A]">
                Bomba de Palabras
              </span>
            </div>

            <h1 className="mt-4 text-xl font-bold text-[#09090B]">
              Unirme a la Sala
            </h1>

            {syncError || joinError ? (
              <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {joinError || syncError}
              </div>
            ) : null}

            <label className="mt-4 block text-xs font-semibold text-[#09090B]">
              Tu nombre
            </label>
            <input
              type="text"
              maxLength={20}
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder="Ej. Mariana"
              className="mt-1.5 w-full rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-2.5 text-sm text-[#09090B] focus:border-[#2563EB] focus:bg-white focus:outline-none"
            />

            <button
              type="submit"
              disabled={isJoining}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#18181B] px-4 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-60"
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

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <TopNav title={`Bomba · ${code}`} showBackToLobby />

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
              {isConnected ? "En vivo" : "Reconectando"}
            </span>
            <span className="text-xs font-medium text-[#09090B]">
              {room.me.name} · Ronda {Math.max(1, room.round)}
            </span>
          </div>

          <div className="flex items-center gap-2">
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
          <div className="mt-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-semibold text-amber-900">
            Reconectando a la sala en vivo…
          </div>
        ) : null}

        {actionError ? (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{actionError}</span>
          </div>
        ) : null}

        {room.phase === "lobby" ? (
          <GameHowToPlay gameId="bomba" className="mt-4" />
        ) : null}

        {room.phase === "lobby" ? (
          <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-3">
            <div className="space-y-5 lg:col-span-2">
              <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
                <h2 className="text-base font-bold text-[#09090B]">
                  Configuración de Bomba
                </h2>

                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <p className="text-xs font-semibold text-[#09090B]">
                      Vidas por jugador
                    </p>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      {([1, 3] as const).map((v) => (
                        <button
                          key={v}
                          type="button"
                          disabled={!room.me.isCreator || isActing}
                          onClick={() =>
                            handleUpdateConfig({ livesPerPlayer: v })
                          }
                          className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
                            room.config.livesPerPlayer === v
                              ? "border-[#18181B] bg-[#18181B] text-white"
                              : "border-zinc-200 bg-white text-[#71717A]"
                          }`}
                        >
                          {v} {v === 1 ? "vida" : "vidas"}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="text-xs font-semibold text-[#09090B]">
                      Duración de mecha
                    </p>
                    <div className="mt-2 grid grid-cols-3 gap-2">
                      {(
                        [
                          { id: "fast", label: "Rápida" },
                          { id: "normal", label: "Media" },
                          { id: "long", label: "Larga" },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={!room.me.isCreator || isActing}
                          onClick={() => handleUpdateConfig({ pace: opt.id })}
                          className={`rounded-lg border px-2 py-2 text-xs font-semibold ${
                            room.config.pace === opt.id
                              ? "border-[#18181B] bg-[#18181B] text-white"
                              : "border-zinc-200 bg-white text-[#71717A]"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="mt-5 border-t border-zinc-100 pt-4">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-[#09090B]">
                      Categorías de preguntas
                    </p>
                    {room.me.isCreator ? (
                      <button
                        type="button"
                        disabled={isActing}
                        onClick={pickRandomCategory}
                        className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-[#F8FAFC] px-2.5 py-1 text-xs font-semibold text-[#2563EB] hover:bg-blue-50"
                      >
                        <Shuffle className="h-3 w-3" />
                        <span>Aleatorio</span>
                      </button>
                    ) : null}
                  </div>

                  <div className="mt-2.5 space-y-2">
                    {BOMBA_CATEGORY_PACKS.map((pack) => {
                      const selected = room.config.categoryIds.includes(pack.id);
                      return (
                        <button
                          key={pack.id}
                          type="button"
                          disabled={!room.me.isCreator || isActing}
                          onClick={() => toggleCategory(pack.id)}
                          className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                            selected
                              ? "border-[#2563EB] bg-blue-50/70 text-[#09090B]"
                              : "border-zinc-200 bg-white text-[#71717A]"
                          }`}
                        >
                          <div>
                            <p className="font-semibold text-[#09090B]">
                              {pack.label}
                            </p>
                            <p className="text-[11px] text-[#71717A]">
                              {pack.description}
                            </p>
                          </div>
                          <span className="ml-2 font-mono text-[11px] font-semibold">
                            {pack.prompts.length}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Right Panel */}
            <div className="space-y-5">
              <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
                <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#09090B]">
                  <Users className="h-4 w-4 text-[#2563EB]" />
                  Jugadores ({room.players.length}/10)
                </span>

                <div className="mt-3 space-y-2">
                  {room.players.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-2 text-xs"
                    >
                      <span className="font-semibold text-[#09090B]">
                        {p.name}
                        {p.id === room.me.id ? " (Tú)" : ""}
                      </span>
                      {p.isCreator ? (
                        <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold text-[#2563EB]">
                          Anfitrión
                        </span>
                      ) : room.me.isCreator ? (
                        <button
                          type="button"
                          onClick={() =>
                            sendAction({
                              type: "kick_player",
                              playerId: p.id,
                            })
                          }
                          className="text-zinc-400 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      ) : null}
                    </div>
                  ))}
                </div>

                {qrDataUrl ? (
                  <div className="mt-4 flex items-center gap-3 rounded-xl border border-zinc-200 bg-[#F8FAFC] p-3">
                    <img
                      src={qrDataUrl}
                      alt="QR de sala"
                      className="h-20 w-20 rounded-lg border border-zinc-200 bg-white p-1"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="font-mono text-sm font-bold tracking-widest text-[#09090B]">
                        {room.code}
                      </p>
                      <button
                        type="button"
                        onClick={handleCopyLink}
                        className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#09090B] hover:bg-zinc-50"
                      >
                        {copiedLink ? (
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        <span>{copiedLink ? "Copiado" : "Copiar enlace"}</span>
                      </button>
                    </div>
                  </div>
                ) : null}

                {room.me.isCreator ? (
                  <button
                    type="button"
                    disabled={
                      isActing ||
                      room.players.length < 2 ||
                      room.config.categoryIds.length === 0
                    }
                    onClick={() => {
                      playGlobalSound("tap");
                      sendAction({ type: "start_match" });
                    }}
                    className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#18181B] px-4 py-3 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
                  >
                    <Play className="h-4 w-4" />
                    <span>Encender la Bomba</span>
                  </button>
                ) : (
                  <div className="mt-4 rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-2.5 text-center text-xs text-[#71717A]">
                    Esperando al anfitrión…
                  </div>
                )}

                {room.me.isCreator &&
                (room.players.length < 2 ||
                  room.config.categoryIds.length === 0) ? (
                  <p className="mt-2 text-center text-[11px] text-[#71717A]">
                    Necesitas al menos 2 jugadores y 1 categoría seleccionada.
                  </p>
                ) : null}
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-5 space-y-5">
            {/* Players strip */}
            <div className="flex flex-wrap gap-2">
              {room.players.map((p) => {
                const isHolder =
                  room.phase === "active" && p.id === room.holderPlayerId;
                return (
                  <div
                    key={p.id}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold ${
                      p.eliminated
                        ? "border-zinc-200 bg-zinc-100 text-zinc-400 line-through"
                        : isHolder
                          ? "border-[#18181B] bg-[#18181B] text-white"
                          : "border-zinc-200 bg-white text-[#09090B]"
                    }`}
                  >
                    <span>
                      {p.name}
                      {p.id === room.me.id ? " (Tú)" : ""}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                        isHolder
                          ? p.id === room.me.id
                            ? "bg-[#DC2626] text-white"
                            : "bg-white/15 text-white"
                          : "hidden"
                      }`}
                    >
                      {p.id === room.me.id ? "¡BOMBA!" : "Tiene bomba"}
                    </span>
                    <span className="inline-flex items-center gap-0.5">
                      {Array.from({ length: room.config.livesPerPlayer }).map(
                        (_, idx) => (
                          <Heart
                            key={idx}
                            className={`h-3 w-3 ${
                              idx < p.lives
                                ? isHolder
                                  ? "fill-red-400 text-red-400"
                                  : "fill-red-500 text-red-500"
                                : "text-zinc-300"
                            }`}
                          />
                        )
                      )}
                    </span>
                  </div>
                );
              })}
            </div>

            {room.phase === "active" ? (
              <div className="space-y-3">
                {room.me.isHolder ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-[#DC2626] bg-[#FEF2F2] px-4 py-3 text-left">
                    <div className="flex items-center gap-2.5">
                      <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#DC2626] text-white">
                        <AlertCircle className="h-4 w-4" />
                      </span>
                      <div>
                        <p className="text-sm font-extrabold text-[#B91C1C]">
                          ¡ES TU TURNO — TIENES LA BOMBA!
                        </p>
                        <p className="text-xs text-[#7F1D1D]">
                          Escribe una respuesta válida de la categoría y pásala rápido.
                        </p>
                      </div>
                    </div>
                    <span className="rounded-md bg-[#DC2626] px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-white">
                      ¡Actúa ya!
                    </span>
                  </div>
                ) : null}

                {room.lastEvent ? (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-center text-xs font-semibold text-amber-900">
                    {room.lastEvent}
                  </div>
                ) : null}

                <div
                  className={`rounded-2xl border bg-white p-6 text-center shadow-sm sm:p-8 ${
                    room.me.isHolder
                      ? "border-2 border-[#DC2626]"
                      : "border-zinc-200"
                  }`}
                >
                <div className="flex items-center justify-between text-xs font-medium text-[#71717A]">
                  <span>Ronda {room.round}</span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-semibold ${
                      room.fuseStage >= 2
                        ? "bg-red-50 text-[#DC2626]"
                        : "bg-[#F8FAFC] text-[#71717A]"
                    }`}
                  >
                    <Flame className="h-3.5 w-3.5" />
                    {room.fuseStage === 0
                      ? "Mecha encendida"
                      : room.fuseStage === 1
                        ? "Avanzando"
                        : room.fuseStage === 2
                          ? "¡Rápido!"
                          : "¡Peligro!"}
                  </span>
                </div>

                <div className="mt-5 rounded-xl border border-zinc-200 bg-[#F8FAFC] px-4 py-5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#71717A]">
                    Categoría
                  </p>
                  <p className="mt-1 text-2xl font-bold text-[#09090B]">
                    {room.currentPrompt}
                  </p>
                </div>

                {room.me.isHolder ? (
                  <form onSubmit={handlePass} className="mt-6 space-y-3">
                    <p className="text-sm font-bold text-[#DC2626]">
                      ¡TIENES LA BOMBA! Responde rápido y pásala:
                    </p>
                    <input
                      ref={wordInputRef}
                      type="text"
                      maxLength={40}
                      value={wordDraft}
                      onChange={(e) => setWordDraft(e.target.value)}
                      placeholder="Palabra opcional (si juegan por voz, déjalo vacío)"
                      className="w-full rounded-lg border-2 border-[#DC2626]/40 bg-[#FEF2F2]/40 px-3 py-2.5 text-sm text-[#09090B] focus:border-[#DC2626] focus:bg-white focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={isActing}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#DC2626] px-6 py-4 text-base font-bold text-white hover:bg-red-700 disabled:opacity-60"
                    >
                      <Send className="h-4 w-4" />
                      <span>Pasar la Bomba</span>
                    </button>
                  </form>
                ) : (
                  <div className="mt-6 py-3">
                    <p className="text-xs text-[#71717A]">
                      La bomba la tiene ahora:
                    </p>
                    <p className="mt-1 text-2xl font-bold text-[#2563EB]">
                      {room.holderName}
                    </p>
                  </div>
                )}

                {room.lastPass &&
                room.lastPass.byPlayerId !== room.me.id &&
                !room.me.eliminated ? (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-200 bg-[#F8FAFC] px-3.5 py-2.5 text-left">
                    <span className="text-xs text-[#71717A]">
                      Última respuesta de{" "}
                      <strong className="text-[#09090B]">
                        {room.lastPass.byPlayerName}
                      </strong>
                      :{" "}
                      <strong className="text-[#09090B]">
                        &ldquo;{room.lastPass.word}&rdquo;
                      </strong>
                    </span>
                    <button
                      type="button"
                      disabled={isActing || room.hasChallengedLastPass}
                      onClick={() => {
                        playGlobalSound("error");
                        sendAction({ type: "challenge_last_pass" });
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#DC2626] hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <AlertCircle className="h-3.5 w-3.5" />
                      <span>
                        {room.hasChallengedLastPass
                          ? `Impugnada (${room.challengeVoteCount}/${room.challengeRequiredCount})`
                          : room.challengeRequiredCount <= 1 || room.me.isCreator
                            ? "No aplica (devolver)"
                            : `No aplica (${room.challengeVoteCount}/${room.challengeRequiredCount})`}
                      </span>
                    </button>
                  </div>
                ) : null}

                {room.usedWords.length > 0 || room.rejectedWords.length > 0 ? (
                  <div className="mt-5 border-t border-zinc-100 pt-4 text-left">
                    <p className="text-xs font-semibold text-[#71717A]">
                      Palabras dichas en esta ronda:
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {room.usedWords.map((w, idx) => (
                        <span
                          key={`u-${w}-${idx}`}
                          className="rounded-md border border-zinc-200 bg-[#F8FAFC] px-2.5 py-1 text-xs font-medium text-[#09090B]"
                        >
                          {w}
                        </span>
                      ))}
                      {room.rejectedWords.map((w, idx) => (
                        <span
                          key={`r-${w}-${idx}`}
                          title="Rechazada por no aplicar"
                          className="rounded-md border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700 line-through"
                        >
                          {w}
                        </span>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
              </div>
            ) : room.phase === "exploded" ? (
              <div className="rounded-2xl border border-red-200 bg-white p-6 text-center shadow-sm sm:p-8">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-[#DC2626]">
                  <Flame className="h-6 w-6" />
                </div>
                <h2 className="mt-3 text-2xl font-bold text-[#09090B]">
                  ¡BOOM! Le explotó a {room.lastVictimName}
                </h2>
                <p className="mt-1 text-sm text-[#71717A]">
                  Perdió 1 corazón.
                </p>

                {room.me.isCreator ? (
                  <button
                    type="button"
                    disabled={isActing}
                    onClick={() => {
                      playGlobalSound("tap");
                      sendAction({ type: "next_round" });
                    }}
                    className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[#18181B] px-6 py-3 text-sm font-semibold text-white hover:bg-zinc-800"
                  >
                    <Play className="h-4 w-4" />
                    <span>Siguiente Ronda</span>
                  </button>
                ) : (
                  <p className="mt-4 text-xs text-[#71717A]">
                    Esperando a que el anfitrión inicie la siguiente ronda…
                  </p>
                )}
              </div>
            ) : (
              <div className="rounded-2xl border border-zinc-200 bg-white p-6 text-center shadow-sm sm:p-8">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-amber-700">
                  <Trophy className="h-6 w-6" />
                </div>
                <h2 className="mt-3 text-2xl font-bold text-[#09090B]">
                  ¡Sobrevivió {room.lastSurvivorName}!
                </h2>
                <p className="mt-1 text-sm text-[#71717A]">
                  Última explosión: {room.lastVictimName} · {room.round}{" "}
                  {room.round === 1 ? "ronda" : "rondas"}.
                </p>

                {room.me.isCreator ? (
                  <div className="mt-6 flex flex-wrap justify-center gap-3">
                    <button
                      type="button"
                      disabled={isActing}
                      onClick={() => {
                        playGlobalSound("tap");
                        sendAction({ type: "start_match" });
                      }}
                      className="inline-flex items-center gap-2 rounded-lg bg-[#18181B] px-5 py-2.5 text-xs font-semibold text-white hover:bg-zinc-800"
                    >
                      <Play className="h-3.5 w-3.5" />
                      <span>Revancha rápida</span>
                    </button>
                    <button
                      type="button"
                      disabled={isActing}
                      onClick={() => sendAction({ type: "reset_to_lobby" })}
                      className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-5 py-2.5 text-xs font-semibold text-[#09090B] hover:bg-zinc-50"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Volver al Lobby</span>
                    </button>
                  </div>
                ) : null}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
