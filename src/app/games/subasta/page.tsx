"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Gavel,
  Loader2,
  Plus,
  Smartphone,
} from "lucide-react";
import { TopNav } from "@/components/layout/TopNav";
import { PartyGameBanner } from "@/components/party/PartyGameBanner";
import { useParty } from "@/components/party/PartyProvider";
import {
  setClientStorageItem,
  useClientStorageItem,
} from "@/lib/useImpostorSync";

interface SavedSubastaSession {
  code: string;
  label: string;
}

export default function SubastaHubPage() {
  const router = useRouter();
  const { party } = useParty();
  const [creatorName, setCreatorName] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { value: savedSessionRaw } = useClientStorageItem(
    "jogo-subasta-last-session"
  );

  let savedSession: SavedSubastaSession | null = null;
  if (savedSessionRaw) {
    try {
      const parsed = JSON.parse(savedSessionRaw) as SavedSubastaSession;
      if (
        parsed?.code &&
        (!party || party.activeLaunch?.roomCode === parsed.code)
      ) {
        savedSession = parsed;
      }
    } catch {
      savedSession = null;
    }
  }

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (creatorName.trim().length < 2) {
      setError("Escribe tu nombre (mínimo 2 caracteres).");
      return;
    }

    setIsCreating(true);
    try {
      const res = await fetch("/api/subasta/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: creatorName }),
      });
      const data = (await res.json()) as {
        code?: string;
        playerToken?: string;
        error?: string;
      };
      if (!res.ok || !data.code || !data.playerToken) {
        throw new Error(data.error || "No se pudo crear la sala.");
      }

      setClientStorageItem(
        `jogo-subasta-player-${data.code}`,
        data.playerToken
      );
      setClientStorageItem(
        "jogo-subasta-last-session",
        JSON.stringify({
          code: data.code,
          label: `${creatorName.trim()} · Sala ${data.code}`,
        })
      );
      router.push(`/games/subasta/${data.code}`);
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
    router.push(`/games/subasta/${clean}`);
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <TopNav title="Subasta de Equipos" showBackToLobby />

      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center px-4 py-10 sm:px-6">
        <PartyGameBanner gameId="subasta" />
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-[#71717A] shadow-sm">
            <Gavel className="h-3.5 w-3.5 text-[#2563EB]" />
            <span>2 a 6 Jugadores · Draft con Presupuesto ($1000)</span>
          </div>

          <h1 className="mt-4 text-3xl font-bold tracking-tight text-[#09090B]">
            Subasta de Personajes y Equipos
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#71717A]">
            Ambos empiezan con $1000 monedas virtuales para fichar un equipo de
            5 personajes. Cada ronda sale un personaje aleatorio y pujan en
            secreto o por turnos: quien ofrece más se lo queda, pero reduce su
            presupuesto para el resto del draft.
          </p>
        </div>

        {savedSession ? (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white px-4 py-3 shadow-sm">
            <div>
              <p className="text-xs font-medium text-[#71717A]">
                Subasta reciente detectada
              </p>
              <p className="text-sm font-semibold text-[#09090B]">
                {savedSession.label}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                router.push(`/games/subasta/${savedSession.code}`)
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#09090B] transition-colors hover:bg-zinc-100"
            >
              <span>Volver a la subasta</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : null}

        {error ? (
          <div className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
            {error}
          </div>
        ) : null}

        <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
          {/* Create Room */}
          <form
            onSubmit={handleCreate}
            className="flex flex-col justify-between rounded-xl border border-zinc-200 bg-white p-6 shadow-sm"
          >
            <div>
              <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-zinc-200 bg-[#F8FAFC] text-[#09090B]">
                <Plus className="h-5 w-5" />
              </div>
              <h2 className="mt-5 text-lg font-semibold tracking-tight text-[#09090B]">
                Crear Sala de Subasta
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#71717A]">
                Elige las franquicias (Pokémon, LoL, Valorant, Dragon Ball,
                Fútbol, etc.), el modo de puja y comparte el código o QR.
              </p>

              <div className="mt-4">
                <label
                  htmlFor="subasta-creator-name"
                  className="block text-xs font-medium text-[#09090B]"
                >
                  Tu nombre
                </label>
                <input
                  id="subasta-creator-name"
                  type="text"
                  maxLength={20}
                  value={creatorName}
                  onChange={(e) => setCreatorName(e.target.value)}
                  placeholder="Ej: Tobias"
                  className="mt-1.5 w-full rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#09090B] placeholder:text-zinc-400 focus:border-[#2563EB] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isCreating || creatorName.trim().length < 2}
              className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#18181B] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-zinc-800 disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-500"
            >
              {isCreating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Creando…</span>
                </>
              ) : (
                <>
                  <span>Crear Sala</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          {/* Join Room */}
          <form
            onSubmit={handleJoin}
            className="flex flex-col justify-between rounded-xl border border-zinc-200 bg-white p-6 shadow-sm"
          >
            <div>
              <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-zinc-200 bg-blue-50/70 text-[#2563EB]">
                <Smartphone className="h-5 w-5" />
              </div>
              <h2 className="mt-5 text-lg font-semibold tracking-tight text-[#09090B]">
                Unirse a una Subasta
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#71717A]">
                Ingresa el código de 4 caracteres que te compartió tu rival para
                competir por el mejor equipo.
              </p>

              <div className="mt-4">
                <label
                  htmlFor="subasta-join-code"
                  className="block text-xs font-medium text-[#09090B]"
                >
                  Código de sala
                </label>
                <input
                  id="subasta-join-code"
                  type="text"
                  maxLength={4}
                  value={joinCode}
                  onChange={(e) =>
                    setJoinCode(
                      e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "")
                    )
                  }
                  placeholder="Ej: M8PR"
                  className="mt-1.5 w-full rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3.5 py-2.5 text-center font-mono text-lg font-bold tracking-[0.35em] text-[#09090B] uppercase placeholder:tracking-normal placeholder:font-sans placeholder:text-sm placeholder:font-normal placeholder:text-zinc-400 focus:border-[#2563EB] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={joinCode.trim().length !== 4}
              className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-500"
            >
              <span>Entrar a la Subasta</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
