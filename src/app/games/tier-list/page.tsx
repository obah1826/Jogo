"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ListOrdered,
  Loader2,
  Play,
  Users,
} from "lucide-react";
import { TopNav } from "@/components/layout/TopNav";
import { PartyGameBanner } from "@/components/party/PartyGameBanner";
import { setClientStorageItem } from "@/lib/useImpostorSync";
import { playGlobalSound } from "@/lib/globalAudio";

export default function TierListHubPage() {
  const router = useRouter();
  const [creatorName, setCreatorName] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      setCreatorName("");
      setJoinCode("");
      setError(null);
    };
  }, []);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmed = creatorName.trim();
    if (trimmed.length < 2) {
      setError("Escribe un nombre de al menos 2 caracteres.");
      return;
    }

    setIsCreating(true);
    try {
      const res = await fetch("/api/tier-list/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });
      const data = (await res.json()) as {
        code?: string;
        playerToken?: string;
        error?: string;
      };
      if (!res.ok || !data.code || !data.playerToken) {
        throw new Error(data.error || "No se pudo crear la sala.");
      }

      playGlobalSound("tap");
      setClientStorageItem(
        `jogo-tier-list-player-${data.code}`,
        data.playerToken
      );
      router.push(`/games/tier-list/${data.code}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error creando la sala.");
      setIsCreating(false);
    }
  };

  const handleJoin = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const clean = joinCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (clean.length !== 4) {
      setError("El código de sala debe tener 4 caracteres.");
      return;
    }
    playGlobalSound("tap");
    router.push(`/games/tier-list/${clean}`);
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <TopNav title="Tier List Battles" showBackToLobby />

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-4 py-10 sm:px-6">
        <PartyGameBanner gameId="tier_list" />

        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-[#71717A] shadow-sm">
            <ListOrdered className="h-3.5 w-3.5 text-[#2563EB]" />
            <span>2 a 8 Jugadores · Secreto, Debate y Votación</span>
          </div>

          <h1 className="mt-4 text-3xl font-bold tracking-tight text-[#09090B]">
            Tier List Battles
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#71717A]">
            Todos reciben los mismos personajes u objetos, los clasifican en
            secreto del tier S al D y luego defienden su tablero cara a cara
            antes de votar al mejor ranking.
          </p>
        </div>

        <div className="mt-7 grid grid-cols-1 gap-5 md:grid-cols-2">
          {/* Create Room */}
          <form
            onSubmit={handleCreate}
            className="flex flex-col justify-between rounded-xl border border-zinc-200 bg-white p-6 shadow-sm"
          >
            <div>
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-200 bg-[#F8FAFC] text-[#09090B]">
                <Play className="h-4 w-4 text-[#2563EB]" />
              </div>
              <h2 className="mt-4 text-lg font-bold tracking-tight text-[#09090B]">
                Crear Sala de Batalla
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#71717A]">
                Elige la temática, cantidad de elementos (6, 8 o 10) y el
                criterio de evaluación para todo el grupo.
              </p>

              <label className="mt-5 block text-xs font-semibold text-[#09090B]">
                Tu nombre
              </label>
              <input
                type="text"
                maxLength={20}
                value={creatorName}
                onChange={(e) => setCreatorName(e.target.value)}
                placeholder="Ej. Tobias"
                className="mt-1.5 w-full rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-2.5 text-sm text-[#09090B] placeholder:text-zinc-400 focus:border-[#2563EB] focus:bg-white focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={isCreating}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#18181B] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-zinc-800 disabled:opacity-60"
            >
              {isCreating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ArrowRight className="h-4 w-4" />
              )}
              <span>Crear Sala</span>
            </button>
          </form>

          {/* Join Room */}
          <form
            onSubmit={handleJoin}
            className="flex flex-col justify-between rounded-xl border border-zinc-200 bg-white p-6 shadow-sm"
          >
            <div>
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-200 bg-[#F8FAFC] text-[#09090B]">
                <Users className="h-4 w-4 text-[#2563EB]" />
              </div>
              <h2 className="mt-4 text-lg font-bold tracking-tight text-[#09090B]">
                Unirme con Código
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#71717A]">
                Ingresa el código de 4 caracteres compartido por el anfitrión o
                escanea el código QR.
              </p>

              <label className="mt-5 block text-xs font-semibold text-[#09090B]">
                Código de Sala
              </label>
              <input
                type="text"
                maxLength={4}
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="Ej. K9M2"
                className="mt-1.5 w-full rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-2.5 font-mono text-sm uppercase tracking-widest text-[#09090B] placeholder:font-sans placeholder:normal-case placeholder:tracking-normal placeholder:text-zinc-400 focus:border-[#2563EB] focus:bg-white focus:outline-none"
              />
            </div>

            <button
              type="submit"
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-zinc-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#09090B] transition-colors hover:bg-zinc-50"
            >
              <span>Entrar a la Sala</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        </div>

        {error ? (
          <div className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
            {error}
          </div>
        ) : null}
      </main>
    </div>
  );
}
