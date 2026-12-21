"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Loader2, Plus, Search, Shuffle, Sparkles, X } from "lucide-react";
import { CategoryPicker } from "@/components/themes/CategoryPicker";
import {
  DraftItem,
  fetchDraftPool,
  getCategoryById,
  getSubThemeLabel,
  searchAnimeOnline,
  searchCineSeriesOnline,
  searchVideojuegosOnline,
  SubThemeOption,
  THEME_CATEGORIES,
  ThemeCategoryId,
} from "@/services/themes";
import { SiluetaCharacter } from "@/lib/siluetaTypes";

// Only categories backed by real character / title artwork APIs
const VISUAL_CATEGORY_IDS: ThemeCategoryId[] = [
  "pokemon",
  "anime",
  "superheroes",
  "videojuegos",
  "cine_series",
];

// Curated datasets that only generate SVG initial placeholders (not real artwork)
const SVG_ONLY_SUBTHEMES = new Set([
  "resident_evil",
  "simpsons",
  "dr_house",
  "greys_anatomy",
  "god_of_war",
  "mortal_kombat",
  "street_fighter",
  "tekken",
  "smash",
  "zelda",
  "elden_ring",
  "hollow_knight",
  "overwatch",
  "apex_legends",
  "gta",
  "final_fantasy",
  "witcher",
]);

interface SiluetaThemeSelectorProps {
  currentThemeLabel: string;
  wordPoolCount: number;
  onApplyPool: (themeLabel: string, items: SiluetaCharacter[]) => Promise<void>;
  onLoadingChange?: (isLoading: boolean) => void;
}

function toVisualCharacters(items: DraftItem[]): SiluetaCharacter[] {
  const seen = new Set<string>();
  const result: SiluetaCharacter[] = [];

  for (const d of items) {
    if (
      !d.imageUrl ||
      !d.imageUrl.startsWith("https://") ||
      d.imageUrl.startsWith("data:")
    ) {
      continue;
    }
    const key = d.name.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);

    result.push({
      id: d.id,
      name: d.name.trim(),
      imageUrl: d.imageUrl.trim(),
      franchise: d.franchise || "General",
      subtitle: d.subtitle,
    });
  }
  return result;
}

