"use client";

import { useState } from "react";
import { Sparkles, Type } from "lucide-react";
import { DraftItem } from "@/services/themes";

const CUTOUT_FRANCHISES = new Set([
  "Pokémon",
  "Dragon Ball",
  "Valorant",
]);

interface ItemThumbnailProps {
  item: DraftItem;
  className?: string;
}

export function ItemThumbnail({ item, className = "" }: ItemThumbnailProps) {
  const [loaded, setLoaded] = useState(false);
  const [errored, setErrored] = useState(false);

  const showFallback = !item.imageUrl || errored;
  const isCutout = CUTOUT_FRANCHISES.has(item.franchise);

  if (showFallback) {
    const isPower = item.franchise === "Poderes";
    const initials = item.name
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() || "")
      .join("");

    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#F4F4F5] text-zinc-500 ${className}`}
      >
        {isPower ? (
          <Sparkles className="h-6 w-6 text-[#2563EB]" />
        ) : item.franchise === "Personalizado" ? (
          <Type className="h-6 w-6 text-zinc-500" />
        ) : (
          <span className="text-lg font-bold tracking-tight text-zinc-600">
            {initials || "?"}
          </span>
        )}
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-[#F8FAFC] ${className}`}>
      {!loaded ? (
        <div className="absolute inset-0 animate-pulse bg-[#E4E4E7]" />
      ) : null}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={item.imageUrl!}
        alt={item.name}
        referrerPolicy="no-referrer"
        decoding="async"
        loading="eager"
        onLoad={() => setLoaded(true)}
        onError={() => {
          setErrored(true);
          setLoaded(true);
        }}
        className={`h-full w-full transition-opacity duration-150 ${
          loaded ? "opacity-100" : "opacity-0"
        } ${
          isCutout
            ? "object-contain p-2.5"
            : "object-cover object-top"
        }`}
      />
    </div>
  );
}

interface DraftCardProps {
  item: DraftItem;
  onSelect?: () => void;
  disabled?: boolean;
  highlight?: boolean;
  actionLabel?: string;
  hideImage?: boolean;
}

export function DraftCard({
  item,
  onSelect,
  disabled = false,
  highlight = false,
  actionLabel = "Elegir",
  hideImage = false,
}: DraftCardProps) {
  return (
    <button
      type="button"
      onClick={onSelect}
      disabled={disabled || !onSelect}
      className={`group flex h-full w-full flex-col overflow-hidden rounded-xl border bg-white text-left shadow-sm transition-all duration-150 ${
        highlight
          ? "border-[#2563EB] ring-1 ring-[#2563EB]"
          : "border-zinc-200 hover:-translate-y-0.5 hover:border-zinc-400 hover:shadow"
      } ${disabled ? "cursor-default opacity-80 hover:translate-y-0" : "cursor-pointer"}`}
    >
      {!hideImage ? (
        <div className="relative aspect-[4/3.8] w-full border-b border-zinc-100 bg-[#F8FAFC] sm:aspect-[4/4.3]">
          <ItemThumbnail item={item} className="h-full w-full" />
        </div>
      ) : null}

      <div
        className={`flex flex-1 flex-col justify-between ${
          hideImage ? "p-3.5 sm:p-5" : "p-2.5 sm:p-4"
        }`}
      >
        <div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center rounded-md bg-[#F4F4F5] px-1.5 py-0.5 text-[10px] font-medium text-[#71717A] sm:px-2 sm:text-[11px]">
              {item.franchise}
            </span>
          </div>

          <h3
            className={`mt-1.5 line-clamp-2 font-semibold leading-snug tracking-tight text-[#09090B] sm:mt-2.5 ${
              hideImage ? "text-base sm:text-lg" : "text-sm sm:text-base"
            }`}
          >
            {item.name}
          </h3>

          {item.subtitle ? (
            <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-[#71717A] sm:mt-1 sm:text-xs">
              {item.subtitle}
            </p>
          ) : null}
        </div>

        {onSelect ? (
          <div className="mt-3 flex items-center justify-between border-t border-zinc-100 pt-2.5 sm:mt-4 sm:pt-3">
            <span className="hidden text-xs font-medium text-[#71717A] transition-colors group-hover:text-[#09090B] sm:inline">
              Añadir a tu liga
            </span>
            <span className="w-full rounded-lg bg-[#18181B] px-2.5 py-1.5 text-center text-xs font-medium text-white transition-colors group-hover:bg-[#2563EB] sm:w-auto sm:py-1">
              {actionLabel}
            </span>
          </div>
        ) : null}
      </div>
    </button>
  );
}
