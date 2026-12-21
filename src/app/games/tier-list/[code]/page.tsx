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
  Clock,
  Copy,
  Crown,
  Loader2,
  Lock,
  LogOut,
  Play,
  RotateCcw,
  Trash2,
  Trophy,
  Users,
  Vote,
} from "lucide-react";
import { TopNav } from "@/components/layout/TopNav";
import { GameHowToPlay } from "@/components/layout/GameHowToPlay";
import { useParty } from "@/components/party/PartyProvider";
import {
  AutoPartySessionPayload,
  saveAutoPartySession,
} from "@/lib/partyClientHelper";
import { ImpostorThemeSelector } from "@/components/impostor/ImpostorThemeSelector";
import { TierListBoard } from "@/components/tier-list/TierListBoard";
import {
  TIER_RANKS,
  TierAssignments,
  TierListActionPayload,
  TierListConfig,
  TierListItem,
  TierListPlayerView,
  TierRank,
} from "@/lib/tierListTypes";
import {
  setClientStorageItem,
  useClientStorageItem,
  useSseRoomSync,
  useSyncedCountdown,
} from "@/lib/useImpostorSync";
import { playGlobalSound } from "@/lib/globalAudio";

export default function TierListRoomPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
          <TopNav title="Tier List Battles" showBackToLobby />
          <div className="flex flex-1 items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" />
          </div>
        </div>
      }
    >
      <TierListRoomContent />
    </Suspense>
  );
}

function groupAssignments(
  items: TierListItem[],
  assignments: TierAssignments
): Record<TierRank, TierListItem[]> {
  const result: Record<TierRank, TierListItem[]> = {
    S: [],
    A: [],
    B: [],
    C: [],
    D: [],
  };
  for (const item of items) {
    const rank = assignments[item.id];
    if (rank && TIER_RANKS.includes(rank)) {
      result[rank].push(item);
    }
  }
  return result;
}

