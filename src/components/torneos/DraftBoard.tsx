"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Image as ImageIcon, ImageOff, RefreshCw, UserCheck } from "lucide-react";
import { DraftCard, ItemThumbnail } from "@/components/torneos/DraftCard";
import { getCriterionForSlot } from "@/lib/torneosEngine";
import { useTorneosStore } from "@/store/torneosStore";

export function DraftBoard() {
  const {
    players,
    tableCards,
    deck,
    usedIds,
    turnOrder,
    currentTurnIndex,
    warnings,
    showImages,
    criteriaMode,
    singleCriterion,
    slotCriteria,
    setShowImages,
    pickCard,
    rerollTable,
  } = useTorneosStore();

  const activePlayerIdx = turnOrder[currentTurnIndex] ?? 0;
  const activePlayer = players[activePlayerIdx];
  const nextPlayerIdx = turnOrder[currentTurnIndex + 1];
  const nextPlayer =
    nextPlayerIdx !== undefined ? players[nextPlayerIdx] : null;

  const remainingAvailable = deck.length - usedIds.length;
  const canReroll =
    Boolean(activePlayer && activePlayer.rerollsLeft > 0) &&
    remainingAvailable > tableCards.length;

  if (!activePlayer) return null;

  const tableKey = `${currentTurnIndex}-${tableCards.map((c) => c.id).join("_")}`;
  const totalPicks = turnOrder.length;
  const progressPercent = Math.round((currentTurnIndex / totalPicks) * 100);
  const currentRoundSlot = Math.floor(currentTurnIndex / players.length);
  const currentCriterion = getCriterionForSlot(
    criteriaMode,
    singleCriterion,
    slotCriteria,
    currentRoundSlot
  );

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      {warnings.length > 0 ? (
        <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50/70 px-3.5 py-2 text-xs text-amber-900">
          {warnings.join(" ")}
        </div>
      ) : null}

      {/* Top Turn Indicator Bar */}
      <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm sm:px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="flex h-2.5 w-2.5 rounded-full bg-[#2563EB]" />
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#71717A]">
                <span>
                  Pick {currentTurnIndex + 1} de {totalPicks}
                  {players.length === 1
                    ? " · Modo Solo"
                    : nextPlayer
                      ? ` · Siguiente: ${nextPlayer.name}`
                      : " · Último pick"}
                </span>
                <span className="inline-flex items-center rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-[#2563EB]">
                  Criterio: {currentCriterion}
                </span>
              </div>
              <h1 className="text-lg font-bold tracking-tight text-[#09090B] sm:text-xl">
                {players.length === 1
                  ? `${activePlayer.name} — Elige 1 para tu alineación ideal`
                  : `Turno de ${activePlayer.name} — Elige 1 para tu Liga`}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowImages(!showImages)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-[#71717A] transition-colors hover:border-zinc-300 hover:bg-zinc-50 hover:text-[#09090B]"
              title={showImages ? "Cambiar a modo texto rápido" : "Mostrar imágenes"}
            >
              {showImages ? (
                <>
                  <ImageOff className="h-3.5 w-3.5" />
                  <span>Ocultar imágenes</span>
                </>
              ) : (
                <>
                  <ImageIcon className="h-3.5 w-3.5" />
                  <span>Mostrar imágenes</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={rerollTable}
              disabled={!canReroll}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium text-[#09090B] transition-colors hover:border-zinc-300 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>
                Reroll mesa ({activePlayer.rerollsLeft}{" "}
                {activePlayer.rerollsLeft === 1 ? "uso" : "usos"})
              </span>
            </button>
          </div>
        </div>

        {/* Thin progress line */}
        <div className="mt-4 h-1 w-full overflow-hidden rounded-full bg-zinc-100">
          <div
            className="h-full rounded-full bg-[#2563EB] transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {/* Center Stage: Configurable Draft Pool */}
      <div className="mt-6">
        <AnimatePresence mode="wait">
          <motion.div
            key={tableKey}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16, ease: "easeOut" }}
            className={`grid gap-2.5 sm:gap-4 ${
              tableCards.length === 1
                ? "mx-auto max-w-sm grid-cols-1"
                : tableCards.length === 2
                ? "mx-auto max-w-3xl grid-cols-2"
                : tableCards.length === 3
                ? "grid-cols-1 sm:grid-cols-3"
                : "grid-cols-2 lg:grid-cols-4"
            }`}
          >
            {tableCards.map((item) => (
              <DraftCard
                key={item.id}
                item={item}
                onSelect={() => pickCard(item)}
                actionLabel="Elegir"
                hideImage={!showImages}
              />
            ))}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Bottom: Player Rosters */}
      <div className="mt-8">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#71717A]">
            Ligas en Construcción
          </h2>
          <span className="text-xs text-[#71717A]">
            {Math.floor(totalPicks / players.length)} picks por jugador
          </span>
        </div>

        <div
          className={`grid grid-cols-1 gap-4 ${
            players.length === 2
              ? "md:grid-cols-2"
              : players.length === 3
              ? "md:grid-cols-3"
              : "md:grid-cols-2 lg:grid-cols-4"
          }`}
        >
          {players.map((player, idx) => {
            const isCurrent = idx === activePlayerIdx;
            const targetCount = Math.floor(totalPicks / players.length);

            return (
              <div
                key={player.id}
                className={`rounded-xl border bg-white p-4 shadow-sm transition-all ${
                  isCurrent
                    ? "border-[#2563EB] ring-1 ring-[#2563EB]"
                    : "border-zinc-200"
                }`}
              >
                <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
                  <div className="flex items-center gap-2">
                    {isCurrent ? (
                      <UserCheck className="h-4 w-4 text-[#2563EB]" />
                    ) : null}
                    <span className="text-sm font-semibold text-[#09090B]">
                      {player.name}
                    </span>
                  </div>
                  <span
                    className={`rounded-md px-2 py-0.5 text-xs font-medium ${
                      isCurrent
                        ? "bg-blue-50 text-[#2563EB]"
                        : "bg-[#F4F4F5] text-[#71717A]"
                    }`}
                  >
                    {player.picks.length} / {targetCount}
                  </span>
                </div>

                {player.picks.length === 0 ? (
                  <p className="py-5 text-center text-xs text-zinc-400">
                    Sin selecciones aún
                  </p>
                ) : (
                  <ul className="mt-3 space-y-2">
                    {player.picks.map((pick, pIdx) => (
                      <li
                        key={pick.id}
                        className="flex items-center gap-2.5 rounded-lg border border-zinc-100 bg-[#F8FAFC] p-2"
                      >
                        <span className="w-5 text-center font-mono text-[11px] font-semibold text-[#71717A]">
                          {pIdx + 1}
                        </span>
                        {showImages ? (
                          <ItemThumbnail
                            item={pick}
                            className="h-9 w-9 shrink-0 rounded-md border border-zinc-200/70"
                          />
                        ) : null}
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-xs font-semibold text-[#09090B]">
                            {pick.name}
                          </div>
                          <div className="truncate text-[11px] text-[#71717A]">
                            {pick.franchise}
                            {criteriaMode === "per_slot"
                              ? ` · ${getCriterionForSlot(criteriaMode, singleCriterion, slotCriteria, pIdx)}`
                              : pick.subtitle
                              ? ` · ${pick.subtitle}`
                              : ""}
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
