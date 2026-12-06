"use client";

import { ArrowRight, Crown, Users } from "lucide-react";
import { useParty } from "@/components/party/PartyProvider";
import { getPartyGameMeta, PartyGameId } from "@/lib/partyTypes";

export function PartyGameBanner({ gameId }: { gameId: PartyGameId }) {
  const { party, isActing, launchGameWithParty, openDrawer } = useParty();

  if (!party) return null;

  const meta = getPartyGameMeta(gameId);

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

        {party.me.isLeader ? (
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
