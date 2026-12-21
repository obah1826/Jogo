"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Check,
  Copy,
  ListOrdered,
  Loader2,
  Play,
  RotateCcw,
  Shuffle,
  User,
  Users,
} from "lucide-react";
import { TopNav } from "@/components/layout/TopNav";
import { PartyGameBanner } from "@/components/party/PartyGameBanner";
import { RandomNickButton } from "@/components/ui/RandomNickButton";
import { pickRandomNick } from "@/data/randomNicks";
import { ImpostorThemeSelector } from "@/components/impostor/ImpostorThemeSelector";
import { TierListBoard } from "@/components/tier-list/TierListBoard";
import { TIER_RANKS, TierListItem, TierRank } from "@/lib/tierListTypes";
import { ImpostorWordItem } from "@/lib/impostorTypes";
import { setClientStorageItem } from "@/lib/useImpostorSync";
import {
  AutoPartySessionPayload,
  saveAutoPartySession,
} from "@/lib/partyClientHelper";
import { playGlobalSound } from "@/lib/globalAudio";

type HubTab = "solo" | "online";
type SoloPhase = "setup" | "ranking" | "done";

const EMPTY_TIERS: Record<TierRank, TierListItem[]> = {
  S: [],
  A: [],
  B: [],
  C: [],
  D: [],
};

