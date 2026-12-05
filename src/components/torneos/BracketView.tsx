"use client";

import { motion } from "framer-motion";
import { ArrowLeft, Check, Crown, RotateCcw, Trophy } from "lucide-react";
import { ItemThumbnail } from "@/components/torneos/DraftCard";
import {
  BracketMatch,
  BracketParticipant,
  getRoundTitle,
} from "@/lib/torneosEngine";
import { useTorneosStore } from "@/store/torneosStore";

interface MatchSlotProps {
  participant: BracketParticipant | null;
  isWinner: boolean;
  isLoser: boolean;
  canVote: boolean;
  showImages: boolean;
  onVote: () => void;
}

function MatchSlot({
  participant,
  isWinner,
  isLoser,
  canVote,
  showImages,
  onVote,
}: MatchSlotProps) {
  if (!participant) {
    return (
      <div className="flex h-12 items-center gap-2.5 px-3 text-xs text-zinc-400">
        {showImages ? (
          <div className="h-7 w-7 rounded-md border border-dashed border-zinc-200 bg-zinc-50" />
        ) : null}
        <span>Por definir</span>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={onVote}
      disabled={!canVote}
      className={`flex h-13 w-full items-center gap-2.5 px-3 text-left transition-colors ${
        isWinner
          ? "bg-blue-50/55"
          : isLoser
          ? "bg-white opacity-45 hover:opacity-80"
          : "bg-white hover:bg-zinc-50"
      } ${canVote ? "cursor-pointer" : "cursor-default"}`}
    >
      {showImages ? (
        <ItemThumbnail
          item={participant.item}
          className="h-8 w-8 shrink-0 rounded-md border border-zinc-200/80"
        />
      ) : null}
      <div className="min-w-0 flex-1">
        <div className="truncate text-xs font-semibold text-[#09090B]">
          {participant.item.name}
        </div>
        <div className="flex items-center gap-1.5 truncate text-[10px] text-[#71717A]">
          <span className="truncate">{participant.item.franchise}</span>
          {participant.ownerName ? (
            <>
              <span>·</span>
              <span className="font-medium text-[#2563EB]">
                {participant.ownerName}
              </span>
            </>
          ) : null}
        </div>
      </div>

      {isWinner ? (
        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#2563EB] text-white">
          <Check className="h-3 w-3" />
        </span>
      ) : null}
    </button>
  );
}

export function BracketView() {
  const {
    bracketRounds,
    bracketOrigin,
    warnings,
    showImages,
    criteriaMode,
    singleCriterion,
    voteBracketMatch,
    backToComparison,
    resetToLobby,
  } = useTorneosStore();

  if (bracketRounds.length === 0) return null;

  const finalRound = bracketRounds[bracketRounds.length - 1];
  const finalMatch = finalRound?.[0];
  const champion =
    finalMatch?.winner === "A"
      ? finalMatch.participantA
      : finalMatch?.winner === "B"
      ? finalMatch.participantB
      : null;

  const totalMatches = bracketRounds.reduce(
    (sum, r) => sum + r.filter((m) => !m.isBye).length,
    0
  );
  const votedMatches = bracketRounds.reduce(
    (sum, r) => sum + r.filter((m) => !m.isBye && m.winner !== null).length,
    0
  );

  // Compute vertical spacing per round so connectors line up cleanly
  const BASE_SLOT_HEIGHT = 128;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      className="mx-auto w-full max-w-[1400px] px-4 py-8 sm:px-6"
    >
      {warnings.length > 0 ? (
        <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50/70 px-3.5 py-2 text-xs text-amber-900">
          {warnings.join(" ")}
        </div>
      ) : null}

      {/* Top Header */}
      <div className="flex flex-col gap-4 rounded-xl border border-zinc-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2563EB]">
              <Trophy className="h-3.5 w-3.5" />
              <span>
                {bracketOrigin === "draft"
                  ? "Bracket Final de Ligas"
                  : "Torneo Directo 1v1"}
              </span>
            </div>
            {(bracketOrigin === "direct" || criteriaMode === "single") ? (
              <span className="rounded-md bg-[#F4F4F5] px-2 py-0.5 text-[11px] font-medium text-[#09090B]">
                Criterio: {singleCriterion || "Libre"}
              </span>
            ) : null}
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#09090B]">
            Llave de Eliminación
          </h1>
          <p className="mt-0.5 text-xs text-[#71717A]">
            Haz clic sobre el ganador de cada cruce para avanzarlo a la
            siguiente ronda ({votedMatches}/{totalMatches} cruces decididos).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {bracketOrigin === "draft" ? (
            <button
              type="button"
              onClick={backToComparison}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-4 py-2 text-xs font-semibold text-zinc-700 transition-colors hover:border-zinc-300 hover:bg-zinc-50 hover:text-[#09090B]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Ver Ligas</span>
            </button>
          ) : null}

          <button
            type="button"
            onClick={resetToLobby}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#18181B] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#2563EB]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Nueva Partida</span>
          </button>
        </div>
      </div>

      {/* Champion Banner */}
      {champion ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.25, ease: "easeOut" }}
          className="mt-6 flex flex-col items-center gap-5 rounded-xl border border-[#2563EB] bg-white p-6 shadow-sm sm:flex-row sm:justify-between"
        >
          <div className="flex items-center gap-4">
            {showImages ? (
              <ItemThumbnail
                item={champion.item}
                className="h-20 w-20 shrink-0 rounded-xl border border-zinc-200"
              />
            ) : null}
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-[#2563EB]">
                <Crown className="h-3.5 w-3.5" />
                <span>Campeón del Torneo</span>
              </div>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#09090B]">
                {champion.item.name}
              </h2>
              <p className="mt-0.5 text-xs text-[#71717A]">
                {champion.item.franchise}
                {champion.item.subtitle ? ` · ${champion.item.subtitle}` : ""}
                {champion.ownerName
                  ? ` · Drafteado por ${champion.ownerName}`
                  : ""}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={resetToLobby}
            className="inline-flex items-center gap-2 rounded-xl bg-[#18181B] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#2563EB]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Jugar Otro Torneo</span>
          </button>
        </motion.div>
      ) : null}

      {/* Bracket Grid with Thin Connector Lines */}
      <div className="minimal-scroll mt-6 overflow-x-auto pb-4">
        <div className="inline-flex min-w-full items-stretch gap-8 px-1 py-2">
          {bracketRounds.map((roundMatches: BracketMatch[], roundIdx) => {
            const roundHeight =
              bracketRounds[0].length * BASE_SLOT_HEIGHT;
            const isFinal = roundIdx === bracketRounds.length - 1;

            return (
              <div
                key={roundIdx}
                className="flex w-[260px] shrink-0 flex-col"
              >
                <div className="mb-3 flex items-center justify-between border-b border-zinc-200 pb-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#09090B]">
                    {getRoundTitle(roundIdx, bracketRounds.length)}
                  </span>
                  <span className="text-[11px] font-medium text-[#71717A]">
                    {roundMatches.length}{" "}
                    {roundMatches.length === 1 ? "cruce" : "cruces"}
                  </span>
                </div>

                <div
                  className="flex flex-col justify-around"
                  style={{ minHeight: `${roundHeight}px` }}
                >
                  {roundMatches.map((match, matchIdx) => {
                    const canVote = Boolean(
                      match.participantA && match.participantB
                    );
                    const hasNextRound = !isFinal;

                    return (
                      <div
                        key={match.id}
                        className="relative flex items-center py-2"
                      >
                        <div className="w-full overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm">
                          <MatchSlot
                            participant={match.participantA}
                            isWinner={match.winner === "A"}
                            isLoser={match.winner === "B"}
                            canVote={canVote}
                            showImages={showImages}
                            onVote={() =>
                              voteBracketMatch(roundIdx, matchIdx, "A")
                            }
                          />
                          <div className="border-t border-zinc-100" />
                          <MatchSlot
                            participant={match.participantB}
                            isWinner={match.winner === "B"}
                            isLoser={match.winner === "A"}
                            canVote={canVote}
                            showImages={showImages}
                            onVote={() =>
                              voteBracketMatch(roundIdx, matchIdx, "B")
                            }
                          />
                        </div>

                        {/* Thin horizontal stub connector to next round */}
                        {hasNextRound ? (
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute -right-4 top-1/2 h-px w-4 bg-zinc-200"
                          />
                        ) : null}

                        {/* Incoming stub from previous round */}
                        {roundIdx > 0 ? (
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute -left-4 top-1/2 h-px w-4 bg-zinc-200"
                          />
                        ) : null}

                        {/* Vertical bracket bridge for pairs */}
                        {hasNextRound && matchIdx % 2 === 0 ? (
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute -right-4 top-1/2 w-px bg-zinc-200"
                            style={{
                              height: `${
                                (roundHeight / roundMatches.length)
                              }px`,
                            }}
                          />
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </motion.div>
  );
}
