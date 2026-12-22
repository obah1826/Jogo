"use client";

import { FormEvent, Suspense, useCallback, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Check,
  Clock,
  Loader2,
  LogOut,
  Sparkles,
  Trophy,
  UserCheck,
} from "lucide-react";
import { TopNav } from "@/components/layout/TopNav";
import { GameHowToPlay } from "@/components/layout/GameHowToPlay";
import {
  ImpostorRoleCard,
  ImpostorVotePanel,
} from "@/components/impostor/ImpostorSelfPanel";
import { useParty } from "@/components/party/PartyProvider";
import { RandomNickButton } from "@/components/ui/RandomNickButton";
import { pickRandomNick } from "@/data/randomNicks";
import { getImpostorDifficultyMeta } from "@/lib/impostorHints";
import {
  AutoPartySessionPayload,
  saveAutoPartySession,
} from "@/lib/partyClientHelper";
import { PlayerActionPayload, PlayerRoomView } from "@/lib/impostorTypes";
import {
  formatSecondsClock,
  setClientStorageItem,
  useClientStorageItem,
  useImpostorRoomSync,
  useSyncedCountdown,
} from "@/lib/useImpostorSync";

export default function ImpostorPlayerPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
          <TopNav title="Impostor" showBackToLobby />
          <div className="flex flex-1 items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" />
          </div>
        </div>
      }
    >
      <ImpostorPlayerContent />
    </Suspense>
  );
}

