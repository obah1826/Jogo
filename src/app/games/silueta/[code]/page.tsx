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
  Check,
  Copy,
  Eye,
  Flame,
  Loader2,
  LogOut,
  Play,
  RefreshCw,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
  Trophy,
  Users,
  X,
} from "lucide-react";
import { TopNav } from "@/components/layout/TopNav";
import { GameHowToPlay } from "@/components/layout/GameHowToPlay";
import { useParty } from "@/components/party/PartyProvider";
import {
  AutoPartySessionPayload,
  saveAutoPartySession,
} from "@/lib/partyClientHelper";
import { SiluetaCanvas } from "@/components/silueta/SiluetaCanvas";
import { SiluetaThemeSelector } from "@/components/silueta/SiluetaThemeSelector";
import {
  SiluetaActionPayload,
  SiluetaCharacter,
  SiluetaConfig,
  SiluetaPlayerView,
  SiluetaVisualMode,
} from "@/lib/siluetaTypes";
import {
  setClientStorageItem,
  useClientStorageItem,
  useSseRoomSync,
} from "@/lib/useImpostorSync";

const VISUAL_MODE_OPTIONS: Array<{
  id: SiluetaVisualMode;
  label: string;
  desc: string;
}> = [
  {
    id: "mixto",
    label: "Mixto",
    desc: "Alterna Pixelado, Zoom Out y Silueta cada ronda",
  },
  {
    id: "pixelado",
    label: "Pixelado",
    desc: "De mosaico 9×9 ultra pixelado hasta imagen nítida",
  },
  {
    id: "zoom_out",
    label: "Zoom Out",
    desc: "Zoom extremo a un detalle que se aleja en cada fallo",
  },
  {
    id: "silueta",
    label: "Silueta",
    desc: "Silueta oscura que revela tonos y forma progresivamente",
  },
];

const ROUND_COUNTS: Array<5 | 8 | 10 | 15> = [5, 8, 10, 15];

function normalizeForFilter(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export default function SiluetaRoomPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
          <TopNav title="Silueta & Zoom Out" showBackToLobby />
          <div className="flex flex-1 items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" />
          </div>
        </div>
      }
    >
      <SiluetaRoomContent />
    </Suspense>
  );
}

