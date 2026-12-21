"use client";

import {
  FormEvent,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useParams, useRouter } from "next/navigation";
import QRCode from "qrcode";
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Coins,
  Copy,
  Gavel,
  Loader2,
  Lock,
  LogOut,
  Play,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Swords,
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
import { ItemThumbnail } from "@/components/torneos/DraftCard";
import { ImpostorWordItem } from "@/lib/impostorTypes";
import {
  SubastaActionPayload,
  SubastaConfig,
  SubastaPick,
  SubastaPlayerView,
} from "@/lib/subastaTypes";
import {
  setClientStorageItem,
  useClientStorageItem,
  useSseRoomSync,
} from "@/lib/useImpostorSync";

const BUDGET_OPTIONS: Array<500 | 1000 | 2000> = [500, 1000, 2000];
const TEAM_SIZE_OPTIONS: Array<3 | 5 | 7> = [3, 5, 7];

export default function SubastaRoomPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
          <TopNav title="Subasta de Equipos" showBackToLobby />
          <div className="flex flex-1 items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" />
          </div>
        </div>
      }
    >
      <SubastaRoomContent />
    </Suspense>
  );
}

function SubastaRoomContent() {
  const params = useParams<{ code: string }>();
  const router = useRouter();
  const { party, returnPartyToLobby } = useParty();
  const code = (params.code ?? "").toUpperCase();

  const storageKey = `jogo-subasta-player-${code}`;
  const { value: playerToken, hydrated: tokenChecked } =
    useClientStorageItem(storageKey);

  // Join form
  const [nickname, setNickname] = useState("");
  const [isJoining, setIsJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);

  // QR + copy link
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  // Bidding input state
  const [bidDraftByRound, setBidDraftByRound] = useState<
    Record<number, number>
  >({});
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
  } = useSseRoomSync<SubastaPlayerView>({
    fetchUrl: code ? `/api/subasta/rooms/${encoded}` : "",
    eventsUrl: code ? `/api/subasta/rooms/${encoded}/events` : "",
    token: playerToken,
    enabled: tokenChecked && Boolean(playerToken) && Boolean(code),
    onAuthInvalid: handleAuthInvalid,
  });

  const joinUrl = useMemo(() => {
    if (typeof window === "undefined") return "";
    return `${window.location.origin}/games/subasta/${code}`;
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
      const res = await fetch(`/api/subasta/rooms/${encoded}/join`, {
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
        err instanceof Error ? err.message : "Error al entrar a la subasta."
      );
    } finally {
      setIsJoining(false);
    }
  };

  const sendAction = useCallback(
    async (action: SubastaActionPayload) => {
      if (!playerToken) return;
      setActionError(null);
      setIsActing(true);
      try {
        const res = await fetch(`/api/subasta/rooms/${encoded}/action`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-room-token": playerToken,
          },
          body: JSON.stringify({ action }),
        });
        const payload = (await res.json()) as
          | (SubastaPlayerView & { error?: string })
          | { left: true; error?: string };
        if (!res.ok) {
          throw new Error(
            ("error" in payload && payload.error) ||
              "No se pudo ejecutar la acción."
          );
        }
        if ("left" in payload && payload.left) {
          setClientStorageItem(storageKey, null);
          router.push("/games/subasta");
          return;
        }
        setData(payload as SubastaPlayerView);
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

  const handleApplyPool = useCallback(
    async (themeLabel: string, items: ImpostorWordItem[]) => {
      await sendAction({
        type: "update_config",
        themeLabel,
        wordPool: items,
      });
    },
    [sendAction]
  );

  const handleUpdateConfig = (partial: Partial<SubastaConfig>) => {
    sendAction({ type: "update_config", config: partial });
  };

  if (!tokenChecked || (playerToken && isLoading)) {
    return (
      <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
        <TopNav title={`Subasta · ${code}`} showBackToLobby />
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
        <TopNav title={`Subasta · ${code}`} showBackToLobby />
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-8">
          <form
            onSubmit={handleJoin}
            className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm"
          >
            <span className="inline-flex items-center rounded-lg bg-[#18181B] px-3 py-1 font-mono text-sm font-bold tracking-widest text-white">
              {code}
            </span>
            <h1 className="mt-4 text-xl font-bold tracking-tight text-[#09090B]">
              Entrar a la Subasta
            </h1>
            <p className="mt-1 text-xs text-[#71717A]">
              Escribe tu nombre para recibir tu presupuesto inicial y fichar tu
              equipo.
            </p>

            {joinError ? (
              <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {joinError}
              </p>
            ) : null}

            <div className="mt-4">
              <label
                htmlFor="subasta-player-name"
                className="block text-xs font-medium text-[#09090B]"
              >
                Tu nombre
              </label>
              <input
                id="subasta-player-name"
                type="text"
                maxLength={20}
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="Ej: Mateo"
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
                <span>Unirme a la Subasta</span>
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
        <TopNav title={`Subasta · ${code}`} showBackToLobby />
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
                router.push("/games/subasta");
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

  const minTurnBid =
    room.highestBidderId !== null ? room.highestBid + 1 : 0;
  const defaultTurnBid =
    room.highestBidderId !== null
      ? Math.min(room.me.budget, room.highestBid + 25)
      : Math.min(room.me.budget, 100);
  const defaultSecretBid = Math.min(room.me.budget, 100);

  const currentBidAmount = Math.max(
    0,
    Math.min(
      room.me.budget,
      bidDraftByRound[room.round] ??
        (room.config.bidMode === "turns" ? defaultTurnBid : defaultSecretBid)
    )
  );

  const setBidAmount = (val: number) => {
    const clamped = Math.max(0, Math.min(room.me.budget, Math.floor(val)));
    setBidDraftByRound((prev) => ({ ...prev, [room.round]: clamped }));
  };

  const minRequiredPool = room.config.teamSize * 2;
  const canStart =
    !isPoolLoading &&
    room.players.length >= 2 &&
    room.wordPoolCount >= minRequiredPool;

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <TopNav title={`Subasta · ${code}`} showBackToLobby />

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 py-6 sm:px-6">
        {/* Top Room Strip */}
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
            <span className="hidden text-zinc-300 sm:inline">|</span>
            <span className="text-xs font-medium text-[#09090B]">
              {room.me.name} ·{" "}
              <span className="font-semibold text-[#2563EB]">
                ${room.me.budget}
              </span>
            </span>
          </div>

          <div className="flex items-center gap-2">
            {room.phase !== "lobby" && room.me.isCreator ? (
              <button
                type="button"
                onClick={() => sendAction({ type: "reset_to_lobby" })}
                disabled={isActing}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-[#71717A] hover:bg-zinc-50 hover:text-[#09090B]"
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
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-[#71717A] hover:border-red-200 hover:bg-red-50 hover:text-red-700"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>{party?.me.isLeader ? "Cambiar juego" : "Salir"}</span>
              </button>
            ) : null}
          </div>
        </div>

        {actionError ? (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
            {actionError}
          </div>
        ) : null}

        {room.phase === "lobby" ? (
          <GameHowToPlay gameId="subasta" className="mt-4" />
        ) : null}

        {/* ==================== LOBBY ==================== */}
        {room.phase === "lobby" ? (
          <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="flex flex-col gap-5 lg:col-span-7">
              {room.me.isCreator ? (
                <ImpostorThemeSelector
                  currentThemeLabel={room.themeLabel}
                  wordPoolCount={room.wordPoolCount}
                  onApplyPool={handleApplyPool}
                  onLoadingChange={setIsPoolLoading}
                />
              ) : (
                <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#09090B]">
                    <Sparkles className="h-4 w-4 text-[#2563EB]" />
                    <span>Temática de la Subasta</span>
                  </div>
                  <p className="mt-2 text-sm font-medium text-[#09090B]">
                    {room.wordPoolCount > 0
                      ? `${room.themeLabel} (${room.wordPoolCount} personajes)`
                      : "El anfitrión está eligiendo la temática…"}
                  </p>
                </div>
              )}

              <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
                <h2 className="text-sm font-semibold text-[#09090B]">
                  Reglas de la Subasta
                </h2>

                {/* Bid Mode */}
                <div className="mt-4">
                  <p className="text-xs font-medium text-[#71717A]">
                    Modalidad de puja
                  </p>
                  <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <button
                      type="button"
                      disabled={!room.me.isCreator || isActing}
                      onClick={() =>
                        handleUpdateConfig({ bidMode: "secret" })
                      }
                      className={`rounded-lg border p-3 text-left transition-colors ${
                        room.config.bidMode === "secret"
                          ? "border-[#2563EB] bg-blue-50/50"
                          : "border-zinc-200 bg-white hover:border-zinc-300"
                      }`}
                    >
                      <p className="text-xs font-semibold text-[#09090B]">
                        Puja Secreta (Sobre Cerrado)
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#71717A]">
                        Ambos ofertan en secreto al mismo tiempo; gana la oferta
                        más alta.
                      </p>
                    </button>

                    <button
                      type="button"
                      disabled={!room.me.isCreator || isActing}
                      onClick={() => handleUpdateConfig({ bidMode: "turns" })}
                      className={`rounded-lg border p-3 text-left transition-colors ${
                        room.config.bidMode === "turns"
                          ? "border-[#2563EB] bg-blue-50/50"
                          : "border-zinc-200 bg-white hover:border-zinc-300"
                      }`}
                    >
                      <p className="text-xs font-semibold text-[#09090B]">
                        Puja Abierta por Turnos
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#71717A]">
                        Sube la puja turno a turno hasta que uno de los dos se
                        retire.
                      </p>
                    </button>
                  </div>
                </div>

                {/* Budget & Team Size */}
                <div className="mt-4 grid grid-cols-1 gap-4 border-t border-zinc-100 pt-4 sm:grid-cols-2">
                  <div>
                    <p className="text-xs font-medium text-[#09090B]">
                      Presupuesto inicial
                    </p>
                    <div className="mt-2 flex gap-1.5">
                      {BUDGET_OPTIONS.map((b) => (
                        <button
                          key={b}
                          type="button"
                          disabled={!room.me.isCreator || isActing}
                          onClick={() =>
                            handleUpdateConfig({ startingBudget: b })
                          }
                          className={`flex-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                            room.config.startingBudget === b
                              ? "border-[#18181B] bg-[#18181B] text-white"
                              : "border-zinc-200 bg-white text-[#71717A] hover:text-[#09090B]"
                          }`}
                        >
                          ${b}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="text-xs font-medium text-[#09090B]">
                      Tamaño del equipo
                    </p>
                    <div className="mt-2 flex gap-1.5">
                      {TEAM_SIZE_OPTIONS.map((size) => (
                        <button
                          key={size}
                          type="button"
                          disabled={!room.me.isCreator || isActing}
                          onClick={() => handleUpdateConfig({ teamSize: size })}
                          className={`flex-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                            room.config.teamSize === size
                              ? "border-[#18181B] bg-[#18181B] text-white"
                              : "border-zinc-200 bg-white text-[#71717A] hover:text-[#09090B]"
                          }`}
                        >
                          {size} picks
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Players + QR + Start */}
            <div className="flex flex-col gap-5 lg:col-span-5">
              <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-[#2563EB]" />
                    <h2 className="text-sm font-semibold text-[#09090B]">
                      Jugadores ({room.players.length}/6)
                    </h2>
                  </div>
                  <span className="text-[11px] font-medium text-[#71717A]">
                    2 a 6 jugadores
                  </span>
                </div>

                <div className="mt-3 max-h-60 space-y-2 overflow-y-auto pr-1">
                  {room.players.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-2.5"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-[#09090B]">
                          {p.name}
                          {p.isMe ? " (Tú)" : ""}
                        </span>
                        {p.isCreator ? (
                          <span className="rounded bg-zinc-200 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-700">
                            Anfitrión
                          </span>
                        ) : null}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-[#2563EB]">
                          ${room.config.startingBudget}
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
                            title="Expulsar jugador"
                            className="rounded p-1 text-zinc-400 hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        ) : null}
                      </div>
                    </div>
                  ))}

                  {room.players.length < 2 ? (
                    <div className="rounded-lg border border-dashed border-zinc-300 bg-[#F8FAFC] px-3 py-3 text-center text-xs text-[#71717A]">
                      Esperando a que entren más jugadores…
                    </div>
                  ) : null}
                </div>

                {room.players.length < 6 ? (
                  <div className="mt-5 border-t border-zinc-100 pt-4">
                    <p className="text-xs font-medium text-[#71717A]">
                      Comparte el código o QR con tus amigos
                    </p>
                    <div className="mt-3 flex items-center gap-4">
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
                          className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-[#09090B] hover:bg-zinc-50"
                        >
                          {copiedLink ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-600" />
                              <span>Enlace copiado</span>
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

                {room.me.isCreator ? (
                  <button
                    type="button"
                    disabled={isActing || !canStart}
                    onClick={() => sendAction({ type: "start_match" })}
                    className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#18181B] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-zinc-800 disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-500"
                  >
                    {isActing || isPoolLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Play className="h-4 w-4" />
                    )}
                    <span>
                      {isPoolLoading
                        ? "Cargando temática…"
                        : room.players.length < 2
                          ? "Esperando jugadores (mín. 2)…"
                          : room.wordPoolCount === 0
                            ? "Elige una temática o Aleatorio…"
                            : room.wordPoolCount < minRequiredPool
                              ? `Faltan personajes (mín. ${minRequiredPool})…`
                              : "Iniciar Subasta"}
                    </span>
                  </button>
                ) : (
                  <p className="mt-5 rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-2.5 text-center text-xs font-medium text-[#71717A]">
                    Esperando a que {room.creatorName} inicie la subasta…
                  </p>
                )}
              </div>
            </div>
          </div>
        ) : null}

        {/* ==================== BIDDING & ROUND RESULT ==================== */}
        {room.phase === "bidding" || room.phase === "round_result" ? (
          <div className="mt-5 space-y-5">
            {/* Budgets & Progress Strip */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {room.players.map((p) => (
                <BudgetHeaderCard
                  key={p.id}
                  label={p.isMe ? `${p.name} (Tú)` : p.name}
                  budget={p.budget}
                  maxBudget={room.config.startingBudget}
                  picksCount={p.picks.length}
                  teamSize={room.config.teamSize}
                  highlight={Boolean(p.isMe)}
                />
              ))}
            </div>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              {/* Featured Auction Character Card */}
              <div className="lg:col-span-5">
                {room.currentCharacter ? (
                  <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm">
                    <div className="flex items-center justify-between border-b border-zinc-100 px-4 py-2.5">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#09090B]">
                        <Gavel className="h-3.5 w-3.5 text-[#2563EB]" />
                        <span>Lote #{room.round}</span>
                      </span>
                      <span className="rounded-md bg-[#F4F4F5] px-2 py-0.5 text-[11px] font-medium text-[#71717A]">
                        {room.currentCharacter.franchise}
                      </span>
                    </div>

                    <div className="aspect-[4/4.2] w-full border-b border-zinc-100 bg-[#F8FAFC]">
                      <ItemThumbnail
                        item={room.currentCharacter}
                        className="h-full w-full"
                      />
                    </div>

                    <div className="p-4">
                      <h2 className="text-xl font-bold tracking-tight text-[#09090B]">
                        {room.currentCharacter.name}
                      </h2>
                      {room.currentCharacter.subtitle ? (
                        <p className="mt-0.5 text-xs text-[#71717A]">
                          {room.currentCharacter.subtitle}
                        </p>
                      ) : null}
                    </div>
                  </div>
                ) : null}
              </div>

              {/* Bidding / Result Panel */}
              <div className="flex flex-col gap-5 lg:col-span-7">
                {room.phase === "bidding" ? (
                  <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
                    {/* Solo-claim finish mode when one player already hit 5 picks */}
                    {room.soloClaimPlayerId ? (
                      room.soloClaimPlayerId === room.me.id ? (
                        <div className="space-y-4">
                          <div className="rounded-lg border border-blue-200 bg-blue-50/70 p-3.5 text-xs text-[#09090B]">
                            <p className="font-semibold text-[#2563EB]">
                              Los demás jugadores ya completaron sus equipos de{" "}
                              {room.config.teamSize}.
                            </p>
                            <p className="mt-1 text-[#71717A]">
                              Te falta(n){" "}
                              {room.config.teamSize - room.me.picks.length}{" "}
                              cupo(s): no puedes saltar — ¡lo que toca toca!
                              Ficha este personaje por $0 para completar tu
                              equipo.
                            </p>
                          </div>

                          <div className="flex flex-wrap gap-2.5">
                            <button
                              type="button"
                              disabled={isActing}
                              onClick={() =>
                                sendAction({ type: "claim_solo_pick" })
                              }
                              className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#18181B] px-4 py-3 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
                            >
                              <Check className="h-4 w-4" />
                              <span>Fichar ($0) · Lo que toca toca</span>
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="rounded-xl border border-zinc-200 bg-[#F8FAFC] p-5 text-center">
                          <CheckCircle2 className="mx-auto h-7 w-7 text-emerald-600" />
                          <h3 className="mt-2 text-sm font-bold text-[#09090B]">
                            ¡Tu equipo de {room.config.teamSize} está completo!
                          </h3>
                          <p className="mt-1 text-xs text-[#71717A]">
                            Esperando a que los demás jugadores completen sus
                            cupos restantes…
                          </p>
                        </div>
                      )
                    ) : room.config.bidMode === "secret" ? (
                      /* SECRET BIDDING */
                      room.me.hasSubmittedSecretBid ? (
                        <div className="rounded-xl border border-zinc-200 bg-[#F8FAFC] p-5 text-center">
                          <Lock className="mx-auto h-6 w-6 text-[#2563EB]" />
                          <h3 className="mt-2 text-base font-bold text-[#09090B]">
                            Oferta secreta sellada: ${room.me.mySecretBid}
                          </h3>
                          <p className="mt-1 text-xs text-[#71717A]">
                            Esperando ofertas de:{" "}
                            {room.players
                              .filter(
                                (p) =>
                                  p.needsMorePicks && !p.hasSubmittedSecretBid
                              )
                              .map((p) => p.name)
                              .join(", ") || "resolviendo subasta…"}
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-4">
                          <div className="flex items-center justify-between">
                            <div>
                              <h3 className="text-sm font-semibold text-[#09090B]">
                                Tu Puja Secreta
                              </h3>
                              <p className="text-xs text-[#71717A]">
                                Presupuesto disponible:{" "}
                                <span className="font-semibold text-[#09090B]">
                                  ${room.me.budget}
                                </span>
                              </p>
                            </div>
                            <span className="rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-1.5 font-mono text-lg font-bold text-[#2563EB]">
                              ${currentBidAmount}
                            </span>
                          </div>

                          <input
                            type="range"
                            min={0}
                            max={room.me.budget}
                            step={5}
                            value={currentBidAmount}
                            onChange={(e) => setBidAmount(Number(e.target.value))}
                            disabled={room.me.budget === 0}
                            className="w-full accent-[#2563EB]"
                          />

                          <div className="flex flex-wrap gap-1.5">
                            {[0, 50, 100, 200, 350, room.me.budget]
                              .filter(
                                (v, i, arr) =>
                                  v <= room.me.budget && arr.indexOf(v) === i
                              )
                              .map((preset) => (
                                <button
                                  key={preset}
                                  type="button"
                                  onClick={() => setBidAmount(preset)}
                                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                                    currentBidAmount === preset
                                      ? "border-[#18181B] bg-[#18181B] text-white"
                                      : "border-zinc-200 bg-[#F8FAFC] text-[#09090B] hover:bg-zinc-100"
                                  }`}
                                >
                                  {preset === 0
                                    ? room.me.budget > 0
                                      ? `$0 (Skip · ${room.me.skipsLeft}/${room.me.maxSkips})`
                                      : "$0 (Sin saldo)"
                                    : preset === room.me.budget
                                      ? `All-in ($${preset})`
                                      : `$${preset}`}
                                </button>
                              ))}
                          </div>

                          <div className="flex items-center gap-2">
                            <div className="relative flex-1">
                              <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm font-semibold text-[#71717A]">
                                $
                              </span>
                              <input
                                type="number"
                                min={0}
                                max={room.me.budget}
                                value={currentBidAmount}
                                onChange={(e) =>
                                  setBidAmount(Number(e.target.value))
                                }
                                className="w-full rounded-lg border border-zinc-200 bg-[#F8FAFC] py-2.5 pr-3 pl-7 font-mono text-sm font-bold text-[#09090B] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                              />
                            </div>

                            <button
                              type="button"
                              disabled={isActing}
                              onClick={() =>
                                sendAction({
                                  type: "submit_secret_bid",
                                  amount: currentBidAmount,
                                })
                              }
                              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#18181B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
                            >
                              {isActing ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <Lock className="h-4 w-4" />
                              )}
                              <span>Ofertar en Secreto</span>
                            </button>
                          </div>

                          {room.players.some(
                            (p) =>
                              !p.isMe &&
                              p.needsMorePicks &&
                              p.hasSubmittedSecretBid
                          ) ? (
                            <p className="text-xs font-medium text-[#2563EB]">
                              Ya ofertaron:{" "}
                              {room.players
                                .filter(
                                  (p) =>
                                    !p.isMe &&
                                    p.needsMorePicks &&
                                    p.hasSubmittedSecretBid
                                )
                                .map((p) => p.name)
                                .join(", ")}
                            </p>
                          ) : null}
                        </div>
                      )
                    ) : (
                      /* TURN-BASED OPEN AUCTION */
                      <div className="space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-200 bg-[#F8FAFC] px-4 py-3">
                          <div>
                            <p className="text-[11px] font-medium uppercase tracking-wider text-[#71717A]">
                              Puja actual más alta
                            </p>
                            <p className="text-lg font-bold text-[#09090B]">
                              {room.highestBidderId
                                ? `$${room.highestBid} · ${room.highestBidderName}`
                                : "Sin ofertas aún"}
                            </p>
                          </div>

                          <span
                            className={`rounded-full px-3 py-1 text-xs font-semibold ${
                              room.turnPlayerId === room.me.id
                                ? "bg-blue-50 text-[#2563EB]"
                                : "bg-zinc-200 text-zinc-700"
                            }`}
                          >
                            {room.turnPlayerId === room.me.id
                              ? "Tu turno"
                              : `Turno de ${room.turnPlayerName ?? "rival"}`}
                          </span>
                        </div>

                        {room.turnPlayerId === room.me.id ? (
                          <>
                            {room.me.budget >= minTurnBid ? (
                              <div className="space-y-3">
                                <div className="flex flex-wrap gap-1.5">
                                  {(room.highestBidderId === null
                                    ? [0, 50, 100, 200]
                                    : [
                                        room.highestBid + 10,
                                        room.highestBid + 25,
                                        room.highestBid + 50,
                                        room.highestBid + 100,
                                        room.me.budget,
                                      ]
                                  )
                                    .filter(
                                      (v, i, arr) =>
                                        v >= minTurnBid &&
                                        v <= room.me.budget &&
                                        arr.indexOf(v) === i
                                    )
                                    .map((preset) => (
                                      <button
                                        key={preset}
                                        type="button"
                                        onClick={() => setBidAmount(preset)}
                                        className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                                          currentBidAmount === preset
                                            ? "border-[#18181B] bg-[#18181B] text-white"
                                            : "border-zinc-200 bg-[#F8FAFC] text-[#09090B] hover:bg-zinc-100"
                                        }`}
                                      >
                                        {preset === room.me.budget &&
                                        preset > 0
                                          ? `All-in ($${preset})`
                                          : `$${preset}`}
                                      </button>
                                    ))}
                                </div>

                                <div className="flex flex-wrap items-center gap-2">
                                  <div className="relative flex-1">
                                    <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm font-semibold text-[#71717A]">
                                      $
                                    </span>
                                    <input
                                      type="number"
                                      min={minTurnBid}
                                      max={room.me.budget}
                                      value={Math.max(
                                        minTurnBid,
                                        currentBidAmount
                                      )}
                                      onChange={(e) =>
                                        setBidAmount(Number(e.target.value))
                                      }
                                      className="w-full rounded-lg border border-zinc-200 bg-[#F8FAFC] py-2.5 pr-3 pl-7 font-mono text-sm font-bold text-[#09090B] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                                    />
                                  </div>

                                  <button
                                    type="button"
                                    disabled={
                                      isActing ||
                                      currentBidAmount < minTurnBid ||
                                      currentBidAmount > room.me.budget
                                    }
                                    onClick={() =>
                                      sendAction({
                                        type: "place_turn_bid",
                                        amount: Math.max(
                                          minTurnBid,
                                          currentBidAmount
                                        ),
                                      })
                                    }
                                    className="inline-flex items-center gap-2 rounded-lg bg-[#18181B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
                                  >
                                    <Gavel className="h-4 w-4" />
                                    <span>
                                      Ofertar $
                                      {Math.max(minTurnBid, currentBidAmount)}
                                    </span>
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                                Tu presupuesto (${room.me.budget}) no alcanza
                                para superar la oferta actual ($
                                {room.highestBid}).
                              </p>
                            )}

                            <button
                              type="button"
                              disabled={
                                isActing ||
                                (!room.highestBidderId && room.me.skipsLeft <= 0)
                              }
                              onClick={() => sendAction({ type: "pass_turn" })}
                              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-4 py-2.5 text-xs font-semibold text-[#71717A] hover:bg-zinc-50 hover:text-[#09090B] disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              <span>
                                {room.highestBidderId
                                  ? "Retirarse (ceder al rival)"
                                  : room.me.skipsLeft > 0
                                    ? `Pasar / skipear personaje (${room.me.skipsLeft}/${room.me.maxSkips})`
                                    : `Sin skips disponibles (0/${room.me.maxSkips}) · Oferta por este lote`}
                              </span>
                            </button>
                          </>
                        ) : (
                          <p className="py-4 text-center text-xs font-medium text-[#71717A]">
                            Esperando la decisión de {room.turnPlayerName ?? "otro jugador"}…
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  /* ROUND RESULT */
                  room.lastOutcome ? (
                    <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#2563EB]">
                        Resultado de la Puja · Lote #{room.lastOutcome.round}
                      </p>

                      {room.lastOutcome.winnerName ? (
                        <h3 className="mt-1 text-xl font-bold text-[#09090B]">
                          ¡Adjudicado a {room.lastOutcome.winnerName} por $
                          {room.lastOutcome.winningPrice}!
                        </h3>
                      ) : (
                        <h3 className="mt-1 text-xl font-bold text-[#09090B]">
                          Personaje descartado (ninguno ofertó)
                        </h3>
                      )}

                      {room.lastOutcome.reason === "tie_fastest" ? (
                        <p className="mt-1 text-xs text-[#71717A]">
                          Empate exacto en oferta: ganó quien envió su puja
                          primero.
                        </p>
                      ) : null}

                      <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {room.lastOutcome.bids.map((b) => (
                          <div
                            key={b.playerId}
                            className={`flex items-center justify-between rounded-lg border px-3.5 py-2.5 ${
                              b.playerId === room.lastOutcome?.winnerId
                                ? "border-emerald-200 bg-emerald-50"
                                : "border-zinc-200 bg-[#F8FAFC]"
                            }`}
                          >
                            <span className="text-xs font-semibold text-[#09090B]">
                              {b.playerName}
                            </span>
                            <span className="font-mono text-xs font-bold text-[#09090B]">
                              {b.passed
                                ? "Pasó"
                                : b.amount !== null
                                  ? `$${b.amount}`
                                  : "—"}
                            </span>
                          </div>
                        ))}
                      </div>

                      <button
                        type="button"
                        disabled={isActing}
                        onClick={() => sendAction({ type: "next_round" })}
                        className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#18181B] px-4 py-3 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
                      >
                        {isActing ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <ArrowRight className="h-4 w-4" />
                        )}
                        <span>Siguiente Personaje</span>
                      </button>
                    </div>
                  ) : null
                )}

                {/* Team Rosters Preview */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {room.players.map((p) => (
                    <TeamRosterCard
                      key={p.id}
                      title={
                        p.isMe
                          ? `Tu Equipo (${p.picks.length}/${room.config.teamSize})`
                          : `${p.name} (${p.picks.length}/${room.config.teamSize})`
                      }
                      picks={p.picks}
                      teamSize={room.config.teamSize}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {/* ==================== COMPLETED (TEAM COMPARISON) ==================== */}
        {room.phase === "completed" ? (
          <div className="mt-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-zinc-200 bg-[#F8FAFC] text-[#2563EB]">
                  <Trophy className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-[#09090B]">
                    ¡Equipos Completos!
                  </h2>
                  <p className="text-xs text-[#71717A]">
                    Compara cada posición y voten los duelos al ganador para
                    sumar puntos al Ranking de la Party.
                  </p>
                </div>
              </div>

              {room.me.isCreator ? (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={isActing}
                    onClick={() => sendAction({ type: "play_again" })}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#18181B] px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Nueva Subasta</span>
                  </button>
                  <button
                    type="button"
                    disabled={isActing}
                    onClick={() => sendAction({ type: "reset_to_lobby" })}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-4 py-2 text-xs font-semibold text-[#09090B] hover:bg-zinc-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Cambiar Temática</span>
                  </button>
                </div>
              ) : null}
            </div>

            {/* Final Scoreboard */}
            {room.players.length >= 2 ? (
              <CompletedComparisonView
                room={room}
                isActing={isActing}
                onVote={(slotIndex, winnerId) =>
                  sendAction({ type: "vote_slot_winner", slotIndex, winnerId })
                }
              />
            ) : null}
          </div>
        ) : null}
      </main>
    </div>
  );
}

function BudgetHeaderCard({
  label,
  budget,
  maxBudget,
  picksCount,
  teamSize,
  highlight = false,
}: {
  label: string;
  budget: number;
  maxBudget: number;
  picksCount: number;
  teamSize: number;
  highlight?: boolean;
}) {
  const pct = Math.max(0, Math.min(100, Math.round((budget / maxBudget) * 100)));
  return (
    <div
      className={`rounded-xl border bg-white p-4 shadow-sm ${
        highlight ? "border-blue-200" : "border-zinc-200"
      }`}
    >
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-semibold text-[#09090B]">{label}</p>
          <p className="text-[11px] text-[#71717A]">
            Equipo: {picksCount}/{teamSize} fichados
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 rounded-lg bg-[#F8FAFC] px-3 py-1.5 ring-1 ring-zinc-200">
          <Coins className="h-3.5 w-3.5 text-[#2563EB]" />
          <span className="font-mono text-sm font-bold text-[#09090B]">
            ${budget}
          </span>
        </div>
      </div>
      <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-zinc-100">
        <div
          className="h-full rounded-full bg-[#2563EB] transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

function TeamRosterCard({
  title,
  picks,
  teamSize,
}: {
  title: string;
  picks: SubastaPick[];
  teamSize: number;
}) {
  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
      <h3 className="text-xs font-semibold uppercase tracking-wider text-[#71717A]">
        {title}
      </h3>
      <div className="mt-3 space-y-2">
        {Array.from({ length: teamSize }).map((_, idx) => {
          const pick = picks[idx];
          if (!pick) {
            return (
              <div
                key={`empty-${idx}`}
                className="flex h-12 items-center justify-between rounded-lg border border-dashed border-zinc-200 bg-[#F8FAFC] px-3 text-[11px] text-zinc-400"
              >
                <span>Cupo #{idx + 1}</span>
                <span>Disponible</span>
              </div>
            );
          }
          return (
            <div
              key={pick.character.id}
              className="flex items-center justify-between gap-2.5 rounded-lg border border-zinc-200 bg-[#F8FAFC] p-1.5 pr-3"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="h-9 w-9 shrink-0 overflow-hidden rounded-md border border-zinc-200 bg-white">
                  <ItemThumbnail
                    item={pick.character}
                    className="h-full w-full"
                  />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-[#09090B]">
                    {pick.character.name}
                  </p>
                  <p className="truncate text-[10px] text-[#71717A]">
                    {pick.character.franchise}
                  </p>
                </div>
              </div>
              <span className="shrink-0 rounded bg-white px-2 py-0.5 font-mono text-[11px] font-bold text-[#2563EB] ring-1 ring-zinc-200">
                ${pick.pricePaid}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function CompletedComparisonView({
  room,
  isActing,
  onVote,
}: {
  room: SubastaPlayerView;
  isActing: boolean;
  onVote: (slotIndex: number, winnerId: string | null) => void;
}) {
  if (room.players.length < 2) return null;

  const votesByPlayerId = new Map<string, number>();
  for (const p of room.players) {
    votesByPlayerId.set(p.id, 0);
  }
  for (const winnerId of Object.values(room.slotVotes)) {
    if (winnerId && votesByPlayerId.has(winnerId)) {
      votesByPlayerId.set(winnerId, (votesByPlayerId.get(winnerId) ?? 0) + 1);
    }
  }
  const topVotes = Math.max(0, ...Array.from(votesByPlayerId.values()));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {room.players.map((p) => {
          const pts = votesByPlayerId.get(p.id) ?? 0;
          const spent = room.config.startingBudget - p.budget;
          return (
            <div
              key={p.id}
              className={`rounded-xl border bg-white p-4 shadow-sm ${
                topVotes > 0 && pts === topVotes
                  ? "border-[#2563EB]"
                  : "border-zinc-200"
              }`}
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-bold text-[#09090B]">
                    {p.name}
                    {p.isMe ? " (Tú)" : ""}
                  </p>
                  <p className="text-xs text-[#71717A]">
                    Gastado: ${spent} · Sobrante: ${p.budget}
                  </p>
                </div>
                <span className="rounded-lg bg-blue-50 px-3 py-1.5 text-sm font-bold text-[#2563EB]">
                  {pts} pts
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Slot by slot duels */}
      <div className="space-y-3">
        {Array.from({ length: room.config.teamSize }).map((_, idx) => {
          const winnerId = room.slotVotes[idx] ?? null;

          return (
            <div
              key={idx}
              className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm"
            >
              <div className="mb-3 flex items-center justify-between text-xs text-[#71717A]">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#09090B]">
                  <Swords className="h-3.5 w-3.5 text-[#2563EB]" />
                  <span>Posición #{idx + 1}</span>
                </span>
                <span>Clic en un personaje para darle el punto</span>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {room.players.map((p) => {
                  const pick = p.picks[idx];
                  if (!pick) return null;
                  const isSelected = winnerId === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      disabled={isActing}
                      onClick={() => onVote(idx, isSelected ? null : p.id)}
                      className={`flex items-center justify-between gap-3 rounded-lg border p-2.5 text-left transition-colors ${
                        isSelected
                          ? "border-[#2563EB] bg-blue-50/50"
                          : "border-zinc-200 bg-[#F8FAFC] hover:border-zinc-300"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-zinc-200 bg-white">
                          <ItemThumbnail
                            item={pick.character}
                            className="h-full w-full"
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-[#09090B]">
                            {pick.character.name}
                          </p>
                          <p className="truncate text-[11px] text-[#71717A]">
                            {p.name} · Pagó ${pick.pricePaid}
                          </p>
                        </div>
                      </div>
                      {isSelected ? (
                        <CheckCircle2 className="h-5 w-5 shrink-0 text-[#2563EB]" />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
