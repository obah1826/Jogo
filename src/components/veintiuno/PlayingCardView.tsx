"use client";

import { motion } from "framer-motion";
import {
  AceOptionInfo,
  BlackjackCard,
  getSuitSymbol,
  HandStatus,
  isRedSuit,
  RoundOutcomeKind,
} from "@/lib/blackjackEngine";

export function formatCredits(amount: number): string {
  return Math.floor(amount).toLocaleString("es-CO");
}

export function PlayingCardView({
  card,
  hidden = false,
  size = "md",
  index = 0,
  aceChoiceValue,
  canToggleAce = false,
  onToggleAce,
}: {
  card?: BlackjackCard;
  hidden?: boolean;
  size?: "sm" | "md" | "lg";
  index?: number;
  aceChoiceValue?: 1 | 11;
  canToggleAce?: boolean;
  onToggleAce?: () => void;
}) {
  const dims =
    size === "lg"
      ? "h-[124px] w-[88px] sm:h-[136px] sm:w-[96px]"
      : size === "sm"
        ? "h-[76px] w-[54px]"
        : "h-[104px] w-[74px]";

  if (hidden || !card) {
    return (
      <motion.div
        initial={{ opacity: 0, y: -8, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.18, delay: index * 0.04 }}
        aria-label="Carta oculta"
        className={`relative shrink-0 select-none overflow-hidden rounded-xl border border-[#D4D4D8] bg-white p-1.5 shadow-xs ${dims}`}
      >
        <div className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-lg border border-[#E4E4E7] bg-[#F4F4F5]">
          <svg
            className="h-full w-full text-[#E4E4E7]"
            viewBox="0 0 60 88"
            fill="none"
            aria-hidden="true"
          >
            <defs>
              <pattern
                id="jogo-card-lattice"
                width="10"
                height="10"
                patternUnits="userSpaceOnUse"
              >
                <path
                  d="M 0 10 L 10 0 M -2 2 L 2 -2 M 8 12 L 12 8"
                  stroke="currentColor"
                  strokeWidth="1"
                />
                <path
                  d="M 0 0 L 10 10 M -2 8 L 2 12 M 8 -2 L 12 2"
                  stroke="currentColor"
                  strokeWidth="1"
                />
              </pattern>
            </defs>
            <rect width="60" height="88" fill="url(#jogo-card-lattice)" />
            <rect
              x="16"
              y="28"
              width="28"
              height="32"
              rx="6"
              fill="#FFFFFF"
              stroke="#D4D4D8"
              strokeWidth="1.2"
            />
            <circle cx="30" cy="44" r="5" stroke="#A1A1AA" strokeWidth="1.2" />
          </svg>
        </div>
      </motion.div>
    );
  }

  const symbol = getSuitSymbol(card.suit);
  const red = isRedSuit(card.suit);
  const inkClass = red ? "text-[#DC2626]" : "text-[#09090B]";

  const cornerOffsetTop =
    size === "sm" ? "left-1.5 top-1" : "left-2 top-1.5";
  const cornerOffsetBottom =
    size === "sm" ? "bottom-1 right-1.5" : "bottom-1.5 right-2";
  const rankTextClass =
    size === "sm"
      ? "text-[11px] leading-none"
      : size === "lg"
        ? "text-sm leading-none"
        : "text-xs leading-none";
  const suitCornerClass =
    size === "sm"
      ? "text-[10px] leading-none"
      : size === "lg"
        ? "text-xs leading-none"
        : "text-[11px] leading-none";
  const centerPip =
    size === "sm"
      ? "text-lg leading-none"
      : size === "lg"
        ? "text-3xl leading-none"
        : "text-2xl leading-none";

  const isInteractiveAce =
    card.rank === "A" && Boolean(canToggleAce && onToggleAce);

  return (
    <motion.div
      initial={{ opacity: 0, y: -10, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.2, delay: index * 0.04 }}
      onClick={isInteractiveAce ? onToggleAce : undefined}
      role={isInteractiveAce ? "button" : undefined}
      tabIndex={isInteractiveAce ? 0 : undefined}
      onKeyDown={
        isInteractiveAce
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onToggleAce?.();
              }
            }
          : undefined
      }
      title={
        isInteractiveAce
          ? `Toca para cambiar este As entre 1 y 11 (actual: ${aceChoiceValue ?? 11})`
          : undefined
      }
      aria-label={`${card.rank} de ${symbol}`}
      className={`relative shrink-0 select-none overflow-hidden rounded-xl border bg-white shadow-xs transition-colors ${dims} ${inkClass} ${
        isInteractiveAce
          ? "cursor-pointer border-[#2563EB] ring-1 ring-[#2563EB]/20 hover:bg-blue-50/30"
          : "border-[#D4D4D8]"
      }`}
    >
      {/* Top-Left Corner */}
      <div
        className={`absolute ${cornerOffsetTop} flex flex-col items-center gap-0.5 font-bold`}
      >
        <span className={rankTextClass}>{card.rank}</span>
        <span className={suitCornerClass}>{symbol}</span>
      </div>

      {/* Interactive Ace Value Chip Inside Top-Right Corner */}
      {card.rank === "A" && aceChoiceValue && isInteractiveAce ? (
        <span className="absolute right-1.5 top-1.5 rounded border border-blue-200 bg-blue-50 px-1 py-0.5 font-mono text-[10px] font-bold leading-none text-[#2563EB]">
          ={aceChoiceValue}
        </span>
      ) : null}

      {/* Center Suit Pip */}
      <div
        className={`pointer-events-none absolute inset-0 flex items-center justify-center font-bold ${centerPip}`}
      >
        {symbol}
      </div>

      {/* Bottom-Right Corner (Symmetric 180deg) */}
      <div
        className={`absolute ${cornerOffsetBottom} flex rotate-180 flex-col items-center gap-0.5 font-bold`}
      >
        <span className={rankTextClass}>{card.rank}</span>
        <span className={suitCornerClass}>{symbol}</span>
      </div>
    </motion.div>
  );
}

