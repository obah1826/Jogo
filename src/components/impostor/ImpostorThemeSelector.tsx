"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Loader2, Search, Shuffle, Sparkles, X } from "lucide-react";
import { CategoryPicker } from "@/components/themes/CategoryPicker";
import {
  fetchDraftPool,
  getCategoryById,
  getSubThemeLabel,
  THEME_CATEGORIES,
  ThemeCategoryId,
} from "@/services/themes";
import { parseCustomList } from "@/services/themes/adapters/custom";
import {
  CHARADAS_MIMICRY_PACKS,
  getCharadasPackById,
} from "@/lib/charadasDatasets";
import { ImpostorWordItem } from "@/lib/impostorTypes";

type SelectorTabId = ThemeCategoryId | "mimicry";

interface ImpostorThemeSelectorProps {
  currentThemeLabel: string;
  wordPoolCount: number;
  includeMimicryCategory?: boolean;
  mimicryDescription?: string;
  initialCategory?: ThemeCategoryId;
  initialSubThemes?: string[];
  onApplyPool: (themeLabel: string, items: ImpostorWordItem[]) => Promise<void>;
  onLoadingChange?: (isLoading: boolean) => void;
}

function getPackLabel(id: string): string {
  const mimicry = getCharadasPackById(id);
  if (mimicry) return mimicry.label;
  return getSubThemeLabel(id);
}

