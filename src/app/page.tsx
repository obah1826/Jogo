"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  ArrowRight,
  ArrowUpDown,
  Brush,
  Clapperboard,
  Crown,
  Flame,
  Gauge,
  Gavel,
  Grid3X3,
  Hash,
  HelpCircle,
  Keyboard,
  Layers,
  ListOrdered,
  Lock,
  Monitor,
  Play,
  ScanEye,
  Shuffle,
  Smartphone,
  Spade,
  TrendingUp,
  Trophy,
  Tv,
  Users,
  Wine,
  Zap,
} from "lucide-react";
import { TopNav } from "@/components/layout/TopNav";
import { useParty } from "@/components/party/PartyProvider";
import { playGlobalSound } from "@/lib/globalAudio";
import { PartyGameId, SingleScreenGameId } from "@/lib/partyTypes";

type LobbyModeTag = "1 Pantalla" | "TV + Celulares" | "Online";
type LobbyFilterId =
  | "all"
  | "1p"
  | "2p"
  | "group"
  | "local_screen"
  | "tv_phones"
  | "online";

interface MinigameCard {
  id: string;
  partyGameId?: PartyGameId;
  singleScreenGameId?: SingleScreenGameId;
  title: string;
  description: string;
  href?: string;
  available: boolean;
  playersLabel: string;
  modeTags: LobbyModeTag[];
  minPlayers: number;
  maxPlayers: number;
  icon: typeof Trophy;
}

