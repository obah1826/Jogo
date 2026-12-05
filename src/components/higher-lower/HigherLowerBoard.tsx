"use client";

import { ArrowDown, ArrowUp, Check, Flame, Heart, X } from "lucide-react";
import {
  HigherLowerLastAnswer,
  HigherLowerPublicItem,
} from "@/lib/higherLowerTypes";

interface HigherLowerBoardProps {
  currentItem: HigherLowerPublicItem;
  nextItem: HigherLowerPublicItem;
  currentStreak: number;
  bestStreak: number;
  livesLeft: number;
  maxLives: number;
  progressLabel?: string;
  lastAnswer: HigherLowerLastAnswer | null;
  disabled?: boolean;
  onChoose: (choice: "higher" | "lower") => void;
}

export function HigherLowerBoard({
  currentItem,
  nextItem,
  currentStreak,
  bestStreak,
  livesLeft,
  maxLives,
  progressLabel,
  lastAnswer,
  disabled = false,
  onChoose,
}: HigherLowerBoardProps) {
  return (
    <div className="space-y-4">
      {/* Metrics Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white px-4 py-3 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5">
            <Flame className="h-4 w-4 text-[#2563EB]" />
            <span className="text-xs font-medium text-[#71717A]">Racha:</span>
            <span className="font-mono text-base font-bold text-[#09090B]">
              {currentStreak}
            </span>
          </div>

          <div className="text-xs text-[#71717A]">
            Mejor:{" "}
            <strong className="font-mono font-bold text-[#09090B]">
              {bestStreak}
            </strong>
          </div>

          {progressLabel ? (
            <span className="hidden rounded-full border border-zinc-200 bg-[#F8FAFC] px-2.5 py-0.5 text-[11px] font-medium text-[#71717A] sm:inline-block">
              {progressLabel}
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-1">
          {Array.from({ length: maxLives }).map((_, idx) => {
            const active = idx < livesLeft;
            return (
              <Heart
                key={idx}
                className={`h-4 w-4 ${
                  active
                    ? "fill-red-500 text-red-500"
                    : "text-zinc-300"
                }`}
              />
            );
          })}
        </div>
      </div>

      {/* Last Answer Feedback Banner */}
      {lastAnswer ? (
        <div
          className={`flex items-center justify-between rounded-xl border px-4 py-2.5 text-xs font-medium ${
            lastAnswer.correct
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-800"
          }`}
        >
          <div className="flex items-center gap-2">
            {lastAnswer.correct ? (
              <Check className="h-4 w-4 shrink-0" />
            ) : (
              <X className="h-4 w-4 shrink-0" />
            )}
            <span>
              {lastAnswer.correct ? "¡Correcto!" : "Fallaste:"}{" "}
              <strong>{lastAnswer.itemName}</strong> tenía{" "}
              <strong>{lastAnswer.displayValue}</strong>
            </span>
          </div>
        </div>
      ) : null}

      {/* Dual Comparison Cards */}
      <div className="relative grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Known Left Card */}
        <div className="flex flex-col justify-between rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
          <div>
            <span className="inline-flex rounded-full border border-zinc-200 bg-[#F8FAFC] px-2.5 py-0.5 text-[11px] font-medium text-[#71717A]">
              {currentItem.categoryLabel}
            </span>
            <h2 className="mt-4 text-2xl font-bold tracking-tight text-[#09090B]">
              {currentItem.name}
            </h2>
            <p className="mt-1 text-xs text-[#71717A]">
              {currentItem.subtitle}
            </p>
          </div>

          <div className="mt-8 rounded-xl border border-zinc-100 bg-[#F8FAFC] p-4">
            <p className="text-xs font-medium text-[#71717A]">Tiene</p>
            <p className="mt-1 font-mono text-3xl font-bold tracking-tight text-[#2563EB]">
              {currentItem.displayValue}
            </p>
            <p className="mt-0.5 text-xs text-[#71717A]">
              {currentItem.unitLabel}
            </p>
          </div>
        </div>

        {/* Center VS Pill */}
        <div className="pointer-events-none hidden md:flex md:items-center md:justify-center md:absolute md:inset-0">
          <span className="flex h-10 w-10 items-center justify-center rounded-full border border-zinc-200 bg-white text-xs font-bold text-[#09090B] shadow-sm">
            VS
          </span>
        </div>

        {/* Challenger Right Card */}
        <div className="flex flex-col justify-between rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
          <div>
            <span className="inline-flex rounded-full border border-blue-200 bg-blue-50/70 px-2.5 py-0.5 text-[11px] font-medium text-[#2563EB]">
              ¿Mayor o Menor?
            </span>
            <h2 className="mt-4 text-2xl font-bold tracking-tight text-[#09090B]">
              {nextItem.name}
            </h2>
            <p className="mt-1 text-xs text-[#71717A]">{nextItem.subtitle}</p>
          </div>

          <div className="mt-6 space-y-2.5">
            <p className="text-xs text-[#71717A]">
              Respecto a <strong className="text-[#09090B]">{currentItem.name}</strong>:
            </p>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                disabled={disabled}
                onClick={() => onChoose("higher")}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-4 py-3.5 text-sm font-bold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <ArrowUp className="h-4 w-4" />
                <span>Mayor</span>
              </button>
              <button
                type="button"
                disabled={disabled}
                onClick={() => onChoose("lower")}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-300 bg-white px-4 py-3.5 text-sm font-bold text-[#09090B] transition-colors hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <ArrowDown className="h-4 w-4" />
                <span>Menor</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