function SiluetaRoomContent() {
  const params = useParams<{ code: string }>();
  const router = useRouter();
  const { party, returnPartyToLobby } = useParty();
  const code = (params.code ?? "").toUpperCase();

  const storageKey = `jogo-silueta-player-${code}`;
  const { value: playerToken, hydrated: tokenChecked } =
    useClientStorageItem(storageKey);

  // Join form
  const [nickname, setNickname] = useState("");
  const [isJoining, setIsJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [isPoolLoading, setIsPoolLoading] = useState(false);

  // QR + link
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  // Gameplay
  const [guessText, setGuessText] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [isActing, setIsActing] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [imageBrokenKey, setImageBrokenKey] = useState<string | null>(null);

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
  } = useSseRoomSync<SiluetaPlayerView>({
    fetchUrl: code ? `/api/silueta/rooms/${encoded}` : "",
    eventsUrl: code ? `/api/silueta/rooms/${encoded}/events` : "",
    token: playerToken,
    enabled: tokenChecked && Boolean(playerToken) && Boolean(code),
    onAuthInvalid: handleAuthInvalid,
  });

  const joinUrl = useMemo(() => {
    if (typeof window === "undefined") return "";
    return `${window.location.origin}/games/silueta/${code}`;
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

  const roundKey = room ? `${room.round}-${room.rerollNonce}` : "";
  const imageBroken = imageBrokenKey === roundKey && roundKey !== "";

  const autocompleteMatches = useMemo(() => {
    if (!room || !room.config.autocompleteHints) return [];
    const q = normalizeForFilter(guessText);
    if (q.length < 1) return [];
    return room.poolNames
      .filter((name) => normalizeForFilter(name).includes(q))
      .slice(0, 6);
  }, [guessText, room]);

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
      const res = await fetch(`/api/silueta/rooms/${encoded}/join`, {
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

  const sendAction = useCallback(
    async (action: SiluetaActionPayload) => {
      if (!playerToken) return;
      setActionError(null);
      setIsActing(true);
      try {
        const res = await fetch(`/api/silueta/rooms/${encoded}/action`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-room-token": playerToken,
          },
          body: JSON.stringify({ action }),
        });
        const payload = (await res.json()) as
          | (SiluetaPlayerView & { error?: string })
          | { left: true; error?: string };
        if (!res.ok) {
          throw new Error(
            ("error" in payload && payload.error) ||
              "No se pudo ejecutar la acción."
          );
        }
        if ("left" in payload && payload.left) {
          setClientStorageItem(storageKey, null);
          router.push("/games/silueta");
          return;
        }
        setData(payload as SiluetaPlayerView);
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
    async (themeLabel: string, items: SiluetaCharacter[]) => {
      await sendAction({
        type: "update_config",
        themeLabel,
        wordPool: items,
      });
    },
    [sendAction]
  );

  const handleUpdateConfig = (partial: Partial<SiluetaConfig>) => {
    sendAction({ type: "update_config", config: partial });
  };

  const handleSubmitGuess = async (e: FormEvent) => {
    e.preventDefault();
    const clean = guessText.trim();
    if (!clean || isActing) return;
    setShowSuggestions(false);
    setGuessText("");
    await sendAction({ type: "submit_guess", guessText: clean });
  };

  if (!tokenChecked || (playerToken && isLoading)) {
    return (
      <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
        <TopNav title={`Silueta · ${code}`} showBackToLobby />
        <div className="flex flex-1 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" />
        </div>
      </div>
    );
  }

  // Join prompt
  if (!playerToken) {
    return (
      <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
        <TopNav title={`Silueta · ${code}`} showBackToLobby />
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-8">
          <form
            onSubmit={handleJoin}
            className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm"
          >
            <span className="inline-flex items-center rounded-lg bg-[#18181B] px-3 py-1 font-mono text-sm font-bold tracking-widest text-white">
              {code}
            </span>
            <h1 className="mt-4 text-xl font-bold tracking-tight text-[#09090B]">
              Entrar a Silueta &amp; Zoom Out
            </h1>
            <p className="mt-1 text-xs text-[#71717A]">
              Escribe tu nombre para unirte a la partida.
            </p>

            {joinError ? (
              <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {joinError}
              </p>
            ) : null}

            <div className="mt-4">
              <label
                htmlFor="silueta-join-name"
                className="block text-xs font-medium text-[#09090B]"
              >
                Tu nombre
              </label>
              <input
                id="silueta-join-name"
                type="text"
                maxLength={20}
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
                <span>Unirme a la sala</span>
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
        <TopNav title={`Silueta · ${code}`} showBackToLobby />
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
                router.push("/games/silueta");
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

  const sortedPlayers = [...room.players].sort((a, b) => b.score - a.score);
  const imageSrc = `/api/silueta/image?room=${encoded}&round=${room.round}&r=${room.rerollNonce}`;

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <TopNav title={`Silueta · ${code}`} showBackToLobby />

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 py-6 sm:px-6">
        {/* Top Room Bar */}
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
                {room.me.score} pts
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
          <GameHowToPlay gameId="silueta" className="mt-4" />
        ) : null}

        {/* ==================== LOBBY ==================== */}
        {room.phase === "lobby" ? (
          <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="flex flex-col gap-5 lg:col-span-7">
              {room.me.isCreator ? (
                <SiluetaThemeSelector
                  currentThemeLabel={room.themeLabel}
                  wordPoolCount={room.wordPoolCount}
                  onApplyPool={handleApplyPool}
                  onLoadingChange={setIsPoolLoading}
                />
              ) : (
                <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#09090B]">
                    <Sparkles className="h-4 w-4 text-[#2563EB]" />
                    <span>Temática de la sala</span>
                  </div>
                  <p className="mt-2 text-sm font-medium text-[#09090B]">
                    {room.wordPoolCount > 0
                      ? `${room.themeLabel} (${room.wordPoolCount} personajes)`
                      : "El anfitrión está eligiendo la temática…"}
                  </p>
                </div>
              )}

              {/* Visual & Game Config */}
              <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
                <h2 className="text-sm font-semibold text-[#09090B]">
                  Reglas y Modo Visual
                </h2>

                <div className="mt-4">
                  <p className="text-xs font-medium text-[#71717A]">
                    Estilo de pista visual
                  </p>
                  <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {VISUAL_MODE_OPTIONS.map((opt) => {
                      const active = room.config.visualMode === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={!room.me.isCreator || isActing}
                          onClick={() =>
                            handleUpdateConfig({ visualMode: opt.id })
                          }
                          className={`rounded-lg border p-3 text-left transition-colors ${
                            active
                              ? "border-[#2563EB] bg-blue-50/50"
                              : "border-zinc-200 bg-white hover:border-zinc-300"
                          } ${!room.me.isCreator ? "cursor-default" : ""}`}
                        >
                          <p className="text-xs font-semibold text-[#09090B]">
                            {opt.label}
                          </p>
                          <p className="mt-0.5 text-[11px] text-[#71717A]">
                            {opt.desc}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-zinc-100 pt-4">
                  <div>
                    <p className="text-xs font-medium text-[#09090B]">
                      Cantidad de rondas
                    </p>
                    <p className="text-[11px] text-[#71717A]">
                      3 intentos por personaje (300 / 200 / 100 pts)
                    </p>
                  </div>
                  <div className="flex gap-1.5">
                    {ROUND_COUNTS.map((count) => {
                      const active = room.config.totalRounds === count;
                      return (
                        <button
                          key={count}
                          type="button"
                          disabled={!room.me.isCreator || isActing}
                          onClick={() =>
                            handleUpdateConfig({ totalRounds: count })
                          }
                          className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                            active
                              ? "border-[#18181B] bg-[#18181B] text-white"
                              : "border-zinc-200 bg-white text-[#71717A] hover:text-[#09090B]"
                          }`}
                        >
                          {count}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-3 border-t border-zinc-100 pt-4 sm:grid-cols-2">
                  <button
                    type="button"
                    disabled={!room.me.isCreator || isActing}
                    onClick={() =>
                      handleUpdateConfig({
                        autocompleteHints: !room.config.autocompleteHints,
                      })
                    }
                    className="flex items-center justify-between rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-2.5 text-left"
                  >
                    <div>
                      <p className="text-xs font-semibold text-[#09090B]">
                        Autocompletado
                      </p>
                      <p className="text-[11px] text-[#71717A]">
                        Sugiere nombres del pool al escribir
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        room.config.autocompleteHints
                          ? "bg-blue-50 text-[#2563EB]"
                          : "bg-zinc-200 text-zinc-600"
                      }`}
                    >
                      {room.config.autocompleteHints ? "Sí" : "No"}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={!room.me.isCreator || isActing}
                    onClick={() =>
                      handleUpdateConfig({
                        showFranchiseHint: !room.config.showFranchiseHint,
                      })
                    }
                    className="flex items-center justify-between rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-2.5 text-left"
                  >
                    <div>
                      <p className="text-xs font-semibold text-[#09090B]">
                        Pista de franquicia
                      </p>
                      <p className="text-[11px] text-[#71717A]">
                        Muestra de qué universo es
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        room.config.showFranchiseHint
                          ? "bg-blue-50 text-[#2563EB]"
                          : "bg-zinc-200 text-zinc-600"
                      }`}
                    >
                      {room.config.showFranchiseHint ? "Sí" : "No"}
                    </span>
                  </button>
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
                      Jugadores ({room.players.length}/12)
                    </h2>
                  </div>
                  <span className="text-[11px] font-medium text-[#71717A]">
                    Puedes iniciar solo o en grupo
                  </span>
                </div>

                <div className="mt-3 space-y-2">
                  {room.players.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-2"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-[#09090B]">
                          {p.name}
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
                          title="Expulsar"
                          className="rounded p-1 text-zinc-400 hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      ) : null}
                    </div>
                  ))}
                </div>

                {/* QR & Invite Link */}
                <div className="mt-5 border-t border-zinc-100 pt-4">
                  <p className="text-xs font-medium text-[#71717A]">
                    Invitar amigos por QR o enlace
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

                {room.me.isCreator ? (
                  <button
                    type="button"
                    disabled={isActing || isPoolLoading || room.wordPoolCount < 3}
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
                        : room.wordPoolCount === 0
                          ? "Elige una temática o Aleatorio…"
                          : room.wordPoolCount < 3
                            ? "Faltan personajes (mín. 3)…"
                            : "Iniciar Partida"}
                    </span>
                  </button>
                ) : (
                  <p className="mt-5 rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-2.5 text-center text-xs font-medium text-[#71717A]">
                    Esperando a que el anfitrión inicie la partida…
                  </p>
                )}
              </div>
            </div>
          </div>
        ) : null}

        {/* ==================== PLAYING ==================== */}
        {room.phase === "playing" ? (
          <div className="mt-5 space-y-5">
            {/* Round Info Strip */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white px-4 py-3 shadow-sm">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="rounded-lg bg-[#F4F4F5] px-2.5 py-1 text-xs font-semibold text-[#09090B]">
                  Ronda {room.round} de {room.config.totalRounds}
                </span>
                {room.franchiseHint ? (
                  <span className="rounded-lg border border-blue-200 bg-blue-50/70 px-2.5 py-1 text-xs font-medium text-[#2563EB]">
                    Universo: {room.franchiseHint}
                  </span>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {room.me.roundStatus === "guessing" ? (
                  <span className="rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-1 text-xs font-semibold text-[#09090B]">
                    Valor actual:{" "}
                    <span className="text-[#2563EB]">
                      +{room.me.availablePoints} pts
                    </span>
                  </span>
                ) : null}

                {room.me.isCreator ? (
                  <>
                    <button
                      type="button"
                      disabled={isActing}
                      onClick={() => sendAction({ type: "reroll_character" })}
                      className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium text-[#71717A] hover:bg-zinc-50 hover:text-[#09090B]"
                    >
                      <RefreshCw className="h-3 w-3" />
                      <span>Cambiar</span>
                    </button>
                    {room.players.length > 1 ? (
                      <button
                        type="button"
                        disabled={isActing}
                        onClick={() => sendAction({ type: "force_end_round" })}
                        className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium text-[#71717A] hover:bg-zinc-50 hover:text-[#09090B]"
                      >
                        <Eye className="h-3 w-3" />
                        <span>Cerrar ronda</span>
                      </button>
                    ) : null}
                  </>
                ) : null}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              {/* Visual Canvas Column */}
              <div className="space-y-3 lg:col-span-6">
                <SiluetaCanvas
                  imageSrc={imageSrc}
                  visualMode={room.roundVisualMode}
                  attemptsUsed={room.me.attemptsUsed}
                  revealed={room.me.roundStatus !== "guessing"}
                  revealedName={room.revealedCharacter?.name}
                  zoomAnchor={room.zoomAnchor}
                  onImageError={() => setImageBrokenKey(roundKey)}
                />

                {imageBroken && room.me.isCreator ? (
                  <div className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs">
                    <span className="font-medium text-amber-800">
                      La imagen tardó o falló al cargar.
                    </span>
                    <button
                      type="button"
                      onClick={() => sendAction({ type: "reroll_character" })}
                      className="rounded-lg bg-amber-900 px-3 py-1.5 font-semibold text-white"
                    >
                      Cambiar personaje
                    </button>
                  </div>
                ) : null}

                {room.revealedCharacter ? (
                  <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-[#71717A]">
                      Personaje revelado
                    </p>
                    <p className="mt-1 text-lg font-bold text-[#09090B]">
                      {room.revealedCharacter.name}
                    </p>
                    <p className="mt-0.5 text-xs text-[#71717A]">
                      {room.revealedCharacter.franchise}
                      {room.revealedCharacter.subtitle
                        ? ` · ${room.revealedCharacter.subtitle}`
                        : ""}
                    </p>
                  </div>
                ) : null}
              </div>

              {/* Guessing & Players Column */}
              <div className="flex flex-col gap-5 lg:col-span-6">
                <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
                  {/* 3-Attempt Score Meter */}
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { num: 1, pts: 300 },
                      { num: 2, pts: 200 },
                      { num: 3, pts: 100 },
                    ].map((slot) => {
                      const entry = room.me.guesses.find(
                        (g) => g.attemptNumber === slot.num
                      );
                      const isCurrent =
                        room.me.roundStatus === "guessing" &&
                        room.me.attemptsUsed + 1 === slot.num;

                      return (
                        <div
                          key={slot.num}
                          className={`rounded-lg border px-3 py-2 text-center ${
                            entry?.correct
                              ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                              : entry
                                ? "border-red-200 bg-red-50/70 text-red-700"
                                : isCurrent
                                  ? "border-[#2563EB] bg-blue-50/60 text-[#09090B]"
                                  : "border-zinc-200 bg-[#F8FAFC] text-[#71717A]"
                          }`}
                        >
                          <p className="text-[11px] font-medium">
                            Intento {slot.num}
                          </p>
                          <p className="text-xs font-bold">{slot.pts} pts</p>
                        </div>
                      );
                    })}
                  </div>

                  {room.me.roundStatus === "guessing" ? (
                    <form onSubmit={handleSubmitGuess} className="mt-4">
                      <label
                        htmlFor="silueta-guess-input"
                        className="block text-xs font-medium text-[#09090B]"
                      >
                        ¿Quién es este personaje?
                      </label>

                      <div className="relative mt-1.5">
                        <input
                          id="silueta-guess-input"
                          type="text"
                          autoComplete="off"
                          value={guessText}
                          onFocus={() => setShowSuggestions(true)}
                          onChange={(e) => {
                            setGuessText(e.target.value);
                            setShowSuggestions(true);
                          }}
                          placeholder="Escribe el nombre…"
                          className="w-full rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#09090B] placeholder:text-zinc-400 focus:border-[#2563EB] focus:bg-white focus:outline-none"
                        />

                        {showSuggestions && autocompleteMatches.length > 0 ? (
                          <div className="absolute z-20 mt-1 max-h-48 w-full overflow-y-auto rounded-lg border border-zinc-200 bg-white py-1 shadow-md">
                            {autocompleteMatches.map((suggestion) => (
                              <button
                                key={suggestion}
                                type="button"
                                onMouseDown={(e) => {
                                  e.preventDefault();
                                  setGuessText(suggestion);
                                  setShowSuggestions(false);
                                }}
                                className="block w-full px-3.5 py-2 text-left text-xs font-medium text-[#09090B] hover:bg-[#F8FAFC] hover:text-[#2563EB]"
                              >
                                {suggestion}
                              </button>
                            ))}
                          </div>
                        ) : null}
                      </div>

                      <div className="mt-3 flex flex-wrap gap-2">
                        <button
                          type="submit"
                          disabled={isActing || !guessText.trim()}
                          className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#18181B] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-zinc-800 disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-500"
                        >
                          {isActing ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Send className="h-4 w-4" />
                          )}
                          <span>Adivinar</span>
                        </button>

                        <button
                          type="button"
                          disabled={isActing}
                          onClick={() => sendAction({ type: "skip_attempt" })}
                          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-[#09090B] transition-colors hover:bg-zinc-50"
                        >
                          <Eye className="h-3.5 w-3.5 text-[#2563EB]" />
                          <span>
                            {room.me.attemptsUsed < 2
                              ? "Aclarar imagen (-100 pts)"
                              : "Rendirse y revelar"}
                          </span>
                        </button>
                      </div>
                    </form>
                  ) : room.me.roundStatus === "guessed" ? (
                    <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-bold text-emerald-900">
                          ¡Correcto! +{room.me.pointsEarnedThisRound} pts
                        </p>
                        {room.me.streak >= 2 ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                            <Flame className="h-3 w-3" />
                            Racha ×{room.me.streak}
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-1 text-xs text-emerald-800">
                        Esperando a que los demás jugadores terminen esta ronda…
                      </p>
                    </div>
                  ) : (
                    <div className="mt-4 rounded-xl border border-zinc-200 bg-[#F8FAFC] p-4">
                      <p className="text-sm font-bold text-[#09090B]">
                        Sin intentos disponibles · 0 pts
                      </p>
                      <p className="mt-1 text-xs text-[#71717A]">
                        Esperando a que termine la ronda para avanzar…
                      </p>
                    </div>
                  )}

                  {/* Attempt History */}
                  {room.me.guesses.length > 0 ? (
                    <div className="mt-4 border-t border-zinc-100 pt-3">
                      <p className="text-[11px] font-medium text-[#71717A]">
                        Tus intentos en esta ronda
                      </p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {room.me.guesses.map((g) => (
                          <span
                            key={g.attemptNumber}
                            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium ${
                              g.correct
                                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                                : "border-zinc-200 bg-[#F8FAFC] text-[#71717A]"
                            }`}
                          >
                            {g.correct ? (
                              <Check className="h-3 w-3 text-emerald-600" />
                            ) : (
                              <X className="h-3 w-3 text-red-500" />
                            )}
                            <span>{g.text}</span>
                          </span>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>

                {/* Live Room Standings */}
                <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#71717A]">
                    Marcador y Progreso en Vivo
                  </h3>
                  <div className="mt-3 space-y-2">
                    {sortedPlayers.map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-2"
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-[#09090B]">
                            {p.name}
                          </span>
                          <span className="text-xs font-bold text-[#2563EB]">
                            {p.score} pts
                          </span>
                        </div>

                        {p.roundStatus === "guessed" ? (
                          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                            +{p.pointsEarnedThisRound} · Intento {p.attemptsUsed}
                          </span>
                        ) : p.roundStatus === "failed" ? (
                          <span className="rounded-full bg-zinc-200 px-2 py-0.5 text-[11px] font-medium text-zinc-700">
                            0 pts
                          </span>
                        ) : (
                          <span className="rounded-full border border-zinc-200 bg-white px-2 py-0.5 text-[11px] font-medium text-[#71717A]">
                            Intento {p.attemptsUsed + 1}/3
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {/* ==================== ROUND OVER ==================== */}
        {room.phase === "round_over" ? (
          <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-5">
              <SiluetaCanvas
                imageSrc={imageSrc}
                visualMode={room.roundVisualMode}
                attemptsUsed={3}
                revealed
                revealedName={room.revealedCharacter?.name}
                zoomAnchor={room.zoomAnchor}
              />
              {room.revealedCharacter ? (
                <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-[#71717A]">
                    Ronda {room.round} completada
                  </p>
                  <p className="mt-1 text-xl font-bold text-[#09090B]">
                    {room.revealedCharacter.name}
                  </p>
                  <p className="mt-0.5 text-xs text-[#71717A]">
                    {room.revealedCharacter.franchise}
                    {room.revealedCharacter.subtitle
                      ? ` · ${room.revealedCharacter.subtitle}`
                      : ""}
                  </p>
                </div>
              ) : null}
            </div>

            <div className="flex flex-col justify-between rounded-xl border border-zinc-200 bg-white p-6 shadow-sm lg:col-span-7">
              <div>
                <h2 className="text-base font-bold text-[#09090B]">
                  Resultados de la Ronda {room.round}
                </h2>
                <div className="mt-4 space-y-2.5">
                  {sortedPlayers.map((p, idx) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between rounded-lg border border-zinc-200 bg-[#F8FAFC] px-4 py-3"
                    >
                      <div className="flex items-center gap-3">
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-xs font-bold text-[#09090B] ring-1 ring-zinc-200">
                          {idx + 1}
                        </span>
                        <div>
                          <p className="text-sm font-semibold text-[#09090B]">
                            {p.name}
                          </p>
                          <p className="text-[11px] text-[#71717A]">
                            {p.roundStatus === "guessed"
                              ? `Acertó en intento ${p.attemptsUsed} (+${p.pointsEarnedThisRound} pts)`
                              : "No acertó esta ronda (+0 pts)"}
                          </p>
                        </div>
                      </div>
                      <span className="text-sm font-bold text-[#2563EB]">
                        {p.score} pts
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-6 border-t border-zinc-100 pt-4">
                {room.me.isCreator ? (
                  <button
                    type="button"
                    disabled={isActing}
                    onClick={() => sendAction({ type: "next_round" })}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#18181B] px-4 py-3 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
                  >
                    {isActing ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Play className="h-4 w-4" />
                    )}
                    <span>
                      {room.round >= room.config.totalRounds
                        ? "Ver Podio Final"
                        : `Siguiente Ronda (${room.round + 1}/${room.config.totalRounds})`}
                    </span>
                  </button>
                ) : (
                  <p className="text-center text-xs font-medium text-[#71717A]">
                    Esperando al anfitrión para continuar…
                  </p>
                )}
              </div>
            </div>
          </div>
        ) : null}

        {/* ==================== GAME OVER ==================== */}
        {room.phase === "game_over" ? (
          <div className="mt-5 space-y-5">
            <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-zinc-200 bg-[#F8FAFC] text-[#2563EB]">
                    <Trophy className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-[#09090B]">
                      ¡Partida Finalizada!
                    </h2>
                    <p className="text-xs text-[#71717A]">
                      {room.themeLabel} · {room.config.totalRounds} rondas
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
                      <Play className="h-3.5 w-3.5" />
                      <span>Jugar otra vez</span>
                    </button>
                    <button
                      type="button"
                      disabled={isActing}
                      onClick={() => sendAction({ type: "reset_to_lobby" })}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-4 py-2 text-xs font-semibold text-[#09090B] hover:bg-zinc-50"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Cambiar temática</span>
                    </button>
                  </div>
                ) : null}
              </div>

              <div className="mt-5 space-y-2.5">
                {sortedPlayers.map((p, idx) => (
                  <div
                    key={p.id}
                    className={`flex items-center justify-between rounded-xl border px-4 py-3.5 ${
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
                          {p.correctCount}/{room.config.totalRounds} aciertos ·
                          Mejor racha: {p.bestStreak}
                        </p>
                      </div>
                    </div>
                    <span className="text-base font-bold text-[#2563EB]">
                      {p.score} pts
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {room.history.length > 0 ? (
              <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
                <h3 className="text-sm font-semibold text-[#09090B]">
                  Personajes de la partida
                </h3>
                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-5">
                  {room.history.map((item) => (
                    <div
                      key={item.round}
                      className="overflow-hidden rounded-lg border border-zinc-200 bg-[#F8FAFC]"
                    >
                      <div className="aspect-square bg-white p-2">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={`/api/silueta/image?room=${encoded}&round=${item.round}`}
                          alt={item.character.name}
                          className="h-full w-full object-contain"
                        />
                      </div>
                      <div className="border-t border-zinc-200 p-2">
                        <p className="truncate text-xs font-semibold text-[#09090B]">
                          {item.character.name}
                        </p>
                        <p className="truncate text-[10px] text-[#71717A]">
                          R{item.round} · {item.character.franchise}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </main>
    </div>
  );
}
