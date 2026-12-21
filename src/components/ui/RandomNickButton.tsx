"use client";

import { Dices } from "lucide-react";
import { pickRandomNick } from "@/data/randomNicks";
import { playGlobalSound } from "@/lib/globalAudio";

interface RandomNickButtonProps {
  currentValue?: string;
  onPick: (nick: string) => void;
  className?: string;
  compact?: boolean;
}

export function RandomNickButton({
  currentValue,
  onPick,
  className = "",
  compact = false,
}: RandomNickButtonProps) {
  return (
    <button
      type="button"
      onClick={() => {
        playGlobalSound("tap");
        onPick(pickRandomNick(currentValue));
      }}
      title="Generar nick aleatorio"
      aria-label="Generar nick aleatorio"
      className={`inline-flex shrink-0 items-center justify-center gap-1 rounded-lg border border-zinc-200 bg-white text-xs font-medium text-[#71717A] transition-colors hover:border-[#2563EB] hover:bg-blue-50/50 hover:text-[#2563EB] ${
        compact ? "h-9 w-9 p-0" : "px-2.5 py-2"
      } ${className}`}
    >
      <Dices className="h-3.5 w-3.5" />
      {!compact && <span className="hidden sm:inline">Aleatorio</span>}
    </button>
  );
}
