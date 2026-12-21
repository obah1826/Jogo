"use client";

import { motion } from "framer-motion";
import { CheckCircle2, RotateCcw, Swords, Trophy } from "lucide-react";
import { ItemThumbnail } from "@/components/torneos/DraftCard";
import { getCriterionForSlot } from "@/lib/torneosEngine";
import { useTorneosStore } from "@/store/torneosStore";

export function LeagueComparison() {
  const {
    players,
    positionWinners,
    showImages,
    criteriaMode,
    singleCriterion,
    slotCriteria,
    setPositionWinner,
    launchFinalBracket,
    resetToLobby,
  } = useTorneosStore();

  if (players.length === 0) return null;

  const isSolo = players.length === 1;
  const totalSlots = Math.max(...players.map((p) => p.picks.length));

  const scoreByPlayer = players.map((_, pIdx) =>
    Object.values(positionWinners).filter((w) => w === pIdx).length
  );

  const decidedCount = Object.values(positionWinners).filter(
    (v) => v !== null && v !== undefined
  ).length;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6"
    >
      {/* Header & Actions */}
      <div className="flex flex-col gap-4 rounded-xl border border-zinc-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2563EB]">
              <Swords className="h-3.5 w-3.5" />
              <span>{isSolo ? "Alineación Ideal (Solo)" : "Comparación Cara a Cara"}</span>
            </div>
            {criteriaMode === "single" ? (
              <span className="rounded-md bg-[#F4F4F5] px-2 py-0.5 text-[11px] font-medium text-[#09090B]">
                Criterio: {singleCriterion || "Libre"}
              </span>
            ) : null}
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#09090B]">
            {isSolo ? `Equipo de ${players[0].name}` : "Ligas Completas"}
          </h1>
          <p className="mt-1 text-xs text-[#71717A]">
            {isSolo
              ? "Revisa tus selecciones y enfréntalas en un Bracket 1v1 para coronar a tu favorito definitivo."
              : "Marca un ganador en cada posición o cruza todas las selecciones en un Bracket Final de eliminación directa."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={resetToLobby}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-xs font-semibold text-zinc-700 transition-colors hover:border-zinc-300 hover:bg-zinc-50 hover:text-[#09090B]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Nueva Partida</span>
          </button>

          <button
            type="button"
            onClick={launchFinalBracket}
            className="inline-flex items-center gap-2 rounded-xl bg-[#18181B] px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#2563EB]"
          >
            <Trophy className="h-4 w-4" />
            <span>Llevar al Bracket Final</span>
          </button>
        </div>
      </div>

      {/* Minimalist Scoreboard (only for 2+ players) */}
      {!isSolo ? (
        <div className="mt-6 rounded-xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="mb-3 flex items-center justify-between text-xs text-[#71717A]">
            <span className="font-semibold uppercase tracking-wider">
              Marcador Duelo por Posición
            </span>
            <span>
              {decidedCount} de {totalSlots} duelos votados
            </span>
          </div>

          <div
            className={`grid grid-cols-2 gap-3 ${
              players.length === 3
                ? "sm:grid-cols-3"
                : players.length === 4
                ? "sm:grid-cols-4"
                : "sm:grid-cols-2"
            }`}
          >
            {players.map((player, idx) => {
              const maxScore = Math.max(...scoreByPlayer);
              const isLeading =
                decidedCount > 0 &&
                scoreByPlayer[idx] === maxScore &&
                maxScore > 0;

              return (
                <div
                  key={player.id}
                  className={`flex items-center justify-between rounded-lg border px-4 py-3 ${
                    isLeading
                      ? "border-[#2563EB] bg-blue-50/40"
                      : "border-zinc-200 bg-[#F8FAFC]"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-[#09090B]">
                      {player.name}
                    </div>
                    <div className="text-[11px] text-[#71717A]">
                      {player.picks.length} selecciones
                    </div>
                  </div>
                  <span
                    className={`font-mono text-2xl font-bold ${
                      isLeading ? "text-[#2563EB]" : "text-[#09090B]"
                    }`}
                  >
                    {scoreByPlayer[idx]}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* Position-by-Position Side-by-Side Comparison (or clean Solo grid) */}
      {isSolo ? (
        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {players[0].picks.map((pick, slotIdx) => (
            <div
              key={`${pick.id}-${slotIdx}`}
              className="flex items-center gap-3.5 rounded-xl border border-zinc-200 bg-white p-3.5 shadow-sm"
            >
              {showImages ? (
                <ItemThumbnail
                  item={pick}
                  className="h-16 w-16 shrink-0 rounded-lg border border-zinc-200/80"
                />
              ) : null}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded bg-[#F4F4F5] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#09090B]">
                    #{slotIdx + 1}
                  </span>
                  <span className="truncate rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-[#2563EB]">
                    {getCriterionForSlot(
                      criteriaMode,
                      singleCriterion,
                      slotCriteria,
                      slotIdx
                    )}
                  </span>
                </div>
                <div className="mt-1 truncate text-sm font-semibold text-[#09090B]">
                  {pick.name}
                </div>
                <div className="mt-0.5 truncate text-[11px] text-[#71717A]">
                  {pick.franchise}
                  {pick.subtitle ? ` · ${pick.subtitle}` : ""}
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="mt-6 space-y-3">
          {Array.from({ length: totalSlots }, (_, slotIdx) => {
            const winnerPlayerIdx = positionWinners[slotIdx] ?? null;

            return (
              <div
                key={slotIdx}
                className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm"
              >
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center rounded-md bg-[#F4F4F5] px-2.5 py-1 font-mono text-xs font-semibold text-[#09090B]">
                      Pick #{slotIdx + 1}
                    </span>
                    <span className="rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-[#2563EB]">
                      {getCriterionForSlot(
                        criteriaMode,
                        singleCriterion,
                        slotCriteria,
                        slotIdx
                      )}
                    </span>
                  </div>
                  {winnerPlayerIdx !== null ? (
                    <span className="text-xs font-medium text-[#2563EB]">
                      Ganador: {players[winnerPlayerIdx]?.name}
                    </span>
                  ) : (
                    <span className="text-xs text-[#71717A]">
                      Haz clic en una carta para marcar el ganador
                    </span>
                  )}
                </div>

                <div
                  className={`grid grid-cols-1 gap-3 ${
                    players.length === 2
                      ? "md:grid-cols-2"
                      : players.length === 3
                      ? "md:grid-cols-3"
                      : "md:grid-cols-2 lg:grid-cols-4"
                  }`}
                >
                  {players.map((player, pIdx) => {
                    const pick = player.picks[slotIdx];
                    if (!pick) return null;
                    const isWinner = winnerPlayerIdx === pIdx;

                    return (
                      <button
                        key={`${player.id}-${pick.id}`}
                        type="button"
                        onClick={() => setPositionWinner(slotIdx, pIdx)}
                        className={`group flex items-center gap-3.5 rounded-xl border p-3 text-left transition-all ${
                          isWinner
                            ? "border-[#2563EB] bg-blue-50/35 ring-1 ring-[#2563EB]"
                            : "border-zinc-200 bg-white hover:border-zinc-400"
                        }`}
                      >
                        {showImages ? (
                          <ItemThumbnail
                            item={pick}
                            className="h-16 w-16 shrink-0 rounded-lg border border-zinc-200/80"
                          />
                        ) : null}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-[11px] font-medium text-[#71717A]">
                              {player.name}
                            </span>
                            {isWinner ? (
                              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#2563EB]" />
                            ) : null}
                          </div>
                          <div className="mt-0.5 truncate text-sm font-semibold text-[#09090B]">
                            {pick.name}
                          </div>
                          <div className="mt-1 flex items-center gap-1.5">
                            <span className="inline-block truncate rounded bg-[#F4F4F5] px-1.5 py-0.5 text-[10px] font-medium text-[#71717A]">
                              {pick.franchise}
                            </span>
                            {pick.subtitle ? (
                              <span className="truncate text-[11px] text-zinc-400">
                                {pick.subtitle}
                              </span>
                            ) : null}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </motion.div>
  );
}
