"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import QRCode from "qrcode";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  Copy,
  Eye,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Trophy,
  Users,
  Vote,
} from "lucide-react";
import { TopNav } from "@/components/layout/TopNav";
import { GameHowToPlay } from "@/components/layout/GameHowToPlay";
import { ImpostorThemeSelector } from "@/components/impostor/ImpostorThemeSelector";
import {
  ImpostorRoleCard,
  ImpostorVotePanel,
} from "@/components/impostor/ImpostorSelfPanel";
import { RandomNickButton } from "@/components/ui/RandomNickButton";
import {
  getImpostorDifficultyMeta,
  IMPOSTOR_DIFFICULTIES,
} from "@/lib/impostorHints";
import {
  HostActionPayload,
  HostRoomView,
  ImpostorRoomConfig,
} from "@/lib/impostorTypes";
import {
  formatSecondsClock,
  useClientStorageItem,
  useImpostorRoomSync,
  useSyncedCountdown,
} from "@/lib/useImpostorSync";

export default function ImpostorHostPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
          <TopNav title="Impostor · Host" showBackToLobby />
          <div className="flex flex-1 items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" />
          </div>
        </div>
      }
    >
      <ImpostorHostContent />
    </Suspense>
  );
}

function ImpostorHostContent() {
  const params = useParams<{ code: string }>();
  const router = useRouter();
  const code = (params.code ?? "").toUpperCase();

  const { value: hostToken, hydrated: tokenChecked } = useClientStorageItem(
    `jogo-impostor-host-${code}`
  );
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isActing, setIsActing] = useState(false);
  const [isPoolLoading, setIsPoolLoading] = useState(false);
  const [hostNameDraft, setHostNameDraft] = useState<string | null>(null);

  const { data: room, setData, error, isLoading, isConnected } =
    useImpostorRoomSync<HostRoomView>({
      code,
      role: "host",
      token: hostToken,
      enabled: tokenChecked && Boolean(hostToken),
    });

  const joinUrl = useMemo(() => {
    if (typeof window === "undefined") return "";
    return `${window.location.origin}/games/impostor/play/${code}`;
  }, [code]);

  useEffect(() => {
    if (!joinUrl) return;
    QRCode.toDataURL(joinUrl, {
      width: 240,
      margin: 1,
      color: { dark: "#09090B", light: "#FFFFFF" },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(null));
  }, [joinUrl]);

  const sendAction = useCallback(
    async (action: HostActionPayload) => {
      if (!hostToken) return;
      setActionError(null);
      setIsActing(true);
      try {
        const res = await fetch(
          `/api/impostor/rooms/${encodeURIComponent(code)}/action`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-room-token": hostToken,
            },
            body: JSON.stringify({ role: "host", action }),
          }
        );
        const payload = (await res.json()) as HostRoomView & {
          error?: string;
        };
        if (!res.ok) {
          throw new Error(payload.error || "No se pudo ejecutar la acción.");
        }
        setData(payload);
      } catch (err) {
        setActionError(
          err instanceof Error ? err.message : "Error ejecutando acción."
        );
      } finally {
        setIsActing(false);
      }
    },
    [code, hostToken, setData]
  );

  const countdown = useSyncedCountdown(
    room?.debateEndsAt ?? null,
    room?.debatePausedRemainingMs ?? null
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

  const handleConfigChange = (patch: Partial<ImpostorRoomConfig>) => {
    sendAction({ type: "update_config", config: patch });
  };

  if (tokenChecked && !hostToken) {
    return (
      <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
        <TopNav title="Impostor · Host" showBackToLobby />
        <main className="mx-auto flex w-full max-w-lg flex-1 flex-col items-center justify-center px-4 text-center">
          <div className="w-full rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
            <AlertCircle className="mx-auto h-8 w-8 text-[#71717A]" />
            <h1 className="mt-4 text-lg font-semibold text-[#09090B]">
              No eres el anfitrión de la sala {code}
            </h1>
            <p className="mt-2 text-sm text-[#71717A]">
              La pantalla principal solo puede abrirse desde el navegador que
              creó la sala. Si quieres jugar desde tu celular, entra como
              jugador.
            </p>
            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
              <Link
                href={`/games/impostor/play/${code}`}
                className="inline-flex items-center justify-center rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                Unirme como jugador
              </Link>
              <Link
                href="/games/impostor"
                className="inline-flex items-center justify-center rounded-lg border border-zinc-200 bg-white px-4 py-2 text-xs font-semibold text-[#09090B] hover:bg-zinc-50"
              >
                Volver a Impostor
              </Link>
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (isLoading || !tokenChecked) {
    return (
      <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
        <TopNav title="Impostor · Host" showBackToLobby />
        <div className="flex flex-1 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" />
        </div>
      </div>
    );
  }

  if (error || !room) {
    return (
      <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
        <TopNav title="Impostor · Host" showBackToLobby />
        <main className="mx-auto flex w-full max-w-lg flex-1 flex-col items-center justify-center px-4 text-center">
          <div className="w-full rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
            <AlertCircle className="mx-auto h-8 w-8 text-red-600" />
            <h1 className="mt-4 text-lg font-semibold text-[#09090B]">
              Sala no disponible
            </h1>
            <p className="mt-2 text-sm text-[#71717A]">
              {error || "La sala expiró o fue cerrada."}
            </p>
            <button
              type="button"
              onClick={() => router.push("/games/impostor")}
              className="mt-6 inline-flex items-center justify-center rounded-lg bg-[#18181B] px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800"
            >
              Crear una nueva sala
            </button>
          </div>
        </main>
      </div>
    );
  }

  const alivePlayers = room.players.filter((p) => p.isAlive);
  const seenCount = alivePlayers.filter((p) => p.hasSeenRole).length;
  const votedCount = alivePlayers.filter((p) => p.hasVoted).length;
  const currentDifficulty = room.config.difficulty ?? "normal";
  const diffMeta = getImpostorDifficultyMeta(currentDifficulty);
  const effectiveHostName = hostNameDraft ?? room.hostPlayerName ?? "Anfitrión";
  const isHostTurnToSpeak = Boolean(
    room.phase === "debate" &&
      room.selfPlayer &&
      room.currentSpeakerId === room.selfPlayer.id
  );

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <TopNav
        title={`Impostor · Sala ${room.code}`}
        showBackToLobby
        onResetGame={
          room.phase !== "lobby"
            ? () => sendAction({ type: "reset_to_lobby" })
            : undefined
        }
        resetLabel="Volver al Lobby"
      />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">
        {/* Status strip */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white px-4 py-3 shadow-sm">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#18181B] px-3 py-1 font-mono text-sm font-bold tracking-widest text-white">
              {room.code}
            </span>
            <span className="text-xs font-medium text-[#71717A]">
              Tema:{" "}
              <strong className="font-semibold text-[#09090B]">
                {room.themeLabel}
              </strong>
            </span>
            <span className="rounded-full border border-zinc-200 bg-white px-2.5 py-0.5 text-xs font-medium text-[#71717A]">
              Dificultad:{" "}
              <strong className="text-[#09090B]">{diffMeta.label}</strong>
            </span>
            {room.round > 0 ? (
              <span className="rounded-full border border-zinc-200 bg-[#F8FAFC] px-2.5 py-0.5 text-xs font-medium text-[#09090B]">
                Ronda {room.round}
              </span>
            ) : null}
          </div>

          <div className="flex items-center gap-2 text-xs text-[#71717A]">
            <span
              className={`h-2 w-2 rounded-full ${
                isConnected ? "bg-emerald-500" : "bg-amber-500"
              }`}
            />
            <span>{isConnected ? "En vivo" : "Sincronizando…"}</span>
          </div>
        </div>

        {actionError ? (
          <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
            {actionError}
          </div>
        ) : null}

        {room.phase === "lobby" ? (
          <GameHowToPlay gameId="impostor" className="mb-5" />
        ) : null}

        {/* LOBBY PHASE */}
        {room.phase === "lobby" ? (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left Column: Join QR + Players */}
            <div className="space-y-6 lg:col-span-5">
              {/* QR + Code Card */}
              <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-medium text-[#71717A]">
                      Escanea o entra con el código
                    </p>
                    <p className="mt-1 font-mono text-4xl font-bold tracking-[0.2em] text-[#09090B]">
                      {room.code}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyJoinUrl}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-1.5 text-xs font-medium text-[#09090B] transition-colors hover:bg-zinc-100"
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

                <div className="mt-4 flex flex-col items-center rounded-xl border border-zinc-100 bg-[#F8FAFC] p-4">
                  {qrDataUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={qrDataUrl}
                      alt={`Código QR sala ${room.code}`}
                      className="h-44 w-44 rounded-lg border border-zinc-200 bg-white p-2"
                    />
                  ) : (
                    <div className="flex h-44 w-44 items-center justify-center rounded-lg border border-zinc-200 bg-white text-xs text-[#71717A]">
                      Generando QR…
                    </div>
                  )}
                  <p className="mt-2.5 max-w-full truncate font-mono text-[11px] text-[#71717A]">
                    {joinUrl}
                  </p>
                </div>
              </div>

              {/* Players list + Host plays toggle */}
              <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-[#2563EB]" />
                    <h2 className="text-sm font-semibold text-[#09090B]">
                      Jugadores en la Partida
                    </h2>
                  </div>
                  <span className="rounded-full bg-[#F8FAFC] px-2.5 py-0.5 text-xs font-semibold text-[#09090B]">
                    {room.players.length} / 12
                  </span>
                </div>

                {/* Host Player Toggle */}
                <div className="mt-3 rounded-lg border border-zinc-200 bg-[#F8FAFC] p-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-[#09090B]">
                        Anfitrión también juega
                      </p>
                      <p className="text-[11px] text-[#71717A]">
                        {room.hostPlaysAsPlayer
                          ? "Tu lugar cuenta en el mínimo de 3 jugadores"
                          : "Modo solo TV / moderador (no recibes palabra)"}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={isActing}
                      onClick={() =>
                        sendAction({
                          type: "toggle_host_player",
                          enabled: !room.hostPlaysAsPlayer,
                          name: effectiveHostName,
                        })
                      }
                      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                        room.hostPlaysAsPlayer ? "bg-[#2563EB]" : "bg-zinc-300"
                      }`}
                      aria-label="Activar o desactivar participación del anfitrión"
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                          room.hostPlaysAsPlayer
                            ? "translate-x-6"
                            : "translate-x-1"
                        }`}
                      />
                    </button>
                  </div>

                  {room.hostPlaysAsPlayer ? (
                    <div className="mt-2.5 flex items-center gap-1.5">
                      <input
                        type="text"
                        maxLength={20}
                        value={effectiveHostName}
                        onChange={(e) => setHostNameDraft(e.target.value)}
                        onBlur={() => {
                          const clean = effectiveHostName.trim();
                          if (clean.length >= 2 && clean !== room.hostPlayerName) {
                            void sendAction({
                              type: "toggle_host_player",
                              enabled: true,
                              name: clean,
                            });
                          }
                        }}
                        placeholder="Tu nombre de jugador"
                        className="flex-1 rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-[#09090B] focus:border-[#2563EB] focus:outline-none"
                      />
                      <RandomNickButton
                        compact
                        currentValue={effectiveHostName}
                        onPick={(nick) => {
                          setHostNameDraft(nick);
                          void sendAction({
                            type: "toggle_host_player",
                            enabled: true,
                            name: nick,
                          });
                        }}
                      />
                    </div>
                  ) : null}
                </div>

                {room.players.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[#71717A]">
                    Esperando a que los jugadores entren desde sus celulares…
                    (Mínimo 3)
                  </p>
                ) : (
                  <ul className="mt-3 divide-y divide-zinc-100">
                    {room.players.map((p, idx) => (
                      <li
                        key={p.id}
                        className="flex items-center justify-between py-2.5"
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-7 w-7 items-center justify-center rounded-full border border-zinc-200 bg-[#F8FAFC] text-xs font-semibold text-[#09090B]">
                            {idx + 1}
                          </span>
                          <span className="text-sm font-medium text-[#09090B]">
                            {p.name}
                          </span>
                          {p.isHost ? (
                            <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-[#2563EB]">
                              Host · Tú
                            </span>
                          ) : null}
                        </div>
                        {p.isHost ? (
                          <button
                            type="button"
                            onClick={() =>
                              sendAction({
                                type: "toggle_host_player",
                                enabled: false,
                              })
                            }
                            title="Pasar a modo solo TV / no jugar"
                            className="rounded-lg px-2 py-1 text-[11px] font-medium text-[#71717A] transition-colors hover:bg-zinc-100 hover:text-[#09090B]"
                          >
                            Quitarme
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              sendAction({
                                type: "kick_player",
                                playerId: p.id,
                              })
                            }
                            title="Quitar de la sala"
                            className="rounded-lg p-1.5 text-zinc-400 transition-colors hover:bg-red-50 hover:text-[#DC2626]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            {/* Right Column: Theme + Rules + Start */}
            <div className="space-y-6 lg:col-span-7">
              <ImpostorThemeSelector
                currentThemeLabel={room.themeLabel}
                wordPoolCount={room.wordPoolCount}
                onLoadingChange={setIsPoolLoading}
                onApplyPool={async (themeLabel, wordPool) => {
                  await sendAction({
                    type: "update_config",
                    themeLabel,
                    wordPool,
                  });
                }}
              />

              {/* Game Rules */}
              <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
                <h2 className="border-b border-zinc-100 pb-3 text-sm font-semibold text-[#09090B]">
                  Reglas de la Partida
                </h2>

                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {/* Impostor Count */}
                  <div>
                    <label className="block text-xs font-medium text-[#71717A]">
                      Cantidad de Impostores
                    </label>
                    <div className="mt-1.5 grid grid-cols-2 gap-2">
                      {([1, 2] as const).map((count) => {
                        const disabled = count === 2 && room.players.length < 5;
                        const active = room.config.impostorCount === count;
                        return (
                          <button
                            key={count}
                            type="button"
                            disabled={disabled}
                            onClick={() =>
                              handleConfigChange({ impostorCount: count })
                            }
                            className={`rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                              active
                                ? "border-[#2563EB] bg-blue-50 text-[#2563EB]"
                                : "border-zinc-200 bg-white text-[#09090B] hover:bg-zinc-50"
                            } disabled:cursor-not-allowed disabled:opacity-40`}
                          >
                            {count} {count === 1 ? "Impostor" : "Impostores (5+)"}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Difficulty & Impostor Clues */}
                  <div className="sm:col-span-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="block text-xs font-medium text-[#71717A]">
                        Dificultad y Pistas para el Impostor
                      </label>
                      <span className="text-[11px] font-semibold text-[#2563EB]">
                        {diffMeta.label}: {diffMeta.shortDesc}
                      </span>
                    </div>
                    <div className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {IMPOSTOR_DIFFICULTIES.map((opt) => {
                        const active = currentDifficulty === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() =>
                              handleConfigChange({
                                difficulty: opt.id,
                                hintMode: opt.id === "extrema" ? "none" : "category",
                              })
                            }
                            className={`rounded-lg border px-2.5 py-2 text-left transition-colors ${
                              active
                                ? "border-[#2563EB] bg-blue-50 text-[#2563EB]"
                                : "border-zinc-200 bg-white text-[#09090B] hover:bg-zinc-50"
                            }`}
                          >
                            <p className="text-xs font-semibold">{opt.label}</p>
                            <p
                              className={`mt-0.5 text-[10px] ${
                                active ? "text-blue-700/80" : "text-[#71717A]"
                              }`}
                            >
                              {opt.shortDesc}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                    <p className="mt-2 rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-2 text-[11px] leading-relaxed text-[#71717A]">
                      {diffMeta.impostorPreview}
                    </p>
                  </div>

                  {/* Debate Timer */}
                  <div>
                    <label className="block text-xs font-medium text-[#71717A]">
                      Tiempo de Debate
                    </label>
                    <div className="mt-1.5 grid grid-cols-4 gap-1.5">
                      {([0, 60, 120, 180] as const).map((secs) => (
                        <button
                          key={secs}
                          type="button"
                          onClick={() =>
                            handleConfigChange({ debateSeconds: secs })
                          }
                          className={`rounded-lg border px-2 py-2 text-xs font-semibold transition-colors ${
                            room.config.debateSeconds === secs
                              ? "border-[#2563EB] bg-blue-50 text-[#2563EB]"
                              : "border-zinc-200 bg-white text-[#09090B] hover:bg-zinc-50"
                          }`}
                        >
                          {secs === 0 ? "Libre" : `${secs / 60}m`}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Voter visibility */}
                  <div>
                    <label className="block text-xs font-medium text-[#71717A]">
                      Transparencia de Votos
                    </label>
                    <div className="mt-1.5 grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          handleConfigChange({ showVoterNames: true })
                        }
                        className={`rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                          room.config.showVoterNames
                            ? "border-[#2563EB] bg-blue-50 text-[#2563EB]"
                            : "border-zinc-200 bg-white text-[#09090B] hover:bg-zinc-50"
                        }`}
                      >
                        Públicos al final
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleConfigChange({ showVoterNames: false })
                        }
                        className={`rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                          !room.config.showVoterNames
                            ? "border-[#2563EB] bg-blue-50 text-[#2563EB]"
                            : "border-zinc-200 bg-white text-[#09090B] hover:bg-zinc-50"
                        }`}
                      >
                        Solo conteo
                      </button>
                    </div>
                  </div>
                </div>

                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-4">
                  <p className="text-xs text-[#71717A]">
                    {isPoolLoading
                      ? "Cargando temática seleccionada…"
                      : room.players.length < 3
                        ? `Faltan ${3 - room.players.length} jugador(es) para iniciar.`
                        : room.wordPoolCount === 0
                          ? "Carga una temática de palabras antes de iniciar."
                          : `Todo listo con ${room.players.length} jugadores y ${room.wordPoolCount} palabras.`}
                  </p>
                  <button
                    type="button"
                    disabled={
                      isActing ||
                      isPoolLoading ||
                      room.players.length < 3 ||
                      room.wordPoolCount === 0
                    }
                    onClick={() => sendAction({ type: "start_match" })}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-500"
                  >
                    <Play className="h-4 w-4" />
                    <span>{isPoolLoading ? "Cargando…" : "Iniciar Partida"}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {/* REVEAL PHASE */}
        {room.phase === "reveal" ? (
          <div className="space-y-6">
            <div className="rounded-xl border border-zinc-200 bg-white p-6 text-center shadow-sm">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-zinc-200 bg-[#F8FAFC] text-[#2563EB]">
                <Eye className="h-6 w-6" />
              </div>
              <h1 className="mt-4 text-2xl font-bold tracking-tight text-[#09090B]">
                Miren su rol y palabra secreta
              </h1>
              <p className="mt-1.5 text-sm text-[#71717A]">
                Cuando todos confirmen &ldquo;Listo, ya vi mi palabra&rdquo;,
                comenzará el debate automáticamente. ({seenCount} /{" "}
                {alivePlayers.length} listos)
              </p>

              <div className="mt-6 flex justify-center">
                <button
                  type="button"
                  disabled={isActing}
                  onClick={() => sendAction({ type: "start_debate" })}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#18181B] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-zinc-800"
                >
                  <Play className="h-4 w-4" />
                  <span>Pasar a Debate Ahora</span>
                </button>
              </div>
            </div>

            {room.selfPlayer ? (
              <ImpostorRoleCard
                me={room.selfPlayer}
                phase={room.phase}
                round={room.round}
                themeLabel={room.themeLabel}
                difficulty={currentDifficulty}
                isHostMode
                isActing={isActing}
                onMarkSeen={() => sendAction({ type: "host_mark_seen" })}
              />
            ) : null}

            <PlayerStatusGrid
              players={room.players}
              phase={room.phase}
              speakingOrder={room.speakingOrder}
              onKick={(id) => sendAction({ type: "kick_player", playerId: id })}
            />
          </div>
        ) : null}

        {/* DEBATE PHASE */}
        {room.phase === "debate" ? (
          <div className="space-y-6">
            <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
              <div className="flex flex-col items-center justify-between gap-6 md:flex-row">
                <div className="w-full md:w-auto">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-[#F8FAFC] px-3 py-1 text-xs font-medium text-[#71717A]">
                      <Clock className="h-3.5 w-3.5 text-[#2563EB]" />
                      <span>
                        Ronda {room.round} · Vuelta {room.clueCycle} de pistas
                      </span>
                    </span>
                    <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#2563EB]">
                      Dificultad: {diffMeta.label}
                    </span>
                  </div>

                  {room.cycleCompleted ? (
                    <>
                      <h1 className="mt-3 text-2xl font-bold tracking-tight text-[#09090B]">
                        ¡Vuelta {room.clueCycle} completada!
                      </h1>
                      <p className="mt-1 text-sm text-[#71717A]">
                        Todos los jugadores activos ya dieron su pista. Pueden
                        hacer otra vuelta de pistas o pasar a votación.
                      </p>
                    </>
                  ) : (
                    <>
                      <h1 className="mt-3 text-2xl font-bold tracking-tight text-[#09090B]">
                        Turno de:{" "}
                        <span className="text-[#2563EB]">
                          {room.currentSpeakerName ?? "—"}
                        </span>
                        {isHostTurnToSpeak ? " (tú)" : ""}
                      </h1>
                      <p className="mt-1 text-sm text-[#71717A]">
                        Da una pista corta relacionada con la palabra sin ser
                        demasiado obvio, luego avanza al siguiente jugador.
                      </p>
                    </>
                  )}
                </div>

                <div className="flex shrink-0 flex-col items-center rounded-xl border border-zinc-200 bg-[#F8FAFC] px-6 py-4">
                  <span className="text-[11px] font-medium uppercase tracking-wider text-[#71717A]">
                    Tiempo
                  </span>
                  <span className="mt-1 font-mono text-4xl font-bold text-[#09090B]">
                    {countdown !== null
                      ? formatSecondsClock(countdown)
                      : "Libre"}
                  </span>
                  {room.debatePausedRemainingMs !== null ? (
                    <span className="mt-1 text-xs font-medium text-amber-600">
                      Pausado
                    </span>
                  ) : null}
                </div>
              </div>

              {/* Speaking Order Strip */}
              {room.speakingOrder.length > 0 ? (
                <div className="mt-5 rounded-xl border border-zinc-200 bg-[#F8FAFC] p-3.5">
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
                    Orden de palabra · Vuelta {room.clueCycle}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {room.speakingOrder.map((s, idx) => (
                      <div
                        key={s.id}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                          s.status === "speaking"
                            ? "border-[#2563EB] bg-[#2563EB] text-white"
                            : s.status === "spoken"
                              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                              : "border-zinc-200 bg-white text-[#71717A]"
                        }`}
                      >
                        {s.status === "spoken" ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : (
                          <span className="font-mono">{idx + 1}.</span>
                        )}
                        <span>{s.name}</span>
                        {s.status === "speaking" ? (
                          <span className="ml-0.5 rounded bg-white/20 px-1.5 py-0.5 text-[10px]">
                            Ahora
                          </span>
                        ) : null}
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-4">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={
                      isActing ||
                      (room.clueCycle <= 1 &&
                        !room.cycleCompleted &&
                        room.speakingOrder[0]?.status === "speaking")
                    }
                    onClick={() => sendAction({ type: "prev_speaker" })}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#09090B] transition-colors hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>Anterior</span>
                  </button>

                  <button
                    type="button"
                    disabled={isActing}
                    onClick={() => sendAction({ type: "next_speaker" })}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#18181B] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 disabled:opacity-50"
                  >
                    {room.cycleCompleted ? (
                      <>
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Otra vuelta de pistas</span>
                      </>
                    ) : (
                      <>
                        <span>Siguiente jugador</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </>
                    )}
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  {room.config.debateSeconds > 0 ? (
                    <button
                      type="button"
                      disabled={isActing}
                      onClick={() => sendAction({ type: "toggle_pause_debate" })}
                      className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-4 py-2 text-xs font-semibold text-[#09090B] transition-colors hover:bg-zinc-50"
                    >
                      {room.debatePausedRemainingMs !== null ? (
                        <>
                          <Play className="h-3.5 w-3.5" />
                          <span>Reanudar</span>
                        </>
                      ) : (
                        <>
                          <Pause className="h-3.5 w-3.5" />
                          <span>Pausar</span>
                        </>
                      )}
                    </button>
                  ) : null}

                  <button
                    type="button"
                    disabled={isActing}
                    onClick={() => sendAction({ type: "open_voting" })}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
                  >
                    <Vote className="h-4 w-4" />
                    <span>Abrir Votación</span>
                  </button>
                </div>
              </div>
            </div>

            {room.selfPlayer ? (
              <ImpostorRoleCard
                me={room.selfPlayer}
                phase={room.phase}
                round={room.round}
                themeLabel={room.themeLabel}
                difficulty={currentDifficulty}
                isHostMode
              />
            ) : null}

            <PlayerStatusGrid
              players={room.players}
              phase={room.phase}
              speakingOrder={room.speakingOrder}
              onKick={(id) => sendAction({ type: "kick_player", playerId: id })}
            />
          </div>
        ) : null}

        {/* VOTING PHASE */}
        {room.phase === "voting" ? (
          <div className="space-y-6">
            <div className="rounded-xl border border-zinc-200 bg-white p-6 text-center shadow-sm">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-zinc-200 bg-blue-50 text-[#2563EB]">
                <Vote className="h-6 w-6" />
              </div>
              <h1 className="mt-4 text-2xl font-bold tracking-tight text-[#09090B]">
                Votación Abierta
              </h1>
              <p className="mt-1.5 text-sm text-[#71717A]">
                Votos registrados:{" "}
                <strong className="font-semibold text-[#09090B]">
                  {votedCount} de {alivePlayers.length}
                </strong>
                . Los resultados se revelarán automáticamente al votar todos.
              </p>

              <div className="mx-auto mt-4 h-2 w-full max-w-md overflow-hidden rounded-full bg-zinc-100">
                <div
                  className="h-full rounded-full bg-[#2563EB] transition-all duration-300"
                  style={{
                    width: `${
                      alivePlayers.length > 0
                        ? Math.round((votedCount / alivePlayers.length) * 100)
                        : 0
                    }%`,
                  }}
                />
              </div>

              <div className="mt-6 flex justify-center">
                <button
                  type="button"
                  disabled={isActing}
                  onClick={() => sendAction({ type: "close_voting" })}
                  className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-4 py-2 text-xs font-semibold text-[#09090B] transition-colors hover:bg-zinc-50"
                >
                  <span>Cerrar votación y revelar ahora</span>
                </button>
              </div>
            </div>

            {room.selfPlayer ? (
              <ImpostorVotePanel
                me={room.selfPlayer}
                players={room.players}
                round={room.round}
                isHostMode
                isActing={isActing}
                onCastVote={(targetId) =>
                  sendAction({ type: "host_cast_vote", targetId })
                }
              />
            ) : null}

            <PlayerStatusGrid
              players={room.players}
              phase={room.phase}
              speakingOrder={room.speakingOrder}
              onKick={(id) => sendAction({ type: "kick_player", playerId: id })}
            />
          </div>
        ) : null}

        {/* ROUND RESULT PHASE */}
        {room.phase === "round_result" && room.lastOutcome ? (
          <div className="space-y-6">
            <OutcomeCard outcome={room.lastOutcome} />

            <div className="flex justify-center">
              <button
                type="button"
                disabled={isActing}
                onClick={() => sendAction({ type: "next_round" })}
                className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
              >
                <Play className="h-4 w-4" />
                <span>Comenzar Siguiente Ronda</span>
              </button>
            </div>
          </div>
        ) : null}

        {/* GAME OVER PHASE */}
        {room.phase === "game_over" ? (
          <div className="space-y-6">
            <div className="rounded-xl border border-zinc-200 bg-white p-6 text-center shadow-sm">
              <div
                className={`mx-auto flex h-12 w-12 items-center justify-center rounded-xl border ${
                  room.winner === "crew"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-red-200 bg-red-50 text-red-700"
                }`}
              >
                <Trophy className="h-6 w-6" />
              </div>

              <h1 className="mt-4 text-3xl font-bold tracking-tight text-[#09090B]">
                {room.winner === "crew"
                  ? "¡Ganan los Tripulantes!"
                  : "¡Ganan los Impostores!"}
              </h1>
              <p className="mt-1.5 text-sm text-[#71717A]">
                {room.winner === "crew"
                  ? "Descubrieron y expulsaron a todos los impostores."
                  : "Los impostores lograron sobrevivir e igualar en número a la tripulación."}
              </p>

              <div className="mx-auto mt-6 grid max-w-2xl grid-cols-1 gap-4 text-left sm:grid-cols-2">
                <div className="rounded-xl border border-zinc-200 bg-[#F8FAFC] p-4">
                  <p className="text-xs font-medium text-[#71717A]">
                    La palabra secreta era
                  </p>
                  <div className="mt-2 flex items-center gap-3">
                    {room.secretWord?.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={room.secretWord.imageUrl}
                        alt={room.secretWord.name}
                        className="h-12 w-12 rounded-lg border border-zinc-200 object-cover"
                      />
                    ) : null}
                    <div>
                      <p className="text-base font-bold text-[#09090B]">
                        {room.secretWord?.name ?? "—"}
                      </p>
                      <p className="text-xs text-[#71717A]">
                        {room.secretWord?.franchise ?? room.themeLabel}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-zinc-200 bg-[#F8FAFC] p-4">
                  <p className="text-xs font-medium text-[#71717A]">
                    Impostor(es) de la partida
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {room.impostorNames.map((name) => (
                      <span
                        key={name}
                        className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-3 py-1 text-xs font-semibold text-red-700"
                      >
                        <ShieldAlert className="h-3.5 w-3.5" />
                        {name}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  disabled={isActing}
                  onClick={() => sendAction({ type: "start_match" })}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
                >
                  <Play className="h-4 w-4" />
                  <span>Nueva Palabra (Misma Sala)</span>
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
              </div>
            </div>

            {room.lastOutcome ? (
              <OutcomeCard outcome={room.lastOutcome} />
            ) : null}
          </div>
        ) : null}
      </main>
    </div>
  );
}

function PlayerStatusGrid({
  players,
  phase,
  speakingOrder = [],
  onKick,
}: {
  players: HostRoomView["players"];
  phase: HostRoomView["phase"];
  speakingOrder?: HostRoomView["speakingOrder"];
  onKick: (playerId: string) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
      {players.map((p) => {
        const speakerIdx = speakingOrder.findIndex((s) => s.id === p.id);
        const speakerEntry = speakerIdx >= 0 ? speakingOrder[speakerIdx] : null;
        const isSpeakingNow =
          phase === "debate" && speakerEntry?.status === "speaking";

        const badge = !p.isAlive ? (
          <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-500">
            Expulsado
          </span>
        ) : phase === "reveal" ? (
          p.hasSeenRole ? (
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
              Listo ✓
            </span>
          ) : (
            <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">
              Leyendo…
            </span>
          )
        ) : phase === "debate" && speakerEntry ? (
          speakerEntry.status === "speaking" ? (
            <span className="rounded-full bg-[#2563EB] px-2 py-0.5 text-[11px] font-semibold text-white">
              Hablando ahora
            </span>
          ) : speakerEntry.status === "spoken" ? (
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
              Ya habló ✓
            </span>
          ) : (
            <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-[#71717A]">
              Turno #{speakerIdx + 1}
            </span>
          )
        ) : phase === "voting" ? (
          p.hasVoted ? (
            <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-[#2563EB]">
              Votó ✓
            </span>
          ) : (
            <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-[#71717A]">
              Votando…
            </span>
          )
        ) : (
          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
            Activo
          </span>
        );

        return (
          <div
            key={p.id}
            className={`flex flex-col justify-between rounded-xl border p-4 transition-colors ${
              !p.isAlive
                ? "border-zinc-200/70 bg-[#F4F4F5]/75 opacity-65"
                : isSpeakingNow
                  ? "border-2 border-[#2563EB] bg-white shadow-sm"
                  : "border-zinc-200 bg-white shadow-sm"
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[#09090B]">
                  {p.name}
                </p>
                {p.isHost ? (
                  <span className="text-[10px] font-semibold text-[#2563EB]">
                    Host
                  </span>
                ) : null}
              </div>
              {p.isAlive && !p.isHost ? (
                <button
                  type="button"
                  onClick={() => onKick(p.id)}
                  title="Expulsar por desconexión"
                  className="rounded p-1 text-zinc-300 transition-colors hover:bg-red-50 hover:text-[#DC2626]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </div>
            <div className="mt-3 flex items-center justify-between">
              {badge}
              {!p.isAlive && p.wasImpostor !== null ? (
                <span className="text-[11px] font-medium text-[#71717A]">
                  {p.wasImpostor ? "Impostor" : "Inocente"}
                </span>
              ) : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function OutcomeCard({
  outcome,
}: {
  outcome: NonNullable<HostRoomView["lastOutcome"]>;
}) {
  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
      <div className="text-center">
        <span className="text-xs font-medium uppercase tracking-wider text-[#71717A]">
          Resultado · Ronda {outcome.round}
        </span>

        {outcome.reason === "majority" && outcome.eliminatedPlayerName ? (
          <>
            <h2 className="mt-2 text-2xl font-bold text-[#09090B]">
              {outcome.eliminatedPlayerName} fue expulsado
            </h2>
            <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1 text-xs font-semibold">
              {outcome.eliminatedWasImpostor ? (
                <span className="flex items-center gap-1.5 text-emerald-700">
                  <ShieldCheck className="h-4 w-4" />
                  ¡Acertaron! Era un Impostor
                </span>
              ) : (
                <span className="flex items-center gap-1.5 text-red-700">
                  <ShieldAlert className="h-4 w-4" />
                  Era Inocente…
                </span>
              )}
            </div>
          </>
        ) : outcome.reason === "tie" ? (
          <>
            <h2 className="mt-2 text-2xl font-bold text-[#09090B]">
              Empate en la votación
            </h2>
            <p className="mt-1 text-sm text-[#71717A]">
              Nadie fue expulsado en esta ronda.
            </p>
          </>
        ) : (
          <>
            <h2 className="mt-2 text-2xl font-bold text-[#09090B]">
              Votación omitida
            </h2>
            <p className="mt-1 text-sm text-[#71717A]">
              La mayoría decidió no expulsar a nadie en esta ronda.
            </p>
          </>
        )}
      </div>

      {/* Tally bars */}
      {outcome.tallies.length > 0 ? (
        <div className="mx-auto mt-6 max-w-xl space-y-2.5">
          {outcome.tallies.map((t) => (
            <div
              key={t.targetId}
              className="flex items-center justify-between rounded-lg border border-zinc-200 bg-[#F8FAFC] px-4 py-2.5"
            >
              <span className="text-sm font-semibold text-[#09090B]">
                {t.targetName}
              </span>
              <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-bold text-[#2563EB] shadow-sm">
                {t.votes} {t.votes === 1 ? "voto" : "votos"}
              </span>
            </div>
          ))}
        </div>
      ) : null}

      {/* Detailed breakdown if enabled */}
      {outcome.voteDetails.length > 0 ? (
        <div className="mx-auto mt-5 max-w-xl border-t border-zinc-100 pt-4">
          <p className="mb-2 text-xs font-medium text-[#71717A]">
            Detalle de votos
          </p>
          <div className="flex flex-wrap gap-2">
            {outcome.voteDetails.map((v) => (
              <span
                key={v.voterId}
                className="rounded-md border border-zinc-200 bg-white px-2.5 py-1 text-xs text-[#09090B]"
              >
                <strong>{v.voterName}</strong> → {v.targetName}
              </span>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
