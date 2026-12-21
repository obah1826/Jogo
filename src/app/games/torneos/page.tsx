"use client";

import { useEffect, useSyncExternalStore } from "react";
import { Loader2 } from "lucide-react";
import { TopNav } from "@/components/layout/TopNav";
import { useParty } from "@/components/party/PartyProvider";
import { BracketView } from "@/components/torneos/BracketView";
import { DraftBoard } from "@/components/torneos/DraftBoard";
import { LeagueComparison } from "@/components/torneos/LeagueComparison";
import { LobbySetup } from "@/components/torneos/LobbySetup";
import { useTorneosStore } from "@/store/torneosStore";

const emptySubscribe = () => () => {};

export default function TorneosPage() {
  const { party } = useParty();
  const hydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const phase = useTorneosStore((s) => s.phase);
  const resetToLobby = useTorneosStore((s) => s.resetToLobby);
  const resetAllSession = useTorneosStore((s) => s.resetAllSession);

  useEffect(() => {
    try {
      window.localStorage.removeItem("jogo-torneos-v4");
    } catch {
      // Ignore storage errors
    }
    return () => {
      resetAllSession();
    };
  }, [resetAllSession]);

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <TopNav
        title="Torneos & Draft"
        showBackToLobby
        onResetGame={phase !== "lobby" ? resetToLobby : undefined}
        resetLabel="Salir al configurador"
      />

      <main className="flex-1">
        {!hydrated ? (
          <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
            <div className="h-8 w-64 animate-pulse rounded-lg bg-[#E4E4E7]" />
            <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="h-80 animate-pulse rounded-xl bg-[#E4E4E7] lg:col-span-7" />
              <div className="h-80 animate-pulse rounded-xl bg-[#E4E4E7] lg:col-span-5" />
            </div>
          </div>
        ) : party && !party.me.isLeader ? (
          <LobbySetup />
        ) : phase === "loading" ? (
          <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-zinc-200 bg-white shadow-sm">
              <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" />
            </div>
            <h2 className="mt-5 text-base font-semibold text-[#09090B]">
              Preparando el Pool del Torneo…
            </h2>
            <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-[#71717A]">
              Obteniendo personajes e imágenes de las franquicias seleccionadas
              sin duplicados.
            </p>
          </div>
        ) : phase === "draft" ? (
          <DraftBoard />
        ) : phase === "comparison" ? (
          <LeagueComparison />
        ) : phase === "bracket" ? (
          <BracketView />
        ) : (
          <LobbySetup />
        )}
      </main>
    </div>
  );
}
