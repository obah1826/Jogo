"use client";

import { Lock, Sparkles } from "lucide-react";
import { BlindRankingItem } from "@/lib/blindRankingTypes";

interface BlindRankingBoardProps {
  currentItem: BlindRankingItem | null;
  slots: Array<BlindRankingItem | null>;
  placedCount: number;
  criterion: string;
  disabled?: boolean;
  onPlaceInSlot: (slotIndex: number) => void;
}

export function BlindRankingBoard({
  currentItem,
  slots,
  placedCount,
  criterion,
  disabled = false,
  onPlaceInSlot,
}: BlindRankingBoardProps) {
  const total = slots.length;

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Left: Current Mystery Draw */}
      <div className="lg:col-span-5">
        <div className="sticky top-20 rounded-xl border border-zinc-200 bg-white p-6 text-center shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-[#F8FAFC] px-2.5 py-0.5 text-[11px] font-semibold text-[#09090B]">
              <Sparkles className="h-3 w-3 text-[#2563EB]" />
              Carta {Math.min(placedCount + 1, total)} / {total}
            </span>
            {criterion ? (
              <span className="truncate text-[11px] font-medium text-[#71717A]">
                {criterion}
              </span>
            ) : null}
          </div>

          {currentItem ? (
            <div className="mt-5">
              {currentItem.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={currentItem.imageUrl}
                  alt={currentItem.name}
                  className="mx-auto h-28 w-28 rounded-xl border border-zinc-200 bg-[#F8FAFC] object-cover shadow-sm"
                />
              ) : null}

              <h2 className="mt-4 text-2xl font-bold tracking-tight text-[#09090B]">
                {currentItem.name}
              </h2>
              <p className="mt-1 text-xs text-[#71717A]">
                {currentItem.franchise}
              </p>

              <p className="mt-5 rounded-lg border border-blue-200 bg-blue-50/50 px-3 py-2 text-xs font-medium text-[#2563EB]">
                Toca una posición disponible para fijarlo. ¡No podrás cambiarlo
                después!
              </p>
            </div>
          ) : (
            <p className="py-10 text-sm font-semibold text-[#71717A]">
              Ranking completado
            </p>
          )}
        </div>
      </div>

      {/* Right: 1..N Slots */}
      <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-5 lg:col-span-7">
        <div className="mb-3 flex items-center justify-between border-b border-zinc-100 pb-3">
          <h3 className="text-sm font-semibold text-[#09090B]">
            Tu Top {total} a Ciegas
          </h3>
          <span className="text-xs font-medium text-[#71717A]">
            {placedCount} / {total} asignados
          </span>
        </div>

        <div className="space-y-2">
          {slots.map((item, idx) => {
            const rankNum = idx + 1;
            const isOccupied = item !== null;

            if (isOccupied) {
              return (
                <div
                  key={idx}
                  className="flex items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-[#F8FAFC] px-3.5 py-2.5"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                        rankNum === 1
                          ? "bg-[#2563EB] text-white"
                          : rankNum <= 3
                            ? "bg-[#18181B] text-white"
                            : "border border-zinc-200 bg-white text-[#09090B]"
                      }`}
                    >
                      #{rankNum}
                    </span>

                    {item.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        className="h-9 w-9 shrink-0 rounded-lg border border-zinc-200 bg-white object-cover"
                      />
                    ) : null}

                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#09090B]">
                        {item.name}
                      </p>
                      <p className="truncate text-[11px] text-[#71717A]">
                        {item.franchise}
                      </p>
                    </div>
                  </div>

                  <Lock className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                </div>
              );
            }

            return (
              <button
                key={idx}
                type="button"
                disabled={disabled || !currentItem}
                onClick={() => onPlaceInSlot(idx)}
                className="group flex w-full items-center justify-between rounded-xl border border-dashed border-zinc-300 bg-white px-3.5 py-2.5 text-left transition-colors hover:border-[#2563EB] hover:bg-blue-50/40 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                      rankNum === 1
                        ? "border border-[#2563EB]/40 bg-blue-50 text-[#2563EB]"
                        : "border border-zinc-200 bg-[#F8FAFC] text-[#71717A]"
                    }`}
                  >
                    #{rankNum}
                  </span>
                  <span className="text-xs font-medium text-[#71717A] group-hover:text-[#2563EB]">
                    Posición #{rankNum} disponible
                  </span>
                </div>

                <span className="text-[11px] font-semibold text-zinc-400 group-hover:text-[#2563EB]">
                  Colocar aquí
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
