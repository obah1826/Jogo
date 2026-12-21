"use client";

import Link from "next/link";
import {
  ArrowLeft,
  Crown,
  Lock,
  RotateCcw,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useParty } from "@/components/party/PartyProvider";
import { playGlobalSound, useGlobalSound } from "@/lib/globalAudio";

interface TopNavProps {
  title?: string;
  showBackToLobby?: boolean;
  onResetGame?: () => void;
  resetLabel?: string;
}

export function TopNav({
  title,
  showBackToLobby = false,
  onResetGame,
  resetLabel = "Reiniciar",
}: TopNavProps) {
  const { party, isActing, openDrawer, returnPartyToLobby } = useParty();
  const { enabled: soundEnabled, toggle: toggleSound } = useGlobalSound();

  const isNonLeaderInParty = Boolean(party && !party.me.isLeader);

  return (
    <header className="sticky top-0 z-30 h-14 border-b border-zinc-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-full max-w-6xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-3">
          {showBackToLobby ? (
            party ? (
              party.me.isLeader ? (
                <button
                  type="button"
                  disabled={isActing}
                  onClick={returnPartyToLobby}
                  title="Llevar a toda la Party de vuelta al Lobby"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-zinc-800 transition-colors hover:bg-zinc-50 hover:text-zinc-950 disabled:opacity-60"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Lobby (con Party)</span>
                </button>
              ) : (
                <span
                  title={`Solo ${party.leaderName} puede devolver toda la Party al Lobby. Si deseas salirte del grupo usa el botón de Party.`}
                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-[#F8FAFC] px-2.5 py-1.5 text-[11px] font-medium text-[#71717A]"
                >
                  <Lock className="h-3 w-3" />
                  <span className="hidden sm:inline">
                    Guía: {party.leaderName}
                  </span>
                </span>
              )
            ) : (
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50 hover:text-zinc-950"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Lobby</span>
              </Link>
            )
          ) : null}

          {isNonLeaderInParty && showBackToLobby ? (
            <div className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#18181B] text-xs font-bold tracking-tight text-white">
                J
              </span>
              <span className="text-sm font-semibold tracking-tight text-[#09090B]">
                Jogo
              </span>
            </div>
          ) : party?.me.isLeader && showBackToLobby ? (
            <button
              type="button"
              disabled={isActing}
              onClick={returnPartyToLobby}
              className="flex items-center gap-2.5"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#18181B] text-xs font-bold tracking-tight text-white">
                J
              </span>
              <span className="text-sm font-semibold tracking-tight text-[#09090B]">
                Jogo
              </span>
            </button>
          ) : (
            <Link href="/" className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#18181B] text-xs font-bold tracking-tight text-white">
                J
              </span>
              <span className="text-sm font-semibold tracking-tight text-[#09090B]">
                Jogo
              </span>
            </Link>
          )}

          {title ? (
            <>
              <span className="text-zinc-300">/</span>
              <span className="truncate text-sm font-medium text-[#71717A]">
                {title}
              </span>
            </>
          ) : null}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              toggleSound();
              playGlobalSound("tap");
            }}
            title={soundEnabled ? "Silenciar audio global" : "Activar audio global"}
            aria-label={soundEnabled ? "Silenciar audio" : "Activar audio"}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 bg-white text-[#71717A] transition-colors hover:bg-zinc-50 hover:text-[#09090B]"
          >
            {soundEnabled ? (
              <Volume2 className="h-3.5 w-3.5 text-[#2563EB]" />
            ) : (
              <VolumeX className="h-3.5 w-3.5" />
            )}
          </button>

          {party ? (
            <>
              <button
                type="button"
                onClick={() => openDrawer("ranking")}
                title="Ver Ranking de la Party"
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#09090B] transition-colors hover:bg-zinc-50"
              >
                <Trophy className="h-3.5 w-3.5 text-amber-600" />
                <span className="hidden sm:inline">Ranking</span>
                {party.matchesCompleted > 0 ? (
                  <span className="rounded bg-amber-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-800">
                    {party.matchesCompleted}
                  </span>
                ) : null}
              </button>
              <button
                type="button"
                onClick={() => openDrawer("members")}
                className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50/70 px-2.5 py-1.5 text-xs font-semibold text-[#09090B] transition-colors hover:bg-blue-100/70"
              >
                <Users className="h-3.5 w-3.5 text-[#2563EB]" />
                <span className="font-mono">{party.code}</span>
                <span className="text-[#71717A]">· {party.members.length}</span>
                {party.me.isLeader ? (
                  <Crown className="h-3 w-3 text-amber-600" />
                ) : null}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => openDrawer("members")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-[#09090B] transition-colors hover:bg-zinc-50"
            >
              <Users className="h-3.5 w-3.5 text-[#2563EB]" />
              <span className="hidden sm:inline">Armar Party</span>
              <span className="sm:hidden">Party</span>
            </button>
          )}

          {onResetGame && (!party || party.me.isLeader) ? (
            <button
              type="button"
              onClick={onResetGame}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:border-zinc-300 hover:bg-zinc-50 hover:text-[#09090B]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{resetLabel}</span>
            </button>
          ) : null}
        </div>
      </div>
    </header>
  );
}