function TierListRoomContent() {
  const params = useParams<{ code: string }>();
  const router = useRouter();
  const { party, returnPartyToLobby } = useParty();
  const code = (params.code ?? "").toUpperCase();

  const storageKey = `jogo-tier-list-player-${code}`;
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
  const [criterionDraft, setCriterionDraft] = useState("");
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);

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
  } = useSseRoomSync<TierListPlayerView>({
    fetchUrl: code ? `/api/tier-list/rooms/${encoded}` : "",
    eventsUrl: code ? `/api/tier-list/rooms/${encoded}/events` : "",
    token: playerToken,
    enabled: tokenChecked && Boolean(playerToken) && Boolean(code),
    onAuthInvalid: handleAuthInvalid,
  });

  const joinUrl = useMemo(() => {
    if (typeof window === "undefined") return "";
    return `${window.location.origin}/games/tier-list/${code}`;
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

  const defenseLeftSec = useSyncedCountdown(room?.defenseEndsAt ?? null);

  const sendAction = useCallback(
    async (action: TierListActionPayload) => {
      if (!playerToken) return;
      setActionError(null);
      setIsActing(true);
      try {
        const res = await fetch(`/api/tier-list/rooms/${encoded}/action`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-room-token": playerToken,
          },
          body: JSON.stringify({ action }),
        });
        const payload = (await res.json()) as TierListPlayerView & {
          error?: string;
        };
        if (!res.ok) {
          throw new Error(payload.error || "No se pudo realizar la acción.");
        }
        if (action.type === "leave") {
          setClientStorageItem(storageKey, null);
          router.push("/games/tier-list");
          return;
        }
        setData(payload);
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
      const res = await fetch(`/api/tier-list/rooms/${encoded}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });
      const data = (await res.json()) as {
        playerToken?: string;
        view?: TierListPlayerView;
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

  const handleUpdateConfig = (partial: Partial<TierListConfig>) => {
    playGlobalSound("tap");
    sendAction({ type: "update_config", config: partial });
  };

  const handleApplyPool = async (
    themeLabel: string,
    items: TierListItem[]
  ) => {
    await sendAction({
      type: "update_config",
      themeLabel,
      wordPool: items,
    });
  };

  const unassignedItems = useMemo(() => {
    if (!room) return [];
    return room.items.filter((item) => !room.me.assignments[item.id]);
  }, [room]);

  const activeSelectedId = useMemo(() => {
    if (
      selectedItemId &&
      unassignedItems.some((item) => item.id === selectedItemId)
    ) {
      return selectedItemId;
    }
    return unassignedItems[0]?.id ?? null;
  }, [selectedItemId, unassignedItems]);

  const myGroupedTiers = useMemo(() => {
    if (!room) {
      return { S: [], A: [], B: [], C: [], D: [] };
    }
    return groupAssignments(room.items, room.me.assignments);
  }, [room]);

  const duelStats = useMemo(() => {
    if (!room || room.players.length !== 2 || room.items.length === 0) {
      return null;
    }
    const [p1, p2] = room.players;
    if (!p1?.tiers || !p2?.tiers) return null;

    const findRank = (
      tiers: Record<TierRank, TierListItem[]>,
      itemId: string
    ): TierRank | null => {
      for (const r of TIER_RANKS) {
        if (tiers[r]?.some((it) => it.id === itemId)) return r;
      }
      return null;
    };

    let totalSimilarity = 0;
    let comparableCount = 0;
    let biggestGap: {
      name: string;
      r1: TierRank;
      r2: TierRank;
      gap: number;
    } | null = null;

    for (const item of room.items) {
      const r1 = findRank(p1.tiers, item.id);
      const r2 = findRank(p2.tiers, item.id);
      if (!r1 || !r2) continue;
      comparableCount += 1;
      const gap = Math.abs(TIER_RANKS.indexOf(r1) - TIER_RANKS.indexOf(r2));
      totalSimilarity += Math.max(0, 1 - gap / 4);
      if (!biggestGap || gap > biggestGap.gap) {
        biggestGap = { name: item.name, r1, r2, gap };
      }
    }

    const syncPct =
      comparableCount > 0
        ? Math.round((totalSimilarity / comparableCount) * 100)
        : 0;

    return {
      p1Name: p1.name,
      p2Name: p2.name,
      syncPct,
      biggestGap: biggestGap && biggestGap.gap > 0 ? biggestGap : null,
    };
  }, [room]);

  if (!tokenChecked || (playerToken && isLoading && !room)) {
    return (
      <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
        <TopNav title={`Tier List · ${code}`} showBackToLobby />
        <div className="flex flex-1 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" />
        </div>
      </div>
    );
  }

  if (!playerToken || !room) {
    return (
      <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
        <TopNav title={`Tier List · ${code}`} showBackToLobby />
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
                Tier List Battles
              </span>
            </div>

            <h1 className="mt-4 text-xl font-bold text-[#09090B]">
              Unirme a la Batalla
            </h1>
            <p className="mt-1 text-xs text-[#71717A]">
              Ingresa tu nombre para clasificar y defender tu Tier List.
            </p>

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
              placeholder="Ej. Sofia"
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

  const currentPresenter = room.players[room.presenterIndex] ?? null;
  const maxVotes = Math.max(...room.players.map((p) => p.votes), 0);
  const winners =
    maxVotes > 0 ? room.players.filter((p) => p.votes === maxVotes) : [];
  const tiebreakWinner = room.tiebreakWinnerId
    ? room.players.find((p) => p.id === room.tiebreakWinnerId) ?? null
    : null;
  const allAssigned =
    room.items.length > 0 &&
    Object.keys(room.me.assignments).length === room.items.length;

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <TopNav title={`Tier List · ${code}`} showBackToLobby />

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 py-6 sm:px-6">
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
          <div className="mt-4 space-y-5">
            <GameHowToPlay gameId="tier_list" />
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
              {/* Left Config */}
              <div className="space-y-5 lg:col-span-2">
              <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
                <h2 className="text-base font-bold text-[#09090B]">
                  Reglas de la Batalla
                </h2>

                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <p className="text-xs font-semibold text-[#09090B]">
                      Cantidad de elementos
                    </p>
                    <div className="mt-2 grid grid-cols-3 gap-2">
                      {([6, 8, 10] as const).map((cnt) => (
                        <button
                          key={cnt}
                          type="button"
                          disabled={!room.me.isCreator || isActing}
                          onClick={() =>
                            handleUpdateConfig({ itemsCount: cnt })
                          }
                          className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
                            room.config.itemsCount === cnt
                              ? "border-[#18181B] bg-[#18181B] text-white"
                              : "border-zinc-200 bg-white text-[#71717A] hover:text-[#09090B]"
                          }`}
                        >
                          {cnt} ítems
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="text-xs font-semibold text-[#09090B]">
                      Tiempo para defender
                    </p>
                    <div className="mt-2 grid grid-cols-3 gap-2">
                      {([0, 30, 45] as const).map((sec) => (
                        <button
                          key={sec}
                          type="button"
                          disabled={!room.me.isCreator || isActing}
                          onClick={() =>
                            handleUpdateConfig({ defenseSeconds: sec })
                          }
                          className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
                            room.config.defenseSeconds === sec
                              ? "border-[#18181B] bg-[#18181B] text-white"
                              : "border-zinc-200 bg-white text-[#71717A] hover:text-[#09090B]"
                          }`}
                        >
                          {sec === 0 ? "Libre" : `${sec}s`}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="mt-4">
                  <label className="text-xs font-semibold text-[#09090B]">
                    Criterio de evaluación (actual: {room.config.criterion})
                  </label>
                  <div className="mt-1.5 flex gap-2">
                    <input
                      type="text"
                      maxLength={60}
                      disabled={!room.me.isCreator}
                      value={criterionDraft}
                      onChange={(e) => setCriterionDraft(e.target.value)}
                      placeholder="Ej. Nivel de poder, Diseño, Favoritos…"
                      className="flex-1 rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-2 text-xs text-[#09090B] focus:border-[#2563EB] focus:bg-white focus:outline-none disabled:opacity-60"
                    />
                    {room.me.isCreator ? (
                      <button
                        type="button"
                        disabled={!criterionDraft.trim() || isActing}
                        onClick={() => {
                          handleUpdateConfig({ criterion: criterionDraft });
                          setCriterionDraft("");
                        }}
                        className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-[#09090B] hover:bg-zinc-50 disabled:opacity-50"
                      >
                        Aplicar
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>

              {room.me.isCreator ? (
                <ImpostorThemeSelector
                  currentThemeLabel={room.themeLabel}
                  wordPoolCount={room.wordPoolCount}
                  onApplyPool={handleApplyPool}
                  onLoadingChange={setIsPoolLoading}
                />
              ) : (
                <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
                  <p className="text-xs font-semibold text-[#71717A]">
                    Temática seleccionada por el anfitrión
                  </p>
                  <p className="mt-1 text-base font-bold text-[#09090B]">
                    {room.themeLabel}
                  </p>
                  <p className="mt-1 text-xs text-[#71717A]">
                    {room.wordPoolCount} elementos disponibles
                  </p>
                </div>
              )}
            </div>

            {/* Right Players + Start */}
            <div className="space-y-5">
              <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#09090B]">
                    <Users className="h-4 w-4 text-[#2563EB]" />
                    Jugadores ({room.players.length}/8)
                  </span>
                </div>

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
                      <div className="flex items-center gap-2">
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
                            title="Expulsar"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        ) : null}
                      </div>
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
                      isPoolLoading ||
                      room.wordPoolCount < room.config.itemsCount
                    }
                    onClick={() => {
                      playGlobalSound("tap");
                      sendAction({ type: "start_battle" });
                    }}
                    className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#18181B] px-4 py-3 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
                  >
                    <Play className="h-4 w-4" />
                    <span>
                      {isPoolLoading ? "Cargando temática…" : "Iniciar Batalla"}
                    </span>
                  </button>
                ) : (
                  <div className="mt-4 rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-2.5 text-center text-xs text-[#71717A]">
                    Esperando a que el anfitrión inicie la batalla…
                  </div>
                )}

                {room.me.isCreator &&
                room.wordPoolCount < room.config.itemsCount ? (
                  <p className="mt-2 text-center text-[11px] text-[#71717A]">
                    Selecciona una temática o pulsa Aleatorio (mínimo{" "}
                    {room.config.itemsCount} ítems).
                  </p>
                ) : null}
              </div>
            </div>
          </div>
          </div>
        ) : room.phase === "ranking" ? (
          <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-3">
            <div className="space-y-4 lg:col-span-2">
              <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-medium text-[#71717A]">
                      Criterio: {room.config.criterion} · {room.themeLabel}
                    </p>
                    <h2 className="mt-0.5 text-lg font-bold text-[#09090B]">
                      {room.me.locked
                        ? "Tu Tier List está bloqueada"
                        : "Arma tu Tier List en secreto"}
                    </h2>
                  </div>
                  <span className="rounded-full border border-zinc-200 bg-[#F8FAFC] px-3 py-1 text-xs font-semibold text-[#09090B]">
                    {Object.keys(room.me.assignments).length}/
                    {room.items.length} ubicados
                  </span>
                </div>

                {!room.me.locked ? (
                  <div className="mt-4 rounded-xl border border-zinc-200 bg-[#F8FAFC] p-4">
                    {unassignedItems.length > 0 ? (
                      <>
                        <p className="text-xs font-semibold text-[#71717A]">
                          Toca un elemento y luego elige su tier (S a D):
                        </p>
                        <div className="mt-2.5 flex flex-wrap gap-2">
                          {unassignedItems.map((item) => {
                            const selected = item.id === activeSelectedId;
                            return (
                              <button
                                key={item.id}
                                type="button"
                                onClick={() => setSelectedItemId(item.id)}
                                className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                                  selected
                                    ? "border-[#2563EB] bg-blue-50 text-[#09090B]"
                                    : "border-zinc-200 bg-white text-[#09090B] hover:border-zinc-300"
                                }`}
                              >
                                {item.imageUrl ? (
                                  <img
                                    src={item.imageUrl}
                                    alt={item.name}
                                    className="h-6 w-6 rounded object-cover"
                                  />
                                ) : null}
                                <span>{item.name}</span>
                              </button>
                            );
                          })}
                        </div>

                        {activeSelectedId ? (
                          <div className="mt-3 flex flex-wrap items-center gap-2">
                            <span className="text-xs font-medium text-[#71717A]">
                              Asignar rápido:
                            </span>
                            {TIER_RANKS.map((rank) => (
                              <button
                                key={rank}
                                type="button"
                                disabled={isActing}
                                onClick={() => {
                                  playGlobalSound("tap");
                                  sendAction({
                                    type: "assign_tier",
                                    itemId: activeSelectedId,
                                    tier: rank,
                                  });
                                }}
                                className="rounded-lg border border-zinc-200 bg-white px-3.5 py-1.5 text-xs font-bold text-[#09090B] hover:border-[#2563EB] hover:bg-blue-50"
                              >
                                Tier {rank}
                              </button>
                            ))}
                          </div>
                        ) : null}
                      </>
                    ) : (
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <span className="text-xs font-semibold text-emerald-700">
                          ¡Todos los ítems ubicados! Toca cualquiera en tu tabla
                          si quieres moverlo, o confirma tu Tier List.
                        </span>
                        <button
                          type="button"
                          disabled={isActing || !allAssigned}
                          onClick={() => {
                            playGlobalSound("success");
                            sendAction({ type: "lock_ranking" });
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#18181B] px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800"
                        >
                          <Lock className="h-3.5 w-3.5" />
                          <span>Confirmar y Bloquear</span>
                        </button>
                      </div>
                    )}
                  </div>
                ) : null}

                <div className="mt-4">
                  <TierListBoard
                    tiers={myGroupedTiers}
                    interactive={!room.me.locked}
                    selectedItemId={activeSelectedId}
                    onSelectTierForSelected={(tier) => {
                      if (!activeSelectedId) return;
                      playGlobalSound("tap");
                      sendAction({
                        type: "assign_tier",
                        itemId: activeSelectedId,
                        tier,
                      });
                    }}
                    onRemoveItem={(itemId) => {
                      playGlobalSound("tap");
                      sendAction({
                        type: "assign_tier",
                        itemId,
                        tier: null,
                      });
                      setSelectedItemId(itemId);
                    }}
                  />
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
                <h3 className="text-sm font-bold text-[#09090B]">
                  Progreso del grupo
                </h3>
                <div className="mt-3 space-y-2">
                  {room.players.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-2 text-xs"
                    >
                      <span className="font-semibold text-[#09090B]">
                        {p.name}
                      </span>
                      {p.locked ? (
                        <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                          <Check className="h-3 w-3" />
                          Listo
                        </span>
                      ) : (
                        <span className="text-[#71717A]">
                          {p.assignedCount}/{room.items.length}
                        </span>
                      )}
                    </div>
                  ))}
                </div>

                {(() => {
                  const lockedCount = room.players.filter((p) => p.locked).length;
                  const allLocked = lockedCount === room.players.length;
                  return (
                    <div className="mt-4 space-y-2 border-t border-zinc-100 pt-3">
                      <p className="text-[11px] font-medium text-[#71717A]">
                        {allLocked
                          ? "Todos terminaron. Iniciando presentaciones…"
                          : `Avanza automáticamente cuando todos confirmen (${lockedCount}/${room.players.length} listos).`}
                      </p>
                      {room.me.isCreator && !allLocked ? (
                        <button
                          type="button"
                          disabled={isActing}
                          onClick={() =>
                            sendAction({ type: "force_presentations" })
                          }
                          className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100/70"
                        >
                          <span>Forzar presentaciones (saltar pendientes)</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      ) : null}
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>
        ) : room.phase === "presenting" && currentPresenter ? (
          <div className="mt-5 space-y-5">
            <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-[#71717A]">
                    Turno {room.presenterIndex + 1} de {room.players.length} ·{" "}
                    {room.config.criterion}
                  </p>
                  <h2 className="mt-1 text-xl font-bold text-[#09090B]">
                    Tablero de {currentPresenter.name}
                  </h2>
                  <p className="mt-1 text-xs text-[#71717A]">
                    {currentPresenter.name} defiende cómo ordenó sus ítems.{" "}
                    {room.presenterIndex + 1 < room.players.length
                      ? `Luego pasen al tablero ${room.presenterIndex + 2} de ${room.players.length} antes de votar.`
                      : "Es el último tablero: al terminar se abre la votación."}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  {room.config.defenseSeconds > 0 ? (
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-xs font-bold ${
                        (defenseLeftSec ?? 0) <= 5
                          ? "bg-red-50 text-[#DC2626]"
                          : "bg-blue-50 text-[#2563EB]"
                      }`}
                    >
                      <Clock className="h-3.5 w-3.5" />
                      <span>{defenseLeftSec ?? 0}s para defender</span>
                    </span>
                  ) : null}

                  {room.me.isCreator ||
                  currentPresenter.id === room.me.id ? (
                    <button
                      type="button"
                      disabled={isActing}
                      onClick={() => {
                        playGlobalSound("tap");
                        sendAction({ type: "next_presenter" });
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#18181B] px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800"
                    >
                      <span>
                        {room.presenterIndex + 1 < room.players.length
                          ? "Siguiente tablero"
                          : room.players.length >= 2
                            ? "Abrir votación"
                            : "Ver resumen"}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  ) : null}
                </div>
              </div>

              {currentPresenter.tiers ? (
                <div className="mt-5">
                  <TierListBoard tiers={currentPresenter.tiers} />
                </div>
              ) : null}
            </div>
          </div>
        ) : room.phase === "voting" ? (
          <div className="mt-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
              <div>
                <h2 className="text-lg font-bold text-[#09090B]">
                  {room.players.length === 2
                    ? "Duelo 1v1 · Elijan al ganador por consenso"
                    : "Voten por el Mejor Tier List"}
                </h2>
                <p className="mt-0.5 text-xs text-[#71717A]">
                  Criterio: {room.config.criterion} ·{" "}
                  {room.players.length === 2
                    ? "En 2 jugadores pueden elegir cualquiera de los 2 tableros (si coinciden, gana 2–0)."
                    : "No puedes votar por ti mismo."}
                </p>
              </div>
              {(() => {
                const votedCount = room.players.filter((p) => p.hasVoted).length;
                const allVoted = votedCount === room.players.length;
                return room.me.isCreator ? (
                  <button
                    type="button"
                    disabled={isActing}
                    onClick={() => sendAction({ type: "finish_voting" })}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold ${
                      allVoted
                        ? "bg-[#18181B] text-white hover:bg-zinc-800"
                        : "border border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100/70"
                    }`}
                  >
                    <span>
                      {allVoted
                        ? "Cerrar votación"
                        : `Cerrar votación (${votedCount}/${room.players.length} votos)`}
                    </span>
                  </button>
                ) : null;
              })()}
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {room.players.map((p) => {
                const isSelf = p.id === room.me.id;
                const blockSelfVote = room.players.length > 2 && isSelf;
                const votedThis = room.me.votedForPlayerId === p.id;
                return (
                  <div
                    key={p.id}
                    className={`flex flex-col justify-between rounded-xl border bg-white p-5 shadow-sm ${
                      votedThis ? "border-[#2563EB]" : "border-zinc-200"
                    }`}
                  >
                    <div>
                      <div className="mb-3 flex items-center justify-between">
                        <h3 className="text-base font-bold text-[#09090B]">
                          {p.name}
                          {isSelf ? " (Tú)" : ""}
                        </h3>
                        <span className="text-xs font-medium text-[#71717A]">
                          {p.hasVoted ? "Ya votó" : "Votando…"}
                        </span>
                      </div>
                      {p.tiers ? (
                        <TierListBoard tiers={p.tiers} compact />
                      ) : null}
                    </div>

                    <button
                      type="button"
                      disabled={blockSelfVote || isActing}
                      onClick={() => {
                        playGlobalSound("tap");
                        sendAction({
                          type: "cast_vote",
                          targetPlayerId: p.id,
                        });
                      }}
                      className={`mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg border px-4 py-2.5 text-xs font-semibold transition-colors ${
                        blockSelfVote
                          ? "cursor-not-allowed border-zinc-200 bg-zinc-50 text-zinc-400"
                          : votedThis
                            ? "border-[#2563EB] bg-blue-50 text-[#2563EB]"
                            : "border-zinc-200 bg-[#18181B] text-white hover:bg-zinc-800"
                      }`}
                    >
                      <Vote className="h-3.5 w-3.5" />
                      <span>
                        {blockSelfVote
                          ? "Tu propio tablero"
                          : votedThis
                            ? "Voto registrado"
                            : isSelf
                              ? `Votar por el mío (${p.name})`
                              : `Votar por ${p.name}`}
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="mt-5 space-y-5">
            <div className="rounded-2xl border border-zinc-200 bg-white p-6 text-center shadow-sm">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-amber-700">
                <Trophy className="h-6 w-6" />
              </div>
              <h2 className="mt-3 text-2xl font-bold text-[#09090B]">
                {tiebreakWinner
                  ? `¡Ganador por desempate: ${tiebreakWinner.name}!`
                  : winners.length === 1
                    ? `¡Ganador: ${winners[0].name}!`
                    : winners.length > 1
                      ? `¡Empate entre ${winners.map((w) => w.name).join(" y ")}!`
                      : "Batalla completada"}
              </h2>
              {tiebreakWinner || room.tiebreakReason ? (
                <div className="mx-auto mt-2.5 max-w-lg rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-semibold text-amber-950">
                  {room.tiebreakReason ??
                    "Sin consenso en votación · Resuelto por sorteo aleatorio."}
                </div>
              ) : null}
              <p className="mt-1 text-xs text-[#71717A]">
                Temática: {room.themeLabel} · Criterio: {room.config.criterion}
              </p>

              {duelStats ? (
                <div className="mx-auto mt-3 inline-flex flex-wrap items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-[#F8FAFC] px-3.5 py-2 text-xs text-[#09090B]">
                  <span>
                    Sincronía entre tableros:{" "}
                    <strong className="text-[#2563EB]">
                      {duelStats.syncPct}%
                    </strong>
                  </span>
                  {duelStats.biggestGap ? (
                    <span className="text-[#71717A]">
                      · Mayor choque: <strong>{duelStats.biggestGap.name}</strong>{" "}
                      ({duelStats.p1Name}: {duelStats.biggestGap.r1} vs{" "}
                      {duelStats.p2Name}: {duelStats.biggestGap.r2})
                    </span>
                  ) : null}
                </div>
              ) : null}

              <div className="mx-auto mt-4 flex max-w-md flex-wrap justify-center gap-2">
                {room.players
                  .slice()
                  .sort((a, b) => {
                    if (tiebreakWinner) {
                      if (a.id === tiebreakWinner.id) return -1;
                      if (b.id === tiebreakWinner.id) return 1;
                    }
                    return b.votes - a.votes;
                  })
                  .map((p, idx) => {
                    const showCrown = tiebreakWinner
                      ? p.id === tiebreakWinner.id
                      : idx === 0 && p.votes > 0;
                    return (
                      <span
                        key={p.id}
                        className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-[#F8FAFC] px-3 py-1 text-xs font-semibold text-[#09090B]"
                      >
                        {showCrown ? (
                          <Crown className="h-3.5 w-3.5 text-amber-600" />
                        ) : null}
                        <span>
                          {p.name}: {p.votes} {p.votes === 1 ? "voto" : "votos"}
                        </span>
                      </span>
                    );
                  })}
              </div>

              {room.me.isCreator ? (
                <div className="mt-5 flex flex-wrap justify-center gap-3">
                  <button
                    type="button"
                    disabled={isActing}
                    onClick={() => {
                      playGlobalSound("tap");
                      sendAction({ type: "start_battle" });
                    }}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#18181B] px-5 py-2.5 text-xs font-semibold text-white hover:bg-zinc-800"
                  >
                    <Play className="h-3.5 w-3.5" />
                    <span>Nueva Batalla (Mismo tema)</span>
                  </button>
                  <button
                    type="button"
                    disabled={isActing}
                    onClick={() => sendAction({ type: "reset_to_lobby" })}
                    className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-5 py-2.5 text-xs font-semibold text-[#09090B] hover:bg-zinc-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Cambiar Tema / Reglas</span>
                  </button>
                </div>
              ) : null}
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {room.players.map((p) => (
                <div
                  key={p.id}
                  className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm"
                >
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="text-sm font-bold text-[#09090B]">
                      {p.name}
                    </h3>
                    <span className="rounded-full bg-[#F8FAFC] px-2.5 py-0.5 text-xs font-semibold text-[#2563EB]">
                      {p.votes} {p.votes === 1 ? "voto" : "votos"}
                    </span>
                  </div>
                  {p.tiers ? <TierListBoard tiers={p.tiers} compact /> : null}
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
