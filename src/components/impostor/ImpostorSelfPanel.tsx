"use client";

import { useState } from "react";
import {
  Check,
  Eye,
  EyeOff,
  Loader2,
  ShieldAlert,
  Sparkles,
  Vote,
} from "lucide-react";
import { getImpostorDifficultyMeta } from "@/lib/impostorHints";
import {
  ImpostorDifficulty,
  ImpostorPhase,
  PlayerSelfView,
  PublicPlayerInfo,
} from "@/lib/impostorTypes";

interface ImpostorRoleCardProps {
  me: PlayerSelfView;
  phase: ImpostorPhase;
  round: number;
  themeLabel: string;
  difficulty: ImpostorDifficulty;
  isHostMode?: boolean;
  isActing?: boolean;
  onMarkSeen?: () => void;
}

export function ImpostorRoleCard({
  me,
  phase,
  round,
  themeLabel,
  difficulty,
  isHostMode = false,
  isActing = false,
  onMarkSeen,
}: ImpostorRoleCardProps) {
  const phaseRoundKey = `${phase}-${round}`;
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  const isRevealed = revealedKey === phaseRoundKey;
  const diffMeta = getImpostorDifficultyMeta(difficulty);

  if (!me.isAlive) {
    return (
      <div className="rounded-xl border border-zinc-200 bg-white p-5 text-center shadow-sm">
        <p className="text-sm font-bold text-[#09090B]">
          {isHostMode ? "Tu jugador fue expulsado" : "Modo Espectador"}
        </p>
        <p className="mt-1 text-xs text-[#71717A]">
          Fuiste expulsado en una ronda anterior. Guarda silencio hasta que
          termine la partida.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={() =>
          setRevealedKey((prev) => (prev === phaseRoundKey ? null : phaseRoundKey))
        }
        className="w-full select-none rounded-xl border border-zinc-200 bg-white p-5 text-center shadow-sm transition-colors hover:border-zinc-300 active:bg-zinc-50"
      >
        {!isRevealed ? (
          <div className={isHostMode ? "py-2" : "py-5"}>
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-zinc-200 bg-[#F8FAFC] text-[#09090B]">
              <Eye className="h-5 w-5" />
            </div>
            <h2 className="mt-3 text-base font-bold text-[#09090B]">
              {isHostMode
                ? `Toca para ver tu rol secreto (${me.name})`
                : "Toca para ver tu rol secreto"}
            </h2>
            <p className="mt-1 text-xs text-[#71717A]">
              {isHostMode
                ? "Privado: asegúrate de que nadie mire tu pantalla o de pausar tu transmisión."
                : "Asegúrate de que nadie esté mirando tu pantalla."}
            </p>
          </div>
        ) : (
          <div className="py-1">
            <div className="mb-3 flex items-center justify-center gap-1.5 text-xs font-medium text-[#71717A]">
              <EyeOff className="h-3.5 w-3.5" />
              <span>Toca de nuevo para ocultar</span>
            </div>

            {me.isImpostor ? (
              <div className="rounded-xl border border-red-200 bg-red-50/60 p-4 text-left sm:p-5">
                <div className="flex flex-col items-center text-center">
                  <ShieldAlert className="h-7 w-7 text-[#DC2626]" />
                  <p className="mt-2.5 text-lg font-bold tracking-tight text-[#DC2626]">
                    ERES EL IMPOSTOR
                  </p>
                  <span className="mt-1 inline-flex items-center gap-1 rounded-full border border-red-200 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#71717A]">
                    <Sparkles className="h-3 w-3 text-[#2563EB]" />
                    <span>Dificultad: {diffMeta.label}</span>
                  </span>
                  <p className="mt-2 text-xs leading-relaxed text-[#71717A]">
                    No conoces la palabra exacta. Usa tus pistas, escucha a los
                    demás y disimula para no ser descubierto.
                  </p>
                </div>

                {me.impostorHints.length > 0 ? (
                  <div className="mt-4 space-y-2 rounded-lg border border-red-200/80 bg-white p-3">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#71717A]">
                      Tus pistas de apoyo
                    </p>
                    <div className="space-y-1.5">
                      {me.impostorHints.map((hint, idx) => (
                        <div
                          key={`${hint.label}-${idx}`}
                          className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 rounded-md border border-zinc-100 bg-[#F8FAFC] px-2.5 py-1.5 text-xs"
                        >
                          <span className="font-semibold text-[#71717A]">
                            {hint.label}:
                          </span>
                          <span className="font-semibold text-[#09090B]">
                            {hint.value}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="mt-4 rounded-lg border border-red-200 bg-white px-3 py-2.5 text-center text-xs font-medium text-[#71717A]">
                    Dificultad Extrema: partida a ciegas sin pistas.
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-5 text-center">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#2563EB]">
                  Tu palabra secreta
                </span>
                {me.secretWord?.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={me.secretWord.imageUrl}
                    alt={me.secretWord.name}
                    className="mx-auto mt-3 h-24 w-24 rounded-xl border border-zinc-200 bg-white object-cover shadow-xs"
                  />
                ) : null}
                <p className="mt-3 text-2xl font-bold tracking-tight text-[#09090B]">
                  {me.secretWord?.name}
                </p>
                <p className="mt-1 text-xs text-[#71717A]">
                  {me.secretWord?.franchise ?? themeLabel}
                </p>
              </div>
            )}
          </div>
        )}
      </button>

      {phase === "reveal" && onMarkSeen ? (
        me.hasSeenRole ? (
          <div className="flex items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-[#F8FAFC] px-4 py-2.5 text-xs font-semibold text-[#09090B]">
            <Check className="h-4 w-4 text-emerald-600" />
            <span>Ya confirmaste. Esperando al resto de la mesa…</span>
          </div>
        ) : (
          <button
            type="button"
            disabled={isActing}
            onClick={() => {
              setRevealedKey(null);
              onMarkSeen();
            }}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#18181B] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-zinc-800 disabled:opacity-50"
          >
            <Check className="h-4 w-4" />
            <span>Listo, ya vi mi palabra</span>
          </button>
        )
      ) : null}
    </div>
  );
}

interface ImpostorVotePanelProps {
  me: PlayerSelfView;
  players: PublicPlayerInfo[];
  round: number;
  isHostMode?: boolean;
  isActing?: boolean;
  onCastVote: (targetId: string | "skip") => void;
}

export function ImpostorVotePanel({
  me,
  players,
  round,
  isHostMode = false,
  isActing = false,
  onCastVote,
}: ImpostorVotePanelProps) {
  const [selection, setSelection] = useState<{
    round: number;
    target: string | "skip";
  } | null>(null);
  const [ballotOpenRound, setBallotOpenRound] = useState<number | null>(null);

  const selectedVote = selection?.round === round ? selection.target : null;
  const ballotOpen = !isHostMode || ballotOpenRound === round;
  const aliveTargets = players.filter((p) => p.isAlive && p.id !== me.id);

  if (!me.isAlive) {
    return (
      <div className="rounded-xl border border-zinc-200 bg-white p-5 text-center shadow-sm">
        <p className="text-sm font-bold text-[#09090B]">Votación en curso</p>
        <p className="mt-1 text-xs text-[#71717A]">
          Como fuiste expulsado, no puedes votar en esta ronda.
        </p>
      </div>
    );
  }

  if (me.myVote !== null) {
    return (
      <div className="rounded-xl border border-zinc-200 bg-white p-5 text-center shadow-sm">
        <Check className="mx-auto h-6 w-6 text-emerald-600" />
        <h2 className="mt-2 text-sm font-bold text-[#09090B]">
          ¡Tu voto fue registrado!
        </h2>
        <p className="mt-1 text-xs text-[#71717A]">
          Esperando a que los demás jugadores terminen de votar…
        </p>
      </div>
    );
  }

  if (!ballotOpen) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
        <div>
          <p className="text-sm font-semibold text-[#09090B]">
            Tu voto secreto como jugador ({me.name})
          </p>
          <p className="text-xs text-[#71717A]">
            Oculto por defecto por si estás compartiendo pantalla.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setBallotOpenRound(round)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#18181B] px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800"
        >
          <Vote className="h-3.5 w-3.5" />
          <span>Abrir mi voto</span>
        </button>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Vote className="h-4 w-4 text-[#2563EB]" />
          <h2 className="text-base font-bold text-[#09090B]">
            {isHostMode ? `Tu voto secreto (${me.name})` : "¿Quién es el impostor?"}
          </h2>
        </div>
        {isHostMode ? (
          <button
            type="button"
            onClick={() => setBallotOpenRound(null)}
            className="text-xs font-medium text-[#71717A] hover:text-[#09090B]"
          >
            Ocultar
          </button>
        ) : null}
      </div>
      <p className="mt-1 text-xs text-[#71717A]">
        Elige a un jugador para expulsar u omite tu voto.
      </p>

      <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {aliveTargets.map((target) => {
          const selected = selectedVote === target.id;
          return (
            <button
              key={target.id}
              type="button"
              onClick={() => setSelection({ round, target: target.id })}
              className={`flex w-full items-center justify-between rounded-xl border px-4 py-3 text-left text-sm font-semibold transition-colors ${
                selected
                  ? "border-[#2563EB] bg-blue-50 text-[#2563EB]"
                  : "border-zinc-200 bg-white text-[#09090B] hover:bg-zinc-50"
              }`}
            >
              <span>{target.name}</span>
              {selected ? <Check className="h-4 w-4" /> : null}
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setSelection({ round, target: "skip" })}
          className={`flex w-full items-center justify-between rounded-xl border px-4 py-3 text-left text-sm font-medium transition-colors ${
            selectedVote === "skip"
              ? "border-[#18181B] bg-zinc-100 text-[#09090B]"
              : "border-dashed border-zinc-300 bg-[#F8FAFC] text-[#71717A] hover:bg-zinc-100"
          }`}
        >
          <span>Omitir voto (Nadie)</span>
          {selectedVote === "skip" ? <Check className="h-4 w-4" /> : null}
        </button>
      </div>

      <button
        type="button"
        disabled={!selectedVote || isActing}
        onClick={() => selectedVote && onCastVote(selectedVote)}
        className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-500"
      >
        {isActing ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Enviando…</span>
          </>
        ) : (
          <span>Confirmar Voto</span>
        )}
      </button>
    </div>
  );
}
