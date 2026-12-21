"use client";

import {
  Clapperboard,
  Flame,
  Gamepad2,
  PenLine,
  Shield,
  Smile,
  Sparkles,
  Trophy,
  Tv,
  Zap,
  type LucideIcon,
} from "lucide-react";

export interface CategoryPickerOption {
  id: string;
  label: string;
  /** Optional subtle right-hand metadata (e.g. number of packs) */
  count?: number;
  /** Number of currently selected items inside this category */
  selectedCount?: number;
}

interface CategoryPickerProps {
  options: CategoryPickerOption[];
  activeId: string;
  onSelect: (id: string) => void;
  /** Optional grid column preset: "auto" picks 3-col for 6/9 items, 5-col for 5/10 items */
  columns?: "auto" | 2 | 3 | 4 | 5;
  className?: string;
}

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  futbol: Trophy,
  colombia: Tv,
  videojuegos: Gamepad2,
  anime: Sparkles,
  pokemon: Zap,
  superheroes: Shield,
  cine_series: Clapperboard,
  poderes: Flame,
  custom: PenLine,
  mimicry: Smile,
};

function resolveGridClass(
  count: number,
  columns: CategoryPickerProps["columns"]
): string {
  if (columns === 2) return "grid-cols-2";
  if (columns === 3) return "grid-cols-2 sm:grid-cols-3";
  if (columns === 4) return "grid-cols-2 sm:grid-cols-4";
  if (columns === 5) return "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5";

  // Auto symmetry: 5 -> 5 cols; 9 -> exact 3x3; 10 -> exact 2x5 on lg / 2-col mobile
  if (count === 5) return "grid-cols-2 sm:grid-cols-5";
  if (count === 10) return "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5";
  if (count <= 4) return "grid-cols-2 sm:grid-cols-4";
  return "grid-cols-2 sm:grid-cols-3";
}

export function CategoryPicker({
  options,
  activeId,
  onSelect,
  columns = "auto",
  className = "",
}: CategoryPickerProps) {
  const gridClass = resolveGridClass(options.length, columns);

  return (
    <div
      role="tablist"
      aria-label="Categorías"
      className={`grid gap-1.5 rounded-xl border border-zinc-200/90 bg-[#F8FAFC] p-1.5 ${gridClass} ${className}`}
    >
      {options.map((opt) => {
        const isActive = opt.id === activeId;
        const Icon = CATEGORY_ICONS[opt.id] ?? Sparkles;
        const hasSelection = (opt.selectedCount ?? 0) > 0;

        return (
          <button
            key={opt.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onSelect(opt.id)}
            className={`group flex h-11 items-center justify-between gap-2 rounded-lg border px-2.5 text-left transition-all ${
              isActive
                ? "border-zinc-200/90 bg-white text-[#09090B] shadow-xs"
                : "border-transparent bg-transparent text-[#71717A] hover:bg-white/80 hover:text-[#09090B]"
            }`}
          >
            <span className="flex min-w-0 items-center gap-2">
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md transition-colors ${
                  isActive
                    ? "bg-[#18181B] text-white"
                    : "bg-white text-[#71717A] ring-1 ring-zinc-200/80 group-hover:text-[#09090B]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
              </span>
              <span className="truncate text-xs font-medium">{opt.label}</span>
            </span>

            {hasSelection ? (
              <span className="shrink-0 rounded-full bg-[#2563EB] px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-white">
                {opt.selectedCount}
              </span>
            ) : opt.count !== undefined && opt.count > 0 ? (
              <span className="shrink-0 text-[10px] font-medium tabular-nums text-zinc-400">
                {opt.count}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
