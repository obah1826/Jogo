"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Loader2,
  Monitor,
  Plus,
  Smartphone,
  Zap,
} from "lucide-react";
import { TopNav } from "@/components/layout/TopNav";
import { PartyGameBanner } from "@/components/party/PartyGameBanner";
import { useParty } from "@/components/party/PartyProvider";
import {
  setClientStorageItem,
  useClientStorageItem,
} from "@/lib/useImpostorSync";

interface SavedSincroniaSession {
  code: string;
  label: string;
}

export default function SincroniaHubPage() {
  const router = useRouter();
  const { party } = useParty();
  const [creatorName, setCreatorName] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { value: savedSessionRaw } = useClientStorageItem(
    "jogo-sincronia-last-session"
  );

  let savedSession: SavedSincroniaSession | null = null;
  if (savedSessionRaw) {
    try {
      const parsed = JSON.parse(savedSessionRaw) as SavedSincroniaSession;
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
      const res = await fetch("/api/sincronia/rooms", {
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
        `jogo-sincronia-player-${data.code}`,
        data.playerToken
      );
      setClientStorageItem(
        "jogo-sincronia-last-session",
        JSON.stringify({
          code: data.code,
          label: `${creatorName.trim()} · Sala ${data.code}`,
        })
      );
      router.push(`/games/sincronia/${data.code}`);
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
    router.push(`/games/sincronia/${clean}`);
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <TopNav title="Sincronía Mental" showBackToLobby />

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-4 py-10 sm:px-6">
        <PartyGameBanner gameId="sincronia" />
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-[#71717A] shadow-sm">
            <Zap className="h-3.5 w-3.5 text-[#2563EB]" />
            <span>Cara a Cara · 2 Celulares · Liga hasta 4 Parejas</span>
          </div>

          <h1 className="mt-4 text-3xl font-bold tracking-tight text-[#09090B]">
            Sincronía Mental (Convergencia)
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#71717A]">
            Digan una palabra al azar al mismo tiempo y busquen en silencio un
            concepto que las conecte mientras su bolsa de créditos se drena
            cada segundo. Si llegan a 0, ¡dispara penitencia!
          </p>
        </div>

        {/* Featured 1-screen Cara a Cara card */}
        <div className="mt-6 rounded-xl border border-blue-200 bg-white p-6 shadow-sm">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-blue-200 bg-blue-50 text-[#2563EB]">
                <Monitor className="h-6 w-6" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-bold tracking-tight text-[#09090B]">
                    Modo Cara a Cara (1 Pantalla)
                  </h2>
                  <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#2563EB]">
                    Sin salas · Cooperativo y 2 vs 2
                  </span>
                </div>
                <p className="mt-1 text-sm text-[#71717A]">
                  Mírense frente a frente, digan sus palabras al 3-2-1 y usen el
                  botón gigante de ¡COINCIDIMOS! Incluye Cooperativo
                  (2,000 créditos), Versus 2 vs 2 y Penitencias automáticas.
                </p>
              </div>
            </div>

            <Link
              href="/games/sincronia/local"
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-[#18181B] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-zinc-800"
            >
              <span>Jugar Cara a Cara</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        {savedSession ? (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white px-4 py-3 shadow-sm">
            <div>
              <p className="text-xs font-medium text-[#71717A]">
                Sala con celulares reciente
              </p>
              <p className="text-sm font-semibold text-[#09090B]">
                {savedSession.label}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                router.push(`/games/sincronia/${savedSession.code}`)
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#09090B] transition-colors hover:bg-zinc-100"
            >
              <span>Volver a la sala</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : null}

        {error ? (
          <div className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
            {error}
          </div>
        ) : null}

        <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2">
          {/* Create 2-phone Room */}
          <form
            onSubmit={handleCreate}
            className="flex flex-col justify-between rounded-xl border border-zinc-200 bg-white p-6 shadow-sm"
          >
            <div>
              <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-zinc-200 bg-[#F8FAFC] text-[#09090B]">
                <Plus className="h-5 w-5" />
              </div>
              <h2 className="mt-5 text-lg font-semibold tracking-tight text-[#09090B]">
                Modo 2 Celulares (Crear Sala)
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#71717A]">
                Cada uno escribe su palabra en secreto en su celular y se
                revelan al mismo tiempo para evitar copias.
              </p>

              <div className="mt-4">
                <label
                  htmlFor="sincronia-creator-name"
                  className="block text-xs font-medium text-[#09090B]"
                >
                  Tu nombre
                </label>
                <input
                  id="sincronia-creator-name"
                  type="text"
                  maxLength={20}
                  value={creatorName}
                  onChange={(e) => setCreatorName(e.target.value)}
                  placeholder="Ej: Laura"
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

          {/* Join 2-phone Room */}
          <form
            onSubmit={handleJoin}
            className="flex flex-col justify-between rounded-xl border border-zinc-200 bg-white p-6 shadow-sm"
          >
            <div>
              <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-zinc-200 bg-blue-50/70 text-[#2563EB]">
                <Smartphone className="h-5 w-5" />
              </div>
              <h2 className="mt-5 text-lg font-semibold tracking-tight text-[#09090B]">
                Unirse con Código
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#71717A]">
                Ingresa el código de 4 caracteres para conectar tu celular y
                jugar sincronía en paralelo.
              </p>

              <div className="mt-4">
                <label
                  htmlFor="sincronia-join-code"
                  className="block text-xs font-medium text-[#09090B]"
                >
                  Código de sala
                </label>
                <input
                  id="sincronia-join-code"
                  type="text"
                  maxLength={4}
                  value={joinCode}
                  onChange={(e) =>
                    setJoinCode(
                      e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "")
                    )
                  }
                  placeholder="Ej: X4PL"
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
