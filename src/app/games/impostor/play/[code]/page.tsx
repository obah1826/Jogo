"use client";

import { FormEvent, Suspense, useCallback, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  AlertCircle,
  Check,
  Clock,
  Eye,
  EyeOff,
  Loader2,
  LogOut,
  ShieldAlert,
  Sparkles,
  Trophy,
  UserCheck,
  Vote,
} from "lucide-react";
import { TopNav } from "@/components/layout/TopNav";
import { GameHowToPlay } from "@/components/layout/GameHowToPlay";
import { useParty } from "@/components/party/PartyProvider";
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

  // Secret word visibility and vote keyed by phase+round to auto-reset without useEffect
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  const [voteSelection, setVoteSelection] = useState<{
    key: string;
    target: string | "skip";
  } | null>(null);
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

  const phaseRoundKey = room ? `${room.phase}-${room.round}` : "";
  const isWordRevealed = revealedKey === phaseRoundKey && phaseRoundKey !== "";
  const selectedVote =
    voteSelection?.key === phaseRoundKey ? voteSelection.target : null;

  const countdown = useSyncedCountdown(
    room?.debateEndsAt ?? null,
    room?.debatePausedRemainingMs ?? null
  );

  const handleJoin = async (e: FormEvent) => {
    e.preventDefault();
    setJoinError(null);
    setIsJoining(true);
    try {
      const res = await fetch(
        `/api/impostor/rooms/${encodeURIComponent(code)}/join`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: nickname,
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
              Escribe tu nombre o apodo para que aparezca en la pantalla
              principal.
            </p>

            {joinError ? (
              <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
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
              <input
                id="player-name"
                type="text"
                maxLength={20}
                autoFocus
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="Ej: Tobias"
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
        <TopNav title={`Sala ${code}`} showBackToLobby />
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-4 text-center">
          <div className="w-full rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
            <AlertCircle className="mx-auto h-8 w-8 text-red-600" />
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

  const aliveTargets = room.players.filter(
    (p) => p.isAlive && p.id !== room.me.id
  );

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
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-medium text-red-700">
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
                Espera a que el anfitrión inicie la partida desde la pantalla
                principal.
              </p>
              <div className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-[#F8FAFC] px-3 py-1 text-xs font-medium text-[#09090B]">
                <Sparkles className="h-3.5 w-3.5 text-[#2563EB]" />
                <span>Tema: {room.themeLabel}</span>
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
                  </span>
                ))}
              </div>
            </div>
          </div>
        ) : null}

        {/* REVEAL & DEBATE: Secret Role Card */}
        {room.phase === "reveal" || room.phase === "debate" ? (
          <div className="space-y-4">
            {!room.me.isAlive ? (
              <div className="rounded-xl border border-zinc-200 bg-white p-6 text-center shadow-sm">
                <p className="text-base font-bold text-[#09090B]">
                  Modo Espectador
                </p>
                <p className="mt-1.5 text-xs text-[#71717A]">
                  Fuiste expulsado en una ronda anterior. Guarda silencio hasta
                  que termine la partida.
                </p>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setRevealedKey((prev) =>
                      prev === phaseRoundKey ? null : phaseRoundKey
                    )
                  }
                  className="w-full select-none rounded-xl border border-zinc-200 bg-white p-6 text-center shadow-sm transition-colors active:bg-zinc-50"
                >
                  {!isWordRevealed ? (
                    <div className="py-6">
                      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-zinc-200 bg-[#F8FAFC] text-[#09090B]">
                        <Eye className="h-6 w-6" />
                      </div>
                      <h2 className="mt-4 text-lg font-bold text-[#09090B]">
                        Toca para ver tu rol secreto
                      </h2>
                      <p className="mt-1 text-xs text-[#71717A]">
                        Asegúrate de que nadie esté mirando tu pantalla.
                      </p>
                    </div>
                  ) : (
                    <div className="py-2">
                      <div className="mb-3 flex items-center justify-center gap-1.5 text-xs font-medium text-[#71717A]">
                        <EyeOff className="h-3.5 w-3.5" />
                        <span>Toca de nuevo para ocultar</span>
                      </div>

                      {room.me.isImpostor ? (
                        <div className="rounded-xl border border-red-200 bg-red-50/70 p-5">
                          <ShieldAlert className="mx-auto h-8 w-8 text-red-600" />
                          <p className="mt-3 text-xl font-bold tracking-tight text-red-700">
                            ERES EL IMPOSTOR
                          </p>
                          <p className="mt-1.5 text-xs leading-relaxed text-red-700/90">
                            No conoces la palabra secreta. Escucha las pistas de
                            los demás y disimula.
                          </p>
                          <div className="mt-4 rounded-lg border border-red-200 bg-white px-3 py-2 text-xs text-[#09090B]">
                            {room.me.categoryHint ? (
                              <>
                                Pista de categoría:{" "}
                                <strong>{room.me.categoryHint}</strong>
                              </>
                            ) : (
                              "Partida sin pista de categoría"
                            )}
                          </div>
                        </div>
                      ) : (
                        <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-5">
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#2563EB]">
                            Tu palabra secreta
                          </span>
                          {room.me.secretWord?.imageUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={room.me.secretWord.imageUrl}
                              alt={room.me.secretWord.name}
                              className="mx-auto mt-3 h-24 w-24 rounded-xl border border-zinc-200 bg-white object-cover shadow-sm"
                            />
                          ) : null}
                          <p className="mt-3 text-2xl font-bold tracking-tight text-[#09090B]">
                            {room.me.secretWord?.name}
                          </p>
                          <p className="mt-1 text-xs text-[#71717A]">
                            {room.me.secretWord?.franchise ?? room.themeLabel}
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </button>

                {room.phase === "reveal" ? (
                  room.me.hasSeenRole ? (
                    <div className="flex items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-700">
                      <Check className="h-4 w-4" />
                      <span>Ya confirmaste. Esperando a los demás…</span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={isActing}
                      onClick={() => {
                        setRevealedKey(null);
                        sendAction({ type: "mark_seen" });
                      }}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#18181B] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-zinc-800"
                    >
                      <Check className="h-4 w-4" />
                      <span>Listo, ya vi mi palabra</span>
                    </button>
                  )
                ) : (
                  <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-xs font-medium text-[#71717A]">
                        <Clock className="h-3.5 w-3.5 text-[#2563EB]" />
                        <span>Ronda {room.round} · Debate</span>
                      </span>
                      <span className="font-mono text-sm font-bold text-[#09090B]">
                        {countdown !== null
                          ? formatSecondsClock(countdown)
                          : "Libre"}
                      </span>
                    </div>
                    {room.startingPlayerName ? (
                      <p className="mt-2 text-xs text-[#09090B]">
                        Empieza hablando:{" "}
                        <strong>{room.startingPlayerName}</strong>
                      </p>
                    ) : null}
                  </div>
                )}
              </>
            )}
          </div>
        ) : null}

        {/* VOTING */}
        {room.phase === "voting" ? (
          <div className="space-y-4">
            {!room.me.isAlive ? (
              <div className="rounded-xl border border-zinc-200 bg-white p-6 text-center shadow-sm">
                <p className="text-base font-bold text-[#09090B]">
                  Votación en curso
                </p>
                <p className="mt-1.5 text-xs text-[#71717A]">
                  Como fuiste expulsado, no puedes votar en esta ronda.
                </p>
              </div>
            ) : room.me.myVote !== null ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-6 text-center">
                <Check className="mx-auto h-7 w-7 text-emerald-700" />
                <h2 className="mt-3 text-base font-bold text-emerald-900">
                  ¡Voto registrado!
                </h2>
                <p className="mt-1 text-xs text-emerald-700">
                  Esperando a que los demás jugadores terminen de votar…
                </p>
              </div>
            ) : (
              <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
                <div className="flex items-center gap-2">
                  <Vote className="h-4 w-4 text-[#2563EB]" />
                  <h2 className="text-base font-bold text-[#09090B]">
                    ¿Quién es el impostor?
                  </h2>
                </div>
                <p className="mt-1 text-xs text-[#71717A]">
                  Elige a un jugador para expulsar u omite tu voto.
                </p>

                <div className="mt-4 space-y-2">
                  {aliveTargets.map((target) => {
                    const selected = selectedVote === target.id;
                    return (
                      <button
                        key={target.id}
                        type="button"
                        onClick={() =>
                          setVoteSelection({
                            key: phaseRoundKey,
                            target: target.id,
                          })
                        }
                        className={`flex w-full items-center justify-between rounded-xl border px-4 py-3 text-left text-sm font-semibold transition-colors ${
                          selected
                            ? "border-[#2563EB] bg-blue-50 text-[#2563EB]"
                            : "border-zinc-200 bg-white text-[#09090B] hover:bg-zinc-50"
                        }`}
                      >
                        <span>{target.name}</span>
                        {selected ? <Check className="h-4 w-4" /> : null}
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() =>
                      setVoteSelection({
                        key: phaseRoundKey,
                        target: "skip",
                      })
                    }
                    className={`flex w-full items-center justify-between rounded-xl border px-4 py-3 text-left text-sm font-medium transition-colors ${
                      selectedVote === "skip"
                        ? "border-[#18181B] bg-zinc-100 text-[#09090B]"
                        : "border-dashed border-zinc-300 bg-[#F8FAFC] text-[#71717A] hover:bg-zinc-100"
                    }`}
                  >
                    <span>Omitir voto (Nadie)</span>
                    {selectedVote === "skip" ? (
                      <Check className="h-4 w-4" />
                    ) : null}
                  </button>
                </div>

                <button
                  type="button"
                  disabled={!selectedVote || isActing}
                  onClick={() =>
                    selectedVote &&
                    sendAction({ type: "cast_vote", targetId: selectedVote })
                  }
                  className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-500"
                >
                  {isActing ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Enviando…</span>
                    </>
                  ) : (
                    <span>Confirmar Voto</span>
                  )}
                </button>
              </div>
            )}
          </div>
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
                  : "border-red-200 bg-red-50 text-red-700"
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
              <p className="mt-0.5 text-sm font-semibold text-red-700">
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
