"use client";

import { FormEvent, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import QRCode from "qrcode";
import {
  AlertCircle,
  Check,
  Copy,
  Gauge,
  Loader2,
  LogOut,
  Play,
  RefreshCw,
  RotateCcw,
  Send,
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
import { WavelengthDial } from "@/components/wavelength/WavelengthDial";
import {
  getSpectrumPool,
  parseCustomSpectrums,
  WAVELENGTH_PACKS,
} from "@/lib/wavelengthDatasets";
import {
  WavelengthActionPayload,
  WavelengthConfig,
  WavelengthPlayerView,
} from "@/lib/wavelengthTypes";
import {
  setClientStorageItem,
  useClientStorageItem,
  useSseRoomSync,
} from "@/lib/useImpostorSync";

export default function WavelengthRoomPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
          <TopNav title="Wavelength" showBackToLobby />
          <div className="flex flex-1 items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" />
          </div>
        </div>
      }
    >
      <WavelengthRoomContent />
    </Suspense>
  );
}

function getCoopRank(score: number, turns: number): string {
  const ratio = turns > 0 ? score / (turns * 4) : 0;
  if (ratio >= 0.85) return "Telepatía Pura";
  if (ratio >= 0.65) return "Mentes Conectadas";
  if (ratio >= 0.45) return "Buena Sintonía";
  return "En Construcción";
}

