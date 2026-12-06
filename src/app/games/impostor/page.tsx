"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Loader2,
  Monitor,
  Smartphone,
  Users,
} from "lucide-react";
import { TopNav } from "@/components/layout/TopNav";
import { PartyGameBanner } from "@/components/party/PartyGameBanner";
import { useParty } from "@/components/party/PartyProvider";
import {
  setClientStorageItem,
  useClientStorageItem,
} from "@/lib/useImpostorSync";

interface SavedSession {
  role: "host" | "player";
  code: string;
  label: string;
}

export default function ImpostorHubPage() {
  const router = useRouter();
  const { party } = useParty();
  const [joinCode, setJoinCode] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { value: savedSessionRaw } = useClientStorageItem(
    "jogo-impostor-last-session"
  );

  let savedSession: SavedSession | null = null;
  if (savedSessionRaw) {
    try {
      const parsed = JSON.parse(savedSessionRaw) as SavedSession;
      if (
        parsed?.code &&
        parsed?.role &&
        (!party || party.activeLaunch?.roomCode === parsed.code)
      ) {
        savedSession = parsed;
      }
    } catch {
      savedSession = null;
    }
  }

  const handleCreateRoom = async () => {
    setError(null);
    setIsCreating(true);
    try {
      const res = await fetch("/api/impostor/rooms", { method: "POST" });
      const data = (await res.json()) as {
        code?: string;
        hostToken?: string;
        error?: string;
      };
      if (!res.ok || !data.code || !data.hostToken) {
        throw new Error(data.error || "No se pudo crear la sala.");
      }

      setClientStorageItem(
        `jogo-impostor-host-${data.code}`,
        data.hostToken
      );
      setClientStorageItem(
        "jogo-impostor-last-session",
        JSON.stringify({
          role: "host",
          code: data.code,
          label: `Anfitrión · Sala ${data.code}`,
        })
      );
      router.push(`/games/impostor/host/${data.code}`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error creando la sala."
      );
      setIsCreating(false);
    }
  };

  const handleJoinSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const clean = joinCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (clean.length !== 4) {
      setError("El código de sala debe tener exactamente 4 caracteres.");
      return;
    }
    router.push(`/games/impostor/play/${clean}`);
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <TopNav title="Impostor" showBackToLobby />

      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center px-4 py-10 sm:px-6">
        <PartyGameBanner gameId="impostor" />
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-[#71717A] shadow-sm">
            <Users className="h-3.5 w-3.5 text-[#2563EB]" />
            <span>Pantalla Principal + Celulares · Salas Temporales</span>
          </div>

          <h1 className="mt-4 text-3xl font-bold tracking-tight text-[#09090B]">
            El Impostor
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#71717A]">
            Abre la sala en un computador o televisor para proyectar los turnos,
            temporizador y votaciones. Cada jugador entra desde su celular para
            ver su palabra secreta y votar en privado.
          </p>
        </div>

        {savedSession ? (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white px-4 py-3 shadow-sm">
            <div>
              <p className="text-xs font-medium text-[#71717A]">
                Sesión reciente detectada
              </p>
              <p className="text-sm font-semibold text-[#09090B]">
                {savedSession.label}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                router.push(
                  savedSession.role === "host"
                    ? `/games/impostor/host/${savedSession.code}`
                    : `/games/impostor/play/${savedSession.code}`
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#09090B] transition-colors hover:border-zinc-300 hover:bg-zinc-100"
            >
              <span>Volver a la sala</span>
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
          {/* Host Card */}
          <div className="flex flex-col justify-between rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
            <div>
              <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-zinc-200 bg-[#F8FAFC] text-[#09090B]">
                <Monitor className="h-5 w-5" />
              </div>
              <h2 className="mt-5 text-lg font-semibold tracking-tight text-[#09090B]">
                Crear Sala (Pantalla Principal)
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#71717A]">
                Ideal para el computador, TV o compartir pantalla. Genera el
                código QR, gestiona rondas, expulsiones y muestra los votos.
              </p>
            </div>

            <button
              type="button"
              onClick={handleCreateRoom}
              disabled={isCreating}
              className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#18181B] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isCreating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Creando sala…</span>
                </>
              ) : (
                <>
                  <span>Crear Nueva Sala</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>

          {/* Join Player Card */}
          <form
            onSubmit={handleJoinSubmit}
            className="flex flex-col justify-between rounded-xl border border-zinc-200 bg-white p-6 shadow-sm"
          >
            <div>
              <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-zinc-200 bg-blue-50/70 text-[#2563EB]">
                <Smartphone className="h-5 w-5" />
              </div>
              <h2 className="mt-5 text-lg font-semibold tracking-tight text-[#09090B]">
                Unirse desde Celular
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#71717A]">
                Ingresa el código de 4 caracteres que aparece en la pantalla
                principal o escanea el código QR.
              </p>

              <div className="mt-4">
                <label
                  htmlFor="room-code"
                  className="block text-xs font-medium text-[#09090B]"
                >
                  Código de sala
                </label>
                <input
                  id="room-code"
                  type="text"
                  maxLength={4}
                  value={joinCode}
                  onChange={(e) =>
                    setJoinCode(
                      e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "")
                    )
                  }
                  placeholder="Ej: K7MP"
                  className="mt-1.5 w-full rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3.5 py-2.5 text-center font-mono text-lg font-bold tracking-[0.35em] text-[#09090B] uppercase placeholder:tracking-normal placeholder:font-sans placeholder:text-sm placeholder:font-normal placeholder:text-zinc-400 focus:border-[#2563EB] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={joinCode.trim().length !== 4}
              className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-500"
            >
              <span>Entrar a la Sala</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