export function ImpostorThemeSelector({
  currentThemeLabel,
  wordPoolCount,
  includeMimicryCategory = false,
  mimicryDescription,
  initialCategory,
  initialSubThemes,
  onApplyPool,
  onLoadingChange,
}: ImpostorThemeSelectorProps) {
  const [activeCategory, setActiveCategory] = useState<SelectorTabId>(
    initialCategory ?? (includeMimicryCategory ? "mimicry" : "futbol")
  );
  const [selectedSubThemes, setSelectedSubThemes] = useState<string[]>(
    initialSubThemes ?? []
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [frikiMode, setFrikiMode] = useState(true);
  const [customText, setCustomText] = useState("");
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

  const activeCategoryRef = useRef(activeCategory);
  useEffect(() => {
    activeCategoryRef.current = activeCategory;
  }, [activeCategory]);

  useEffect(() => {
    onLoadingChangeRef.current?.(isLoadingPool);
  }, [isLoadingPool]);

  useEffect(() => {
    return () => {
      onLoadingChangeRef.current?.(false);
    };
  }, []);

  const isFirstRenderRef = useRef(true);
  const prevSelectionCountRef = useRef(selectedSubThemes.length);

  useEffect(() => {
    if (activeCategoryRef.current === "custom") return;

    const shouldSkipInitial =
      isFirstRenderRef.current && wordPoolCountRef.current > 0;
    isFirstRenderRef.current = false;
    if (shouldSkipInitial) {
      prevSelectionCountRef.current = selectedSubThemes.length;
      return;
    }

    if (selectedSubThemes.length === 0) {
      if (prevSelectionCountRef.current > 0 || wordPoolCountRef.current > 0) {
        prevSelectionCountRef.current = 0;
        onApplyPoolRef.current("Sin tema seleccionado", []);
      }
      return;
    }
    prevSelectionCountRef.current = selectedSubThemes.length;

    let cancelled = false;
    const timer = setTimeout(async () => {
      setPoolError(null);
      setWarnings([]);
      setIsLoadingPool(true);
      try {
        const mimicryIds = selectedSubThemes.filter((id) =>
          Boolean(getCharadasPackById(id))
        );
        const themeIds = selectedSubThemes.filter(
          (id) => !getCharadasPackById(id)
        );

        const combinedItems: ImpostorWordItem[] = [];
        const nextWarnings: string[] = [];

        for (const mId of mimicryIds) {
          const pack = getCharadasPackById(mId);
          if (pack) {
            combinedItems.push(...pack.items);
          }
        }

        if (themeIds.length > 0) {
          const res = await fetchDraftPool(themeIds, undefined, [], {
            includeDeepCuts: frikiMode,
          });
          if (cancelled) return;
          nextWarnings.push(...res.warnings);
          combinedItems.push(
            ...res.items.map((d) => ({
              id: d.id,
              name: d.name,
              imageUrl: d.imageUrl,
              franchise: d.franchise,
              subtitle: d.subtitle,
              roleTag: d.roleTag,
              tags: d.tags,
              aliases: d.aliases,
            }))
          );
        }

        if (cancelled) return;
        if (combinedItems.length === 0) {
          setPoolError(
            "No se encontraron palabras en las subtemáticas elegidas."
          );
          await onApplyPoolRef.current("Sin tema válido", []);
          return;
        }

        // Deduplicate by lowercase name
        const seen = new Set<string>();
        const deduped: ImpostorWordItem[] = [];
        for (const item of combinedItems) {
          const key = item.name.trim().toLowerCase();
          if (!seen.has(key)) {
            seen.add(key);
            deduped.push(item);
          }
        }

        const label =
          selectedSubThemes.length === 1
            ? getPackLabel(selectedSubThemes[0])
            : `${selectedSubThemes.length} temáticas combinadas`;

        setWarnings(nextWarnings);
        await onApplyPoolRef.current(label, deduped);
      } catch (err) {
        if (!cancelled) {
          setPoolError(
            err instanceof Error ? err.message : "Error cargando palabras."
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
  }, [selectedSubThemes, frikiMode]);

  const handleToggleSubTheme = (subId: string) => {
    setPoolError(null);
    const next = selectedSubThemes.includes(subId)
      ? selectedSubThemes.filter((id) => id !== subId)
      : [...selectedSubThemes, subId];
    setIsLoadingPool(next.length > 0);
    setSelectedSubThemes(next);
  };

  const handlePickRandomTheme = () => {
    setPoolError(null);
    const allOptions: Array<{ tabId: SelectorTabId; subId: string }> = [];
    if (includeMimicryCategory) {
      for (const pack of CHARADAS_MIMICRY_PACKS) {
        allOptions.push({ tabId: "mimicry", subId: pack.id });
      }
    }
    for (const cat of THEME_CATEGORIES) {
      if (cat.id === "custom") continue;
      for (const sub of cat.subThemes) {
        allOptions.push({ tabId: cat.id, subId: sub.id });
      }
    }
    if (allOptions.length === 0) return;

    const candidates =
      allOptions.length > selectedSubThemes.length
        ? allOptions.filter((o) => !selectedSubThemes.includes(o.subId))
        : allOptions;

    const randBuf = new Uint32Array(1);
    crypto.getRandomValues(randBuf);
    const picked = candidates[randBuf[0] % candidates.length];
    if (!picked) return;

    setActiveCategory(picked.tabId);
    setIsLoadingPool(true);
    setSelectedSubThemes([picked.subId]);
  };

  const handleApplyCustom = async () => {
    setPoolError(null);
    setWarnings([]);
    const parsed = parseCustomList(customText);
    if (parsed.length < 3) {
      setPoolError(
        "Escribe al menos 3 palabras o nombres separados por coma o salto de línea."
      );
      return;
    }
    setIsLoadingPool(true);
    try {
      const items: ImpostorWordItem[] = parsed.map((d) => ({
        id: d.id,
        name: d.name,
        imageUrl: d.imageUrl,
        franchise: "Lista Personalizada",
      }));
      await onApplyPool("Lista Personalizada", items);
    } catch (err) {
      setPoolError(
        err instanceof Error ? err.message : "No se pudo aplicar la lista."
      );
    } finally {
      setIsLoadingPool(false);
    }
  };

  const tabs: Array<{ id: SelectorTabId; label: string }> = [
    ...(includeMimicryCategory
      ? [{ id: "mimicry" as const, label: "Mímica y Clásicos" }]
      : []),
    ...THEME_CATEGORIES.map((c) => ({ id: c.id as SelectorTabId, label: c.label })),
  ];

  const subThemeCards = useMemo(() => {
    const raw =
      activeCategory === "mimicry"
        ? CHARADAS_MIMICRY_PACKS.map((p) => ({
            id: p.id,
            label: p.label,
            description: p.description,
            countHint: `${p.items.length}`,
          }))
        : activeCategory === "custom"
          ? []
          : getCategoryById(activeCategory).subThemes;

    const q = searchQuery.trim().toLowerCase();
    if (!q) return raw;
    return raw.filter(
      (s) =>
        s.label.toLowerCase().includes(q) ||
        (s.description ?? "").toLowerCase().includes(q)
    );
  }, [activeCategory, searchQuery]);

  const categoryDescription =
    activeCategory === "mimicry"
      ? (mimicryDescription ??
        "Acciones, películas, animales y profesiones ideales para actuar con mímica.")
      : activeCategory === "custom"
        ? ""
        : getCategoryById(activeCategory).description;

  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 pb-4">
        <div>
          <h2 className="text-sm font-semibold text-[#09090B]">
            Temática de Palabras
          </h2>
          <p className="mt-0.5 text-xs text-[#71717A]">
            Marca una o varias subtemáticas y se aplicarán automáticamente a la
            sala.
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
        options={tabs.map((tab) => {
          const packCount =
            tab.id === "mimicry"
              ? CHARADAS_MIMICRY_PACKS.length
              : tab.id === "custom"
                ? undefined
                : getCategoryById(tab.id).subThemes.length;
          const subIds =
            tab.id === "mimicry"
              ? CHARADAS_MIMICRY_PACKS.map((p) => p.id)
              : tab.id === "custom"
                ? []
                : getCategoryById(tab.id).subThemes.map((s) => s.id);
          const selectedCount = subIds.filter((id) =>
            selectedSubThemes.includes(id)
          ).length;
          return {
            id: tab.id,
            label: tab.label,
            count: packCount,
            selectedCount,
          };
        })}
        activeId={activeCategory}
        onSelect={(id) => {
          setActiveCategory(id as SelectorTabId);
          setSearchQuery("");
          setPoolError(null);
        }}
      />

      {/* Selected chips */}
      {activeCategory !== "custom" && selectedSubThemes.length > 0 ? (
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {selectedSubThemes.map((id) => (
            <span
              key={id}
              className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50/70 px-2.5 py-0.5 text-[11px] font-medium text-[#2563EB]"
            >
              <span>{getPackLabel(id)}</span>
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
              setIsLoadingPool(false);
              setSelectedSubThemes([]);
            }}
            className="px-1.5 text-[11px] font-medium text-[#71717A] hover:text-[#09090B]"
          >
            Limpiar
          </button>
        </div>
      ) : null}

      {/* Subthemes or Custom input */}
      {activeCategory === "custom" ? (
        <div className="mt-4">
          <label className="block text-xs font-medium text-[#09090B]">
            Palabras personalizadas (separadas por coma o línea)
          </label>
          <textarea
            value={customText}
            onChange={(e) => setCustomText(e.target.value)}
            rows={4}
            placeholder="Ej: Bandeja Paisa, Ajiaco, Sancocho, Empanada, Arepa de Huevo..."
            className="mt-1.5 w-full rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-2 text-xs text-[#09090B] placeholder:text-zinc-400 focus:border-[#2563EB] focus:bg-white focus:outline-none"
          />
          <div className="mt-3 flex justify-end">
            <button
              type="button"
              onClick={handleApplyCustom}
              disabled={isLoadingPool}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#18181B] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 disabled:opacity-50"
            >
              {isLoadingPool ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Aplicando…</span>
                </>
              ) : (
                <span>Aplicar lista personalizada</span>
              )}
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#71717A]">
              {categoryDescription}
            </span>
          </div>

          {/* Search + Modo Friki */}
          <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filtrar franquicias o temáticas…"
                className="w-full rounded-lg border border-zinc-200 bg-[#F8FAFC] py-1.5 pr-8 pl-8 text-xs text-[#09090B] placeholder:text-zinc-400 focus:border-[#2563EB] focus:bg-white focus:outline-none"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 text-zinc-400 hover:text-zinc-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </div>

            {activeCategory === "anime" || activeCategory === "videojuegos" ? (
              <label className="inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-lg border border-zinc-200 bg-[#F8FAFC] px-2.5 py-1.5 text-[11px] font-medium text-[#09090B] hover:border-zinc-300">
                <input
                  type="checkbox"
                  checked={frikiMode}
                  onChange={(e) => {
                    if (selectedSubThemes.length > 0) {
                      setIsLoadingPool(true);
                    }
                    setFrikiMode(e.target.checked);
                  }}
                  className="h-3.5 w-3.5 rounded border-zinc-300 text-[#2563EB] focus:ring-[#2563EB]"
                />
                <span>Modo Friki (50–70+ / rebuscados)</span>
              </label>
            ) : null}
          </div>

          <div className="minimal-scroll grid max-h-56 grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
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
                    <div className="flex items-center gap-1.5">
                      <p className="truncate text-xs font-semibold text-[#09090B]">
                        {sub.label}
                      </p>
                      {sub.countHint ? (
                        <span className="shrink-0 rounded bg-[#F4F4F5] px-1.5 py-0.5 text-[10px] font-medium text-[#71717A]">
                          {sub.countHint}
                        </span>
                      ) : null}
                    </div>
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

          {selectedSubThemes.length === 0 ? (
            <p className="mt-3 rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-2 text-xs text-[#71717A]">
              Marca una o más subtemáticas arriba para cambiar las palabras de
              la sala.
            </p>
          ) : null}
        </div>
      )}

      {poolError ? (
        <p className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {poolError}
        </p>
      ) : null}

      {warnings.length > 0 ? (
        <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          {warnings.join(" ")}
        </p>
      ) : null}
    </div>
  );
}
