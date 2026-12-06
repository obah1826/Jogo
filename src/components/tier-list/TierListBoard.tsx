"use client";

import { TIER_RANKS, TierListItem, TierRank } from "@/lib/tierListTypes";

const TIER_STYLES: Record<
  TierRank,
  { badge: string; rowBorder: string; label: string }
> = {
  S: {
    badge: "border-amber-300 bg-amber-100 text-amber-950",
    rowBorder: "border-zinc-200",
    label: "S · Élite",
  },
  A: {
    badge: "border-blue-200 bg-blue-50 text-[#2563EB]",
    rowBorder: "border-zinc-200",
    label: "A · Muy bueno",
  },
  B: {
    badge: "border-emerald-200 bg-emerald-50 text-emerald-800",
    rowBorder: "border-zinc-200",
    label: "B · Sólido",
  },
  C: {
    badge: "border-zinc-200 bg-zinc-100 text-zinc-800",
    rowBorder: "border-zinc-200",
    label: "C · Regular",
  },
  D: {
    badge: "border-rose-200 bg-rose-50 text-rose-800",
    rowBorder: "border-zinc-200",
    label: "D · Flojo",
  },
};

interface TierListBoardProps {
  tiers: Record<TierRank, TierListItem[]>;
  interactive?: boolean;
  selectedItemId?: string | null;
  onSelectTierForSelected?: (tier: TierRank) => void;
  onRemoveItem?: (itemId: string) => void;
  compact?: boolean;
}

export function TierListBoard({
  tiers,
  interactive = false,
  selectedItemId = null,
  onSelectTierForSelected,
  onRemoveItem,
  compact = false,
}: TierListBoardProps) {
  return (
    <div className="space-y-2">
      {TIER_RANKS.map((rank) => {
        const items = tiers[rank] ?? [];
        const style = TIER_STYLES[rank];
        const canDropHere = interactive && Boolean(selectedItemId);

        return (
          <div
            key={rank}
            onClick={() => {
              if (canDropHere && onSelectTierForSelected) {
                onSelectTierForSelected(rank);
              }
            }}
            className={`flex min-h-[56px] items-stretch overflow-hidden rounded-xl border bg-white transition-colors ${
              canDropHere
                ? "cursor-pointer border-[#2563EB]/60 hover:bg-blue-50/30"
                : style.rowBorder
            }`}
          >
            <div
              className={`flex w-14 shrink-0 flex-col items-center justify-center border-r px-2 font-bold sm:w-16 ${style.badge}`}
            >
              <span className={compact ? "text-base" : "text-lg"}>{rank}</span>
            </div>

            <div className="flex flex-1 flex-wrap items-center gap-2 p-2.5">
              {items.length === 0 ? (
                <span className="text-xs text-zinc-400">
                  {canDropHere ? "Toca aquí para ubicar en " + rank : "Vacío"}
                </span>
              ) : (
                items.map((item) => (
                  <div
                    key={item.id}
                    onClick={(e) => {
                      if (interactive && onRemoveItem) {
                        e.stopPropagation();
                        onRemoveItem(item.id);
                      }
                    }}
                    title={interactive ? "Toca para quitar de este tier" : item.name}
                    className={`inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-medium text-[#09090B] ${
                      interactive
                        ? "cursor-pointer hover:border-red-200 hover:bg-red-50/50"
                        : ""
                    }`}
                  >
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        className="h-6 w-6 rounded object-cover"
                      />
                    ) : null}
                    <span className="max-w-[140px] truncate">{item.name}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
