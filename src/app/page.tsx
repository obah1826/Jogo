"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  ArrowUpDown,
  Clapperboard,
  Gauge,
  Gavel,
  Grid3X3,
  HelpCircle,
  Layers,
  ListOrdered,
  ScanEye,
  TrendingUp,
  Trophy,
  Users,
  Zap,
} from "lucide-react";
import { TopNav } from "@/components/layout/TopNav";

interface MinigameCard {
  id: string;
  title: string;
  description: string;
  href?: string;
  available: boolean;
  playersLabel: string;
  icon: typeof Trophy;
}

const MINIGAMES: MinigameCard[] = [
  {
    id: "torneos",
    title: "Torneos & Draft",
    description:
      "Arma ligas por turnos con tus franquicias favoritas o compite en llaves de eliminación directa 1v1.",
    href: "/games/torneos",
    available: true,
    playersLabel: "2 a 4 jugadores",
    icon: Trophy,
  },
  {
    id: "impostor",
    title: "Impostor",
    description:
      "Pantalla principal para la mesa y cada jugador en su celular con palabra secreta y votación en vivo.",
    href: "/games/impostor",
    available: true,
    playersLabel: "3 a 12 jugadores · Salas con celular",
    icon: Users,
  },
  {
    id: "quien-es",
    title: "Duelo de Preguntas (1v1)",
    description:
      "Cada jugador recibe un personaje secreto en su celular. Haz preguntas de Sí o No y adivina el del rival.",
    href: "/games/duelo",
    available: true,
    playersLabel: "2 jugadores · Salas con celular",
    icon: HelpCircle,
  },
  {
    id: "charadas",
    title: "Charadas",
    description:
      "Actúa con mímica frente al grupo o en cámara. Adivina por voz o escribiendo en tu celular antes de que acabe el reloj.",
    href: "/games/charadas",
    available: true,
    playersLabel: "2 a 12 jugadores · Online y Presencial",
    icon: Clapperboard,
  },
  {
    id: "wavelength",
    title: "Wavelength (El Dial)",
    description:
      "Da una pista conceptual entre dos extremos opuestos y logra que tu rival ubique la aguja en la zona exacta de puntos.",
    href: "/games/wavelength",
    available: true,
    playersLabel: "2 jugadores · Duelo 1v1",
    icon: Gauge,
  },
  {
    id: "silueta",
    title: "Silueta & Zoom Out",
    description:
      "Adivina el personaje desde una imagen ultra pixelada, zoom extremo o silueta. 3 intentos progresivos con puntaje decreciente.",
    href: "/games/silueta",
    available: true,
    playersLabel: "1 a 12 jugadores · Solo o Salas",
    icon: ScanEye,
  },
  {
    id: "higher-lower",
    title: "Higher or Lower",
    description:
      "Compara búsquedas en Google, ventas de juegos, taquilla, seguidores o nivel de poder y logra la racha más larga.",
    href: "/games/higher-lower",
    available: true,
    playersLabel: "1 jugador o Duelo 1v1",
    icon: TrendingUp,
  },
  {
    id: "grid",
    title: "Grid 3×3 Temático",
    description:
      "Triqui 3×3 con condiciones por fila y columna. Nombra un personaje o jugador que cumpla ambas sin repetir.",
    href: "/games/grid",
    available: true,
    playersLabel: "1 a 2 jugadores · Solo o 1v1",
    icon: Grid3X3,
  },
  {
    id: "blind-ranking",
    title: "Blind Ranking",
    description:
      "Ordena del 1 al 5 o del 1 al 10 sin saber qué viene después ni poder cambiarlo. Al final comparen el desastre.",
    href: "/games/blind-ranking",
    available: true,
    playersLabel: "1 a 12 jugadores · Solo o Salas",
    icon: ArrowUpDown,
  },
  {
    id: "subasta",
    title: "Subasta de Equipos",
    description:
      "Empiezan con $1000 virtuales para pujar en secreto o por turnos por personajes aleatorios hasta armar su equipo de 5.",
    href: "/games/subasta",
    available: true,
    playersLabel: "2 jugadores · Draft con presupuesto",
    icon: Gavel,
  },
  {
    id: "sincronia",
    title: "Sincronía Mental",
    description:
      "Conecten dos palabras en silencio mientras sus créditos se drenan cada segundo. Modo cara a cara, 2 celulares, 2 vs 2 y penitencias.",
    href: "/games/sincronia",
    available: true,
    playersLabel: "2 o 2v2 · Cara a Cara y Celulares",
    icon: Zap,
  },
  {
    id: "tier-list",
    title: "Tier List Battles",
    description:
      "Cada jugador ordena personajes o habilidades en secreto y luego defiende su ranking frente al grupo.",
    available: false,
    playersLabel: "2 a 6 jugadores",
    icon: ListOrdered,
  },
];

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <TopNav />

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-12 sm:px-6 sm:py-16">
        <motion.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: "easeOut" }}
          className="max-w-2xl"
        >
          <div className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-[#71717A] shadow-sm">
            <Layers className="h-3.5 w-3.5 text-[#2563EB]" />
            <span>Plataforma Party Local · Pass &amp; Play</span>
          </div>

          <h1 className="mt-5 text-3xl font-bold tracking-tight text-[#09090B] sm:text-4xl">
            Elige un minijuego para jugar en grupo.
          </h1>
          <p className="mt-3 text-base leading-relaxed text-[#71717A]">
            Sin cuentas ni configuraciones complejas. Selecciona un modo, pasa
            el turno en la misma pantalla y decide al ganador debatiendo cara a
            cara.
          </p>
        </motion.section>

        <section className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-2">
          {MINIGAMES.map((game, index) => {
            const Icon = game.icon;

            if (game.available && game.href) {
              return (
                <motion.div
                  key={game.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.25,
                    delay: index * 0.04,
                    ease: "easeOut",
                  }}
                >
                  <Link
                    href={game.href}
                    className="group flex h-full flex-col justify-between rounded-xl border border-zinc-200 bg-white p-6 shadow-sm transition-all duration-150 hover:border-zinc-400 hover:shadow"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-zinc-200 bg-[#F8FAFC] text-[#09090B] transition-colors group-hover:border-[#2563EB]/30 group-hover:bg-blue-50/60 group-hover:text-[#2563EB]">
                          <Icon className="h-5 w-5" />
                        </div>
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-1 text-xs font-medium text-[#2563EB]">
                          <span className="h-1.5 w-1.5 rounded-full bg-[#2563EB]" />
                          Disponible
                        </span>
                      </div>

                      <h2 className="mt-5 text-lg font-semibold tracking-tight text-[#09090B]">
                        {game.title}
                      </h2>
                      <p className="mt-2 text-sm leading-relaxed text-[#71717A]">
                        {game.description}
                      </p>
                    </div>

                    <div className="mt-6 flex items-center justify-between border-t border-zinc-100 pt-4">
                      <span className="text-xs font-medium text-[#71717A]">
                        {game.playersLabel}
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#18181B] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-[#2563EB]">
                        <span>Entrar</span>
                        <ArrowRight className="h-4 w-4" />
                      </span>
                    </div>
                  </Link>
                </motion.div>
              );
            }

            return (
              <motion.div
                key={game.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.25,
                  delay: index * 0.04,
                  ease: "easeOut",
                }}
                aria-disabled="true"
                className="flex h-full cursor-not-allowed flex-col justify-between rounded-xl border border-zinc-200/80 bg-[#F4F4F5]/75 p-6 opacity-75"
              >
                <div>
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-zinc-200 bg-white text-zinc-400">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="inline-flex items-center rounded-full border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium text-[#71717A]">
                      Próximamente
                    </span>
                  </div>

                  <h2 className="mt-5 text-lg font-semibold tracking-tight text-zinc-700">
                    {game.title}
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-[#71717A]">
                    {game.description}
                  </p>
                </div>

                <div className="mt-6 flex items-center justify-between border-t border-zinc-200/70 pt-4">
                  <span className="text-xs font-medium text-zinc-400">
                    {game.playersLabel}
                  </span>
                  <span className="text-xs font-medium text-zinc-400">
                    En desarrollo
                  </span>
                </div>
              </motion.div>
            );
          })}
        </section>
      </main>
    </div>
  );
}
