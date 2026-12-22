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
import { RandomNickButton } from "@/components/ui/RandomNickButton";
import { pickRandomNick } from "@/data/randomNicks";
import {
  AutoPartySessionPayload,
  saveAutoPartySession,
} from "@/lib/partyClientHelper";
import { setClientStorageItem } from "@/lib/useImpostorSync";

export default function ImpostorHubPage() {
  const router = useRouter();
  const [hostName, setHostName] = useState("");
  const [hostJoinsAsPlayer, setHostJoinsAsPlayer] = useState(true);
  const [joinCode, setJoinCode] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCreateRoom = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsCreating(true);
    const chosenName = hostJoinsAsPlayer
      ? hostName.trim() || pickRandomNick()
      : hostName.trim() || "Anfitrión";
    if (hostJoinsAsPlayer && !hostName.trim()) {
      setHostName(chosenName);
    }
    try {
      const res = await fetch("/api/impostor/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: chosenName,
          hostJoinsAsPlayer,
        }),
      });
      const data = (await res.json()) as {
        code?: string;
        hostToken?: string;
        partySession?: AutoPartySessionPayload;
        error?: string;
      };
      if (!res.ok || !data.code || !data.hostToken) {
        throw new Error(data.error || "No se pudo crear la sala.");
      }

      saveAutoPartySession(data.partySession);
      setClientStorageItem(
        `jogo-impostor-host-${data.code}`,
        data.hostToken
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
        <PartyGameBanner gameId="impostor">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-[#71717A] shadow-sm">
              <Users className="h-3.5 w-3.5 text-[#2563EB]" />
              <span>Anfitrión + Celulares · Con Pistas y Dificultad</span>
            </div>

            <h1 className="mt-4 text-3xl font-bold tracking-tight text-[#09090B]">
              El Impostor
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#71717A]">
              Crea la sala como anfitrión (puedes participar como jugador en la
              misma pantalla o usarla solo como TV). Controla los turnos de
              debate, elige dificultad y da pistas justas al impostor.
            </p>
          </div>

          {error ? (
            <div className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-[#DC2626]">
              {error}
            </div>
          ) : null}

          <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
            {/* Host Card */}
            <form
              onSubmit={handleCreateRoom}
              className="flex flex-col justify-between rounded-xl border border-zinc-200 bg-white p-6 shadow-sm"
            >
              <div>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-zinc-200 bg-[#F8FAFC] text-[#09090B]">
                  <Monitor className="h-5 w-5" />
                </div>
                <h2 className="mt-5 text-lg font-semibold tracking-tight text-[#09090B]">
                  Crear Sala (Anfitrión)
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#71717A]">
                  Genera el código QR, configura dificultad y controla los
                  turnos. Puedes activar o desactivar tu rol de jugador en el
                  lobby.
                </p>

                <div className="mt-4 space-y-3">
                  <label className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-2">
                    <div>
                      <p className="text-xs font-semibold text-[#09090B]">
                        También quiero jugar
                      </p>
                      <p className="text-[11px] text-[#71717A]">
                        Cuenta tu lugar dentro de los 3 jugadores mínimos
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={hostJoinsAsPlayer}
                      onChange={(e) => setHostJoinsAsPlayer(e.target.checked)}
                      className="h-4 w-4 rounded border-zinc-300 text-[#2563EB] focus:ring-[#2563EB]"
                    />
                  </label>

                  {hostJoinsAsPlayer ? (
                    <div>
                      <label
                        htmlFor="host-name"
                        className="block text-xs font-medium text-[#09090B]"
                      >
                        Tu nombre (o déjalo vacío para uno aleatorio)
                      </label>
                      <div className="mt-1.5 flex items-center gap-2">
                        <input
                          id="host-name"
                          type="text"
                          maxLength={20}
                          value={hostName}
                          onChange={(e) => setHostName(e.target.value)}
                          placeholder="Ej: Juanito 6 Brazos"
                          className="flex-1 rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3.5 py-2 text-sm text-[#09090B] placeholder:text-zinc-400 focus:border-[#2563EB] focus:bg-white focus:outline-none"
                        />
                        <RandomNickButton
                          currentValue={hostName}
                          onPick={setHostName}
                        />
                      </div>
                    </div>
                  ) : null}
                </div>
              </div>

              <button
                type="submit"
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
            </form>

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
        </PartyGameBanner>
      </main>
    </div>
  );
}