function WavelengthRoomContent() {
  const params = useParams<{ code: string }>();
  const router = useRouter();
  const { party, returnPartyToLobby } = useParty();
  const code = (params.code ?? "").toUpperCase();

  const storageKey = `jogo-wavelength-player-${code}`;
  const { value: playerToken, hydrated: tokenChecked } =
    useClientStorageItem(storageKey);

  const [nickname, setNickname] = useState("");
  const [isJoining, setIsJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);

  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const [customText, setCustomText] = useState("");
  const [clueInput, setClueInput] = useState("");
  const [localNeedle, setLocalNeedle] = useState<{
    turn: number;
    pos: number;
  } | null>(null);
  const [isActing, setIsActing] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const lastSyncedNeedleRef = useRef<number>(50);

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
  } = useSseRoomSync<WavelengthPlayerView>({
    fetchUrl: code ? `/api/wavelength/rooms/${encoded}` : "",
    eventsUrl: code ? `/api/wavelength/rooms/${encoded}/events` : "",
    token: playerToken,
    enabled: tokenChecked && Boolean(playerToken) && Boolean(code),
    onAuthInvalid: handleAuthInvalid,
  });

  const joinUrl = useMemo(() => {
    if (typeof window === "undefined") return "";
    return `${window.location.origin}/games/wavelength/${code}`;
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
    async (action: WavelengthActionPayload, silent = false) => {
      if (!playerToken) return;
      if (!silent) {
        setActionError(null);
        setIsActing(true);
      }
      try {
        const res = await fetch(`/api/wavelength/rooms/${encoded}/action`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-room-token": playerToken,
          },
          body: JSON.stringify({ action }),
        });
        const payload = (await res.json()) as
          | (WavelengthPlayerView & { error?: string })
          | { left: true; error?: string };
        if (!res.ok) {
          throw new Error(
            ("error" in payload && payload.error) ||
              "No se pudo realizar la acción."
          );
        }
        if ("left" in payload && payload.left) {
          setClientStorageItem(storageKey, null);
          router.push("/games/wavelength");
          return;
        }
        setData(payload as WavelengthPlayerView);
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
      const res = await fetch(`/api/wavelength/rooms/${encoded}/join`, {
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
        <TopNav title={`Wavelength · ${code}`} showBackToLobby />
        <div className="flex flex-1 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" />
        </div>
      </div>
    );
  }

  if (!playerToken) {
    return (
      <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
        <TopNav title={`Wavelength · ${code}`} showBackToLobby />
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-8">
          <form
            onSubmit={handleJoin}
            className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm"
          >
            <span className="inline-flex items-center rounded-lg bg-[#18181B] px-3 py-1 font-mono text-sm font-bold tracking-widest text-white">
              {code}
            </span>
            <h1 className="mt-4 text-xl font-bold tracking-tight text-[#09090B]">
              Entrar al Dial
            </h1>
            <p className="mt-1 text-xs text-[#71717A]">
              Escribe tu nombre para unirte a la sala de Wavelength.
            </p>

            {joinError ? (
              <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {joinError}
              </p>
            ) : null}

            <div className="mt-4">
              <label
                htmlFor="wl-player-name"
                className="block text-xs font-medium text-[#09090B]"
              >
                Tu nombre
              </label>
              <input
                id="wl-player-name"
                type="text"
                maxLength={20}
                autoFocus
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="Ej: Laura"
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
        <TopNav title={`Wavelength · ${code}`} showBackToLobby />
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
                router.push("/games/wavelength");
              }}
              className="mt-5 inline-flex items-center justify-center rounded-lg bg-[#18181B] px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800"
            >
              Volver a Wavelength
            </button>
          </div>
        </main>
      </div>
    );
  }

  const updateConfig = (patch: Partial<WavelengthConfig>) => {
    sendAction({ type: "update_config", config: patch });
  };

  const togglePack = (packId: string) => {
    const current = room.config.selectedPacks;
    const next = current.includes(packId)
      ? current.filter((id) => id !== packId)
      : [...current, packId];
    updateConfig({ selectedPacks: next });
  };

  const handleApplyCustomSpectrums = () => {
    const parsed = parseCustomSpectrums(customText);
    sendAction({ type: "update_config", customSpectrums: parsed });
  };

  const activeTotalPool =
    getSpectrumPool(room.config.selectedPacks).length +
    room.customSpectrumsCount;

  const currentGuessPosition =
    localNeedle && localNeedle.turn === room.turnNumber
      ? localNeedle.pos
      : room.guessPosition;

  const handleSubmitClue = async (e: FormEvent) => {
    e.preventDefault();
    if (clueInput.trim().length < 1) return;
    const clue = clueInput;
    setClueInput("");
    await sendAction({ type: "submit_clue", clue });
  };

  const handleNeedleChange = (pos: number) => {
    setLocalNeedle({ turn: room.turnNumber, pos });
  };

  const handleNeedleCommit = (pos: number) => {
    if (room.me.hasLockedGuess) return;
    if (Math.abs(pos - lastSyncedNeedleRef.current) >= 1) {
      lastSyncedNeedleRef.current = pos;
      sendAction({ type: "move_needle", position: pos }, true);
    }
  };

  const canStart = room.players.length >= 2 && activeTotalPool > 0;
  const NEEDLE_PALETTE = [
    "#2563EB",
    "#059669",
    "#D97706",
    "#DC2626",
    "#7C3AED",
    "#0891B2",
    "#18181B",
  ];

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <TopNav
        title={`Wavelength · ${room.code}`}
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
              Modo:{" "}
              <strong className="font-semibold text-[#09090B]">
                {room.config.scoreMode === "coop"
                  ? "Cooperativo"
                  : room.config.scoreMode === "teams"
                    ? "Equipos A vs B"
                    : "Todos vs Todos"}
              </strong>
            </span>
            {room.turnNumber > 0 ? (
              <span className="rounded-full border border-zinc-200 bg-[#F8FAFC] px-2.5 py-0.5 text-xs font-medium text-[#09090B]">
                Turno {room.turnNumber} / {room.config.totalTurns}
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
          <GameHowToPlay gameId="wavelength" className="mb-4" />
        ) : null}

        {/* LOBBY */}
        {room.phase === "lobby" ? (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="space-y-5 lg:col-span-5">
              {/* Players */}
              <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
                  <div className="flex items-center gap-2">
                    <Gauge className="h-4 w-4 text-[#2563EB]" />
                    <h2 className="text-sm font-semibold text-[#09090B]">
                      Jugadores (2 a 12)
                    </h2>
                  </div>
                  <span className="rounded-full bg-[#F8FAFC] px-2.5 py-0.5 text-xs font-semibold text-[#09090B]">
                    {room.players.length} / 12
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
                        {room.config.scoreMode === "teams" ? (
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

              {/* Invite QR */}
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

            {/* Right: Spectrum Packs + Rules */}
            <div className="space-y-5 lg:col-span-7">
              <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 pb-3">
                  <div>
                    <h2 className="text-sm font-semibold text-[#09090B]">
                      Paquetes de Espectros ({activeTotalPool} pares)
                    </h2>
                    <p className="mt-0.5 text-xs text-[#71717A]">
                      Elige qué tipos de conceptos opuestos saldrán en el dial.
                    </p>
                  </div>
                  {room.me.isCreator ? (
                    <button
                      type="button"
                      disabled={isActing}
                      onClick={() => {
                        const pool =
                          WAVELENGTH_PACKS.length > 1
                            ? WAVELENGTH_PACKS.filter(
                                (p) =>
                                  !room.config.selectedPacks.includes(p.id) ||
                                  room.config.selectedPacks.length > 1
                              )
                            : WAVELENGTH_PACKS;
                        const buf = new Uint32Array(1);
                        crypto.getRandomValues(buf);
                        const picked = pool[buf[0] % pool.length];
                        if (picked) {
                          updateConfig({ selectedPacks: [picked.id] });
                        }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs font-semibold text-[#09090B] hover:border-[#2563EB] hover:bg-blue-50/50 hover:text-[#2563EB]"
                    >
                      <Shuffle className="h-3.5 w-3.5" />
                      <span>Aleatorio</span>
                    </button>
                  ) : null}
                </div>

                <div className="mt-4 space-y-2.5">
                  {WAVELENGTH_PACKS.map((pack) => {
                    const selected = room.config.selectedPacks.includes(
                      pack.id
                    );
                    return (
                      <button
                        key={pack.id}
                        type="button"
                        disabled={!room.me.isCreator}
                        onClick={() => togglePack(pack.id)}
                        className={`flex w-full items-center justify-between gap-3 rounded-lg border p-3 text-left transition-colors ${
                          selected
                            ? "border-[#2563EB] bg-blue-50/50"
                            : "border-zinc-200 bg-white hover:bg-zinc-50"
                        } disabled:cursor-default`}
                      >
                        <div>
                          <p className="text-xs font-semibold text-[#09090B]">
                            {pack.label} ({pack.spectrums.length})
                          </p>
                          <p className="mt-0.5 text-[11px] text-[#71717A]">
                            {pack.description}
                          </p>
                        </div>
                        <span
                          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                            selected
                              ? "border-[#2563EB] bg-[#2563EB] text-white"
                              : "border-zinc-300 bg-white"
                          }`}
                        >
                          {selected ? <Check className="h-3 w-3" /> : null}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {room.me.isCreator ? (
                  <div className="mt-4 border-t border-zinc-100 pt-4">
                    <label className="block text-xs font-medium text-[#09090B]">
                      Espectros personalizados opcionales (formato: Izquierda |
                      Derecha)
                    </label>
                    <textarea
                      rows={3}
                      value={customText}
                      onChange={(e) => setCustomText(e.target.value)}
                      placeholder={"Ej:\nSobrevalorado | Infravalorado\nCafé | Té"}
                      className="mt-1.5 w-full rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-2 text-xs text-[#09090B] placeholder:text-zinc-400 focus:border-[#2563EB] focus:bg-white focus:outline-none"
                    />
                    <div className="mt-2 flex items-center justify-between">
                      <span className="text-[11px] text-[#71717A]">
                        {room.customSpectrumsCount} par(es) propios cargados
                      </span>
                      <button
                        type="button"
                        disabled={isActing}
                        onClick={handleApplyCustomSpectrums}
                        className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#09090B] hover:bg-zinc-50"
                      >
                        Guardar propios
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>

              {/* Rules */}
              <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
                <h2 className="border-b border-zinc-100 pb-3 text-sm font-semibold text-[#09090B]">
                  Reglas del Duelo
                </h2>

                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-[#71717A]">
                      Modalidad de Puntuación
                    </label>
                    <div className="mt-1.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
                      <button
                        type="button"
                        disabled={!room.me.isCreator}
                        onClick={() => updateConfig({ scoreMode: "versus" })}
                        className={`rounded-lg border p-3 text-left transition-colors ${
                          room.config.scoreMode === "versus"
                            ? "border-[#2563EB] bg-blue-50/60"
                            : "border-zinc-200 bg-white hover:bg-zinc-50"
                        } disabled:cursor-default`}
                      >
                        <p className="text-xs font-semibold text-[#09090B]">
                          Todos vs Todos
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#71717A]">
                          Cada adivinador suma 2/3/4 pts; Guía gana +1 o +2.
                        </p>
                      </button>

                      <button
                        type="button"
                        disabled={!room.me.isCreator}
                        onClick={() => updateConfig({ scoreMode: "teams" })}
                        className={`rounded-lg border p-3 text-left transition-colors ${
                          room.config.scoreMode === "teams"
                            ? "border-[#2563EB] bg-blue-50/60"
                            : "border-zinc-200 bg-white hover:bg-zinc-50"
                        } disabled:cursor-default`}
                      >
                        <p className="text-xs font-semibold text-[#09090B]">
                          Equipos A vs B
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#71717A]">
                          Compiten por equipos sumando el promedio de acierto.
                        </p>
                      </button>

                      <button
                        type="button"
                        disabled={!room.me.isCreator}
                        onClick={() => updateConfig({ scoreMode: "coop" })}
                        className={`rounded-lg border p-3 text-left transition-colors ${
                          room.config.scoreMode === "coop"
                            ? "border-[#2563EB] bg-blue-50/60"
                            : "border-zinc-200 bg-white hover:bg-zinc-50"
                        } disabled:cursor-default`}
                      >
                        <p className="text-xs font-semibold text-[#09090B]">
                          Cooperativo
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#71717A]">
                          Todo el grupo suma juntos buscando Telepatía Pura.
                        </p>
                      </button>
                    </div>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-[#71717A]">
                      Turnos Totales (alternando Guía y Adivinador)
                    </label>
                    <div className="mt-1.5 grid grid-cols-4 gap-2">
                      {([4, 6, 8, 10] as const).map((turns) => (
                        <button
                          key={turns}
                          type="button"
                          disabled={!room.me.isCreator}
                          onClick={() => updateConfig({ totalTurns: turns })}
                          className={`rounded-lg border px-2 py-2 text-xs font-semibold transition-colors ${
                            room.config.totalTurns === turns
                              ? "border-[#2563EB] bg-blue-50 text-[#2563EB]"
                              : "border-zinc-200 bg-white text-[#09090B] hover:bg-zinc-50"
                          } disabled:cursor-default`}
                        >
                          {turns} turnos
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
                        : activeTotalPool === 0
                          ? "Activa al menos un paquete de espectros."
                          : `${room.players.length} jugadores listos con ${activeTotalPool} espectros.`}
                    </span>
                    <button
                      type="button"
                      disabled={isActing || !canStart}
                      onClick={() => sendAction({ type: "start_match" })}
                      className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-500"
                    >
                      <Play className="h-4 w-4" />
                      <span>¡Empezar Wavelength!</span>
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

        {/* ACTIVE TURN: GIVING_CLUE, GUESSING, REVEAL */}
        {(room.phase === "giving_clue" ||
          room.phase === "guessing" ||
          room.phase === "reveal") &&
        room.currentSpectrum ? (
          <div className="mx-auto max-w-2xl space-y-5">
            {/* Scoreboard */}
            <ScoreboardBar room={room} />

            {/* Role / Status Banner */}
            <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#2563EB]">
                    {room.phase === "giving_clue"
                      ? room.me.role === "psychic"
                        ? "Tu turno como Guía (Psíquico)"
                        : `Esperando pista de ${room.psychicName}`
                      : room.phase === "guessing"
                        ? room.me.role === "guesser"
                          ? room.me.hasLockedGuess
                            ? `Aguja fijada (${room.lockedCount}/${room.totalGuessersCount})`
                            : "Tu turno: mueve y fija tu aguja"
                          : `Adivinando (${room.lockedCount}/${room.totalGuessersCount} fijaron)`
                        : "Resultado del Turno"}
                  </span>
                  <p className="mt-0.5 text-xs text-[#71717A]">
                    Guía: <strong className="text-[#09090B]">{room.psychicName}</strong>{" "}
                    · Adivinan:{" "}
                    <strong className="text-[#09090B]">{room.guesserName}</strong>
                  </p>
                </div>

                {room.phase === "giving_clue" && room.me.role === "psychic" ? (
                  <button
                    type="button"
                    disabled={isActing}
                    onClick={() => sendAction({ type: "reroll_spectrum" })}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-1.5 text-xs font-medium text-[#09090B] hover:bg-zinc-100"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Cambiar espectro</span>
                  </button>
                ) : null}
              </div>

              {/* Clue Display when guessing or revealing */}
              {room.currentClue ? (
                <div className="mb-5 rounded-xl border border-blue-200 bg-blue-50/50 px-4 py-3 text-center">
                  <span className="text-[11px] font-medium uppercase tracking-wider text-[#2563EB]">
                    Pista de {room.psychicName}
                  </span>
                  <p className="mt-0.5 text-xl font-bold text-[#09090B]">
                    &ldquo;{room.currentClue}&rdquo;
                  </p>
                </div>
              ) : null}

              {/* Dial SVG */}
              <WavelengthDial
                leftLabel={room.currentSpectrum.leftLabel}
                rightLabel={room.currentSpectrum.rightLabel}
                guessPosition={currentGuessPosition}
                targetPosition={room.targetPosition}
                showTarget={
                  room.phase === "reveal" || room.me.role === "psychic"
                }
                showNeedle={
                  room.phase === "guessing"
                    ? room.me.role === "guesser"
                    : room.phase === "reveal"
                      ? (room.lastTurnResult?.guesses.length ?? 0) <= 1
                      : false
                }
                extraNeedles={
                  room.phase === "reveal" &&
                  room.lastTurnResult &&
                  room.lastTurnResult.guesses.length > 1
                    ? room.lastTurnResult.guesses.map((g, idx) => ({
                        id: g.playerId,
                        name: g.name,
                        position: g.position,
                        color:
                          room.config.scoreMode === "teams"
                            ? g.team === "A"
                              ? "#2563EB"
                              : "#D97706"
                            : NEEDLE_PALETTE[idx % NEEDLE_PALETTE.length],
                      }))
                    : undefined
                }
                interactive={
                  room.phase === "guessing" &&
                  room.me.role === "guesser" &&
                  !room.me.hasLockedGuess
                }
                onChangePosition={handleNeedleChange}
                onCommitPosition={handleNeedleCommit}
              />

              {/* Phase Controls */}
              {room.phase === "giving_clue" ? (
                room.me.role === "psychic" ? (
                  <form
                    onSubmit={handleSubmitClue}
                    className="mt-5 border-t border-zinc-100 pt-4"
                  >
                    <label
                      htmlFor="wl-clue"
                      className="block text-xs font-medium text-[#09090B]"
                    >
                      Escribe una sola pista conceptual para guiar al centro azul
                    </label>
                    <div className="mt-2 flex gap-2">
                      <input
                        id="wl-clue"
                        type="text"
                        maxLength={60}
                        value={clueInput}
                        onChange={(e) => setClueInput(e.target.value)}
                        placeholder="Ej: Café a las 6 de la mañana…"
                        className="min-w-0 flex-1 rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#09090B] placeholder:text-zinc-400 focus:border-[#2563EB] focus:bg-white focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={isActing || clueInput.trim().length < 1}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-500"
                      >
                        <Send className="h-3.5 w-3.5" />
                        <span>Enviar Pista</span>
                      </button>
                    </div>
                  </form>
                ) : (
                  <p className="mt-5 border-t border-zinc-100 pt-4 text-center text-xs text-[#71717A]">
                    {room.psychicName} está mirando la zona secreta y pensando
                    una pista…
                  </p>
                )
              ) : null}

              {room.phase === "guessing" ? (
                room.me.role === "guesser" ? (
                  <div className="mt-5 border-t border-zinc-100 pt-4">
                    {room.me.hasLockedGuess ? (
                      <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-center text-xs font-medium text-emerald-800">
                        ¡Aguja fijada en {room.me.myGuessPosition}%! Esperando a
                        los demás ({room.lockedCount}/{room.totalGuessersCount})…
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={isActing}
                        onClick={() =>
                          sendAction({
                            type: "lock_guess",
                            position: currentGuessPosition,
                          })
                        }
                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-blue-700"
                      >
                        <Check className="h-4 w-4" />
                        <span>
                          Fijar Mi Aguja ({currentGuessPosition}%)
                        </span>
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="mt-5 space-y-3 border-t border-zinc-100 pt-4 text-center">
                    <p className="text-xs text-[#71717A]">
                      ¡No hagas caras! {room.lockedCount} de{" "}
                      {room.totalGuessersCount} ya fijaron su aguja.
                    </p>
                    {room.lockedCount > 0 &&
                    (room.me.role === "psychic" || room.me.isCreator) ? (
                      <button
                        type="button"
                        disabled={isActing}
                        onClick={() => sendAction({ type: "reveal_now" })}
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-4 py-2 text-xs font-semibold text-[#09090B] hover:bg-zinc-50"
                      >
                        <span>Revelar Ahora</span>
                      </button>
                    ) : null}
                  </div>
                )
              ) : null}

              {room.phase === "reveal" && room.lastTurnResult ? (
                <div className="mt-5 space-y-4 border-t border-zinc-100 pt-4 text-center">
                  <div className="rounded-xl border border-zinc-200 bg-[#F8FAFC] p-4">
                    <p className="text-lg font-bold text-[#09090B]">
                      {room.lastTurnResult.guesses.length > 1
                        ? `Mejor acierto: +${room.lastTurnResult.pointsAwarded} pts`
                        : room.lastTurnResult.pointsAwarded === 4
                          ? "¡Centro Exacto! +4 puntos"
                          : room.lastTurnResult.pointsAwarded === 3
                            ? "¡Muy Cerca! +3 puntos"
                            : room.lastTurnResult.pointsAwarded === 2
                              ? "¡En el Borde! +2 puntos"
                              : "Fuera de la zona · 0 puntos"}
                    </p>
                    <p className="mt-1 text-xs text-[#71717A]">
                      Objetivo: {room.lastTurnResult.targetPosition}%
                      {room.lastTurnResult.guesses.length === 1
                        ? ` · Aguja: ${room.lastTurnResult.guessPosition}%`
                        : ""}
                      {room.config.scoreMode !== "coop" &&
                      room.lastTurnResult.psychicBonus > 0
                        ? ` · Guía (${room.lastTurnResult.psychicName}) +${room.lastTurnResult.psychicBonus} pto(s)`
                        : ""}
                    </p>

                    {room.lastTurnResult.guesses.length > 1 ? (
                      <div className="mt-3 flex flex-wrap justify-center gap-2">
                        {room.lastTurnResult.guesses.map((g) => (
                          <span
                            key={g.playerId}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs"
                          >
                            <span className="font-semibold text-[#09090B]">
                              {g.name}
                            </span>
                            <span className="text-[#71717A]">
                              ({g.position}%)
                            </span>
                            <span className="font-bold text-[#2563EB]">
                              +{g.pointsAwarded}
                            </span>
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </div>

                  <button
                    type="button"
                    disabled={isActing}
                    onClick={() => sendAction({ type: "next_turn" })}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#18181B] px-5 py-3 text-sm font-semibold text-white hover:bg-zinc-800"
                  >
                    <Play className="h-4 w-4" />
                    <span>
                      {room.turnNumber >= room.config.totalTurns
                        ? "Ver Resultado Final"
                        : "Siguiente Turno (Cambiar Roles)"}
                    </span>
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        ) : null}

        {/* GAME OVER */}
        {room.phase === "game_over" ? (
          <div className="mx-auto max-w-2xl space-y-5">
            <div className="rounded-xl border border-zinc-200 bg-white p-6 text-center shadow-sm">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700">
                <Trophy className="h-6 w-6" />
              </div>

              {room.config.scoreMode === "coop" ? (
                <>
                  <h1 className="mt-4 text-2xl font-bold text-[#09090B]">
                    Puntaje del Grupo: {room.coopScore} /{" "}
                    {room.config.totalTurns * 4}
                  </h1>
                  <p className="mt-1 text-sm font-semibold text-[#2563EB]">
                    Rango: {getCoopRank(room.coopScore, room.config.totalTurns)}
                  </p>
                </>
              ) : room.config.scoreMode === "teams" && room.teamScores ? (
                <>
                  <h1 className="mt-4 text-2xl font-bold text-[#09090B]">
                    {room.isTie
                      ? "¡Empate entre Equipos!"
                      : `¡Ganó el ${room.winnerName}!`}
                  </h1>
                  <div className="mt-3 inline-flex items-center gap-4 rounded-xl border border-zinc-200 bg-[#F8FAFC] px-5 py-2 text-sm font-bold text-[#09090B]">
                    <span className="text-[#2563EB]">
                      Equipo A: {room.teamScores.A} pts
                    </span>
                    <span className="text-zinc-300">—</span>
                    <span className="text-amber-800">
                      Equipo B: {room.teamScores.B} pts
                    </span>
                  </div>
                </>
              ) : (
                <>
                  <h1 className="mt-4 text-2xl font-bold text-[#09090B]">
                    {room.isTie
                      ? "¡Empate en el Dial!"
                      : room.winnerId === room.me.id
                        ? `¡Ganaste la partida, ${room.me.name}!`
                        : `¡Ganó ${room.winnerName}!`}
                  </h1>
                  <div className="mt-4 space-y-2 text-left">
                    {room.players.map((p, idx) => (
                      <div
                        key={p.id}
                        className={`flex items-center justify-between rounded-xl border px-4 py-2.5 text-sm ${
                          p.isMe
                            ? "border-blue-200 bg-blue-50/40"
                            : "border-zinc-200 bg-[#F8FAFC]"
                        }`}
                      >
                        <span className="font-semibold text-[#09090B]">
                          #{idx + 1} {p.name}
                          {p.isMe ? " (Tú)" : ""}
                        </span>
                        <span className="font-mono font-bold text-[#2563EB]">
                          {p.score} pts
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {/* History */}
              {room.history.length > 0 ? (
                <div className="mt-6 space-y-2 text-left">
                  <p className="text-xs font-semibold text-[#71717A]">
                    Historial de turnos
                  </p>
                  {room.history.map((h) => (
                    <div
                      key={h.turnNumber}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3.5 py-2.5 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-[#09090B]">
                          #{h.turnNumber} · &ldquo;{h.clue}&rdquo;
                        </p>
                        <p className="text-[11px] text-[#71717A]">
                          {h.spectrum.leftLabel} ↔ {h.spectrum.rightLabel} (
                          {h.psychicName} → {h.guesserName})
                        </p>
                      </div>
                      <span className="rounded-full bg-white px-2.5 py-0.5 font-bold text-[#2563EB] shadow-sm">
                        +{h.pointsAwarded} pts
                      </span>
                    </div>
                  ))}
                </div>
              ) : null}

              {room.me.isCreator ? (
                <div className="mt-6 flex flex-wrap justify-center gap-3">
                  <button
                    type="button"
                    disabled={isActing}
                    onClick={() => sendAction({ type: "start_match" })}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
                  >
                    <Play className="h-4 w-4" />
                    <span>Jugar Otra Partida</span>
                  </button>
                  <button
                    type="button"
                    disabled={isActing}
                    onClick={() => sendAction({ type: "reset_to_lobby" })}
                    className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-5 py-2.5 text-sm font-semibold text-[#09090B] hover:bg-zinc-50"
                  >
                    <RotateCcw className="h-4 w-4" />
                    <span>Cambiar Reglas / Lobby</span>
                  </button>
                </div>
              ) : (
                <p className="mt-5 text-xs text-[#71717A]">
                  Esperando a que {room.creatorName} inicie la revancha…
                </p>
              )}
            </div>
          </div>
        ) : null}
      </main>
    </div>
  );
}

function ScoreboardBar({ room }: { room: WavelengthPlayerView }) {
  if (room.config.scoreMode === "coop") {
    return (
      <div className="flex items-center justify-between rounded-xl border border-zinc-200 bg-white px-5 py-3 shadow-sm">
        <span className="text-xs font-medium text-[#71717A]">
          Puntaje Cooperativo ({room.players.length} jugadores)
        </span>
        <span className="font-mono text-lg font-bold text-[#2563EB]">
          {room.coopScore} pts
        </span>
      </div>
    );
  }

  if (room.config.scoreMode === "teams" && room.teamScores) {
    return (
      <div className="grid grid-cols-2 gap-3 rounded-xl border border-zinc-200 bg-white p-3.5 shadow-sm">
        <div className="rounded-lg border border-blue-200 bg-blue-50/40 px-3 py-2">
          <p className="text-[11px] font-medium text-[#2563EB]">
            Equipo A ({room.players.filter((p) => p.team === "A").length} jug.)
          </p>
          <p className="font-mono text-xl font-bold text-[#09090B]">
            {room.teamScores.A} pts
          </p>
        </div>
        <div className="rounded-lg border border-amber-200 bg-amber-50/40 px-3 py-2">
          <p className="text-[11px] font-medium text-amber-800">
            Equipo B ({room.players.filter((p) => p.team === "B").length} jug.)
          </p>
          <p className="font-mono text-xl font-bold text-[#09090B]">
            {room.teamScores.B} pts
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap gap-2.5 rounded-xl border border-zinc-200 bg-white p-3.5 shadow-sm">
      {room.players.map((p) => (
        <div
          key={p.id}
          className={`flex min-w-[120px] flex-1 items-baseline justify-between rounded-lg border px-3 py-2 ${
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
  );
}
