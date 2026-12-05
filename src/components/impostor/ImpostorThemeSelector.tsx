"use client";

import { useState } from "react";
import { Check, Loader2, RefreshCw, Sparkles } from "lucide-react";
import {
  fetchDraftPool,
  getCategoryById,
  getSubThemeLabel,
  THEME_CATEGORIES,
  ThemeCategoryId,
} from "@/services/themes";
import { parseCustomList } from "@/services/themes/adapters/custom";
import { ImpostorWordItem } from "@/lib/impostorTypes";

interface ImpostorThemeSelectorProps {
  currentThemeLabel: string;
  wordPoolCount: number;
  onApplyPool: (themeLabel: string, items: ImpostorWordItem[]) => Promise<void>;
}

export function ImpostorThemeSelector({
  currentThemeLabel,
  wordPoolCount,
  onApplyPool,
}: ImpostorThemeSelectorProps) {
  const [activeCategory, setActiveCategory] =
    useState<ThemeCategoryId>("futbol");
  const [selectedSubThemes, setSelectedSubThemes] = useState<string[]>([
    "futbol_todos",
  ]);
  const [customText, setCustomText] = useState("");
  const [isLoadingPool, setIsLoadingPool] = useState(false);
  const [poolError, setPoolError] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);

  const currentCat = getCategoryById(activeCategory);

  const handleToggleSubTheme = (subId: string) => {
    setSelectedSubThemes((prev) =>
      prev.includes(subId)
        ? prev.filter((id) => id !== subId)
        : [...prev, subId]
    );
  };

  const handleLoadTheme = async () => {
    setPoolError(null);
    setWarnings([]);

    if (activeCategory === "custom") {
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
      return;
    }

    if (selectedSubThemes.length === 0) {
      setPoolError("Selecciona al menos una subtemática.");
      return;
    }

    setIsLoadingPool(true);
    try {
      const res = await fetchDraftPool(selectedSubThemes);
      if (res.items.length === 0) {
        setPoolError(
          "No se encontraron palabras en las subtemáticas elegidas."
        );
        return;
      }
      const items: ImpostorWordItem[] = res.items.map((d) => ({
        id: d.id,
        name: d.name,
        imageUrl: d.imageUrl,
        franchise: d.franchise,
      }));
      const label =
        selectedSubThemes.length === 1
          ? getSubThemeLabel(selectedSubThemes[0])
          : `${selectedSubThemes.length} temáticas combinadas`;
      setWarnings(res.warnings);
      await onApplyPool(label, items);
    } catch (err) {
      setPoolError(
        err instanceof Error ? err.message : "Error cargando palabras."
      );
    } finally {
      setIsLoadingPool(false);
    }
  };

  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 pb-4">
        <div>
          <h2 className="text-sm font-semibold text-[#09090B]">
            Temática de Palabras
          </h2>
          <p className="mt-0.5 text-xs text-[#71717A]">
            Elige una categoría o pega tu propia lista para la partida.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-1.5 text-xs">
          <Sparkles className="h-3.5 w-3.5 text-[#2563EB]" />
          <span className="font-medium text-[#09090B]">
            {wordPoolCount > 0
              ? `${currentThemeLabel} (${wordPoolCount})`
              : "Sin cargar"}
          </span>
        </div>
      </div>

      {/* Category tabs */}
      <div className="mt-4 flex flex-wrap gap-1.5">
        {THEME_CATEGORIES.map((cat) => {
          const active = cat.id === activeCategory;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                setActiveCategory(cat.id);
                setPoolError(null);
              }}
              className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                active
                  ? "border-[#18181B] bg-[#18181B] text-white"
                  : "border-zinc-200 bg-white text-[#71717A] hover:border-zinc-300 hover:text-[#09090B]"
              }`}
            >
              {cat.label}
            </button>
          );
        })}
      </div>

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
        </div>
      ) : (
        <div className="mt-4">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-medium text-[#71717A]">
              {currentCat.description}
            </span>
            {selectedSubThemes.length > 0 ? (
              <button
                type="button"
                onClick={() => setSelectedSubThemes([])}
                className="text-xs font-medium text-[#71717A] hover:text-[#09090B]"
              >
                Limpiar selección ({selectedSubThemes.length})
              </button>
            ) : null}
          </div>

          <div className="minimal-scroll grid max-h-52 grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
            {currentCat.subThemes.map((sub) => {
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

      <div className="mt-4 flex items-center justify-between border-t border-zinc-100 pt-3">
        <span className="text-xs text-[#71717A]">
          {activeCategory === "custom"
            ? "Modo lista propia"
            : `${selectedSubThemes.length} subtemática(s) seleccionada(s)`}
        </span>

        <button
          type="button"
          onClick={handleLoadTheme}
          disabled={isLoadingPool}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#18181B] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isLoadingPool ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>Cargando palabras…</span>
            </>
          ) : (
            <>
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Cargar en la Sala</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