const MINIGAMES: MinigameCard[] = [
  {
    id: "torneos",
    singleScreenGameId: "torneos",
    title: "Torneos & Draft",
    description:
      "Arma tu alineación ideal o ligas por turnos con tus franquicias favoritas y compite en llaves de eliminación directa 1v1.",
    href: "/games/torneos",
    available: true,
    playersLabel: "1 a 4 jugadores · Solo o Grupo",
    modeTags: ["1 Pantalla"],
    minPlayers: 1,
    maxPlayers: 4,
    icon: Trophy,
  },
  {
    id: "impostor",
    partyGameId: "impostor",
    title: "Impostor",
    description:
      "Pantalla principal para la mesa y cada jugador en su celular con palabra secreta y votación en vivo.",
    href: "/games/impostor",
    available: true,
    playersLabel: "3 a 12 jugadores · Salas con celular",
    modeTags: ["TV + Celulares", "Online"],
    minPlayers: 3,
    maxPlayers: 12,
    icon: Users,
  },
  {
    id: "quien-es",
    partyGameId: "duelo",
    title: "Duelo de Preguntas",
    description:
      "Cada jugador recibe un personaje secreto en su celular. Haz preguntas de Sí o No en Todos contra Todos o por Equipos.",
    href: "/games/duelo",
    available: true,
    playersLabel: "2 a 8 jugadores · FFA o Equipos",
    modeTags: ["Online"],
    minPlayers: 2,
    maxPlayers: 8,
    icon: HelpCircle,
  },
  {
    id: "charadas",
    partyGameId: "charadas",
    title: "Charadas",
    description:
      "Actúa con mímica frente al grupo o en cámara. Adivina por voz o escribiendo en tu celular antes de que acabe el reloj.",
    href: "/games/charadas",
    available: true,
    playersLabel: "2 a 12 jugadores · Online y Presencial",
    modeTags: ["TV + Celulares", "Online"],
    minPlayers: 2,
    maxPlayers: 12,
    icon: Clapperboard,
  },
  {
    id: "wavelength",
    partyGameId: "wavelength",
    title: "Wavelength (El Dial)",
    description:
      "Da una pista conceptual entre dos extremos opuestos y logra que el grupo ubique la aguja en la zona exacta de puntos.",
    href: "/games/wavelength",
    available: true,
    playersLabel: "2 a 12 jugadores · Coop, FFA y Equipos",
    modeTags: ["Online", "TV + Celulares"],
    minPlayers: 2,
    maxPlayers: 12,
    icon: Gauge,
  },
  {
    id: "silueta",
    partyGameId: "silueta",
    title: "Silueta & Zoom Out",
    description:
      "Adivina el personaje desde una imagen ultra pixelada, zoom extremo o silueta. 3 intentos progresivos con puntaje decreciente.",
    href: "/games/silueta",
    available: true,
    playersLabel: "1 a 12 jugadores · Solo o Salas",
    modeTags: ["1 Pantalla", "TV + Celulares", "Online"],
    minPlayers: 1,
    maxPlayers: 12,
    icon: ScanEye,
  },
  {
    id: "higher-lower",
    partyGameId: "higher_lower",
    title: "Higher or Lower",
    description:
      "Compara búsquedas en Google, ventas de juegos, taquilla, seguidores, nivel de poder o modo Mixto y logra la racha más larga.",
    href: "/games/higher-lower",
    available: true,
    playersLabel: "1 a 12 jugadores · Solo, FFA o Equipos",
    modeTags: ["1 Pantalla", "Online"],
    minPlayers: 1,
    maxPlayers: 12,
    icon: TrendingUp,
  },
  {
    id: "grid",
    partyGameId: "grid",
    title: "Grid 3×3 Temático",
    description:
      "Triqui 3×3 con condiciones por fila y columna. Nombra un personaje o jugador que cumpla ambas sin repetir.",
    href: "/games/grid",
    available: true,
    playersLabel: "1 a 8 jugadores · Solo, FFA o Equipos",
    modeTags: ["1 Pantalla", "Online"],
    minPlayers: 1,
    maxPlayers: 8,
    icon: Grid3X3,
  },
  {
    id: "blind-ranking",
    partyGameId: "blind_ranking",
    title: "Blind Ranking",
    description:
      "Ordena del 1 al 5 o del 1 al 10 sin saber qué viene después ni poder cambiarlo. Al final comparen el desastre.",
    href: "/games/blind-ranking",
    available: true,
    playersLabel: "1 a 12 jugadores · Solo o Salas",
    modeTags: ["1 Pantalla", "Online"],
    minPlayers: 1,
    maxPlayers: 12,
    icon: ArrowUpDown,
  },
  {
    id: "subasta",
    partyGameId: "subasta",
    title: "Subasta de Equipos",
    description:
      "Empiezan con $1.000 virtuales para pujar en secreto o por turnos por personajes aleatorios hasta armar su equipo de 5.",
    href: "/games/subasta",
    available: true,
    playersLabel: "2 a 6 jugadores · Draft con presupuesto",
    modeTags: ["Online"],
    minPlayers: 2,
    maxPlayers: 6,
    icon: Gavel,
  },
  {
    id: "sincronia",
    partyGameId: "sincronia",
    title: "Sincronía Mental",
    description:
      "Conecten dos palabras en silencio mientras sus créditos se drenan o compitan por puntos hasta 4 parejas contrarreloj.",
    href: "/games/sincronia",
    available: true,
    playersLabel: "2 jugadores o hasta 4 parejas",
    modeTags: ["1 Pantalla", "Online"],
    minPlayers: 2,
    maxPlayers: 8,
    icon: Zap,
  },
  {
    id: "tier-list",
    partyGameId: "tier_list",
    title: "Tier List Battles",
    description:
      "Clasifica personajes u objetos del tier S al D en solitario o en secreto con amigos, defiende tu tablero y vota por el mejor.",
    href: "/games/tier-list",
    available: true,
    playersLabel: "1 a 8 jugadores · Solo o Salas",
    modeTags: ["1 Pantalla", "Online", "TV + Celulares"],
    minPlayers: 1,
    maxPlayers: 8,
    icon: ListOrdered,
  },
  {
    id: "bomba",
    partyGameId: "bomba",
    title: "Bomba de Palabras",
    description:
      "Di o escribe palabras válidas antes de que la mecha oculta estalle. Reta tu récord en solitario o pásala hasta el último sobreviviente.",
    href: "/games/bomba",
    available: true,
    playersLabel: "1 a 10 jugadores · Solo, Pass & Play u Online",
    modeTags: ["1 Pantalla", "Online"],
    minPlayers: 1,
    maxPlayers: 10,
    icon: Flame,
  },
  {
    id: "falso-artista",
    title: "El Falso Artista (Draw & Bluff)",
    description:
      "Todos dibujan por turnos sobre un lienzo compartido excepto 1 impostor que no conoce la palabra secreta. ¡Descúbranlo por sus trazos!",
    available: false,
    playersLabel: "3 a 8 jugadores · Lienzo en vivo",
    modeTags: ["TV + Celulares", "Online"],
    minPlayers: 3,
    maxPlayers: 8,
    icon: Brush,
  },
  {
    id: "adivina-cifra",
    partyGameId: "cifra",
    title: "Adivina la Cifra (Wits & Wagers)",
    description:
      "Pon a prueba tu precisión numérica en solitario o juega en grupo apostando fichas al valor más cercano sin pasarse.",
    href: "/games/cifra",
    available: true,
    playersLabel: "1 a 10 jugadores · Solo o Apuestas Online",
    modeTags: ["1 Pantalla", "TV + Celulares", "Online"],
    minPlayers: 1,
    maxPlayers: 10,
    icon: Hash,
  },
  {
    id: "ruleta-beber",
    singleScreenGameId: "ruleta_beber",
    title: "Ruleta de Beber",
    description:
      "180 cartas curadas entre Verdades, Retos, Votaciones, Yo Nunca, Bombas con reloj y Maldiciones temporales con 3 niveles de picante.",
    href: "/games/ruleta-beber",
    available: true,
    playersLabel: "2 a 12 jugadores · Ruleta y Maldiciones",
    modeTags: ["1 Pantalla"],
    minPlayers: 2,
    maxPlayers: 12,
    icon: Wine,
  },
  {
    id: "basta",
    partyGameId: "basta",
    title: "Basta! (Tablero de Letras)",
    description:
      "Di o escribe una palabra de la categoría y bloquea su letra inicial antes de que el reloj llegue a cero. Juega en 1 pantalla o en salas online.",
    href: "/games/basta",
    available: true,
    playersLabel: "2 a 12 jugadores · 1 Pantalla u Online",
    modeTags: ["1 Pantalla", "TV + Celulares", "Online"],
    minPlayers: 2,
    maxPlayers: 12,
    icon: Keyboard,
  },
  {
    id: "veintiuno",
    partyGameId: "veintiuno",
    title: "21 (Blackjack)",
    description:
      "Apuesta tus créditos en salas online o contra la Banca, elige si tu As vale 1 u 11 y acércate a 21 sin pasarte. Modo Contra la Banca o Pozo Común.",
    href: "/games/veintiuno",
    available: true,
    playersLabel: "1 a 8 jugadores · Solo o Salas Online",
    modeTags: ["1 Pantalla", "TV + Celulares", "Online"],
    minPlayers: 1,
    maxPlayers: 8,
    icon: Spade,
  },
];