function shuffleItems<T>(list: T[]): T[] {
  const copy = [...list];
  const buf = new Uint32Array(1);
  for (let i = copy.length - 1; i > 0; i--) {
    crypto.getRandomValues(buf);
    const j = buf[0] % (i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export default function TierListHubPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<HubTab>("solo");

  // Online Room state
  const [creatorName, setCreatorName] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Solo Tier List state
  const [soloPhase, setSoloPhase] = useState<SoloPhase>("setup");
  const [soloThemeLabel, setSoloThemeLabel] = useState("Sin tema seleccionado");
  const [soloPool, setSoloPool] = useState<TierListItem[]>([]);
  const [soloLoadingPool, setSoloLoadingPool] = useState(false);
  const [soloItemCount, setSoloItemCount] = useState<8 | 12 | 16>(12);
  const [soloCriterion, setSoloCriterion] = useState("Ranking General");
  const [soloItems, setSoloItems] = useState<TierListItem[]>([]);
  const [soloTiers, setSoloTiers] =
    useState<Record<TierRank, TierListItem[]>>(EMPTY_TIERS);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [copiedSummary, setCopiedSummary] = useState(false);

  useEffect(() => {
    return () => {
      setCreatorName("");
      setJoinCode("");
      setError(null);
    };
  }, []);

  const handleApplySoloPool = useCallback(
    async (label: string, items: ImpostorWordItem[]) => {
      setSoloThemeLabel(label);
      setSoloPool(
        items.map((item) => ({
          id: item.id,
          name: item.name,
          imageUrl: item.imageUrl,
          franchise: item.franchise,
        }))
      );
    },
    []
  );

  const placedIds = useMemo(() => {
    const set = new Set<string>();
    for (const rank of TIER_RANKS) {
      for (const item of soloTiers[rank]) {
        set.add(item.id);
      }
    }
    return set;
  }, [soloTiers]);

  const unplacedItems = useMemo(
    () => soloItems.filter((item) => !placedIds.has(item.id)),
    [soloItems, placedIds]
  );

  const handleStartSolo = () => {
    setError(null);
    if (soloPool.length < 4) {
      setError("Selecciona al menos una temática con 4 o más elementos.");
      return;
    }
    const picked = shuffleItems(soloPool).slice(
      0,
      Math.min(soloItemCount, soloPool.length)
    );
    playGlobalSound("tap");
    setSoloItems(picked);
    setSoloTiers({ S: [], A: [], B: [], C: [], D: [] });
    setSelectedItemId(picked[0]?.id ?? null);
    setSoloPhase("ranking");
  };

  const handlePlaceItemInTier = (rank: TierRank) => {
    if (!selectedItemId) return;
    const item = soloItems.find((i) => i.id === selectedItemId);
    if (!item) return;

    playGlobalSound("tap");
    setSoloTiers((prev) => {
      const cleaned: Record<TierRank, TierListItem[]> = {
        S: prev.S.filter((x) => x.id !== item.id),
        A: prev.A.filter((x) => x.id !== item.id),
        B: prev.B.filter((x) => x.id !== item.id),
        C: prev.C.filter((x) => x.id !== item.id),
        D: prev.D.filter((x) => x.id !== item.id),
      };
      cleaned[rank] = [...cleaned[rank], item];
      return cleaned;
    });

    // Auto-select next unplaced item for rapid flow
    const remaining = soloItems.filter(
      (i) => i.id !== item.id && !placedIds.has(i.id)
    );
    setSelectedItemId(remaining[0]?.id ?? null);
  };

  const handleRemoveFromTier = (itemId: string) => {
    playGlobalSound("tap");
    setSoloTiers((prev) => ({
      S: prev.S.filter((x) => x.id !== itemId),
      A: prev.A.filter((x) => x.id !== itemId),
      B: prev.B.filter((x) => x.id !== itemId),
      C: prev.C.filter((x) => x.id !== itemId),
      D: prev.D.filter((x) => x.id !== itemId),
    }));
    setSelectedItemId(itemId);
  };

  const handleCopySummary = async () => {
    const lines = [
      `Tier List · ${soloThemeLabel} (${soloCriterion || "Ranking General"})`,
      ...TIER_RANKS.map(
        (rank) =>
          `${rank}: ${
            soloTiers[rank].length > 0
              ? soloTiers[rank].map((i) => i.name).join(", ")
              : "—"
          }`
      ),
    ];
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmed = creatorName.trim() || pickRandomNick();
    setIsCreating(true);
    try {
      const res = await fetch("/api/tier-list/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });
      const data = (await res.json()) as {
        code?: string;
        playerToken?: string;
        partySession?: AutoPartySessionPayload;
        error?: string;
      };
      if (!res.ok || !data.code || !data.playerToken) {
        throw new Error(data.error || "No se pudo crear la sala.");
      }

      playGlobalSound("tap");
      saveAutoPartySession(data.partySession);
      setClientStorageItem(
        `jogo-tier-list-player-${data.code}`,
        data.playerToken
      );
      router.push(`/games/tier-list/${data.code}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error creando la sala.");
      setIsCreating(false);
    }
  };

  const handleJoin = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const clean = joinCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (clean.length !== 4) {
      setError("El código de sala debe tener 4 caracteres.");
      return;
    }
    playGlobalSound("tap");
    router.push(`/games/tier-list/${clean}`);
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <TopNav title="Tier List Battles" showBackToLobby />

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 py-8 sm:px-6 sm:py-10">
        <PartyGameBanner gameId="tier_list">

        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-[#71717A] shadow-sm">
              <ListOrdered className="h-3.5 w-3.5 text-[#2563EB]" />
              <span>1 a 8 Jugadores · Solo o Batalla con Votación</span>
            </div>

            <h1 className="mt-4 text-3xl font-bold tracking-tight text-[#09090B]">
              Tier List Battles
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#71717A]">
              Clasifica personajes u objetos del tier S al D en solitario o crea
              una sala para competir en secreto y votar el mejor tablero.
            </p>
          </div>

          {/* Mode switcher */}
          <div className="inline-flex rounded-xl border border-zinc-200 bg-white p-1 shadow-sm">
            <button
              type="button"
              onClick={() => {
                playGlobalSound("tap");
                setActiveTab("solo");
                setError(null);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                activeTab === "solo"
                  ? "bg-[#18181B] text-white"
                  : "text-[#71717A] hover:text-[#09090B]"
              }`}
            >
              <User className="h-3.5 w-3.5" />
              <span>1 Jugador (Solo)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                playGlobalSound("tap");
                setActiveTab("online");
                setError(null);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                activeTab === "online"
                  ? "bg-[#18181B] text-white"
                  : "text-[#71717A] hover:text-[#09090B]"
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              <span>Grupo / Online</span>
            </button>
          </div>
        </div>

        {error ? (
          <div className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
            {error}
          </div>
        ) : null}

        {/* ==================== SOLO MODE ==================== */}
        {activeTab === "solo" ? (
          <div className="mt-6 space-y-5">
            {soloPhase === "setup" ? (
              <>
                <ImpostorThemeSelector
                  currentThemeLabel={soloThemeLabel}
                  wordPoolCount={soloPool.length}
                  onApplyPool={handleApplySoloPool}
                  onLoadingChange={setSoloLoadingPool}
                />

                <section className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-semibold text-[#09090B]">
                        Cantidad de elementos
                      </label>
                      <div className="mt-2 grid grid-cols-3 gap-2 rounded-lg bg-[#F4F4F5] p-1">
                        {([8, 12, 16] as const).map((count) => (
                          <button
                            key={count}
                            type="button"
                            onClick={() => setSoloItemCount(count)}
                            className={`rounded-md py-1.5 text-xs font-semibold transition-colors ${
                              soloItemCount === count
                                ? "bg-white text-[#09090B] shadow-sm"
                                : "text-[#71717A] hover:text-[#09090B]"
                            }`}
                          >
                            {count} ítems
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#09090B]">
                        Criterio del Tier List
                      </label>
                      <input
                        type="text"
                        maxLength={45}
                        value={soloCriterion}
                        onChange={(e) => setSoloCriterion(e.target.value)}
                        placeholder="Ej. Nivel de poder, Favoritos..."
                        className="mt-2 w-full rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-2 text-xs text-[#09090B] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-4">
                    <span className="text-xs text-[#71717A]">
                      {soloPool.length > 0
                        ? `Listo: se sortearán ${Math.min(soloItemCount, soloPool.length)} de ${soloPool.length} elementos.`
                        : "Elige una o más subtemáticas arriba para empezar."}
                    </span>
                    <button
                      type="button"
                      disabled={soloLoadingPool || soloPool.length < 4}
                      onClick={handleStartSolo}
                      className="inline-flex items-center gap-2 rounded-lg bg-[#18181B] px-5 py-2.5 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
                    >
                      {soloLoadingPool ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Play className="h-3.5 w-3.5" />
                      )}
                      <span>Empezar Tier List</span>
                    </button>
                  </div>
                </section>
              </>
            ) : soloPhase === "ranking" ? (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white px-5 py-3.5 shadow-sm">
                  <div>
                    <p className="text-sm font-bold text-[#09090B]">
                      {soloThemeLabel} · {soloCriterion || "Ranking General"}
                    </p>
                    <p className="text-xs text-[#71717A]">
                      {placedIds.size} de {soloItems.length} clasificados ·
                      Selecciona un elemento abajo y toca un tier (S a D).
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSoloPhase("setup")}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-[#71717A] hover:text-[#09090B]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Cambiar tema</span>
                    </button>
                    <button
                      type="button"
                      disabled={unplacedItems.length > 0}
                      onClick={() => {
                        playGlobalSound("win");
                        setSoloPhase("done");
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#18181B] px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-45"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>Finalizar</span>
                    </button>
                  </div>
                </div>

                <TierListBoard
                  tiers={soloTiers}
                  interactive
                  selectedItemId={selectedItemId}
                  onSelectTierForSelected={handlePlaceItemInTier}
                  onRemoveItem={handleRemoveFromTier}
                />

                {/* Unplaced Bank */}
                <section className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#71717A]">
                    Por clasificar ({unplacedItems.length})
                  </p>
                  {unplacedItems.length === 0 ? (
                    <p className="mt-2 text-xs font-medium text-emerald-700">
                      ¡Todos los elementos están ubicados! Puedes ajustar
                      tocando cualquier carta o pulsar «Finalizar».
                    </p>
                  ) : (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {unplacedItems.map((item) => {
                        const selected = item.id === selectedItemId;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              playGlobalSound("tap");
                              setSelectedItemId(item.id);
                            }}
                            className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-all ${
                              selected
                                ? "border-[#2563EB] bg-blue-50 text-[#09090B] ring-1 ring-[#2563EB]"
                                : "border-zinc-200 bg-[#F8FAFC] text-[#09090B] hover:border-zinc-300"
                            }`}
                          >
                            {item.imageUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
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
                  )}
                </section>
              </div>
            ) : (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white px-5 py-4 shadow-sm">
                  <div>
                    <span className="rounded bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-[#2563EB]">
                      Tier List Completado
                    </span>
                    <h2 className="mt-1.5 text-lg font-bold text-[#09090B]">
                      {soloThemeLabel} · {soloCriterion || "Ranking General"}
                    </h2>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleCopySummary}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#09090B] hover:bg-zinc-50"
                    >
                      {copiedSummary ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                          <span>Copiado</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>Copiar texto</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={handleStartSolo}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3.5 py-2 text-xs font-semibold text-[#09090B] hover:bg-zinc-100"
                    >
                      <Shuffle className="h-3.5 w-3.5" />
                      <span>Nuevos ítems</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSoloPhase("setup")}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#18181B] px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Nuevo tema</span>
                    </button>
                  </div>
                </div>

                <TierListBoard tiers={soloTiers} />
              </div>
            )}
          </div>
        ) : (
          /* ==================== ONLINE MODE ==================== */
          <div className="mt-7 grid grid-cols-1 gap-5 md:grid-cols-2">
            {/* Create Room */}
            <form
              onSubmit={handleCreate}
              className="flex flex-col justify-between rounded-xl border border-zinc-200 bg-white p-6 shadow-sm"
            >
              <div>
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-200 bg-[#F8FAFC] text-[#09090B]">
                  <Play className="h-4 w-4 text-[#2563EB]" />
                </div>
                <h2 className="mt-4 text-lg font-bold tracking-tight text-[#09090B]">
                  Crear Sala de Batalla
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#71717A]">
                  Elige la temática, cantidad de elementos (6, 8 o 10) y el
                  criterio de evaluación para todo el grupo.
                </p>

                <label className="mt-5 block text-xs font-semibold text-[#09090B]">
                  Tu nombre
                </label>
                <div className="mt-1.5 flex items-center gap-1.5">
                  <input
                    type="text"
                    maxLength={20}
                    value={creatorName}
                    onChange={(e) => setCreatorName(e.target.value)}
                    placeholder="Ej. Tobias (o vacío = aleatorio)"
                    className="w-full rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-2.5 text-sm text-[#09090B] placeholder:text-zinc-400 focus:border-[#2563EB] focus:bg-white focus:outline-none"
                  />
                  <RandomNickButton
                    currentValue={creatorName}
                    onPick={setCreatorName}
                    compact
                    className="h-[42px] w-[42px]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isCreating}
                className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#18181B] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-zinc-800 disabled:opacity-60"
              >
                {isCreating ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ArrowRight className="h-4 w-4" />
                )}
                <span>Crear Sala</span>
              </button>
            </form>

            {/* Join Room */}
            <form
              onSubmit={handleJoin}
              className="flex flex-col justify-between rounded-xl border border-zinc-200 bg-white p-6 shadow-sm"
            >
              <div>
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-200 bg-[#F8FAFC] text-[#09090B]">
                  <Users className="h-4 w-4 text-[#2563EB]" />
                </div>
                <h2 className="mt-4 text-lg font-bold tracking-tight text-[#09090B]">
                  Unirme con Código
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#71717A]">
                  Ingresa el código de 4 caracteres compartido por el anfitrión
                  o escanea el código QR.
                </p>

                <label className="mt-5 block text-xs font-semibold text-[#09090B]">
                  Código de Sala
                </label>
                <input
                  type="text"
                  maxLength={4}
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="Ej. K9M2"
                  className="mt-1.5 w-full rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-2.5 font-mono text-sm uppercase tracking-widest text-[#09090B] placeholder:font-sans placeholder:normal-case placeholder:tracking-normal placeholder:text-zinc-400 focus:border-[#2563EB] focus:bg-white focus:outline-none"
                />
              </div>

              <button
                type="submit"
                className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-zinc-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#09090B] transition-colors hover:bg-zinc-50"
              >
                <span>Entrar a la Sala</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          </div>
        )}
        </PartyGameBanner>
      </main>
    </div>
  );
}
