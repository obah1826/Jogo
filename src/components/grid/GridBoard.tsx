"use client";

import { FormEvent, useMemo, useState } from "react";
import { Check, HelpCircle, SkipForward, X } from "lucide-react";
import { normalizeGridText } from "@/lib/gridDatasets";
import { GridBoardData, GridMark } from "@/lib/gridTypes";

interface CandidateEntry {
  name: string;
  aliases?: string[];
}

interface GridBoardProps {
  board: GridBoardData;
  canPlay: boolean;
  currentTurnMark: GridMark;
  winningLine: number[] | null;
  candidateNames: string[];
  candidateEntries?: CandidateEntry[];
  cellExamples: string[][] | null;
  disabled?: boolean;
  passesLeft?: number;
  onClaimCell: (row: number, col: number, answer: string) => void;
  onPassTurn?: () => void;
}

export function GridBoard({
  board,
  canPlay,
  currentTurnMark,
  winningLine,
  candidateNames,
  candidateEntries,
  cellExamples,
  disabled = false,
  passesLeft,
  onClaimCell,
  onPassTurn,
}: GridBoardProps) {
  const [selectedCell, setSelectedCell] = useState<{
    row: number;
    col: number;
  } | null>(null);
  const [answerText, setAnswerText] = useState("");
  const [inspectedCellIdx, setInspectedCellIdx] = useState<number | null>(null);

  const suggestions = useMemo(() => {
    const entries: CandidateEntry[] =
      candidateEntries && candidateEntries.length > 0
        ? candidateEntries
        : candidateNames.map((name) => ({ name }));
    if (entries.length === 0) return [];
    const query = normalizeGridText(answerText);
    if (!query) return [];

    const scored: Array<{ name: string; score: number }> = [];
    for (const entry of entries) {
      const normName = normalizeGridText(entry.name);
      const normAliases = (entry.aliases ?? []).map(normalizeGridText);
      const forms = [normName, ...normAliases];

      let bestScore = Number.POSITIVE_INFINITY;
      for (const form of forms) {
        if (!form) continue;
        if (form === query) {
          bestScore = Math.min(bestScore, 0);
        } else if (form.startsWith(`${query} `)) {
          bestScore = Math.min(bestScore, 1);
        } else if (form.startsWith(query)) {
          bestScore = Math.min(bestScore, 2);
        } else if (form.split(" ").some((word) => word.startsWith(query))) {
          bestScore = Math.min(bestScore, 3);
        } else if (form.includes(query)) {
          bestScore = Math.min(bestScore, 4);
        }
      }

      if (Number.isFinite(bestScore)) {
        scored.push({ name: entry.name, score: bestScore });
      }
    }

    scored.sort((a, b) => {
      if (a.score !== b.score) return a.score - b.score;
      if (a.name.length !== b.name.length) return a.name.length - b.name.length;
      return a.name.localeCompare(b.name);
    });
    return scored.slice(0, 8).map((s) => s.name);
  }, [answerText, candidateEntries, candidateNames]);

  const handleSelectCell = (row: number, col: number, isOccupied: boolean) => {
    const idx = row * 3 + col;
    if (cellExamples) {
      setInspectedCellIdx((prev) => (prev === idx ? null : idx));
      return;
    }
    if (!canPlay || isOccupied || disabled) return;
    setSelectedCell({ row, col });
    setAnswerText("");
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedCell || answerText.trim().length < 1) return;
    const { row, col } = selectedCell;
    const ans = answerText;
    setSelectedCell(null);
    setAnswerText("");
    onClaimCell(row, col, ans);
  };

  const selectedRowLabel = selectedCell
    ? board.rows[selectedCell.row]?.label
    : null;
  const selectedColLabel = selectedCell
    ? board.cols[selectedCell.col]?.label
    : null;

  return (
    <div className="space-y-4">
      {/* 4x4 Grid (headers + 3x3 cells) */}
      <div className="rounded-xl border border-zinc-200 bg-white p-3 shadow-sm sm:p-5">
        <div className="grid grid-cols-4 gap-2 sm:gap-3">
          {/* Top-left corner */}
          <div className="flex flex-col items-center justify-center rounded-lg border border-zinc-100 bg-[#F8FAFC] p-2 text-center">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
              Turno
            </span>
            <span
              className={`mt-0.5 text-lg font-extrabold ${
                currentTurnMark === "X"
                  ? "text-[#2563EB]"
                  : currentTurnMark === "▲"
                    ? "text-emerald-700"
                    : currentTurnMark === "◆"
                      ? "text-amber-700"
                      : "text-[#09090B]"
              }`}
            >
              {currentTurnMark}
            </span>
          </div>

          {/* Column Headers */}
          {board.cols.map((col) => (
            <div
              key={col.id}
              className="flex items-center justify-center rounded-lg border border-zinc-200 bg-[#F8FAFC] p-2 text-center"
            >
              <span className="text-[11px] font-bold leading-tight text-[#09090B] sm:text-xs">
                {col.label}
              </span>
            </div>
          ))}

          {/* Rows */}
          {board.rows.map((row, rIdx) => (
            <div key={row.id} className="contents">
              {/* Row Header */}
              <div className="flex items-center justify-center rounded-lg border border-zinc-200 bg-[#F8FAFC] p-2 text-center">
                <span className="text-[11px] font-bold leading-tight text-[#09090B] sm:text-xs">
                  {row.label}
                </span>
              </div>

              {/* 3 Cells */}
              {[0, 1, 2].map((cIdx) => {
                const idx = rIdx * 3 + cIdx;
                const cell = board.cells[idx];
                const isOccupied = cell.mark !== null;
                const isWinning = winningLine?.includes(idx) ?? false;
                const isSelected =
                  selectedCell?.row === rIdx && selectedCell?.col === cIdx;
                const isInspected = inspectedCellIdx === idx;

                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleSelectCell(rIdx, cIdx, isOccupied)}
                    disabled={
                      !cellExamples && (!canPlay || isOccupied || disabled)
                    }
                    className={`flex min-h-[78px] flex-col items-center justify-center rounded-xl border p-2 text-center transition-all sm:min-h-[96px] ${
                      isWinning
                        ? "border-emerald-500 bg-emerald-50 ring-1 ring-emerald-500"
                        : isSelected || isInspected
                          ? "border-[#2563EB] bg-blue-50/70 ring-1 ring-[#2563EB]"
                          : isOccupied
                            ? cell.mark === "X"
                              ? "border-blue-200 bg-blue-50/40"
                              : cell.mark === "▲"
                                ? "border-emerald-200 bg-emerald-50/40"
                                : cell.mark === "◆"
                                  ? "border-amber-200 bg-amber-50/40"
                                  : "border-zinc-300 bg-zinc-100/70"
                            : canPlay
                              ? "border-zinc-200 bg-white hover:border-[#2563EB] hover:bg-blue-50/20"
                              : "border-zinc-200 bg-[#F8FAFC]/70"
                    } disabled:cursor-default`}
                  >
                    {isOccupied ? (
                      <>
                        <span
                          className={`text-lg font-black leading-none sm:text-xl ${
                            cell.mark === "X"
                              ? "text-[#2563EB]"
                              : cell.mark === "▲"
                                ? "text-emerald-700"
                                : cell.mark === "◆"
                                  ? "text-amber-700"
                                  : "text-[#09090B]"
                          }`}
                        >
                          {cell.mark}
                        </span>
                        <span className="mt-1.5 line-clamp-2 text-[10px] font-semibold leading-tight text-[#09090B] sm:text-xs">
                          {cell.entityName}
                        </span>
                      </>
                    ) : cellExamples ? (
                      <span className="text-[11px] font-medium text-[#71717A]">
                        Ver opciones
                      </span>
                    ) : (
                      <span className="text-xs font-medium text-zinc-400">
                        {canPlay ? "+" : "—"}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </div>

        {/* Pass Turn button */}
        {canPlay && onPassTurn ? (
          <div className="mt-4 flex justify-end border-t border-zinc-100 pt-3">
            <button
              type="button"
              disabled={disabled || (passesLeft !== undefined && passesLeft <= 0)}
              onClick={onPassTurn}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-1.5 text-xs font-medium text-[#71717A] hover:bg-zinc-100 hover:text-[#09090B] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <SkipForward className="h-3.5 w-3.5" />
              <span>
                {passesLeft !== undefined
                  ? passesLeft > 0
                    ? `Pasar turno (${passesLeft}/3)`
                    : "Sin skips (0/3)"
                  : "Pasar turno"}
              </span>
            </button>
          </div>
        ) : null}
      </div>

      {/* Selected Cell Answer Panel */}
      {selectedCell && canPlay ? (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-[#2563EB]/40 bg-white p-4 shadow-sm"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#2563EB]">
                Casilla seleccionada
              </span>
              <p className="mt-0.5 text-sm font-bold text-[#09090B]">
                {selectedRowLabel} × {selectedColLabel}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedCell(null)}
              className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 hover:text-[#09090B]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-3 flex gap-2">
            <input
              type="text"
              autoFocus
              value={answerText}
              onChange={(e) => setAnswerText(e.target.value)}
              placeholder="Escribe un nombre que cumpla ambas…"
              className="min-w-0 flex-1 rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#09090B] placeholder:text-zinc-400 focus:border-[#2563EB] focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              disabled={disabled || answerText.trim().length < 1}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-500"
            >
              <Check className="h-4 w-4" />
              <span>Marcar</span>
            </button>
          </div>

          {suggestions.length > 0 ? (
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {suggestions.map((name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => {
                    const { row, col } = selectedCell;
                    setSelectedCell(null);
                    setAnswerText("");
                    onClaimCell(row, col, name);
                  }}
                  className="rounded-full border border-zinc-200 bg-[#F8FAFC] px-3 py-1 text-xs font-medium text-[#09090B] transition-colors hover:border-[#2563EB] hover:bg-blue-50"
                >
                  {name}
                </button>
              ))}
            </div>
          ) : null}
        </form>
      ) : null}

      {/* Post-game Cell Examples Inspector */}
      {cellExamples && inspectedCellIdx !== null ? (
        <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#09090B]">
              <HelpCircle className="h-4 w-4 text-[#2563EB]" />
              <span>
                Respuestas válidas para{" "}
                {board.rows[Math.floor(inspectedCellIdx / 3)]?.label} ×{" "}
                {board.cols[inspectedCellIdx % 3]?.label}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setInspectedCellIdx(null)}
              className="rounded p-1 text-zinc-400 hover:text-[#09090B]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {cellExamples[inspectedCellIdx]?.map((name) => (
              <span
                key={name}
                className="rounded-full border border-zinc-200 bg-[#F8FAFC] px-2.5 py-0.5 text-xs font-medium text-[#09090B]"
              >
                {name}
              </span>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