export function AceValueSelectorBar({
  aceOptions,
  disabled = false,
  onSelectValue,
}: {
  aceOptions: AceOptionInfo[];
  disabled?: boolean;
  onSelectValue: (cardId: string, value: 1 | 11) => void;
}) {
  if (aceOptions.length === 0) return null;

  return (
    <div className="rounded-xl border border-blue-200 bg-[#F8FAFC] p-3">
      <div className="flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <p className="text-xs font-semibold text-[#09090B]">
            Elige cuánto vale tu As (
            {aceOptions.length === 1 ? "A" : `${aceOptions.length} Ases`})
          </p>
          <span className="text-[11px] text-[#71717A]">
            Puedes cambiarlo antes de plantarte
          </span>
        </div>

        <div className="space-y-2">
          {aceOptions.map((opt, idx) => {
            const symbol = getSuitSymbol(opt.suit);
            const red = isRedSuit(opt.suit);
            return (
              <div
                key={opt.cardId}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-200 bg-white px-3 py-2"
              >
                <div className="flex items-center gap-2">
                  <span
                    className={`inline-flex h-6 min-w-6 items-center justify-center rounded-md border border-zinc-200 bg-[#F8FAFC] px-1.5 text-xs font-bold ${
                      red ? "text-[#DC2626]" : "text-[#09090B]"
                    }`}
                  >
                    A{symbol}
                  </span>
                  <span className="text-xs font-medium text-[#09090B]">
                    {aceOptions.length > 1 ? `As #${idx + 1}` : "Valor del As"}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => onSelectValue(opt.cardId, 1)}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 ${
                      opt.chosenValue === 1
                        ? "border-[#18181B] bg-[#18181B] text-white"
                        : "border-zinc-200 bg-[#F8FAFC] text-[#09090B] hover:bg-zinc-100"
                    }`}
                  >
                    Valer 1{" "}
                    <span
                      className={
                        opt.chosenValue === 1
                          ? "text-zinc-300"
                          : "text-[#71717A]"
                      }
                    >
                      ({opt.totalIf1} pts)
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={disabled || !opt.canChoose11}
                    title={
                      !opt.canChoose11
                        ? `Con 11 llegarías a ${opt.totalIf11} (te pasarías de 21)`
                        : undefined
                    }
                    onClick={() => onSelectValue(opt.cardId, 11)}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                      opt.chosenValue === 11
                        ? "border-[#2563EB] bg-[#2563EB] text-white"
                        : "border-zinc-200 bg-[#F8FAFC] text-[#09090B] hover:bg-zinc-100"
                    }`}
                  >
                    Valer 11{" "}
                    <span
                      className={
                        opt.chosenValue === 11
                          ? "text-blue-100"
                          : "text-[#71717A]"
                      }
                    >
                      ({opt.canChoose11 ? `${opt.totalIf11} pts` : "se pasa"})
                    </span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function HandStatusBadge({
  status,
  isTurn = false,
  cardsHidden = false,
}: {
  status: HandStatus;
  isTurn?: boolean;
  cardsHidden?: boolean;
}) {
  if (cardsHidden) {
    if (isTurn) {
      return (
        <span className="rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-[#2563EB]">
          EN TURNO
        </span>
      );
    }
    if (status !== "playing") {
      return (
        <span className="rounded-md border border-zinc-200 bg-[#F4F4F5] px-2 py-0.5 text-[11px] font-semibold text-[#09090B]">
          MANO LISTA
        </span>
      );
    }
    return (
      <span className="rounded-md bg-[#F8FAFC] px-2 py-0.5 text-[11px] font-medium text-[#71717A]">
        Esperando
      </span>
    );
  }

  if (status === "blackjack") {
    return (
      <span className="rounded-md bg-[#18181B] px-2 py-0.5 text-[11px] font-bold tracking-wide text-white">
        BLACKJACK
      </span>
    );
  }
  if (status === "bust") {
    return (
      <span className="rounded-md border border-red-200 bg-red-50 px-2 py-0.5 text-[11px] font-bold text-[#DC2626]">
        SE PASÓ
      </span>
    );
  }
  if (status === "stood") {
    return (
      <span className="rounded-md border border-zinc-200 bg-[#F4F4F5] px-2 py-0.5 text-[11px] font-semibold text-[#09090B]">
        PLANTADO
      </span>
    );
  }
  if (isTurn) {
    return (
      <span className="rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-[#2563EB]">
        EN TURNO
      </span>
    );
  }
  return (
    <span className="rounded-md bg-[#F8FAFC] px-2 py-0.5 text-[11px] font-medium text-[#71717A]">
      Esperando
    </span>
  );
}

export function OutcomeBadge({
  outcome,
  netDelta,
}: {
  outcome: RoundOutcomeKind;
  netDelta: number;
}) {
  const deltaStr =
    netDelta > 0
      ? `+${formatCredits(netDelta)}`
      : netDelta < 0
        ? `-${formatCredits(Math.abs(netDelta))}`
        : "0";

  if (outcome === "blackjack") {
    return (
      <span className="rounded-md bg-[#18181B] px-2.5 py-0.5 text-[11px] font-bold text-white">
        BLACKJACK ({deltaStr})
      </span>
    );
  }
  if (outcome === "win") {
    return (
      <span className="rounded-md border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold text-[#2563EB]">
        GANÓ ({deltaStr})
      </span>
    );
  }
  if (outcome === "push") {
    return (
      <span className="rounded-md border border-zinc-200 bg-[#F4F4F5] px-2.5 py-0.5 text-[11px] font-semibold text-[#71717A]">
        EMPATE (0)
      </span>
    );
  }
  return (
    <span className="rounded-md border border-red-200 bg-red-50 px-2.5 py-0.5 text-[11px] font-bold text-[#DC2626]">
      PERDIÓ ({deltaStr})
    </span>
  );
}