function ImpostorPlayerContent() {
  const params = useParams<{ code: string }>();
  const router = useRouter();
  const { party, returnPartyToLobby } = useParty();
  const code = (params.code ?? "").toUpperCase();

  const storageKey = `jogo-impostor-player-${code}`;
  const { value: playerToken, hydrated: tokenChecked } =
    useClientStorageItem(storageKey);

  // Join form
  const [nickname, setNickname] = useState("");
  const [isJoining, setIsJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [isActing, setIsActing] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const handleAuthInvalid = useCallback(() => {
    setClientStorageItem(storageKey, null);
  }, [storageKey]);

  const {
    data: room,
    setData,
    error: syncError,
    isLoading,
    isConnected,
  } = useImpostorRoomSync<PlayerRoomView>({
    code,
    role: "player",
    token: playerToken,
    enabled: tokenChecked && Boolean(playerToken),
    onAuthInvalid: handleAuthInvalid,
  });

  const countdown = useSyncedCountdown(
    room?.debateEndsAt ?? null,
    room?.debatePausedRemainingMs ?? null
  );

  const handleJoin = async (e: FormEvent) => {
    e.preventDefault();
    setJoinError(null);
    const chosenName = nickname.trim() || pickRandomNick();
    if (!nickname.trim()) setNickname(chosenName);
    setIsJoining(true);
    try {
      const res = await fetch(
        `/api/impostor/rooms/${encodeURIComponent(code)}/join`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: chosenName,
            playerToken: playerToken ?? undefined,
          }),
        }
      );
      const payload = (await res.json()) as {
        playerToken?: string;
        code?: string;
        partySession?: AutoPartySessionPayload;
        error?: string;
      };
      if (!res.ok || !payload.playerToken) {
        throw new Error(payload.error || "No se pudo entrar a la sala.");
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

  const sendAction = useCallback(
    async (action: PlayerActionPayload) => {
      if (!playerToken) return;
      setActionError(null);
      setIsActing(true);
      try {
        const res = await fetch(
          `/api/impostor/rooms/${encodeURIComponent(code)}/action`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-room-token": playerToken,
            },
            body: JSON.stringify({ role: "player", action }),
          }
        );
        const payload = (await res.json()) as
          | (PlayerRoomView & { error?: string })
          | { left: true; error?: string };
        if (!res.ok) {
          throw new Error(
            ("error" in payload && payload.error) ||
              "No se pudo realizar la acción."
          );
        }
        if ("left" in payload && payload.left) {
          setClientStorageItem(storageKey, null);
          router.push("/games/impostor");
          return;
        }
        setData(payload as PlayerRoomView);
      } catch (err) {
        setActionError(
          err instanceof Error ? err.message : "Error enviando acción."
        );
      } finally {
        setIsActing(false);
      }
    },
    [code, playerToken, router, setData, storageKey]
  );

  if (!tokenChecked || (playerToken && isLoading)) {
    return (
      <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
        <TopNav title={`Impostor · ${code}`} showBackToLobby />
        <div className="flex flex-1 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" />
        </div>
      </div>
    );
  }

  // Not joined yet -> show mobile join screen
  if (!playerToken) {
    return (
      <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
        <TopNav title={`Sala ${code}`} showBackToLobby />
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-8">
          <form
            onSubmit={handleJoin}
            className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm"
          >
            <span className="inline-flex items-center rounded-lg bg-[#18181B] px-3 py-1 font-mono text-sm font-bold tracking-widest text-white">
              {code}
            </span>

            <h1 className="mt-4 text-xl font-bold tracking-tight text-[#09090B]">
              Entrar a la partida
            </h1>
            <p className="mt-1 text-xs text-[#71717A]">
              Escribe tu nombre o apodo (o déjalo vacío para uno aleatorio).
            </p>

            {joinError ? (
              <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-[#DC2626]">
                {joinError}
              </p>
            ) : null}

            <div className="mt-4">
              <label
                htmlFor="player-name"
                className="block text-xs font-medium text-[#09090B]"
              >
                Tu nombre
              </label>
              <div className="mt-1.5 flex items-center gap-2">
                <input
                  id="player-name"
                  type="text"
                  maxLength={20}
                  autoFocus
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  placeholder="Ej: Juanito 6 Brazos"
                  className="flex-1 rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#09090B] placeholder:text-zinc-400 focus:border-[#2563EB] focus:bg-white focus:outline-none"
                />
                <RandomNickButton
                  currentValue={nickname}
                  onPick={setNickname}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isJoining}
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
        <TopNav title={`Sala ${code}`} showBackToLobby />
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-4 text-center">
          <div className="w-full rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
            <AlertCircle className="mx-auto h-8 w-8 text-[#DC2626]" />
            <h1 className="mt-4 text-lg font-semibold text-[#09090B]">
              No se pudo conectar a la sala
            </h1>
            <p className="mt-2 text-xs text-[#71717A]">
              {syncError || "La sala no existe o expiró."}
            </p>
            <button
              type="button"
              onClick={() => {
                setClientStorageItem(storageKey, null);
                router.push("/games/impostor");
              }}
              className="mt-5 inline-flex items-center justify-center rounded-lg bg-[#18181B] px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800"
            >
              Volver al inicio de Impostor
            </button>
          </div>
        </main>
      </div>
    );
  }

  const diffMeta = getImpostorDifficultyMeta(room.config.difficulty ?? "normal");
  const isMySpeakingTurn =
    room.phase === "debate" && room.currentSpeakerId === room.me.id;
  const mySpeakerPos = room.speakingOrder.findIndex((s) => s.id === room.me.id);

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <TopNav title={`Impostor · ${room.code}`} showBackToLobby />

      <main className="mx-auto w-full max-w-md flex-1 px-4 py-5">
        {/* Player Top Identity Bar */}
        <div className="mb-4 flex items-center justify-between rounded-xl border border-zinc-200 bg-white px-4 py-3 shadow-sm">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#18181B] text-xs font-bold text-white">
              {room.me.name.slice(0, 2).toUpperCase()}
            </span>
            <div>
              <p className="text-sm font-semibold text-[#09090B]">
                {room.me.name}
              </p>
              <p className="flex items-center gap-1.5 text-[11px] text-[#71717A]">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    isConnected ? "bg-emerald-500" : "bg-amber-500"
                  }`}
                />
                <span>
                  Sala {room.code} ·{" "}
                  {room.me.isAlive ? "En juego" : "Eliminado"}
                </span>
              </p>
            </div>
          </div>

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
              title={
                party?.me.isLeader
                  ? "Volver al Lobby con toda la Party"
                  : "Salir de la sala"
              }
              className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-[#71717A] hover:bg-zinc-50 hover:text-[#09090B]"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>{party?.me.isLeader ? "Cambiar juego" : "Salir"}</span>
            </button>
          ) : null}
        </div>

        {actionError ? (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-medium text-[#DC2626]">
            {actionError}
          </div>
        ) : null}

        {room.phase === "lobby" ? (
          <GameHowToPlay gameId="impostor" className="mb-4" />
        ) : null}

        {/* LOBBY */}
        {room.phase === "lobby" ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-zinc-200 bg-white p-6 text-center shadow-sm">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-zinc-200 bg-blue-50 text-[#2563EB]">
                <UserCheck className="h-5 w-5" />
              </div>
              <h1 className="mt-4 text-lg font-bold text-[#09090B]">
                ¡Estás dentro de la sala!
              </h1>
              <p className="mt-1 text-xs leading-relaxed text-[#71717A]">
                Espera a que el anfitrión inicie la partida.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-[#F8FAFC] px-3 py-1 text-xs font-medium text-[#09090B]">
                  <Sparkles className="h-3.5 w-3.5 text-[#2563EB]" />
                  <span>{room.themeLabel}</span>
                </span>
                <span className="rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-[#71717A]">
                  Dificultad: <strong className="text-[#09090B]">{diffMeta.label}</strong>
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
              <p className="text-xs font-semibold text-[#71717A]">
                Jugadores en sala ({room.players.length})
              </p>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {room.players.map((p) => (
                  <span
                    key={p.id}
                    className={`rounded-full border px-2.5 py-1 text-xs font-medium ${
                      p.id === room.me.id
                        ? "border-[#2563EB] bg-blue-50 text-[#2563EB]"
                        : "border-zinc-200 bg-[#F8FAFC] text-[#09090B]"
                    }`}
                  >
                    {p.name}
                    {p.isHost ? " (Host)" : ""}
                  </span>
                ))}
              </div>
            </div>
          </div>
        ) : null}

        {/* REVEAL & DEBATE: Secret Role Card + Speaking Turn Tracker */}
        {room.phase === "reveal" || room.phase === "debate" ? (
          <div className="space-y-4">
            {room.phase === "debate" ? (
              <div
                className={`rounded-xl border bg-white p-4 shadow-sm ${
                  isMySpeakingTurn
                    ? "border-2 border-[#2563EB]"
                    : "border-zinc-200"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-[#71717A]">
                    <Clock className="h-3.5 w-3.5 text-[#2563EB]" />
                    <span>
                      Ronda {room.round} · Vuelta {room.clueCycle}
                    </span>
                  </span>
                  <span className="font-mono text-sm font-bold text-[#09090B]">
                    {countdown !== null
                      ? formatSecondsClock(countdown)
                      : "Libre"}
                  </span>
                </div>

                {room.cycleCompleted ? (
                  <div className="mt-2.5 rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-2.5 text-xs text-[#09090B]">
                    <strong>¡Vuelta {room.clueCycle} completada!</strong> El
                    anfitrión puede dar otra vuelta de pistas o abrir votación.
                  </div>
                ) : isMySpeakingTurn ? (
                  <div className="mt-2.5 space-y-2.5">
                    <div>
                      <p className="text-sm font-bold text-[#2563EB]">
                        ¡Es tu turno de dar una pista!
                      </p>
                      <p className="text-xs text-[#71717A]">
                        Di una palabra o pista corta en voz alta y presiona el
                        botón para pasar el turno.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={isActing}
                      onClick={() => sendAction({ type: "finish_clue_turn" })}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#18181B] px-4 py-2.5 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
                    >
                      <span>Ya di mi pista · Siguiente turno</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : (
                  <div className="mt-2">
                    <p className="text-sm font-semibold text-[#09090B]">
                      Habla ahora:{" "}
                      <span className="text-[#2563EB]">
                        {room.currentSpeakerName ?? "—"}
                      </span>
                    </p>
                    {mySpeakerPos >= 0 ? (
                      <p className="mt-0.5 text-[11px] text-[#71717A]">
                        Tu posición en esta vuelta: #{mySpeakerPos + 1}
                      </p>
                    ) : null}
                  </div>
                )}

                {room.speakingOrder.length > 0 ? (
                  <div className="mt-3 flex flex-wrap gap-1.5 border-t border-zinc-100 pt-3">
                    {room.speakingOrder.map((s, idx) => (
                      <span
                        key={s.id}
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                          s.status === "speaking"
                            ? "border-[#2563EB] bg-blue-50 font-semibold text-[#2563EB]"
                            : s.status === "spoken"
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : "border-zinc-200 bg-[#F8FAFC] text-[#71717A]"
                        }`}
                      >
                        {s.status === "spoken" ? (
                          <Check className="h-3 w-3" />
                        ) : (
                          <span>{idx + 1}.</span>
                        )}
                        <span>
                          {s.name}
                          {s.id === room.me.id ? " (tú)" : ""}
                        </span>
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : null}

            <ImpostorRoleCard
              me={room.me}
              phase={room.phase}
              round={room.round}
              themeLabel={room.themeLabel}
              difficulty={room.config.difficulty ?? "normal"}
              isActing={isActing}
              onMarkSeen={
                room.phase === "reveal"
                  ? () => sendAction({ type: "mark_seen" })
                  : undefined
              }
            />
          </div>
        ) : null}

        {/* VOTING */}
        {room.phase === "voting" ? (
          <ImpostorVotePanel
            me={room.me}
            players={room.players}
            round={room.round}
            isActing={isActing}
            onCastVote={(targetId) =>
              sendAction({ type: "cast_vote", targetId })
            }
          />
        ) : null}

        {/* ROUND RESULT */}
        {room.phase === "round_result" && room.lastOutcome ? (
          <div className="rounded-xl border border-zinc-200 bg-white p-6 text-center shadow-sm">
            <span className="text-xs font-medium uppercase tracking-wider text-[#71717A]">
              Resultado · Ronda {room.lastOutcome.round}
            </span>
            {room.lastOutcome.reason === "majority" &&
            room.lastOutcome.eliminatedPlayerName ? (
              <>
                <h2 className="mt-2 text-xl font-bold text-[#09090B]">
                  {room.lastOutcome.eliminatedPlayerName} fue expulsado
                </h2>
                <p className="mt-2 text-xs font-semibold text-[#71717A]">
                  {room.lastOutcome.eliminatedWasImpostor
                    ? "¡Era un Impostor!"
                    : "Era Inocente…"}
                </p>
              </>
            ) : (
              <h2 className="mt-2 text-xl font-bold text-[#09090B]">
                Nadie fue expulsado
              </h2>
            )}
            <p className="mt-4 text-xs text-[#71717A]">
              Mira los detalles en la pantalla principal. Esperando siguiente
              ronda…
            </p>
          </div>
        ) : null}

        {/* GAME OVER */}
        {room.phase === "game_over" ? (
          <div className="rounded-xl border border-zinc-200 bg-white p-6 text-center shadow-sm">
            <div
              className={`mx-auto flex h-11 w-11 items-center justify-center rounded-xl border ${
                room.winner === "crew"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                  : "border-red-200 bg-red-50 text-[#DC2626]"
              }`}
            >
              <Trophy className="h-5 w-5" />
            </div>

            <h2 className="mt-4 text-xl font-bold text-[#09090B]">
              {room.winner === "crew"
                ? "¡Ganaron los Tripulantes!"
                : "¡Ganaron los Impostores!"}
            </h2>

            <div className="mt-4 rounded-xl border border-zinc-200 bg-[#F8FAFC] p-4 text-left">
              <p className="text-xs text-[#71717A]">Palabra secreta</p>
              <p className="mt-0.5 text-base font-bold text-[#09090B]">
                {room.revealedWord?.name ?? "—"}
              </p>
              <p className="mt-3 text-xs text-[#71717A]">Impostor(es)</p>
              <p className="mt-0.5 text-sm font-semibold text-[#DC2626]">
                {room.impostorNames.join(", ")}
              </p>
            </div>

            <p className="mt-4 text-xs text-[#71717A]">
              El anfitrión puede iniciar otra ronda directamente en esta sala.
            </p>
          </div>
        ) : null}
      </main>
    </div>
  );
}