const FILTER_CHIPS: Array<{ id: LobbyFilterId; label: string }> = [
  { id: "all", label: "Todos" },
  { id: "1p", label: "1 Jugador (Solo)" },
  { id: "2p", label: "2 Jugadores" },
  { id: "group", label: "Grupo (3–12)" },
  { id: "local_screen", label: "1 Pantalla" },
  { id: "tv_phones", label: "TV + Celulares" },
  { id: "online", label: "Online" },
];

function ModeBadge({ tag }: { tag: LobbyModeTag }) {
  const Icon =
    tag === "1 Pantalla"
      ? Monitor
      : tag === "TV + Celulares"
        ? Tv
        : Smartphone;
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-[#F8FAFC] px-2 py-0.5 text-[11px] font-medium text-[#71717A]">
      <Icon className="h-3 w-3 text-[#71717A]" />
      <span>{tag}</span>
    </span>
  );
}

export default function HomePage() {
  const router = useRouter();
  const {
    party,
    isActing,
    openDrawer,
    launchGameWithParty,
    launchSingleScreenWithParty,
    jumpToActivePartyRoom,
    sendPartyAction,
  } = useParty();
  const [activeFilter, setActiveFilter] = useState<LobbyFilterId>("all");

  const effectiveFilter: LobbyFilterId =
    party && activeFilter === "1p" ? "all" : activeFilter;

  const filteredGames = useMemo(() => {
    return MINIGAMES.filter((game) => {
      switch (effectiveFilter) {
        case "all":
          return true;
        case "1p":
          return game.minPlayers === 1;
        case "2p":
          return game.minPlayers <= 2 && game.maxPlayers >= 2;
        case "group":
          return game.maxPlayers >= 3;
        case "local_screen":
          return game.modeTags.includes("1 Pantalla");
        case "tv_phones":
          return game.modeTags.includes("TV + Celulares");
        case "online":
          return game.modeTags.includes("Online");
        default:
          return true;
      }
    });
  }, [effectiveFilter]);

  const handleSurprisePick = () => {
    if (party && !party.me.isLeader) return;

    if (party && party.me.isLeader) {
      const count = party.members.length;
      // When 2+ devices are connected in a Party, prefer multi-device games so everyone plays on their phone
      const multiPool = filteredGames.filter(
        (g) => g.available && g.partyGameId && count >= 1 && count <= g.maxPlayers
      );
      const allPartyPool = filteredGames.filter(
        (g) =>
          g.available &&
          (g.partyGameId || g.singleScreenGameId) &&
          count >= g.minPlayers &&
          count <= g.maxPlayers
      );
      const fallbackPool = MINIGAMES.filter(
        (g) => g.available && g.partyGameId
      );
      const candidates =
        count >= 2 && multiPool.length > 0
          ? multiPool
          : allPartyPool.length > 0
            ? allPartyPool
            : fallbackPool;
      if (candidates.length === 0) return;

      const arr = new Uint32Array(1);
      crypto.getRandomValues(arr);
      const chosen = candidates[arr[0] % candidates.length];
      playGlobalSound("tap");
      if (chosen.partyGameId) {
        launchGameWithParty(chosen.partyGameId);
      } else if (chosen.singleScreenGameId) {
        launchSingleScreenWithParty(chosen.singleScreenGameId);
      }
      return;
    }

    const pool = filteredGames.filter((g) => g.available && g.href);
    const fallback = MINIGAMES.filter((g) => g.available && g.href);
    const candidates = pool.length > 0 ? pool : fallback;
    if (candidates.length === 0) return;
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    const chosen = candidates[arr[0] % candidates.length];
    playGlobalSound("tap");
    if (chosen.href) {
      router.push(chosen.href);
    }
  };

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

        {/* Persistent Party Bar on Home */}
        <section className="mt-7 rounded-xl border border-zinc-200 bg-white p-4 shadow-sm sm:px-5">
          {party ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB]">
                    <Users className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-bold text-[#09090B]">
                        Party <span className="font-mono">{party.code}</span> ·{" "}
                        {party.members.length} jugador(es)
                      </p>
                      <span className="inline-flex items-center gap-1 rounded bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                        <Crown className="h-3 w-3" />
                        <span>Líder: {party.leaderName}</span>
                      </span>
                    </div>
                    <p className="text-xs text-[#71717A]">
                      {party.me.isLeader
                        ? "Haz clic en cualquier juego para abrirlo con toda tu Party sin volver a invitar."
                        : `Modo grupo activo: solo ${party.leaderName} elige el próximo juego para mover a todos juntos.`}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {party.scoreboard[0] && party.scoreboard[0].points > 0 ? (
                    <button
                      type="button"
                      onClick={() => openDrawer("ranking")}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100/70"
                    >
                      <Trophy className="h-3.5 w-3.5 text-amber-600" />
                      <span>
                        1° {party.scoreboard[0].name} (
                        {party.scoreboard[0].points} pts)
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => openDrawer("ranking")}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-[#09090B] hover:bg-zinc-50"
                    >
                      <Trophy className="h-3.5 w-3.5 text-amber-600" />
                      <span>Ranking</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => openDrawer("members")}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3.5 py-2 text-xs font-semibold text-[#09090B] hover:bg-zinc-100"
                  >
                    <Users className="h-3.5 w-3.5 text-[#2563EB]" />
                    <span>Gestionar Party</span>
                  </button>
                </div>
              </div>

              {/* Active Game Banner on Home so nobody ever gets stranded */}
              {party.activeLaunch ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50/60 px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    <Monitor className="h-4 w-4 shrink-0 text-[#2563EB]" />
                    <div className="text-xs">
                      {party.activeLaunch.mode === "single_screen" ? (
                        <p className="font-semibold text-[#09090B]">
                          Jugando en 1 Pantalla:{" "}
                          <span className="text-[#2563EB]">
                            {party.activeLaunch.gameTitle}
                          </span>{" "}
                          (en el dispositivo de {party.leaderName})
                        </p>
                      ) : (
                        <p className="font-semibold text-[#09090B]">
                          Sala activa de la Party:{" "}
                          <span className="text-[#2563EB]">
                            {party.activeLaunch.gameTitle}
                          </span>{" "}
                          · Código{" "}
                          <span className="font-mono">
                            {party.activeLaunch.roomCode}
                          </span>
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {party.activeLaunch.mode === "single_screen" ? (
                      party.me.isLeader ? (
                        <>
                          <button
                            type="button"
                            onClick={jumpToActivePartyRoom}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#18181B] px-3 py-1.5 text-xs font-semibold text-white hover:bg-zinc-800"
                          >
                            <Play className="h-3 w-3" />
                            <span>Abrir pantalla</span>
                          </button>
                          <button
                            type="button"
                            disabled={isActing}
                            onClick={() =>
                              sendPartyAction({ type: "return_to_lobby" })
                            }
                            className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-[#71717A] hover:text-[#09090B]"
                          >
                            Finalizar
                          </button>
                        </>
                      ) : (
                        <span className="text-[11px] font-medium text-[#71717A]">
                          Mira la pantalla de {party.leaderName}
                        </span>
                      )
                    ) : party.myAssignment ? (
                      <button
                        type="button"
                        onClick={jumpToActivePartyRoom}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                      >
                        <Play className="h-3 w-3" />
                        <span>Volver a la sala</span>
                      </button>
                    ) : null}
                  </div>
                </div>
              ) : null}
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-zinc-200 bg-[#F8FAFC] text-[#09090B]">
                  <Users className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-[#09090B]">
                    ¿Van a jugar en grupo o tienes un código?
                  </p>
                  <p className="text-xs text-[#71717A]">
                    Crea una Party en 1 clic o ingresa cualquier código de 4
                    letras (de Party o de una sala de juego) para entrar directo.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => openDrawer("members")}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#18181B] px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800"
              >
                <Users className="h-3.5 w-3.5" />
                <span>Crear Party o Entrar con Código</span>
              </button>
            </div>
          )}
        </section>

        {/* Quick Filters + Random Selector */}
        <section className="mt-7 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {FILTER_CHIPS.map((chip) => {
              const lockedSolo = Boolean(party && chip.id === "1p");
              const active = effectiveFilter === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  disabled={lockedSolo}
                  title={
                    lockedSolo
                      ? "Sal de la Party para jugar en modo 1 Jugador (Solo)"
                      : undefined
                  }
                  onClick={() => {
                    if (lockedSolo) return;
                    playGlobalSound("tap");
                    setActiveFilter(chip.id);
                  }}
                  className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                    lockedSolo
                      ? "cursor-not-allowed border-zinc-200 bg-zinc-100 text-zinc-400 opacity-70"
                      : active
                        ? "border-[#18181B] bg-[#18181B] text-white"
                        : "border-zinc-200 bg-white text-[#71717A] hover:text-[#09090B]"
                  }`}
                >
                  {lockedSolo ? <Lock className="h-3 w-3" /> : null}
                  <span>{chip.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            disabled={isActing || Boolean(party && !party.me.isLeader)}
            onClick={handleSurprisePick}
            title={
              party && !party.me.isLeader
                ? `Solo ${party.leaderName} (líder) puede elegir juego para la Party`
                : "Elegir un juego al azar"
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#09090B] shadow-sm transition-colors hover:border-[#2563EB] hover:bg-blue-50/50 disabled:cursor-not-allowed disabled:opacity-55"
          >
            {party && !party.me.isLeader ? (
              <Lock className="h-3.5 w-3.5 text-[#71717A]" />
            ) : (
              <Shuffle className="h-3.5 w-3.5 text-[#2563EB]" />
            )}
            <span>
              {party && !party.me.isLeader
                ? `Elige ${party.leaderName}`
                : "¿Qué jugamos?"}
            </span>
          </button>
        </section>

        <section className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2">
          {filteredGames.map((game, index) => {
            const Icon = game.icon;

            if (game.available && game.href) {
              const isLeaderInParty = Boolean(party?.me.isLeader);
              const isNonLeaderInParty = Boolean(party && !party.me.isLeader);
              const isCurrentPartyGame = Boolean(
                party?.activeLaunch &&
                  (party.activeLaunch.gameId === game.partyGameId ||
                    party.activeLaunch.gameId === game.singleScreenGameId)
              );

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
                  {isLeaderInParty &&
                  (game.partyGameId || game.singleScreenGameId) ? (
                    <button
                      type="button"
                      disabled={isActing}
                      onClick={() => {
                        if (game.partyGameId) {
                          launchGameWithParty(game.partyGameId);
                        } else if (game.singleScreenGameId) {
                          launchSingleScreenWithParty(game.singleScreenGameId);
                        }
                      }}
                      className="group flex h-full w-full flex-col justify-between rounded-xl border border-zinc-200 bg-white p-6 text-left shadow-sm transition-all duration-150 hover:border-[#2563EB] hover:shadow disabled:opacity-60"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-zinc-200 bg-[#F8FAFC] text-[#09090B] transition-colors group-hover:border-[#2563EB]/30 group-hover:bg-blue-50/60 group-hover:text-[#2563EB]">
                            <Icon className="h-5 w-5" />
                          </div>
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-1 text-xs font-medium text-[#2563EB]">
                            <span className="h-1.5 w-1.5 rounded-full bg-[#2563EB]" />
                            {game.singleScreenGameId
                              ? "1 Pantalla (Party)"
                              : `Party lista (${party?.members.length})`}
                          </span>
                        </div>

                        <h2 className="mt-5 text-lg font-semibold tracking-tight text-[#09090B]">
                          {game.title}
                        </h2>
                        <p className="mt-2 text-sm leading-relaxed text-[#71717A]">
                          {game.description}
                        </p>
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {game.modeTags.map((tag) => (
                            <ModeBadge key={tag} tag={tag} />
                          ))}
                        </div>
                      </div>

                      <div className="mt-6 flex items-center justify-between border-t border-zinc-100 pt-4">
                        <span className="text-xs font-medium text-[#71717A]">
                          {game.playersLabel}
                        </span>
                        <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#2563EB] transition-transform duration-150 group-hover:translate-x-0.5">
                          <span>
                            {game.singleScreenGameId
                              ? "Abrir en mi pantalla"
                              : "Abrir con Party"}
                          </span>
                          <ArrowRight className="h-4 w-4" />
                        </span>
                      </div>
                    </button>
                  ) : isNonLeaderInParty ? (
                    isCurrentPartyGame && party?.myAssignment ? (
                      <button
                        type="button"
                        onClick={jumpToActivePartyRoom}
                        className="group flex h-full w-full flex-col justify-between rounded-xl border border-[#2563EB] bg-blue-50/30 p-6 text-left shadow-sm transition-all"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-4">
                            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-blue-200 bg-white text-[#2563EB]">
                              <Icon className="h-5 w-5" />
                            </div>
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#2563EB] px-2.5 py-1 text-xs font-semibold text-white">
                              Sala en curso
                            </span>
                          </div>
                          <h2 className="mt-5 text-lg font-semibold tracking-tight text-[#09090B]">
                            {game.title}
                          </h2>
                          <p className="mt-2 text-sm leading-relaxed text-[#71717A]">
                            {game.description}
                          </p>
                        </div>
                        <div className="mt-6 flex items-center justify-between border-t border-blue-100 pt-4">
                          <span className="text-xs font-medium text-[#71717A]">
                            Sala {party.activeLaunch?.roomCode}
                          </span>
                          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#2563EB]">
                            <span>Volver a la sala</span>
                            <ArrowRight className="h-4 w-4" />
                          </span>
                        </div>
                      </button>
                    ) : (
                      <div
                        aria-disabled="true"
                        className="flex h-full flex-col justify-between rounded-xl border border-zinc-200 bg-white/80 p-6 opacity-80"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-4">
                            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-zinc-200 bg-[#F8FAFC] text-[#71717A]">
                              <Icon className="h-5 w-5" />
                            </div>
                            <span className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-medium text-[#71717A]">
                              <Lock className="h-3 w-3" />
                              <span>En Party</span>
                            </span>
                          </div>

                          <h2 className="mt-5 text-lg font-semibold tracking-tight text-[#09090B]">
                            {game.title}
                          </h2>
                          <p className="mt-2 text-sm leading-relaxed text-[#71717A]">
                            {game.description}
                          </p>
                          <div className="mt-3 flex flex-wrap gap-1.5">
                            {game.modeTags.map((tag) => (
                              <ModeBadge key={tag} tag={tag} />
                            ))}
                          </div>
                        </div>

                        <div className="mt-6 flex items-center justify-between border-t border-zinc-100 pt-4">
                          <span className="text-xs font-medium text-[#71717A]">
                            {game.playersLabel}
                          </span>
                          <span className="text-xs font-medium text-[#71717A]">
                            {isCurrentPartyGame
                              ? `En pantalla de ${party?.leaderName}`
                              : `Elige ${party?.leaderName}`}
                          </span>
                        </div>
                      </div>
                    )
                  ) : (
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
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {game.modeTags.map((tag) => (
                            <ModeBadge key={tag} tag={tag} />
                          ))}
                        </div>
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
                  )}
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
                  <div className="mt-3 flex flex-wrap gap-1.5 opacity-70">
                    {game.modeTags.map((tag) => (
                      <ModeBadge key={tag} tag={tag} />
                    ))}
                  </div>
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