export function SiluetaThemeSelector({
  currentThemeLabel,
  wordPoolCount,
  onApplyPool,
  onLoadingChange,
}: SiluetaThemeSelectorProps) {
  const [activeCategory, setActiveCategory] =
    useState<ThemeCategoryId>("pokemon");
  const [selectedSubThemes, setSelectedSubThemes] = useState<string[]>([]);
  const [extraItems, setExtraItems] = useState<DraftItem[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearchingOnline, setIsSearchingOnline] = useState(false);
  const [onlineAnimeResults, setOnlineAnimeResults] = useState<
    SubThemeOption[]
  >([]);
  const [onlineSteamPack, setOnlineSteamPack] = useState<SubThemeOption | null>(
    null
  );
  const [onlineItems, setOnlineItems] = useState<DraftItem[]>([]);

  const [isLoadingPool, setIsLoadingPool] = useState(false);
  const [poolError, setPoolError] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);

  const onApplyPoolRef = useRef(onApplyPool);
  useEffect(() => {
    onApplyPoolRef.current = onApplyPool;
  }, [onApplyPool]);

  const onLoadingChangeRef = useRef(onLoadingChange);
  useEffect(() => {
    onLoadingChangeRef.current = onLoadingChange;
  }, [onLoadingChange]);

  const wordPoolCountRef = useRef(wordPoolCount);
  useEffect(() => {
    wordPoolCountRef.current = wordPoolCount;
  }, [wordPoolCount]);

  useEffect(() => {
    onLoadingChangeRef.current?.(isLoadingPool);
  }, [isLoadingPool]);

  useEffect(() => {
    return () => {
      onLoadingChangeRef.current?.(false);
    };
  }, []);

  const isFirstRenderRef = useRef(true);
  const prevHasSelectionRef = useRef(
    selectedSubThemes.length > 0 || extraItems.length >= 3
  );

  useEffect(() => {
    const shouldSkipInitial =
      isFirstRenderRef.current && wordPoolCountRef.current > 0;
    isFirstRenderRef.current = false;
    if (shouldSkipInitial) {
      prevHasSelectionRef.current =
        selectedSubThemes.length > 0 || extraItems.length >= 3;
      return;
    }
    const hasSelection =
      selectedSubThemes.length > 0 || extraItems.length >= 3;
    if (!hasSelection) {
      if (prevHasSelectionRef.current || wordPoolCountRef.current > 0) {
        prevHasSelectionRef.current = false;
        onApplyPoolRef.current("Sin tema seleccionado", []);
      }
      return;
    }
    prevHasSelectionRef.current = true;

    let cancelled = false;
    const timer = setTimeout(async () => {
      setPoolError(null);
      setWarnings([]);
      setIsLoadingPool(true);
      try {
        const res = await fetchDraftPool(selectedSubThemes, undefined, extraItems);
        if (cancelled) return;

        const visualItems = toVisualCharacters(res.items);
        if (visualItems.length < 3) {
          setPoolError(
            "No se encontraron suficientes personajes con imagen real en esta selección."
          );
          await onApplyPoolRef.current("Sin tema válido", []);
          return;
        }

        const label =
          selectedSubThemes.length === 1 && extraItems.length === 0
            ? getSubThemeLabel(selectedSubThemes[0])
            : `${selectedSubThemes.length + (extraItems.length > 0 ? 1 : 0)} temáticas combinadas`;

        setWarnings(res.warnings);
        await onApplyPoolRef.current(label, visualItems);
      } catch (err) {
        if (!cancelled) {
          setPoolError(
            err instanceof Error
              ? err.message
              : "Error cargando personajes con imagen."
          );
        }
      } finally {
        if (!cancelled) {
          setIsLoadingPool(false);
        }
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [selectedSubThemes, extraItems]);

  // Debounced live search for Anime, Videojuegos, and Cine/Series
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
      setIsSearchingOnline(true);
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
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [activeCategory, searchQuery]);

  const handleToggleSubTheme = (subId: string) => {
    setPoolError(null);
    const next = selectedSubThemes.includes(subId)
      ? selectedSubThemes.filter((id) => id !== subId)
      : [...selectedSubThemes, subId];
    setIsLoadingPool(next.length > 0 || extraItems.length >= 3);
    setSelectedSubThemes(next);
  };

  const handleCategoryChange = (catId: ThemeCategoryId) => {
    setActiveCategory(catId);
    setSearchQuery("");
    setOnlineAnimeResults([]);
    setOnlineSteamPack(null);
    setOnlineItems([]);
    setPoolError(null);
  };

  const handlePickRandomTheme = () => {
    setPoolError(null);
    const allVisualOptions: Array<{ catId: ThemeCategoryId; subId: string }> =
      [];
    for (const catId of VISUAL_CATEGORY_IDS) {
      const cat = getCategoryById(catId);
      for (const sub of cat.subThemes) {
        if (sub.hasRealImages !== false && !SVG_ONLY_SUBTHEMES.has(sub.id)) {
          allVisualOptions.push({ catId, subId: sub.id });
        }
      }
    }
    if (allVisualOptions.length === 0) return;

    const candidates =
      allVisualOptions.length > selectedSubThemes.length
        ? allVisualOptions.filter((o) => !selectedSubThemes.includes(o.subId))
        : allVisualOptions;

    const randBuf = new Uint32Array(1);
    crypto.getRandomValues(randBuf);
    const picked = candidates[randBuf[0] % candidates.length];
    if (!picked) return;

    handleCategoryChange(picked.catId);
    setExtraItems([]);
    setIsLoadingPool(true);
    setSelectedSubThemes([picked.subId]);
  };

  const categories = useMemo(
    () => THEME_CATEGORIES.filter((c) => VISUAL_CATEGORY_IDS.includes(c.id)),
    []
  );

  const subThemeCards = useMemo(() => {
    const base = getCategoryById(activeCategory).subThemes.filter(
      (s) => s.hasRealImages !== false && !SVG_ONLY_SUBTHEMES.has(s.id)
    );
    const q = searchQuery.trim().toLowerCase();
    const filteredBase = q
      ? base.filter(
          (s) =>
            s.label.toLowerCase().includes(q) ||
            (s.description ?? "").toLowerCase().includes(q)
        )
      : base;

    if (activeCategory === "anime" && onlineAnimeResults.length > 0) {
      return [...onlineAnimeResults, ...filteredBase];
    }
    if (activeCategory === "videojuegos" && onlineSteamPack) {
      return [onlineSteamPack, ...filteredBase];
    }
    return filteredBase;
  }, [activeCategory, onlineAnimeResults, onlineSteamPack, searchQuery]);

  const canSearchOnline =
    activeCategory === "anime" ||
    activeCategory === "videojuegos" ||
    activeCategory === "cine_series";

  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 pb-4">
        <div>
          <h2 className="text-sm font-semibold text-[#09090B]">
            Temática de Personajes (APIs Visuales)
          </h2>
          <p className="mt-0.5 text-xs text-[#71717A]">
            Reutiliza las APIs del Draft filtradas automáticamente a personajes
            con imagen real.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isLoadingPool}
            onClick={handlePickRandomTheme}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#09090B] transition-colors hover:border-[#2563EB] hover:bg-blue-50/50 hover:text-[#2563EB] disabled:opacity-50"
          >
            <Shuffle className="h-3.5 w-3.5" />
            <span>Aleatorio</span>
          </button>

          <div className="flex items-center gap-2 rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-1.5 text-xs">
            {isLoadingPool ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#2563EB]" />
            ) : (
              <Sparkles
                className={`h-3.5 w-3.5 ${
                  wordPoolCount > 0 ? "text-[#2563EB]" : "text-zinc-400"
                }`}
              />
            )}
            <span
              className={`font-medium ${
                wordPoolCount > 0 ? "text-[#09090B]" : "text-[#71717A]"
              }`}
            >
              {isLoadingPool
                ? "Cargando…"
                : wordPoolCount > 0
                  ? `${currentThemeLabel} (${wordPoolCount})`
                  : "Sin tema seleccionado"}
            </span>
          </div>
        </div>
      </div>

      {/* Category selector */}
      <CategoryPicker
        className="mt-4"
        options={categories.map((cat) => {
          const validSubs = cat.subThemes.filter(
            (s) => s.hasRealImages !== false && !SVG_ONLY_SUBTHEMES.has(s.id)
          );
          const selectedCount = validSubs.filter((s) =>
            selectedSubThemes.includes(s.id)
          ).length;
          return {
            id: cat.id,
            label: cat.label,
            count: validSubs.length,
            selectedCount,
          };
        })}
        activeId={activeCategory}
        onSelect={(id) => handleCategoryChange(id as ThemeCategoryId)}
      />

      {/* Search filter + live online search */}
      <div className="relative mt-3">
        <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={
            canSearchOnline
              ? "Filtrar o buscar en vivo (ej: Frieren, Elden Ring, Breaking Bad)…"
              : "Filtrar subtemáticas…"
          }
          className="w-full rounded-lg border border-zinc-200 bg-[#F8FAFC] py-2 pr-8 pl-8 text-xs text-[#09090B] placeholder:text-zinc-400 focus:border-[#2563EB] focus:bg-white focus:outline-none"
        />
        {isSearchingOnline ? (
          <Loader2 className="absolute top-1/2 right-3 h-3.5 w-3.5 -translate-y-1/2 animate-spin text-[#2563EB]" />
        ) : searchQuery ? (
          <button
            type="button"
            onClick={() => setSearchQuery("")}
            className="absolute top-1/2 right-2.5 -translate-y-1/2 text-zinc-400 hover:text-zinc-700"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : null}
      </div>

      {/* Selected chips */}
      {selectedSubThemes.length > 0 ? (
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {selectedSubThemes.map((id) => (
            <span
              key={id}
              className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50/70 px-2.5 py-0.5 text-[11px] font-medium text-[#2563EB]"
            >
              <span>{getSubThemeLabel(id)}</span>
              <button
                type="button"
                onClick={() => handleToggleSubTheme(id)}
                className="rounded-full p-0.5 hover:bg-blue-100"
                title="Quitar"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
          <button
            type="button"
            onClick={() => {
              setIsLoadingPool(extraItems.length >= 3);
              setSelectedSubThemes([]);
            }}
            className="px-1.5 text-[11px] font-medium text-[#71717A] hover:text-[#09090B]"
          >
            Limpiar
          </button>
        </div>
      ) : null}

      {/* Online individual results for Cine/Series or Videojuegos */}
      {onlineItems.length > 0 && searchQuery.trim().length >= 2 ? (
        <div className="mt-3 rounded-lg border border-zinc-200 bg-[#F8FAFC] p-2.5">
          <p className="mb-2 text-[11px] font-medium text-[#71717A]">
            Resultados en vivo (clic para añadir al pool):
          </p>
          <div className="flex flex-wrap gap-1.5">
            {onlineItems
              .filter((item) => item.imageUrl)
              .slice(0, 8)
              .map((item) => {
                const added = extraItems.some((e) => e.id === item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (!added) {
                        const nextExtra = [...extraItems, item];
                        setIsLoadingPool(
                          selectedSubThemes.length > 0 || nextExtra.length >= 3
                        );
                        setExtraItems(nextExtra);
                      }
                    }}
                    disabled={added}
                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium ${
                      added
                        ? "border-blue-200 bg-blue-50 text-[#2563EB]"
                        : "border-zinc-200 bg-white text-[#09090B] hover:border-zinc-300"
                    }`}
                  >
                    {added ? (
                      <Check className="h-3 w-3" />
                    ) : (
                      <Plus className="h-3 w-3" />
                    )}
                    <span>{item.name}</span>
                  </button>
                );
              })}
          </div>
        </div>
      ) : null}

      {/* Subthemes list */}
      <div className="minimal-scroll mt-3 grid max-h-56 grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
        {subThemeCards.map((sub) => {
          const selected = selectedSubThemes.includes(sub.id);
          return (
            <button
              key={sub.id}
              type="button"
              onClick={() => handleToggleSubTheme(sub.id)}
              className={`flex items-start justify-between gap-2 rounded-lg border p-2.5 text-left transition-colors ${
                selected
                  ? "border-[#2563EB] bg-blue-50/50"
                  : "border-zinc-200 bg-white hover:border-zinc-300 hover:bg-zinc-50"
              }`}
            >
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-[#09090B]">
                  {sub.label}
                </p>
                {sub.description ? (
                  <p className="mt-0.5 truncate text-[11px] text-[#71717A]">
                    {sub.description}
                  </p>
                ) : null}
              </div>
              <span
                className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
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

      {warnings.length > 0 ? (
        <p className="mt-3 text-[11px] text-amber-700">{warnings.join(" ")}</p>
      ) : null}

      {poolError ? (
        <p className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {poolError}
        </p>
      ) : null}
    </div>
  );
}
