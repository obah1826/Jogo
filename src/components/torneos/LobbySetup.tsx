"use client";

import { DragEvent, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  GripVertical,
  Image as ImageIcon,
  ImageOff,
  Loader2,
  Play,
  Plus,
  Search,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  Trophy,
  Users,
  X,
} from "lucide-react";
import {
  DraftItem,
  getCategoryById,
  getSubThemeLabel,
  searchAnimeOnline,
  searchCineSeriesOnline,
  searchVideojuegosOnline,
  SubThemeKind,
  SubThemeOption,
  THEME_CATEGORIES,
} from "@/services/themes";
import { parseCustomList } from "@/services/themes/adapters/custom";
import {
  GameMode,
  getContextualCriteriaConfig,
  PlayerCount,
  PoolSize,
  TableCardCount,
} from "@/lib/torneosEngine";
import { useTorneosStore } from "@/store/torneosStore";
import { useParty } from "@/components/party/PartyProvider";
import { CategoryPicker } from "@/components/themes/CategoryPicker";

const POOL_SIZES: PoolSize[] = [8, 16, 32];
const PLAYER_COUNTS: PlayerCount[] = [1, 2, 3, 4];
const TABLE_CARD_COUNTS: TableCardCount[] = [2, 3, 4];

export function LobbySetup() {
  const {
    activeCategory,
    subThemesByCategory,
    selectedSubThemes,
    extraItemsByCategory,
    customText,
    poolSize,
    playerCount,
    tableCardCount,
    playerNames,
    gameMode,
    draftOrderMode,
    showImages,
    frikiMode,
    criteriaMode,
    singleCriterion,
    slotCriteria,
    errorMessage,
    setActiveCategory,
    toggleSubTheme,
    addSubTheme,
    removeSubTheme,
    setSubThemesForCategory,
    clearCategorySubThemes,
    addExtraItem,
    removeExtraItem,
    setCustomText,
    setPoolSize,
    setPlayerCount,
    setTableCardCount,
    setPlayerName,
    setGameMode,
    setDraftOrderMode,
    setShowImages,
    setFrikiMode,
    setCriteriaMode,
    setSingleCriterion,
    setSlotCriterion,
    randomizeSlotCriteria,
    startGame,
    clearError,
  } = useTorneosStore();
  const { party, openDrawer } = useParty();
  const syncedPartyKeyRef = useRef<string>("");

  // Auto-populate Party members into Torneos store when Leader opens Torneos
  useEffect(() => {
    if (!party || !party.me.isLeader) return;
    const key = `${party.code}:${party.members.map((m) => m.name).join(",")}`;
    if (syncedPartyKeyRef.current === key) return;
    syncedPartyKeyRef.current = key;
    const count = Math.min(4, Math.max(2, party.members.length)) as PlayerCount;
    setPlayerCount(count);
    party.members.slice(0, count).forEach((m, idx) => {
      setPlayerName(idx, m.name);
    });
  }, [party, setPlayerCount, setPlayerName]);

  const [searchQuery, setSearchQuery] = useState("");
  const [kindFilter, setKindFilter] = useState<"all" | SubThemeKind>("all");
  const [isDragOver, setIsDragOver] = useState(false);

  // Live online search states
  const [isSearchingOnline, setIsSearchingOnline] = useState(false);
  const [onlineAnimeResults, setOnlineAnimeResults] = useState<
    SubThemeOption[]
  >([]);
  const [onlineSteamPack, setOnlineSteamPack] = useState<SubThemeOption | null>(
    null
  );
  const [onlineItems, setOnlineItems] = useState<DraftItem[]>([]);

  const currentCategory = getCategoryById(activeCategory);
  const extraItems = useMemo(
    () => extraItemsByCategory[activeCategory] ?? [],
    [extraItemsByCategory, activeCategory]
  );

  // Reset local search/filter when switching category
  const handleSelectCategory = (catId: typeof activeCategory) => {
    setActiveCategory(catId);
    setSearchQuery("");
    setKindFilter("all");
    setOnlineAnimeResults([]);
    setOnlineSteamPack(null);
    setOnlineItems([]);
  };

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    if (value.trim().length < 2) {
      setOnlineAnimeResults([]);
      setOnlineSteamPack(null);
      setOnlineItems([]);
      setIsSearchingOnline(false);
    } else if (
      activeCategory === "anime" ||
      activeCategory === "videojuegos" ||
      activeCategory === "cine_series"
    ) {
      setIsSearchingOnline(true);
    }
  };

  // Debounced online search for Anime, Videojuegos, and Cine/Series
  useEffect(() => {
    const q = searchQuery.trim();
    if (
      q.length < 2 ||
      (activeCategory !== "anime" &&
        activeCategory !== "videojuegos" &&
        activeCategory !== "cine_series")
    ) {
      return;
    }

    let cancelled = false;

    const timer = setTimeout(async () => {
      try {
        if (activeCategory === "anime") {
          const results = await searchAnimeOnline(q);
          if (!cancelled) setOnlineAnimeResults(results);
        } else if (activeCategory === "videojuegos") {
          const { packOption, games } = await searchVideojuegosOnline(q);
          if (!cancelled) {
            setOnlineSteamPack(packOption);
            setOnlineItems(games);
          }
        } else if (activeCategory === "cine_series") {
          const shows = await searchCineSeriesOnline(q);
          if (!cancelled) setOnlineItems(shows);
        }
      } finally {
        if (!cancelled) setIsSearchingOnline(false);
      }
    }, 380);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchQuery, activeCategory]);

  const filteredLocalCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return currentCategory.subThemes.filter((sub) => {
      if (
        activeCategory === "videojuegos" &&
        kindFilter !== "all" &&
        sub.kind !== kindFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        sub.label.toLowerCase().includes(q) ||
        (sub.description?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [currentCategory.subThemes, searchQuery, kindFilter, activeCategory]);

  const customItemsCount = useMemo(
    () => parseCustomList(customText).length,
    [customText]
  );

  const picksPerPlayer = Math.floor(poolSize / playerCount);
  const effectiveDraftTotal = picksPerPlayer * playerCount;
  const totalSelectedCount = selectedSubThemes.length + extraItems.length;

  const currentCategorySubIds = currentCategory.subThemes.map((s) => s.id);
  const allCategorySelected =
    currentCategorySubIds.length > 0 &&
    currentCategorySubIds.every((id) => selectedSubThemes.includes(id));

  const contextualCriteria = useMemo(
    () => getContextualCriteriaConfig(activeCategory, selectedSubThemes),
    [activeCategory, selectedSubThemes]
  );

  const isCustomSingleCriterion = !contextualCriteria.presets.includes(
    singleCriterion
  );

  const handleCustomChange = (value: string) => {
    setCustomText(value);
    if (value.trim().length > 0 && !selectedSubThemes.includes("custom_list")) {
      addSubTheme("custom_list");
    } else if (
      value.trim().length === 0 &&
      selectedSubThemes.includes("custom_list")
    ) {
      removeSubTheme("custom_list");
    }
  };

  // Drag & drop handlers (Left -> Right)
  const handleDragStartSubTheme = (
    e: DragEvent<HTMLElement>,
    subThemeId: string
  ) => {
    e.dataTransfer.setData("application/x-jogo-subtheme", subThemeId);
    e.dataTransfer.effectAllowed = "copy";
  };

  const handleDragStartItem = (e: DragEvent<HTMLElement>, item: DraftItem) => {
    e.dataTransfer.setData("application/x-jogo-item", JSON.stringify(item));
    e.dataTransfer.effectAllowed = "copy";
  };

  const handleDropOnSelection = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    const subId = e.dataTransfer.getData("application/x-jogo-subtheme");
    if (subId) {
      addSubTheme(subId);
      return;
    }
    const rawItem = e.dataTransfer.getData("application/x-jogo-item");
    if (rawItem) {
      try {
        const parsed = JSON.parse(rawItem) as DraftItem;
        addExtraItem(parsed);
      } catch {
        // Ignore invalid payload
      }
    }
  };

  if (party && !party.me.isLeader) {
    return (
      <div className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-4 py-16 text-center">
        <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-[#2563EB]">
            <Trophy className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-xl font-bold text-[#09090B]">
            Juego en 1 Pantalla · Party {party.code}
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-[#71717A]">
            Estás en la Party de{" "}
            <strong className="text-[#09090B]">{party.leaderName}</strong>.
            Torneos &amp; Draft se proyecta y controla en la pantalla del líder.
          </p>
          <button
            type="button"
            onClick={() => openDrawer("members")}
            className="mt-5 inline-flex items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-[#F8FAFC] px-4 py-2.5 text-xs font-semibold text-[#09090B] hover:bg-zinc-100"
          >
            <Users className="h-3.5 w-3.5 text-[#2563EB]" />
            <span>Ver o Salir de la Party</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-28 pt-6 sm:px-6 sm:py-10 lg:pb-12">
      <div className="mb-6 sm:mb-8">
        <h1 className="text-2xl font-bold tracking-tight text-[#09090B] sm:text-3xl">
          Torneos &amp; Draft por Turnos
        </h1>
        <p className="mt-1.5 text-sm text-[#71717A]">
          Explora el catálogo, busca cualquier anime o juego y arma el pool de
          tu partida sin mezclar categorías.
        </p>
      </div>

      {errorMessage ? (
        <div className="mb-6 flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50/70 px-4 py-3 text-sm text-red-900">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={clearError}
            className="rounded-md p-1 text-red-700 hover:bg-red-100"
            aria-label="Cerrar aviso"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left/Main: Category Tabs + Dual Panel Selector */}
        <div className="space-y-5 lg:col-span-8">
          <section className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-[#09090B]">
                  1. Categoría y Catálogo
                </h2>
                <p className="mt-0.5 text-xs text-[#71717A]">
                  Haz clic en <span className="font-medium text-[#09090B]">+</span>{" "}
                  o arrastra las franquicias hacia tu selección.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const allOpts: Array<{
                    catId: (typeof THEME_CATEGORIES)[number]["id"];
                    subId: string;
                  }> = [];
                  for (const cat of THEME_CATEGORIES) {
                    if (cat.id === "custom") continue;
                    for (const sub of cat.subThemes) {
                      allOpts.push({ catId: cat.id, subId: sub.id });
                    }
                  }
                  if (allOpts.length === 0) return;
                  const pool =
                    allOpts.length > selectedSubThemes.length
                      ? allOpts.filter(
                          (o) => !selectedSubThemes.includes(o.subId)
                        )
                      : allOpts;
                  const buf = new Uint32Array(1);
                  crypto.getRandomValues(buf);
                  const picked = pool[buf[0] % pool.length];
                  if (!picked) return;
                  handleSelectCategory(picked.catId);
                  setSubThemesForCategory([picked.subId], true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#09090B] transition-colors hover:border-[#2563EB] hover:bg-blue-50/50 hover:text-[#2563EB]"
              >
                <Shuffle className="h-3.5 w-3.5" />
                <span>Aleatorio</span>
              </button>
            </div>

            {/* Category selector (clean aligned grid) */}
            <CategoryPicker
              className="mt-4"
              options={THEME_CATEGORIES.map((cat) => {
                const subCount = (subThemesByCategory?.[cat.id] ?? []).length;
                const extraCount = (extraItemsByCategory?.[cat.id] ?? []).length;
                return {
                  id: cat.id,
                  label: cat.label,
                  count:
                    cat.id === "custom" ? undefined : cat.subThemes.length,
                  selectedCount: subCount + extraCount,
                };
              })}
              activeId={activeCategory}
              onSelect={(id) =>
                handleSelectCategory(
                  id as (typeof THEME_CATEGORIES)[number]["id"]
                )
              }
            />

            {/* Custom Mode vs Dual-Panel Catalog */}
            {activeCategory === "custom" ? (
              <div className="mt-5 rounded-xl border border-zinc-200/80 bg-[#F8FAFC] p-4">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="custom-items-input"
                    className="text-xs font-medium text-[#09090B]"
                  >
                    Lista personalizada (separada por comas o saltos de línea)
                  </label>
                  <span className="text-xs font-medium text-[#71717A]">
                    {customItemsCount} elementos detectados
                  </span>
                </div>
                <textarea
                  id="custom-items-input"
                  rows={7}
                  value={customText}
                  onChange={(e) => handleCustomChange(e.target.value)}
                  placeholder={
                    "Ej:\nLionel Messi\nCristiano Ronaldo\nNeymar Jr\nKylian Mbappé\n..."
                  }
                  className="mt-2.5 w-full rounded-lg border border-zinc-200 bg-white p-3 text-sm text-[#09090B] placeholder:text-zinc-400 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
                <label className="mt-3 inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-zinc-700">
                  <input
                    type="checkbox"
                    checked={selectedSubThemes.includes("custom_list")}
                    onChange={() => toggleSubTheme("custom_list")}
                    className="h-4 w-4 rounded border-zinc-300 text-[#18181B] focus:ring-[#2563EB]"
                  />
                  <span>Incluir mi lista personalizada en la partida</span>
                </label>
              </div>
            ) : (
              <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-12">
                {/* LEFT PANEL: Search + Full Catalog */}
                <div className="flex flex-col rounded-xl border border-zinc-200 bg-[#F8FAFC] p-3.5 md:col-span-7">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#09090B]">
                      Catálogo de {currentCategory.label}
                    </span>
                    <span className="text-[11px] text-[#71717A]">
                      {currentCategory.subThemes.length} opciones
                    </span>
                  </div>

                  {/* Search Input */}
                  <div className="relative mt-2.5">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => handleSearchChange(e.target.value)}
                      placeholder={
                        activeCategory === "anime"
                          ? "Buscar anime (ej. Solo Leveling, Haikyuu...)"
                          : activeCategory === "videojuegos"
                          ? "Buscar juego o saga (ej. Elden Ring, Hollow Knight...)"
                          : activeCategory === "cine_series"
                          ? "Buscar serie o franquicia..."
                          : "Filtrar listado..."
                      }
                      className="w-full rounded-lg border border-zinc-200 bg-white py-2 pl-8 pr-8 text-xs text-[#09090B] placeholder:text-zinc-400 focus:border-[#2563EB] focus:outline-none"
                    />
                    {searchQuery ? (
                      <button
                        type="button"
                        onClick={() => handleSearchChange("")}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700"
                        aria-label="Limpiar búsqueda"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                  </div>

                  {/* Sub-filter for Videojuegos (Characters vs Titles) + Modo Friki */}
                  {activeCategory === "videojuegos" || activeCategory === "anime" ? (
                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                      {activeCategory === "videojuegos" ? (
                        <div className="flex gap-1.5">
                          {(
                            [
                              { id: "all", label: "Todos" },
                              { id: "characters", label: "Personajes" },
                              { id: "titles", label: "Títulos de Juegos" },
                            ] as const
                          ).map((tab) => (
                            <button
                              key={tab.id}
                              type="button"
                              onClick={() => setKindFilter(tab.id)}
                              className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                                kindFilter === tab.id
                                  ? "bg-[#18181B] text-white"
                                  : "bg-white text-[#71717A] border border-zinc-200 hover:text-[#09090B]"
                              }`}
                            >
                              {tab.label}
                            </button>
                          ))}
                        </div>
                      ) : (
                        <span className="text-[11px] text-[#71717A]">
                          Incluye Mega Pack Shōnen 1,300+
                        </span>
                      )}

                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-2.5 py-1 text-[11px] font-medium text-[#09090B]">
                        <input
                          type="checkbox"
                          checked={frikiMode}
                          onChange={(e) => setFrikiMode(e.target.checked)}
                          className="h-3.5 w-3.5 rounded border-zinc-300 text-[#2563EB] focus:ring-[#2563EB]"
                        />
                        <span>Modo Friki (50–70+)</span>
                      </label>
                    </div>
                  ) : null}

                  {/* Scrollable Catalog List */}
                  <div className="minimal-scroll mt-3 max-h-[340px] space-y-1.5 overflow-y-auto pr-1">
                    {filteredLocalCatalog.map((sub) => {
                      const isAdded = selectedSubThemes.includes(sub.id);
                      return (
                        <div
                          key={sub.id}
                          draggable
                          onDragStart={(e) => handleDragStartSubTheme(e, sub.id)}
                          className={`group flex items-center justify-between gap-2 rounded-lg border bg-white px-2.5 py-2 transition-colors ${
                            isAdded
                              ? "border-[#18181B]/30 bg-zinc-50"
                              : "border-zinc-200 hover:border-zinc-300"
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <GripVertical className="hidden h-3.5 w-3.5 shrink-0 cursor-grab text-zinc-300 group-hover:text-zinc-500 md:block" />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="truncate text-xs font-semibold text-[#09090B]">
                                  {sub.label}
                                </span>
                                {sub.countHint ? (
                                  <span className="shrink-0 rounded bg-[#F4F4F5] px-1.5 py-0.5 text-[10px] font-medium text-[#71717A]">
                                    {sub.countHint}
                                  </span>
                                ) : null}
                              </div>
                              {sub.description ? (
                                <p className="truncate text-[11px] text-[#71717A]">
                                  {sub.description}
                                </p>
                              ) : null}
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => toggleSubTheme(sub.id)}
                            className={`inline-flex shrink-0 items-center gap-1 rounded-md px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                              isAdded
                                ? "bg-[#18181B] text-white hover:bg-zinc-700"
                                : "border border-zinc-200 bg-white text-[#09090B] hover:border-[#2563EB] hover:text-[#2563EB]"
                            }`}
                          >
                            {isAdded ? (
                              <>
                                <Check className="h-3 w-3" />
                                <span>Activo</span>
                              </>
                            ) : (
                              <>
                                <Plus className="h-3 w-3" />
                                <span>Añadir</span>
                              </>
                            )}
                          </button>
                        </div>
                      );
                    })}

                    {/* Live Online Search Section */}
                    {searchQuery.trim().length >= 2 &&
                    (activeCategory === "anime" ||
                      activeCategory === "videojuegos" ||
                      activeCategory === "cine_series") ? (
                      <div className="pt-2">
                        <div className="mb-1.5 flex items-center justify-between px-1">
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#2563EB]">
                            Búsqueda en vivo
                          </span>
                          {isSearchingOnline ? (
                            <Loader2 className="h-3 w-3 animate-spin text-[#2563EB]" />
                          ) : null}
                        </div>

                        {activeCategory === "anime" &&
                        onlineAnimeResults.length > 0 ? (
                          <div className="space-y-1.5">
                            {onlineAnimeResults.map((res) => {
                              const added = selectedSubThemes.includes(res.id);
                              return (
                                <div
                                  key={res.id}
                                  draggable
                                  onDragStart={(e) =>
                                    handleDragStartSubTheme(e, res.id)
                                  }
                                  className="flex items-center justify-between gap-2 rounded-lg border border-blue-200/80 bg-white px-2.5 py-2"
                                >
                                  <div className="min-w-0">
                                    <div className="truncate text-xs font-semibold text-[#09090B]">
                                      {res.label}
                                    </div>
                                    <div className="truncate text-[11px] text-[#71717A]">
                                      {res.description}
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => toggleSubTheme(res.id)}
                                    className={`inline-flex shrink-0 items-center gap-1 rounded-md px-2.5 py-1.5 text-[11px] font-semibold ${
                                      added
                                        ? "bg-[#18181B] text-white"
                                        : "bg-blue-50 text-[#2563EB] hover:bg-blue-100"
                                    }`}
                                  >
                                    {added ? (
                                      <Check className="h-3 w-3" />
                                    ) : (
                                      <Plus className="h-3 w-3" />
                                    )}
                                    <span>{added ? "Activo" : "Añadir"}</span>
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        ) : null}

                        {activeCategory === "videojuegos" && onlineSteamPack ? (
                          <div className="space-y-1.5">
                            <div
                              draggable
                              onDragStart={(e) =>
                                handleDragStartSubTheme(e, onlineSteamPack.id)
                              }
                              className="flex items-center justify-between gap-2 rounded-lg border border-blue-200 bg-blue-50/40 px-2.5 py-2"
                            >
                              <div className="min-w-0">
                                <div className="truncate text-xs font-semibold text-[#09090B]">
                                  Pack completo · {onlineSteamPack.label}
                                </div>
                                <div className="truncate text-[11px] text-[#71717A]">
                                  {onlineSteamPack.description}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  toggleSubTheme(onlineSteamPack.id)
                                }
                                className={`inline-flex shrink-0 items-center gap-1 rounded-md px-2.5 py-1.5 text-[11px] font-semibold ${
                                  selectedSubThemes.includes(onlineSteamPack.id)
                                    ? "bg-[#18181B] text-white"
                                    : "bg-white text-[#2563EB] border border-blue-200"
                                }`}
                              >
                                {selectedSubThemes.includes(
                                  onlineSteamPack.id
                                ) ? (
                                  <Check className="h-3 w-3" />
                                ) : (
                                  <Plus className="h-3 w-3" />
                                )}
                                <span>
                                  {selectedSubThemes.includes(
                                    onlineSteamPack.id
                                  )
                                    ? "Activo"
                                    : "Añadir pack"}
                                </span>
                              </button>
                            </div>
                          </div>
                        ) : null}

                        {(activeCategory === "videojuegos" ||
                          activeCategory === "cine_series") &&
                        onlineItems.length > 0 ? (
                          <div className="mt-1.5 space-y-1.5">
                            {onlineItems.slice(0, 8).map((item) => {
                              const added = extraItems.some(
                                (x) => x.id === item.id
                              );
                              return (
                                <div
                                  key={item.id}
                                  draggable
                                  onDragStart={(e) =>
                                    handleDragStartItem(e, item)
                                  }
                                  className="flex items-center justify-between gap-2 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5"
                                >
                                  <div className="min-w-0">
                                    <div className="truncate text-xs font-medium text-[#09090B]">
                                      {item.name}
                                    </div>
                                    <div className="truncate text-[10px] text-[#71717A]">
                                      {item.franchise}
                                      {item.subtitle
                                        ? ` · ${item.subtitle}`
                                        : ""}
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      added
                                        ? removeExtraItem(item.id)
                                        : addExtraItem(item)
                                    }
                                    className={`inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold ${
                                      added
                                        ? "bg-[#18181B] text-white"
                                        : "border border-zinc-200 text-zinc-700 hover:border-[#2563EB] hover:text-[#2563EB]"
                                    }`}
                                  >
                                    {added ? (
                                      <Check className="h-3 w-3" />
                                    ) : (
                                      <Plus className="h-3 w-3" />
                                    )}
                                    <span>{added ? "Añadido" : "Título"}</span>
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        ) : null}
                      </div>
                    ) : null}

                    {filteredLocalCatalog.length === 0 &&
                    onlineAnimeResults.length === 0 &&
                    onlineItems.length === 0 &&
                    !isSearchingOnline ? (
                      <p className="py-6 text-center text-xs text-zinc-400">
                        Sin coincidencias locales para &ldquo;{searchQuery}
                        &rdquo;.
                      </p>
                    ) : null}
                  </div>
                </div>

                {/* RIGHT PANEL: Active Pool Dropzone */}
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragOver(true);
                  }}
                  onDragLeave={() => setIsDragOver(false)}
                  onDrop={handleDropOnSelection}
                  className={`flex flex-col rounded-xl border p-3.5 transition-colors md:col-span-5 ${
                    isDragOver
                      ? "border-[#2563EB] bg-blue-50/40"
                      : "border-zinc-200 bg-white"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 border-b border-zinc-100 pb-2.5">
                    <div>
                      <span className="text-xs font-semibold text-[#09090B]">
                        Tu Selección ({totalSelectedCount})
                      </span>
                      <p className="text-[11px] text-[#71717A]">
                        Solo {currentCategory.label}
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5">
                      {currentCategory.subThemes.length > 1 ? (
                        <button
                          type="button"
                          onClick={() =>
                            setSubThemesForCategory(
                              currentCategorySubIds,
                              !allCategorySelected
                            )
                          }
                          className="text-[11px] font-medium text-[#2563EB] hover:underline"
                        >
                          {allCategorySelected ? "Ninguno" : "Todos"}
                        </button>
                      ) : null}
                      {totalSelectedCount > 0 ? (
                        <button
                          type="button"
                          onClick={clearCategorySubThemes}
                          className="text-[11px] font-medium text-[#71717A] hover:text-[#09090B]"
                        >
                          Limpiar
                        </button>
                      ) : null}
                    </div>
                  </div>

                  {totalSelectedCount === 0 ? (
                    <div className="flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-zinc-200 bg-[#F8FAFC] p-6 text-center mt-3">
                      <p className="text-xs font-medium text-[#71717A]">
                        Arrastra aquí o pulsa &ldquo;Añadir&rdquo; en el
                        catálogo.
                      </p>
                    </div>
                  ) : (
                    <div className="minimal-scroll mt-3 max-h-[340px] flex-1 space-y-1.5 overflow-y-auto pr-1">
                      {selectedSubThemes.map((id) => (
                        <div
                          key={id}
                          className="flex items-center justify-between gap-2 rounded-lg border border-zinc-200 bg-[#F8FAFC] px-2.5 py-2"
                        >
                          <span className="truncate text-xs font-medium text-[#09090B]">
                            {getSubThemeLabel(id)}
                          </span>
                          <button
                            type="button"
                            onClick={() => removeSubTheme(id)}
                            className="rounded p-0.5 text-zinc-400 hover:bg-zinc-200/70 hover:text-zinc-900"
                            aria-label={`Quitar ${getSubThemeLabel(id)}`}
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}

                      {extraItems.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-2 rounded-lg border border-blue-200/70 bg-blue-50/30 px-2.5 py-2"
                        >
                          <div className="min-w-0">
                            <div className="truncate text-xs font-medium text-[#09090B]">
                              {item.name}
                            </div>
                            <div className="truncate text-[10px] text-[#71717A]">
                              Individual · {item.franchise}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeExtraItem(item.id)}
                            className="rounded p-0.5 text-zinc-400 hover:bg-zinc-200/70 hover:text-zinc-900"
                            aria-label={`Quitar ${item.name}`}
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Right: Match Settings */}
        <div className="lg:col-span-4">
          <div className="sticky top-20 space-y-5 rounded-xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-6">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-[#2563EB]" />
              <h2 className="text-base font-semibold text-[#09090B]">
                2. Reglas de la Partida
              </h2>
            </div>

            {/* Pool Size */}
            <div>
              <label className="text-xs font-medium text-[#71717A]">
                Tamaño del Pool (máximo 32)
              </label>
              <div className="mt-2 grid grid-cols-3 gap-2 rounded-lg bg-[#F4F4F5] p-1">
                {POOL_SIZES.map((size) => {
                  const active = poolSize === size;
                  return (
                    <button
                      key={size}
                      type="button"
                      onClick={() => setPoolSize(size)}
                      className={`rounded-md py-2 text-sm font-semibold transition-all ${
                        active
                          ? "bg-white text-[#09090B] shadow-sm"
                          : "text-[#71717A] hover:text-[#09090B]"
                      }`}
                    >
                      {size}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Game Mode */}
            <div>
              <label className="text-xs font-medium text-[#71717A]">
                Modo de Juego
              </label>
              <div className="mt-2 grid grid-cols-1 gap-2.5">
                {(
                  [
                    {
                      id: "draft" as GameMode,
                      title: "Draft de Ligas por Turnos",
                      desc: `1 a 4 jugadores · Arma tu alineación eligiendo 1 de ${tableCardCount} cartas.`,
                      icon: Sparkles,
                    },
                    {
                      id: "bracket" as GameMode,
                      title: "Torneo Directo (Bracket)",
                      desc: "Solo o en grupo · Llaves 1v1 de eliminación directa hasta la final.",
                      icon: Trophy,
                    },
                  ] as const
                ).map((mode) => {
                  const Icon = mode.icon;
                  const active = gameMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setGameMode(mode.id)}
                      className={`flex items-start gap-3 rounded-xl border p-3 text-left transition-all ${
                        active
                          ? "border-[#2563EB] bg-blue-50/40 ring-1 ring-[#2563EB]"
                          : "border-zinc-200 bg-white hover:border-zinc-300"
                      }`}
                    >
                      <div
                        className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
                          active
                            ? "border-blue-200 bg-white text-[#2563EB]"
                            : "border-zinc-200 bg-[#F8FAFC] text-zinc-500"
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-[#09090B]">
                          {mode.title}
                        </div>
                        <p className="mt-0.5 text-xs leading-relaxed text-[#71717A]">
                          {mode.desc}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Players */}
            {gameMode === "draft" ? (
              <div>
                <div className="flex items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#71717A]">
                    <Users className="h-3.5 w-3.5" />
                    <span>Jugadores</span>
                  </label>
                  {playerCount > 1 ? (
                    <button
                      type="button"
                      onClick={() =>
                        setDraftOrderMode(
                          draftOrderMode === "snake" ? "alternating" : "snake"
                        )
                      }
                      className="text-xs font-semibold text-[#09090B] underline decoration-zinc-300 underline-offset-2 hover:text-[#2563EB]"
                    >
                      {draftOrderMode === "snake"
                        ? "Serpiente (1-2-2-1)"
                        : "Alternado (1-2-1-2)"}
                    </button>
                  ) : (
                    <span className="rounded bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-[#2563EB]">
                      Modo Solo
                    </span>
                  )}
                </div>

                <div className="mt-2 grid grid-cols-4 gap-1.5 rounded-lg bg-[#F4F4F5] p-1">
                  {PLAYER_COUNTS.map((count) => {
                    const active = playerCount === count;
                    const disabledByParty = Boolean(party && count === 1);
                    return (
                      <button
                        key={count}
                        type="button"
                        disabled={disabledByParty}
                        title={
                          disabledByParty
                            ? "Sal de la Party si deseas jugar en modo 1 Jugador (Solo)"
                            : undefined
                        }
                        onClick={() => setPlayerCount(count)}
                        className={`rounded-md py-1.5 text-sm font-semibold transition-all ${
                          active
                            ? "bg-white text-[#09090B] shadow-sm"
                            : "text-[#71717A] hover:text-[#09090B]"
                        } disabled:cursor-not-allowed disabled:opacity-40`}
                      >
                        {count === 1 ? "1 · Solo" : count}
                      </button>
                    );
                  })}
                </div>

                <div
                  className={`mt-3 grid gap-2 ${
                    playerCount === 1 ? "grid-cols-1" : "grid-cols-2"
                  }`}
                >
                  {Array.from({ length: playerCount }, (_, idx) => (
                    <input
                      key={idx}
                      type="text"
                      maxLength={22}
                      value={playerNames[idx] ?? ""}
                      onChange={(e) => setPlayerName(idx, e.target.value)}
                      placeholder={
                        playerCount === 1 ? "Tu nombre (opcional)" : `Jugador ${idx + 1}`
                      }
                      className="rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-2 text-sm text-[#09090B] placeholder:text-zinc-400 focus:border-[#2563EB] focus:bg-white focus:outline-none"
                    />
                  ))}
                </div>

                {party && party.members.length >= 2 ? (
                  <button
                    type="button"
                    onClick={() => {
                      const count = Math.min(4, Math.max(2, party.members.length)) as PlayerCount;
                      setPlayerCount(count);
                      party.members.slice(0, count).forEach((m, idx) => {
                        setPlayerName(idx, m.name);
                      });
                    }}
                    className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50/70 px-3 py-1.5 text-xs font-semibold text-[#2563EB] hover:bg-blue-100/70"
                  >
                    <Users className="h-3.5 w-3.5" />
                    <span>
                      Importar de la Party ({Math.min(4, party.members.length)}{" "}
                      jugadores)
                    </span>
                  </button>
                ) : null}

                {/* Opciones por turno */}
                <div className="mt-4">
                  <label className="text-xs font-medium text-[#71717A]">
                    Opciones en Mesa por Turno
                  </label>
                  <div className="mt-2 grid grid-cols-3 gap-2 rounded-lg bg-[#F4F4F5] p-1">
                    {TABLE_CARD_COUNTS.map((count) => {
                      const active = tableCardCount === count;
                      return (
                        <button
                          key={count}
                          type="button"
                          onClick={() => setTableCardCount(count)}
                          className={`rounded-md py-1.5 text-xs font-semibold transition-all ${
                            active
                              ? "bg-white text-[#09090B] shadow-sm"
                              : "text-[#71717A] hover:text-[#09090B]"
                          }`}
                        >
                          {count} opciones
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : null}

            {/* Selection Criterion */}
            <div>
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-medium text-[#71717A]">
                  Criterio de Elección
                </label>
                {gameMode === "draft" ? (
                  <div className="inline-flex rounded-md bg-[#F4F4F5] p-0.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setCriteriaMode("single")}
                      className={`rounded px-2 py-0.5 font-medium transition-colors ${
                        criteriaMode === "single"
                          ? "bg-white text-[#09090B] shadow-sm"
                          : "text-[#71717A]"
                      }`}
                    >
                      Único
                    </button>
                    <button
                      type="button"
                      onClick={() => setCriteriaMode("per_slot")}
                      className={`rounded px-2 py-0.5 font-medium transition-colors ${
                        criteriaMode === "per_slot"
                          ? "bg-white text-[#09090B] shadow-sm"
                          : "text-[#71717A]"
                      }`}
                    >
                      Por puesto
                    </button>
                  </div>
                ) : null}
              </div>

              {contextualCriteria.hint ? (
                <p className="mt-1.5 rounded-md border border-blue-200/80 bg-blue-50/50 px-2.5 py-1.5 text-[11px] leading-snug text-[#1D4ED8]">
                  {contextualCriteria.hint}
                </p>
              ) : null}

              {gameMode === "bracket" || criteriaMode === "single" ? (
                <div className="mt-2 space-y-2">
                  <div className="flex flex-wrap gap-1.5">
                    {contextualCriteria.presets.map((preset) => {
                      const active = singleCriterion === preset;
                      return (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setSingleCriterion(preset)}
                          className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                            active
                              ? "border-[#18181B] bg-[#18181B] text-white"
                              : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300"
                          }`}
                        >
                          {preset}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => {
                        if (!isCustomSingleCriterion) setSingleCriterion("");
                      }}
                      className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        isCustomSingleCriterion
                          ? "border-[#2563EB] bg-blue-50 text-[#2563EB]"
                          : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300"
                      }`}
                    >
                      Personalizado…
                    </button>
                  </div>

                  {isCustomSingleCriterion ? (
                    <input
                      type="text"
                      maxLength={48}
                      value={singleCriterion}
                      onChange={(e) => setSingleCriterion(e.target.value)}
                      placeholder="Ej. Sobreviviría un apocalipsis zombie"
                      className="w-full rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-2 text-xs text-[#09090B] placeholder:text-zinc-400 focus:border-[#2563EB] focus:bg-white focus:outline-none"
                    />
                  ) : null}
                </div>
              ) : (
                <div className="mt-2 space-y-2 rounded-xl border border-zinc-200 bg-[#F8FAFC] p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-[#71717A]">
                      Define el rol de cada ronda de la liga:
                    </span>
                    <button
                      type="button"
                      onClick={randomizeSlotCriteria}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#2563EB] hover:underline"
                    >
                      <Shuffle className="h-3 w-3" />
                      <span>Aleatorio</span>
                    </button>
                  </div>
                  <div className="minimal-scroll max-h-44 space-y-1.5 overflow-y-auto pr-1">
                    {Array.from({ length: picksPerPlayer }, (_, idx) => {
                      const val = slotCriteria[idx] ?? "Libre";
                      const options = contextualCriteria.presets.includes(val)
                        ? contextualCriteria.presets
                        : [val, ...contextualCriteria.presets];
                      return (
                        <div
                          key={idx}
                          className="flex items-center gap-2"
                        >
                          <span className="w-12 shrink-0 font-mono text-[11px] font-semibold text-[#71717A]">
                            Pick #{idx + 1}
                          </span>
                          <select
                            value={val}
                            onChange={(e) =>
                              setSlotCriterion(idx, e.target.value)
                            }
                            className="w-full rounded-md border border-zinc-200 bg-white px-2 py-1.5 text-xs text-[#09090B] focus:border-[#2563EB] focus:outline-none"
                          >
                            {options.map((preset) => (
                              <option key={preset} value={preset}>
                                {preset}
                              </option>
                            ))}
                          </select>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Images toggle */}
            <div>
              <label className="text-xs font-medium text-[#71717A]">
                Visualización de Tarjetas
              </label>
              <div className="mt-2 grid grid-cols-2 gap-2 rounded-lg bg-[#F4F4F5] p-1">
                <button
                  type="button"
                  onClick={() => setShowImages(true)}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-semibold transition-all ${
                    showImages
                      ? "bg-white text-[#09090B] shadow-sm"
                      : "text-[#71717A] hover:text-[#09090B]"
                  }`}
                >
                  <ImageIcon className="h-3.5 w-3.5" />
                  <span>Con imágenes</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowImages(false)}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-semibold transition-all ${
                    !showImages
                      ? "bg-white text-[#09090B] shadow-sm"
                      : "text-[#71717A] hover:text-[#09090B]"
                  }`}
                >
                  <ImageOff className="h-3.5 w-3.5" />
                  <span>Solo texto</span>
                </button>
              </div>
            </div>

            {/* Desktop CTA */}
            <div className="hidden border-t border-zinc-100 pt-4 lg:block">
              <div className="mb-3 flex items-center justify-between text-xs text-[#71717A]">
                <span>Resumen</span>
                <span className="font-medium text-[#09090B]">
                  {gameMode === "draft"
                    ? `${effectiveDraftTotal} picks (${picksPerPlayer}/jugador)`
                    : `Llave de ${poolSize}`}
                </span>
              </div>

              <button
                type="button"
                onClick={() => startGame()}
                disabled={totalSelectedCount === 0}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#18181B] px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#2563EB] disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-500"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>Comenzar Partida</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Sticky Bottom CTA Bar */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-zinc-200 bg-white/95 px-4 py-3 backdrop-blur-sm lg:hidden">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="truncate text-xs font-semibold text-[#09090B]">
              {currentCategory.label} · {totalSelectedCount} seleccionados
            </div>
            <div className="text-[11px] text-[#71717A]">
              {gameMode === "draft"
                ? `${effectiveDraftTotal} picks · ${playerCount} jugadores`
                : `Torneo de ${poolSize}`}
            </div>
          </div>

          <button
            type="button"
            onClick={() => startGame()}
            disabled={totalSelectedCount === 0}
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#18181B] px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#2563EB] disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-500"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            <span>Comenzar</span>
          </button>
        </div>
      </div>
    </div>
  );
}
