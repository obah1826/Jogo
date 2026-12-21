"use client";

import { ReactNode } from "react";
import { ArrowRight, Crown, Lock, Play, Users } from "lucide-react";
import { useParty } from "@/components/party/PartyProvider";
import { getPartyGameMeta, PartyGameId } from "@/lib/partyTypes";

interface PartyGameBannerProps {
  gameId: PartyGameId;
  /**
   * When children are wrapped inside PartyGameBanner, they are ONLY rendered when the user
   * is NOT inside an active Party — preventing manual parallel room creation or Solo mode
   * splits while grouped in a Party.
   */
  children?: ReactNode;
}

export function PartyGameBanner({ gameId, children }: PartyGameBannerProps) {
  const {
    party,
    isActing,
    launchGameWithParty,
    jumpToActivePartyRoom,
    openDrawer,
  } = useParty();

  if (!party) {
    return <>{children}</>;
  }

  const meta = getPartyGameMeta(gameId);
  const isThisGameActive = Boolean(
    party.activeLaunch &&
      party.activeLaunch.mode !== "single_screen" &&
      party.activeLaunch.gameId === gameId &&
      party.myAssignment
  );

  // Full gate card when wrapping hub content
  if (children !== undefined) {
    return (
      <section className="mx-auto my-auto w-full max-w-xl py-8">
        <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-[#2563EB]">
              <Users className="h-3.5 w-3.5" />
              <span>
                Party {party.code} · {party.members.length} jugador(es)
              </span>
            </span>
            <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
              <Crown className="h-3 w-3" />
              <span>Líder: {party.leaderName}</span>
            </span>
          </div>

          <h1 className="mt-4 text-2xl font-bold tracking-tight text-[#09090B]">
            {meta.title}
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-[#71717A]">
            {isThisGameActive
              ? `Tu Party ya tiene una sala abierta de ${meta.title} (${party.activeLaunch?.roomCode}).`
              : party.me.isLeader
                ? `Estás al mando de la Party. Abre una sola sala oficial para mover a los ${party.members.length} jugadores juntos (las salas sueltas y el modo 1 Jugador están desactivados mientras sigas en Party).`
                : `Estás dentro de la Party de ${party.leaderName}. Las salas individuales y el modo Solo están bloqueados para mantener a todo el grupo sincronizado.`}
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-2.5">
            {isThisGameActive ? (
              <button
                type="button"
                onClick={jumpToActivePartyRoom}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700"
              >
                <Play className="h-4 w-4" />
                <span>
                  Entrar a la sala activa ({party.activeLaunch?.roomCode})
                </span>
              </button>
            ) : party.me.isLeader ? (
              <button
                type="button"
                disabled={isActing}
                onClick={() => launchGameWithParty(gameId)}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#18181B] px-5 py-3 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
              >
                <span>Abrir {meta.title} con la Party</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <div className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-[#F8FAFC] px-4 py-3 text-xs font-medium text-[#71717A]">
                <Lock className="h-3.5 w-3.5" />
                <span>Esperando a {party.leaderName}…</span>
              </div>
            )}

            <button
              type="button"
              onClick={() => openDrawer("members")}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-4 py-3 text-xs font-semibold text-[#09090B] hover:bg-zinc-50"
            >
              <span>Ver / Salir de Party</span>
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-white px-4 py-3.5 shadow-sm">
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-[#2563EB]">
          <Users className="h-4 w-4" />
        </div>
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-xs font-bold text-[#09090B]">
              Party activa: <span className="font-mono">{party.code}</span> (
              {party.members.length} jugadores)
            </p>
            <span className="inline-flex items-center gap-1 rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
              <Crown className="h-2.5 w-2.5" />
              <span>{party.leaderName}</span>
            </span>
          </div>
          <p className="mt-0.5 text-[11px] text-[#71717A]">
            {party.me.isLeader
              ? `Usa tu grupo actual directamente en ${meta.title} sin crear otra sala.`
              : `Cuando ${party.leaderName} abra la sala con la party, entrarás automáticamente.`}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => openDrawer("members")}
          className="rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#09090B] hover:bg-zinc-100"
        >
          Ver Party
        </button>

        {isThisGameActive ? (
          <button
            type="button"
            onClick={jumpToActivePartyRoom}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <span>Volver a sala</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        ) : party.me.isLeader ? (
          <button
            type="button"
            disabled={isActing}
            onClick={() => launchGameWithParty(gameId)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#18181B] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
          >
            <span>Entrar con la Party</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        ) : null}
      </div>
    </div>
  );
}
