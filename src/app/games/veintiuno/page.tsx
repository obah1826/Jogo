"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { motion } from "framer-motion";
import {
  AlertCircle,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Coins,
  Crown,
  HelpCircle,
  Layers,
  Plus,
  RotateCcw,
  Spade,
  Trash2,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from "lucide-react";
import { TopNav } from "@/components/layout/TopNav";
import { useParty } from "@/components/party/PartyProvider";
import { RandomNickButton } from "@/components/ui/RandomNickButton";
import {
  playBlackjackBustSound,
  playBlackjackWinSound,
  playCardDealSound,
  playChipClickSound,
} from "@/lib/blackjackAudio";
import {
  BlackjackCard,
  BlackjackGameMode,
  BlackjackVictoryMode,
  clampPlayerBet,
  createShuffledShoe,
  deriveHandStatusAfterHit,
  deriveInitialHandStatus,
  drawFromShoe,
  evaluateHand,
  getBetBounds,
  getSuitSymbol,
  HandStatus,
  InitialCreditsOption,
  isRedSuit,
  MaxRoundsOption,
  MinBetOption,
  RoundOutcomeKind,
  settleRoundAgainstDealer,
  settleRoundPotMode,
  SHOE_DECK_COUNT,
  shouldDealerHit,
  shouldReshuffleShoe,
  TOTAL_SHOE_CARDS,
} from "@/lib/blackjackEngine";
import { triggerHaptic } from "@/lib/globalAudio";
import {
  setClientStorageItem,
  useClientStorageItem,
} from "@/lib/useImpostorSync";

type PagePhase = "lobby" | "playing" | "results";
type RoundStep = "betting" | "player_turns" | "dealer_turn" | "settlement";

interface TablePlayer {
  id: string;
  seat: number;
  name: string;
  /** Available credits NOT currently wagered on the table */
  credits: number;
  lastBet: number;
  eliminated: boolean;
  eliminatedAtRound: number | null;
  currentStreak: number;
  bestStreak: number;
  blackjacksCount: number;
  biggestWin: number;
  handsWon: number;
}

interface ActiveHandState {
  playerId: string;
  bet: number;
  doubled: boolean;
  cards: BlackjackCard[];
  status: HandStatus;
  outcome: RoundOutcomeKind | null;
  netDelta: number | null;
  newlyEliminated: boolean;
}

const PLAYERS_STORAGE_KEY = "jogo-veintiuno-players";
const MIN_PLAYERS = 2;
const MAX_PLAYERS = 8;
const DEALER_STEP_MS = 650;
const AUTO_ADVANCE_MS = 720;

function parseStoredPlayers(raw: string | null): string[] | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (
      Array.isArray(parsed) &&
      parsed.length >= MIN_PLAYERS &&
      parsed.every((x) => typeof x === "string")
    ) {
      return parsed.slice(0, MAX_PLAYERS);
    }
    return null;
  } catch {
    return null;
  }
}

function formatCredits(amount: number): string {
  return Math.floor(amount).toLocaleString("es-CO");
}

// ============================================================================
// PURE CSS / SVG PLAYING CARD COMPONENT (Strict Light Mode, Zero External Img)
// ============================================================================

function PlayingCardView({
  card,
  hidden = false,
  size = "md",
  index = 0,
}: {
  card?: BlackjackCard;
  hidden?: boolean;
  size?: "sm" | "md" | "lg";
  index?: number;
}) {
  const dims =
    size === "lg"
      ? "h-28 w-20 sm:h-32 sm:w-[88px]"
      : size === "sm"
        ? "h-16 w-11"
        : "h-24 w-16 sm:h-[104px] sm:w-[72px]";

  if (hidden || !card) {
    return (
      <motion.div
        initial={{ opacity: 0, y: -8, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.18, delay: index * 0.04 }}
        aria-label="Carta oculta"
        className={`relative select-none rounded-xl border border-[#D4D4D8] bg-white p-1.5 shadow-xs ${dims}`}
      >
        <div className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-lg border border-[#E4E4E7] bg-[#F4F4F5]">
          <svg
            className="h-full w-full text-[#E4E4E7]"
            viewBox="0 0 60 88"
            fill="none"
            aria-hidden="true"
          >
            <defs>
              <pattern
                id="jogo-card-lattice"
                width="10"
                height="10"
                patternUnits="userSpaceOnUse"
              >
                <path
                  d="M 0 10 L 10 0 M -2 2 L 2 -2 M 8 12 L 12 8"
                  stroke="currentColor"
                  strokeWidth="1"
                />
                <path
                  d="M 0 0 L 10 10 M -2 8 L 2 12 M 8 -2 L 12 2"
                  stroke="currentColor"
                  strokeWidth="1"
                />
              </pattern>
            </defs>
            <rect width="60" height="88" fill="url(#jogo-card-lattice)" />
            <rect
              x="16"
              y="28"
              width="28"
              height="32"
              rx="6"
              fill="#FFFFFF"
              stroke="#D4D4D8"
              strokeWidth="1.2"
            />
            <circle cx="30" cy="44" r="5" stroke="#A1A1AA" strokeWidth="1.2" />
          </svg>
        </div>
      </motion.div>
    );
  }

  const symbol = getSuitSymbol(card.suit);
  const red = isRedSuit(card.suit);
  const inkClass = red ? "text-[#DC2626]" : "text-[#09090B]";
  const cornerText =
    size === "sm"
      ? "text-[10px] leading-none"
      : size === "lg"
        ? "text-sm leading-none"
        : "text-xs leading-none";
  const centerPip =
    size === "sm" ? "text-lg" : size === "lg" ? "text-3xl" : "text-2xl";

  return (
    <motion.div
      initial={{ opacity: 0, y: -10, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.2, delay: index * 0.04 }}
      aria-label={`${card.rank} de ${symbol}`}
      className={`relative flex select-none flex-col justify-between rounded-xl border border-[#D4D4D8] bg-white p-1.5 shadow-xs ${dims} ${inkClass}`}
    >
      <div className={`flex flex-col items-start font-bold ${cornerText}`}>
        <span>{card.rank}</span>
        <span className="mt-0.5 text-[0.85em]">{symbol}</span>
      </div>

      <div
        className={`pointer-events-none absolute inset-0 flex items-center justify-center font-serif ${centerPip}`}
      >
        <span>{symbol}</span>
      </div>

      <div
        className={`flex rotate-180 flex-col items-start self-end font-bold ${cornerText}`}
      >
        <span>{card.rank}</span>
        <span className="mt-0.5 text-[0.85em]">{symbol}</span>
      </div>
    </motion.div>
  );
}

// ============================================================================
// COMPACT HOW-TO-PLAY ACCORDION WITH VALUES & PAYOUTS TABLE
// ============================================================================

function BlackjackHowToPlayAccordion() {
  const [open, setOpen] = useState(false);

  return (
    <section className="rounded-xl border border-zinc-200 bg-white px-4 py-3.5 shadow-sm sm:px-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#2563EB]" />
          <div>
            <p className="text-xs font-bold text-[#09090B]">
              ¿Cómo se juega 21 (Blackjack)?
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-[#71717A]">
              Suma lo más cerca posible de 21 sin pasarte usando un mazo de 4
              barajas. Administra tus créditos para ser el último en pie o
              terminar líder.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-zinc-200 bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-semibold text-[#09090B] hover:bg-zinc-100"
        >
          <span>{open ? "Ocultar" : "Reglas"}</span>
          {open ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </button>
      </div>

      {open && (
        <div className="mt-3.5 grid grid-cols-1 gap-3 border-t border-zinc-100 pt-3.5 text-xs sm:grid-cols-3">
          <div className="rounded-lg border border-zinc-200 bg-[#F8FAFC] p-3">
            <p className="font-semibold text-[#09090B]">Valores de cartas</p>
            <ul className="mt-1.5 space-y-1 text-[#71717A]">
              <li className="flex justify-between">
                <span>Cartas 2 al 10</span>
                <strong className="text-[#09090B]">Valor nominal</strong>
              </li>
              <li className="flex justify-between">
                <span>Figuras J, Q, K</span>
                <strong className="text-[#09090B]">10 puntos</strong>
              </li>
              <li className="flex justify-between">
                <span>As (A) dinámico</span>
                <strong className="text-[#09090B]">1 u 11 puntos</strong>
              </li>
            </ul>
          </div>

          <div className="rounded-lg border border-zinc-200 bg-[#F8FAFC] p-3">
            <p className="font-semibold text-[#09090B]">Pagos (sin decimales)</p>
            <ul className="mt-1.5 space-y-1 text-[#71717A]">
              <li className="flex justify-between">
                <span>Victoria normal</span>
                <strong className="text-[#09090B]">1:1 (+1x)</strong>
              </li>
              <li className="flex justify-between">
                <span>Blackjack Natural (2 cartas)</span>
                <strong className="text-[#2563EB]">3:2 (+1.5x)</strong>
              </li>
              <li className="flex justify-between">
                <span>Empate (Push)</span>
                <strong className="text-[#09090B]">Devuelve apuesta</strong>
              </li>
            </ul>
          </div>

          <div className="rounded-lg border border-zinc-200 bg-[#F8FAFC] p-3">
            <p className="font-semibold text-[#09090B]">Mesa y eliminación</p>
            <p className="mt-1.5 leading-relaxed text-[#71717A]">
              La Banca pide hasta 16 y se planta en 17+. En modo Pozo, el más
              cercano a 21 gana todo el bote. Quien llegue a{" "}
              <strong className="text-[#09090B]">0 créditos</strong> queda
              eliminado.
            </p>
          </div>
        </div>
      )}
    </section>
  );
}

// ============================================================================
// MAIN PAGE COMPONENT
// ============================================================================

export default function VeintiunoPage() {
  const { party, openDrawer } = useParty();
  const { value: storedPlayersRaw } = useClientStorageItem(PLAYERS_STORAGE_KEY);
  const storedPlayers = useMemo(
    () => parseStoredPlayers(storedPlayersRaw),
    [storedPlayersRaw]
  );

  // ==================== LOBBY CONFIGURATION ====================
  const [phase, setPhase] = useState<PagePhase>("lobby");
  const [gameMode, setGameMode] = useState<BlackjackGameMode>("dealer");
  const [initialCredits, setInitialCredits] =
    useState<InitialCreditsOption>(1000);
  const [minBet, setMinBet] = useState<MinBetOption>(100);
  const [victoryMode, setVictoryMode] =
    useState<BlackjackVictoryMode>("survival");
  const [maxRounds, setMaxRounds] = useState<MaxRoundsOption>(10);
  const [allowDoubleDown, setAllowDoubleDown] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [lobbyError, setLobbyError] = useState<string | null>(null);

  const [localPlayerDraft, setLocalPlayerDraft] = useState<string[] | null>(
    null
  );
  const playerInputs = useMemo(
    () =>
      localPlayerDraft ??
      (party && party.members.length >= MIN_PLAYERS
        ? party.members.slice(0, MAX_PLAYERS).map((m) => m.name)
        : storedPlayers ?? ["", "", ""]),
    [localPlayerDraft, party, storedPlayers]
  );

  const updatePlayerInputs = useCallback((next: string[]) => {
    setLocalPlayerDraft(next);
    setClientStorageItem(PLAYERS_STORAGE_KEY, JSON.stringify(next));
  }, []);

  // ==================== RUNTIME TABLE STATE ====================
  const [roundNumber, setRoundNumber] = useState(1);
  const [roundStep, setRoundStep] = useState<RoundStep>("betting");
  const [players, setPlayers] = useState<TablePlayer[]>([]);
  const [betDrafts, setBetDrafts] = useState<Record<string, number>>({});
  const [potStakeDraft, setPotStakeDraft] = useState<number>(100);

  const [shoe, setShoe] = useState<BlackjackCard[]>([]);
  const [shoeGen, setShoeGen] = useState(1);
  const [reshuffleBanner, setReshuffleBanner] = useState(false);

  const [hands, setHands] = useState<Record<string, ActiveHandState>>({});
  const [dealerCards, setDealerCards] = useState<BlackjackCard[]>([]);
  const [dealerRevealed, setDealerRevealed] = useState(false);

  const [activeTurnPlayerId, setActiveTurnPlayerId] = useState<string | null>(
    null
  );
  const [isTransitioningTurn, setIsTransitioningTurn] = useState(false);

  // Refs for clean async timers without stale closures or memory leaks
  const turnTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dealerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const playersRef = useRef<TablePlayer[]>([]);
  const handsRef = useRef<Record<string, ActiveHandState>>({});
  const shoeRef = useRef<BlackjackCard[]>([]);
  const shoeGenRef = useRef(1);
  const dealerCardsRef = useRef<BlackjackCard[]>([]);
  const roundNumberRef = useRef(1);

  useEffect(() => {
    playersRef.current = players;
  }, [players]);

  useEffect(() => {
    handsRef.current = hands;
  }, [hands]);

  useEffect(() => {
    shoeRef.current = shoe;
  }, [shoe]);

  useEffect(() => {
    shoeGenRef.current = shoeGen;
  }, [shoeGen]);

  useEffect(() => {
    dealerCardsRef.current = dealerCards;
  }, [dealerCards]);

  useEffect(() => {
    roundNumberRef.current = roundNumber;
  }, [roundNumber]);

  const clearAllTimers = useCallback(() => {
    if (turnTimerRef.current) {
      clearTimeout(turnTimerRef.current);
      turnTimerRef.current = null;
    }
    if (dealerTimerRef.current) {
      clearTimeout(dealerTimerRef.current);
      dealerTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearAllTimers();
    };
  }, [clearAllTimers]);

  // ==================== DERIVED TABLE HELPERS ====================
  const activePlayers = useMemo(
    () => players.filter((p) => !p.eliminated && p.credits > 0),
    [players]
  );

  // Participating players in the current round (during turns/settlement some may have 0 remaining credits because of All-in)
  const roundParticipants = useMemo(() => {
    if (roundStep === "betting") return activePlayers;
    return players.filter((p) => Boolean(hands[p.id]));
  }, [activePlayers, hands, players, roundStep]);

  const totalCurrentPot = useMemo(
    () =>
      Object.values(hands).reduce((sum, h) => sum + Math.floor(h.bet), 0),
    [hands]
  );

  const checkIsMatchOver = useCallback(
    (updatedPlayers: TablePlayer[], completedRound: number): boolean => {
      const survivors = updatedPlayers.filter(
        (p) => !p.eliminated && p.credits > 0
      );
      if (survivors.length <= 1) return true;
      if (victoryMode === "rounds" && completedRound >= maxRounds) return true;
      return false;
    },
    [maxRounds, victoryMode]
  );

  // ==================== SETTLEMENT EXECUTION ====================
  const finalizeRoundSettlement = useCallback(
    (
      currentPlayers: TablePlayer[],
      currentHands: Record<string, ActiveHandState>,
      finalDealerCards: BlackjackCard[]
    ) => {
      const participants = currentPlayers.filter((p) =>
        Boolean(currentHands[p.id])
      );
      const inputs = participants.map((p) => {
        const h = currentHands[p.id]!;
        return {
          playerId: p.id,
          remainingCreditsAfterBet: p.credits,
          currentBet: h.bet,
          cards: h.cards,
        };
      });

      const settlements =
        gameMode === "dealer"
          ? settleRoundAgainstDealer(inputs, finalDealerCards)
          : settleRoundPotMode(inputs);

      const byId = new Map(settlements.map((s) => [s.playerId, s]));
      let anyWinner = false;
      let anyNaturalWinner = false;

      const nextHands: Record<string, ActiveHandState> = { ...currentHands };
      for (const s of settlements) {
        const existing = nextHands[s.playerId];
        if (!existing) continue;
        if (s.netDelta > 0) anyWinner = true;
        if (s.outcome === "blackjack") anyNaturalWinner = true;
        nextHands[s.playerId] = {
          ...existing,
          outcome: s.outcome,
          netDelta: s.netDelta,
          newlyEliminated: s.newlyEliminated,
        };
      }

      const currentRnd = roundNumberRef.current;
      const nextPlayers: TablePlayer[] = currentPlayers.map((p) => {
        const s = byId.get(p.id);
        if (!s) return p;

        const won = s.netDelta > 0;
        const lost = s.netDelta < 0;
        const nextStreak = won
          ? p.currentStreak + 1
          : lost
            ? 0
            : p.currentStreak;
        const nextBestStreak = Math.max(p.bestStreak, nextStreak);
        const nextBiggestWin = won
          ? Math.max(p.biggestWin, s.netDelta)
          : p.biggestWin;

        return {
          ...p,
          credits: s.newCredits,
          eliminated: s.newlyEliminated ? true : p.eliminated,
          eliminatedAtRound:
            s.newlyEliminated && p.eliminatedAtRound === null
              ? currentRnd
              : p.eliminatedAtRound,
          currentStreak: s.newlyEliminated ? 0 : nextStreak,
          bestStreak: nextBestStreak,
          biggestWin: nextBiggestWin,
          handsWon: won ? p.handsWon + 1 : p.handsWon,
        };
      });

      handsRef.current = nextHands;
      playersRef.current = nextPlayers;
      setHands(nextHands);
      setPlayers(nextPlayers);
      setActiveTurnPlayerId(null);
      setIsTransitioningTurn(false);
      setRoundStep("settlement");

      if (anyWinner) {
        playBlackjackWinSound(soundEnabled, anyNaturalWinner);
        triggerHaptic(25);
      } else {
        playBlackjackBustSound(soundEnabled);
        triggerHaptic([35, 30, 45]);
      }
    },
    [gameMode, soundEnabled]
  );

  // ==================== DEALER STEP-BY-STEP AUTOMATION ====================
  const runDealerSequence = useCallback(
    (
      currentPlayers: TablePlayer[],
      currentHands: Record<string, ActiveHandState>,
      startingDealerCards: BlackjackCard[],
      startingShoe: BlackjackCard[]
    ) => {
      clearAllTimers();
      setActiveTurnPlayerId(null);
      setIsTransitioningTurn(false);

      if (gameMode === "pot") {
        finalizeRoundSettlement(currentPlayers, currentHands, []);
        return;
      }

      setRoundStep("dealer_turn");
      setDealerRevealed(true);
      playCardDealSound(soundEnabled);

      const activeHandValues = Object.values(currentHands);
      const everyoneBusted = activeHandValues.every((h) => h.status === "bust");
      const everyoneNaturalBj = activeHandValues.every(
        (h) => h.status === "blackjack" || h.status === "bust"
      ) && activeHandValues.some((h) => h.status === "blackjack");

      // Step through dealer draws every 650ms until >= 17 (unless all players busted or all remaining have Natural BJ)
      let workingDealer = [...startingDealerCards];
      let workingShoe = [...startingShoe];
      let workingGen = shoeGenRef.current;

      const stepDealer = () => {
        const shouldDrawMore =
          !everyoneBusted &&
          !everyoneNaturalBj &&
          shouldDealerHit(workingDealer);

        if (!shouldDrawMore) {
          dealerCardsRef.current = workingDealer;
          shoeRef.current = workingShoe;
          shoeGenRef.current = workingGen;
          setDealerCards(workingDealer);
          setShoe(workingShoe);
          setShoeGen(workingGen);
          finalizeRoundSettlement(currentPlayers, currentHands, workingDealer);
          return;
        }

        const drawn = drawFromShoe(workingShoe, workingGen);
        if (drawn.emergencyReshuffled) {
          workingGen += 1;
        }
        workingDealer = [...workingDealer, drawn.card];
        workingShoe = drawn.remainingShoe;

        dealerCardsRef.current = workingDealer;
        shoeRef.current = workingShoe;
        shoeGenRef.current = workingGen;
        setDealerCards(workingDealer);
        setShoe(workingShoe);
        setShoeGen(workingGen);
        playCardDealSound(soundEnabled);

        dealerTimerRef.current = setTimeout(stepDealer, DEALER_STEP_MS);
      };

      dealerTimerRef.current = setTimeout(stepDealer, DEALER_STEP_MS);
    },
    [clearAllTimers, finalizeRoundSettlement, gameMode, soundEnabled]
  );

  // ==================== START MATCH & BETTING SETUP ====================
  const prepareBettingForRound = useCallback(
    (list: TablePlayer[]) => {
      const survivors = list.filter((p) => !p.eliminated && p.credits > 0);
      const nextDrafts: Record<string, number> = {};
      for (const p of survivors) {
        const desired = p.lastBet > 0 ? p.lastBet : minBet;
        nextDrafts[p.id] = clampPlayerBet(desired, p.credits, minBet);
      }
      setPotStakeDraft(minBet);
      setBetDrafts(nextDrafts);
      setHands({});
      setDealerCards([]);
      setDealerRevealed(false);
      setActiveTurnPlayerId(null);
      setIsTransitioningTurn(false);
      setRoundStep("betting");
    },
    [minBet]
  );

  const startTableWithNames = useCallback(
    (cleanNames: string[]) => {
      clearAllTimers();
      const freshGen = 1;
      const freshShoe = createShuffledShoe(SHOE_DECK_COUNT, freshGen);

      const initialPlayers: TablePlayer[] = cleanNames.map((name, idx) => ({
        id: `p-${idx + 1}`,
        seat: idx + 1,
        name,
        credits: initialCredits,
        lastBet: minBet,
        eliminated: false,
        eliminatedAtRound: null,
        currentStreak: 0,
        bestStreak: 0,
        blackjacksCount: 0,
        biggestWin: 0,
        handsWon: 0,
      }));

      shoeRef.current = freshShoe;
      shoeGenRef.current = freshGen;
      playersRef.current = initialPlayers;
      roundNumberRef.current = 1;

      setShoe(freshShoe);
      setShoeGen(freshGen);
      setReshuffleBanner(false);
      setPlayers(initialPlayers);
      setRoundNumber(1);
      prepareBettingForRound(initialPlayers);
      setPhase("playing");
      playChipClickSound(soundEnabled);
    },
    [clearAllTimers, initialCredits, minBet, prepareBettingForRound, soundEnabled]
  );

  const handleStartFromLobby = () => {
    setLobbyError(null);
    const cleanNames = playerInputs
      .map((n, idx) => n.trim() || `Jugador ${idx + 1}`)
      .slice(0, MAX_PLAYERS);

    if (cleanNames.length < MIN_PLAYERS) {
      setLobbyError("Agrega al menos 2 jugadores para abrir la mesa de 21.");
      return;
    }

    const lower = new Set<string>();
    for (const n of cleanNames) {
      const k = n.toLowerCase();
      if (lower.has(k)) {
        setLobbyError(
          `El nombre "${n}" está repetido. Usa nombres distintos para identificar cada turno.`
        );
        return;
      }
      lower.add(k);
    }

    updatePlayerInputs(cleanNames);
    startTableWithNames(cleanNames);
  };

  // ==================== BETTING CONTROLS ====================
  const adjustPlayerBet = (playerId: string, nextAmount: number) => {
    const player = activePlayers.find((p) => p.id === playerId);
    if (!player) return;
    const clamped = clampPlayerBet(nextAmount, player.credits, minBet);
    setBetDrafts((prev) => ({ ...prev, [playerId]: clamped }));
    playChipClickSound(soundEnabled);
  };

  const applyPotStakeToAll = (desiredStake: number) => {
    if (activePlayers.length === 0) return;
    const maxTableCredits = Math.max(...activePlayers.map((p) => p.credits));
    const cleanStake = Math.max(
      minBet,
      Math.min(maxTableCredits, Math.floor(desiredStake))
    );
    setPotStakeDraft(cleanStake);

    const nextDrafts: Record<string, number> = {};
    for (const p of activePlayers) {
      nextDrafts[p.id] = clampPlayerBet(cleanStake, p.credits, minBet);
    }
    setBetDrafts(nextDrafts);
    playChipClickSound(soundEnabled);
  };

  const allBetsValid = useMemo(() => {
    if (activePlayers.length === 0) return false;
    return activePlayers.every((p) => {
      const draft = betDrafts[p.id] ?? 0;
      const { minAllowed, maxAllowed } = getBetBounds(p.credits, minBet);
      return draft >= minAllowed && draft <= maxAllowed && draft > 0;
    });
  }, [activePlayers, betDrafts, minBet]);

  // ==================== DEAL INITIAL CARDS ====================
  const handleDealCards = () => {
    if (!allBetsValid || activePlayers.length === 0) return;
    clearAllTimers();

    let workingShoe = [...shoeRef.current];
    let workingGen = shoeGenRef.current;
    let didReshuffle = false;

    if (shouldReshuffleShoe(workingShoe)) {
      workingGen += 1;
      workingShoe = createShuffledShoe(SHOE_DECK_COUNT, workingGen);
      didReshuffle = true;
    }

    const drawOne = () => {
      const res = drawFromShoe(workingShoe, workingGen);
      if (res.emergencyReshuffled) {
        workingGen += 1;
        didReshuffle = true;
      }
      workingShoe = res.remainingShoe;
      return res.card;
    };

    // Standard Blackjack deal order: 1st card to each player (+ dealer), then 2nd card to each player (+ dealer)
    const cardBuckets: Record<string, BlackjackCard[]> = {};
    for (const p of activePlayers) {
      cardBuckets[p.id] = [drawOne()];
    }
    const nextDealerCards: BlackjackCard[] =
      gameMode === "dealer" ? [drawOne()] : [];

    for (const p of activePlayers) {
      cardBuckets[p.id]!.push(drawOne());
    }
    if (gameMode === "dealer") {
      nextDealerCards.push(drawOne());
    }

    const nextHands: Record<string, ActiveHandState> = {};
    const naturalBjIds = new Set<string>();

    for (const p of activePlayers) {
      const bet = clampPlayerBet(betDrafts[p.id] ?? minBet, p.credits, minBet);
      const pCards = cardBuckets[p.id]!;
      const status = deriveInitialHandStatus(pCards);
      if (status === "blackjack") {
        naturalBjIds.add(p.id);
      }
      nextHands[p.id] = {
        playerId: p.id,
        bet,
        doubled: false,
        cards: pCards,
        status,
        outcome: null,
        netDelta: null,
        newlyEliminated: false,
      };
    }

    const updatedPlayers = playersRef.current.map((p) => {
      const hand = nextHands[p.id];
      if (!hand) return p;
      return {
        ...p,
        credits: Math.max(0, p.credits - hand.bet),
        lastBet: hand.bet,
        blackjacksCount: naturalBjIds.has(p.id)
          ? p.blackjacksCount + 1
          : p.blackjacksCount,
      };
    });

    shoeRef.current = workingShoe;
    shoeGenRef.current = workingGen;
    handsRef.current = nextHands;
    playersRef.current = updatedPlayers;
    dealerCardsRef.current = nextDealerCards;

    setShoe(workingShoe);
    setShoeGen(workingGen);
    setReshuffleBanner(didReshuffle);
    setHands(nextHands);
    setPlayers(updatedPlayers);
    setDealerCards(nextDealerCards);
    setDealerRevealed(false);
    playCardDealSound(soundEnabled);
    triggerHaptic(15);

    const firstPlaying = activePlayers.find(
      (p) => nextHands[p.id]?.status === "playing"
    );

    if (!firstPlaying) {
      // Every active player hit Natural Blackjack on the deal!
      setRoundStep("player_turns");
      setIsTransitioningTurn(true);
      turnTimerRef.current = setTimeout(() => {
        runDealerSequence(
          updatedPlayers,
          nextHands,
          nextDealerCards,
          workingShoe
        );
      }, AUTO_ADVANCE_MS);
      return;
    }

    setActiveTurnPlayerId(firstPlaying.id);
    setRoundStep("player_turns");
  };

  // ==================== PLAYER TURN ACTIONS (HIT / STAND / DOUBLE) ====================
  const advanceToNextTurnOrDealer = useCallback(
    (
      fromPlayerId: string,
      latestPlayers: TablePlayer[],
      latestHands: Record<string, ActiveHandState>,
      latestShoe: BlackjackCard[],
      delayMs: number
    ) => {
      const ordered = latestPlayers.filter((p) => Boolean(latestHands[p.id]));
      const currentIdx = ordered.findIndex((p) => p.id === fromPlayerId);

      let nextId: string | null = null;
      for (let i = currentIdx + 1; i < ordered.length; i++) {
        const candidate = ordered[i];
        if (candidate && latestHands[candidate.id]?.status === "playing") {
          nextId = candidate.id;
          break;
        }
      }

      const executeAdvance = () => {
        setIsTransitioningTurn(false);
        if (nextId) {
          setActiveTurnPlayerId(nextId);
        } else {
          runDealerSequence(
            latestPlayers,
            latestHands,
            dealerCardsRef.current,
            latestShoe
          );
        }
      };

      if (delayMs > 0) {
        setIsTransitioningTurn(true);
        turnTimerRef.current = setTimeout(executeAdvance, delayMs);
      } else {
        executeAdvance();
      }
    },
    [runDealerSequence]
  );

  const handleHit = useCallback(() => {
    if (
      phase !== "playing" ||
      roundStep !== "player_turns" ||
      !activeTurnPlayerId ||
      isTransitioningTurn
    ) {
      return;
    }

    const currentHand = handsRef.current[activeTurnPlayerId];
    if (!currentHand || currentHand.status !== "playing") return;

    let workingGen = shoeGenRef.current;
    const drawn = drawFromShoe(shoeRef.current, workingGen);
    if (drawn.emergencyReshuffled) {
      workingGen += 1;
      setReshuffleBanner(true);
    }

    const nextCards = [...currentHand.cards, drawn.card];
    const nextStatus = deriveHandStatusAfterHit(nextCards, false);

    const nextHands: Record<string, ActiveHandState> = {
      ...handsRef.current,
      [activeTurnPlayerId]: {
        ...currentHand,
        cards: nextCards,
        status: nextStatus,
      },
    };

    shoeRef.current = drawn.remainingShoe;
    shoeGenRef.current = workingGen;
    handsRef.current = nextHands;

    setShoe(drawn.remainingShoe);
    setShoeGen(workingGen);
    setHands(nextHands);

    if (nextStatus === "bust") {
      playBlackjackBustSound(soundEnabled);
      triggerHaptic([45, 30, 50]);
      advanceToNextTurnOrDealer(
        activeTurnPlayerId,
        playersRef.current,
        nextHands,
        drawn.remainingShoe,
        AUTO_ADVANCE_MS
      );
    } else if (nextStatus === "stood") {
      // Reached exact 21!
      playBlackjackWinSound(soundEnabled, false);
      triggerHaptic(20);
      advanceToNextTurnOrDealer(
        activeTurnPlayerId,
        playersRef.current,
        nextHands,
        drawn.remainingShoe,
        AUTO_ADVANCE_MS
      );
    } else {
      playCardDealSound(soundEnabled);
      triggerHaptic(12);
    }
  }, [
    activeTurnPlayerId,
    advanceToNextTurnOrDealer,
    isTransitioningTurn,
    phase,
    roundStep,
    soundEnabled,
  ]);

  const handleStand = useCallback(() => {
    if (
      phase !== "playing" ||
      roundStep !== "player_turns" ||
      !activeTurnPlayerId ||
      isTransitioningTurn
    ) {
      return;
    }

    const currentHand = handsRef.current[activeTurnPlayerId];
    if (!currentHand || currentHand.status !== "playing") return;

    const nextHands: Record<string, ActiveHandState> = {
      ...handsRef.current,
      [activeTurnPlayerId]: {
        ...currentHand,
        status: "stood",
      },
    };

    handsRef.current = nextHands;
    setHands(nextHands);
    playChipClickSound(soundEnabled);
    triggerHaptic(12);

    advanceToNextTurnOrDealer(
      activeTurnPlayerId,
      playersRef.current,
      nextHands,
      shoeRef.current,
      0
    );
  }, [
    activeTurnPlayerId,
    advanceToNextTurnOrDealer,
    isTransitioningTurn,
    phase,
    roundStep,
    soundEnabled,
  ]);

  const handleDoubleDown = useCallback(() => {
    if (
      !allowDoubleDown ||
      phase !== "playing" ||
      roundStep !== "player_turns" ||
      !activeTurnPlayerId ||
      isTransitioningTurn
    ) {
      return;
    }

    const currentHand = handsRef.current[activeTurnPlayerId];
    const currentPlayer = playersRef.current.find(
      (p) => p.id === activeTurnPlayerId
    );
    if (
      !currentHand ||
      !currentPlayer ||
      currentHand.status !== "playing" ||
      currentHand.cards.length !== 2 ||
      currentPlayer.credits < currentHand.bet
    ) {
      return;
    }

    let workingGen = shoeGenRef.current;
    const drawn = drawFromShoe(shoeRef.current, workingGen);
    if (drawn.emergencyReshuffled) {
      workingGen += 1;
      setReshuffleBanner(true);
    }

    const extraBet = currentHand.bet;
    const nextCards = [...currentHand.cards, drawn.card];
    const nextStatus = deriveHandStatusAfterHit(nextCards, true);

    const nextPlayers = playersRef.current.map((p) =>
      p.id === activeTurnPlayerId
        ? { ...p, credits: Math.max(0, p.credits - extraBet) }
        : p
    );

    const nextHands: Record<string, ActiveHandState> = {
      ...handsRef.current,
      [activeTurnPlayerId]: {
        ...currentHand,
        bet: currentHand.bet + extraBet,
        doubled: true,
        cards: nextCards,
        status: nextStatus,
      },
    };

    shoeRef.current = drawn.remainingShoe;
    shoeGenRef.current = workingGen;
    playersRef.current = nextPlayers;
    handsRef.current = nextHands;

    setShoe(drawn.remainingShoe);
    setShoeGen(workingGen);
    setPlayers(nextPlayers);
    setHands(nextHands);

    playChipClickSound(soundEnabled);
    if (nextStatus === "bust") {
      playBlackjackBustSound(soundEnabled);
      triggerHaptic([45, 30, 50]);
    } else {
      playCardDealSound(soundEnabled);
      triggerHaptic(20);
    }

    advanceToNextTurnOrDealer(
      activeTurnPlayerId,
      nextPlayers,
      nextHands,
      drawn.remainingShoe,
      AUTO_ADVANCE_MS
    );
  }, [
    activeTurnPlayerId,
    advanceToNextTurnOrDealer,
    allowDoubleDown,
    isTransitioningTurn,
    phase,
    roundStep,
    soundEnabled,
  ]);

  // Optional discreet keyboard shortcuts: H (Hit), S (Stand), D (Double)
  useEffect(() => {
    if (
      phase !== "playing" ||
      roundStep !== "player_turns" ||
      isTransitioningTurn
    ) {
      return;
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }

      const key = e.key.toUpperCase();
      if (key === "H") {
        e.preventDefault();
        handleHit();
      } else if (key === "S") {
        e.preventDefault();
        handleStand();
      } else if (key === "D") {
        e.preventDefault();
        handleDoubleDown();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleDoubleDown, handleHit, handleStand, isTransitioningTurn, phase, roundStep]);

  // ==================== NEXT ROUND OR PODIUM ====================
  const isCurrentRoundFinal = useMemo(() => {
    if (roundStep !== "settlement") return false;
    return checkIsMatchOver(players, roundNumber);
  }, [checkIsMatchOver, players, roundNumber, roundStep]);

  const handleNextRoundOrFinish = () => {
    if (checkIsMatchOver(playersRef.current, roundNumberRef.current)) {
      playBlackjackWinSound(soundEnabled, true);
      setPhase("results");
      return;
    }
    const nextRnd = roundNumberRef.current + 1;
    roundNumberRef.current = nextRnd;
    setRoundNumber(nextRnd);
    setReshuffleBanner(false);
    prepareBettingForRound(playersRef.current);
  };

  const handleQuickRematch = () => {
    const names = players.map((p) => p.name);
    if (names.length >= MIN_PLAYERS) {
      startTableWithNames(names);
    } else {
      setPhase("lobby");
    }
  };

  const handleReturnToSetupLobby = () => {
    clearAllTimers();
    setPhase("lobby");
  };

  // ==================== PODIUM & MATCH STATS ====================
  const rankedPodium = useMemo(() => {
    return [...players].sort((a, b) => {
      if (b.credits !== a.credits) return b.credits - a.credits;
      const elimA = a.eliminatedAtRound ?? Number.MAX_SAFE_INTEGER;
      const elimB = b.eliminatedAtRound ?? Number.MAX_SAFE_INTEGER;
      if (elimB !== elimA) return elimB - elimA;
      if (b.biggestWin !== a.biggestWin) return b.biggestWin - a.biggestWin;
      if (b.blackjacksCount !== a.blackjacksCount) {
        return b.blackjacksCount - a.blackjacksCount;
      }
      return b.bestStreak - a.bestStreak;
    });
  }, [players]);

  const matchStats = useMemo(() => {
    let bestStreakVal = 0;
    let bestStreakOwner = "—";
    let totalBlackjacks = 0;
    let biggestWinVal = 0;
    let biggestWinOwner = "—";

    for (const p of players) {
      totalBlackjacks += p.blackjacksCount;
      if (p.bestStreak > bestStreakVal) {
        bestStreakVal = p.bestStreak;
        bestStreakOwner = p.name;
      }
      if (p.biggestWin > biggestWinVal) {
        biggestWinVal = p.biggestWin;
        biggestWinOwner = p.name;
      }
    }

    return {
      bestStreakVal,
      bestStreakOwner,
      totalBlackjacks,
      biggestWinVal,
      biggestWinOwner,
    };
  }, [players]);

  // =========================================================
  // PARTY NON-LEADER 1-SCREEN LOCK
  // =========================================================
  if (party && !party.me.isLeader) {
    return (
      <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
        <TopNav title="21 (Blackjack)" showBackToLobby />
        <main className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-4 py-12 text-center">
          <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-[#2563EB]">
              <Spade className="h-6 w-6" />
            </div>
            <h1 className="mt-4 text-xl font-bold text-[#09090B]">
              Juego en 1 Pantalla · Party {party.code}
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-[#71717A]">
              Estás conectado a la Party de{" "}
              <strong className="text-[#09090B]">{party.leaderName}</strong>.
              La mesa de 21 (Blackjack) se juega pasando el turno en la pantalla
              principal del líder.
            </p>
            <button
              type="button"
              onClick={() => openDrawer("members")}
              className="mt-5 inline-flex items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-[#F8FAFC] px-4 py-2.5 text-xs font-semibold text-[#09090B] hover:bg-zinc-100"
            >
              <Users className="h-3.5 w-3.5 text-[#2563EB]" />
              <span>Ver o Salir de la Party</span>
            </button>
          </div>
        </main>
      </div>
    );
  }

  // =========================================================
  // PHASE A: LOBBY DE CONFIGURACIÓN (2 COLUMNS)
  // =========================================================
  if (phase === "lobby") {
    return (
      <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
        <TopNav title="21 (Blackjack)" showBackToLobby />

        <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6 sm:py-10">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-[#71717A] shadow-sm">
              <Spade className="h-3.5 w-3.5 text-[#09090B]" />
              <span>2 a 8 Jugadores · 1 Pantalla · Mazo de 4 Barajas</span>
            </div>
            <h1 className="mt-4 text-3xl font-bold tracking-tight text-[#09090B]">
              21 (Blackjack)
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#71717A]">
              Apuesta tus créditos, pide carta o dobla tu jugada intentando
              acercarte a 21 sin pasarte. Compite contra la Banca automática o
              disputa un pozo común entre amigos.
            </p>
          </div>

          {lobbyError && (
            <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-[#DC2626]">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{lobbyError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* LEFT COLUMN: Reglas de Mesa */}
            <section className="space-y-5 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-6 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-[#09090B]">
                    1. Reglas de la Mesa
                  </h2>
                  <p className="mt-0.5 text-xs text-[#71717A]">
                    Configura la modalidad, banca inicial y condición de
                    victoria.
                  </p>
                </div>
                <span className="rounded-md border border-zinc-200 bg-[#F8FAFC] px-2.5 py-1 font-mono text-xs font-semibold text-[#09090B]">
                  {TOTAL_SHOE_CARDS} cartas (4×52)
                </span>
              </div>

              {/* 1. Modo de Juego */}
              <div>
                <label className="block text-xs font-semibold text-[#09090B]">
                  Modo de juego
                </label>
                <div className="mt-2 grid grid-cols-1 gap-2 rounded-xl border border-zinc-200 bg-[#F8FAFC] p-1 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => {
                      playChipClickSound(soundEnabled);
                      setGameMode("dealer");
                    }}
                    className={`rounded-lg px-3 py-2.5 text-left transition-all ${
                      gameMode === "dealer"
                        ? "border border-zinc-200 bg-white text-[#09090B] shadow-xs"
                        : "text-[#71717A] hover:text-[#09090B]"
                    }`}
                  >
                    <p className="text-xs font-semibold">
                      Contra la Banca (Clásico)
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#71717A]">
                      La CPU pide hasta 16 y se planta en 17+.
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playChipClickSound(soundEnabled);
                      setGameMode("pot");
                    }}
                    className={`rounded-lg px-3 py-2.5 text-left transition-all ${
                      gameMode === "pot"
                        ? "border border-zinc-200 bg-white text-[#09090B] shadow-xs"
                        : "text-[#71717A] hover:text-[#09090B]"
                    }`}
                  >
                    <p className="text-xs font-semibold">
                      Pozo / Todos contra Todos
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#71717A]">
                      Apuesta fija al bote; el más cercano a 21 se lo lleva.
                    </p>
                  </button>
                </div>
              </div>

              {/* 2 & 3. Créditos Iniciales & Apuesta Mínima */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#09090B]">
                    Créditos iniciales
                  </label>
                  <div className="mt-2 grid grid-cols-3 gap-1 rounded-xl border border-zinc-200 bg-[#F8FAFC] p-1">
                    {([500, 1000, 2500] as InitialCreditsOption[]).map(
                      (val) => {
                        const active = initialCredits === val;
                        return (
                          <button
                            key={val}
                            type="button"
                            onClick={() => {
                              playChipClickSound(soundEnabled);
                              setInitialCredits(val);
                              if (minBet >= val) setMinBet(100);
                            }}
                            className={`rounded-lg py-2 text-xs font-semibold tabular-nums transition-all ${
                              active
                                ? "bg-[#18181B] text-white shadow-xs"
                                : "text-[#71717A] hover:text-[#09090B]"
                            }`}
                          >
                            {formatCredits(val)}
                          </button>
                        );
                      }
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#09090B]">
                    Apuesta mínima
                  </label>
                  <div className="mt-2 grid grid-cols-3 gap-1 rounded-xl border border-zinc-200 bg-[#F8FAFC] p-1">
                    {([50, 100, 250] as MinBetOption[]).map((val) => {
                      const active = minBet === val;
                      return (
                        <button
                          key={val}
                          type="button"
                          onClick={() => {
                            playChipClickSound(soundEnabled);
                            setMinBet(val);
                          }}
                          className={`rounded-lg py-2 text-xs font-semibold tabular-nums transition-all ${
                            active
                              ? "bg-[#18181B] text-white shadow-xs"
                              : "text-[#71717A] hover:text-[#09090B]"
                          }`}
                        >
                          {val}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* 4. Condición de Victoria */}
              <div>
                <label className="block text-xs font-semibold text-[#09090B]">
                  Condición de victoria
                </label>
                <div className="mt-2 grid grid-cols-2 gap-1.5 rounded-xl border border-zinc-200 bg-[#F8FAFC] p-1">
                  <button
                    type="button"
                    onClick={() => {
                      playChipClickSound(soundEnabled);
                      setVictoryMode("survival");
                    }}
                    className={`rounded-lg px-3 py-2 text-xs font-semibold transition-all ${
                      victoryMode === "survival"
                        ? "bg-white text-[#09090B] shadow-xs"
                        : "text-[#71717A] hover:text-[#09090B]"
                    }`}
                  >
                    Supervivencia (Último en pie)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playChipClickSound(soundEnabled);
                      setVictoryMode("rounds");
                    }}
                    className={`rounded-lg px-3 py-2 text-xs font-semibold transition-all ${
                      victoryMode === "rounds"
                        ? "bg-white text-[#09090B] shadow-xs"
                        : "text-[#71717A] hover:text-[#09090B]"
                    }`}
                  >
                    Por Rondas (Líder en créditos)
                  </button>
                </div>

                {victoryMode === "rounds" && (
                  <div className="mt-2.5 flex items-center justify-between rounded-xl border border-zinc-200 bg-[#F8FAFC] px-3.5 py-2">
                    <span className="text-xs font-medium text-[#71717A]">
                      Total de rondas
                    </span>
                    <div className="flex gap-1.5">
                      {([5, 10, 15] as MaxRoundsOption[]).map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => {
                            playChipClickSound(soundEnabled);
                            setMaxRounds(r);
                          }}
                          className={`rounded-lg border px-3 py-1 text-xs font-semibold tabular-nums transition-colors ${
                            maxRounds === r
                              ? "border-[#18181B] bg-[#18181B] text-white"
                              : "border-zinc-200 bg-white text-[#71717A] hover:text-[#09090B]"
                          }`}
                        >
                          {r} rondas
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* 5 & 6. Switches: Double Down & Sound */}
              <div className="space-y-2.5 border-t border-zinc-100 pt-4">
                <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-[#F8FAFC] px-3.5 py-2.5">
                  <div>
                    <p className="text-xs font-semibold text-[#09090B]">
                      Permitir Doblar (Double Down)
                    </p>
                    <p className="text-[11px] text-[#71717A]">
                      Duplica tu apuesta con 2 cartas iniciales, roba 1 sola
                      carta y te plantas.
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={allowDoubleDown}
                    onClick={() => {
                      playChipClickSound(soundEnabled);
                      setAllowDoubleDown((v) => !v);
                    }}
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                      allowDoubleDown ? "bg-[#2563EB]" : "bg-zinc-300"
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        allowDoubleDown ? "translate-x-6" : "translate-x-1"
                      }`}
                    />
                  </button>
                </label>

                <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-[#F8FAFC] px-3.5 py-2.5">
                  <div>
                    <p className="text-xs font-semibold text-[#09090B]">
                      Efectos de sonido
                    </p>
                    <p className="text-[11px] text-[#71717A]">
                      Audio sintético sutil para cartas, fichas y resolución.
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={soundEnabled}
                    onClick={() => setSoundEnabled((v) => !v)}
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                      soundEnabled ? "bg-[#2563EB]" : "bg-zinc-300"
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        soundEnabled ? "translate-x-6" : "translate-x-1"
                      }`}
                    />
                  </button>
                </label>
              </div>
            </section>

            {/* RIGHT COLUMN: Mesa de Jugadores (2 a 8) */}
            <section className="flex flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-6 lg:col-span-5">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold text-[#09090B]">
                      2. Mesa de Jugadores
                    </h2>
                    <p className="mt-0.5 text-xs text-[#71717A]">
                      De 2 a 8 asientos en orden de turno.
                    </p>
                  </div>
                  <span className="rounded-md border border-zinc-200 bg-[#F8FAFC] px-2.5 py-1 text-xs font-semibold tabular-nums text-[#09090B]">
                    {playerInputs.length} / {MAX_PLAYERS}
                  </span>
                </div>

                <div className="mt-4 space-y-2.5">
                  {playerInputs.map((name, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <span className="flex h-9 w-7 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-[#F8FAFC] font-mono text-xs font-semibold text-[#71717A]">
                        {idx + 1}
                      </span>
                      <input
                        type="text"
                        maxLength={20}
                        value={name}
                        onChange={(e) => {
                          const copy = [...playerInputs];
                          copy[idx] = e.target.value;
                          updatePlayerInputs(copy);
                        }}
                        placeholder={`Jugador ${idx + 1}`}
                        className="min-w-0 flex-1 rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#09090B] placeholder:text-zinc-400 focus:border-[#2563EB] focus:bg-white focus:outline-none"
                      />
                      <RandomNickButton
                        currentValue={name}
                        compact
                        onPick={(nick) => {
                          const copy = [...playerInputs];
                          copy[idx] = nick;
                          updatePlayerInputs(copy);
                        }}
                      />
                      {playerInputs.length > MIN_PLAYERS && (
                        <button
                          type="button"
                          onClick={() => {
                            const copy = playerInputs.filter(
                              (_, i) => i !== idx
                            );
                            updatePlayerInputs(copy);
                          }}
                          aria-label={`Eliminar jugador ${idx + 1}`}
                          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-white text-[#71717A] hover:border-red-200 hover:bg-red-50 hover:text-[#DC2626]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                {playerInputs.length < MAX_PLAYERS && (
                  <button
                    type="button"
                    onClick={() => updatePlayerInputs([...playerInputs, ""])}
                    className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-zinc-300 bg-[#F8FAFC] px-3 py-2.5 text-xs font-semibold text-[#09090B] transition-colors hover:border-zinc-400 hover:bg-zinc-100"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Agregar jugador</span>
                  </button>
                )}
              </div>

              <div className="mt-6 border-t border-zinc-100 pt-5">
                <button
                  type="button"
                  onClick={handleStartFromLobby}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#18181B] px-5 py-3.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-zinc-800"
                >
                  <span>▶ Iniciar Mesa de 21</span>
                </button>
              </div>
            </section>
          </div>

          <BlackjackHowToPlayAccordion />
        </main>
      </div>
    );
  }

  // =========================================================
  // PHASE C: PANTALLA DE RESULTADOS (PODIO)
  // =========================================================
  if (phase === "results") {
    const champion = rankedPodium[0] ?? null;

    return (
      <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
        <TopNav
          title="21 (Blackjack) · Resultados"
          showBackToLobby
          onResetGame={handleReturnToSetupLobby}
          resetLabel="Configurar"
        />

        <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6 sm:py-10">
          {/* Champion Card */}
          <section className="rounded-2xl border border-zinc-200 bg-white p-6 text-center shadow-sm sm:p-8">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-zinc-200 bg-[#F8FAFC] text-[#09090B]">
              <Trophy className="h-7 w-7 text-[#2563EB]" />
            </div>
            <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
              Campeón de la Mesa · Ronda {roundNumber}
            </p>
            <h1 className="mt-1.5 text-3xl font-bold tracking-tight text-[#09090B]">
              {champion ? champion.name : "Mesa Finalizada"}
            </h1>
            <p className="mt-1 text-sm font-semibold tabular-nums text-[#71717A]">
              {champion
                ? `${formatCredits(champion.credits)} créditos finales`
                : ""}
            </p>

            {/* Quick Stats */}
            <div className="mt-6 grid grid-cols-1 gap-3 text-left sm:grid-cols-3">
              <div className="rounded-xl border border-zinc-200 bg-[#F8FAFC] p-3.5">
                <p className="text-[11px] font-medium text-[#71717A]">
                  Mejor racha ganadora
                </p>
                <p className="mt-1 text-lg font-bold tabular-nums text-[#09090B]">
                  {matchStats.bestStreakVal > 0
                    ? `${matchStats.bestStreakVal} mano(s)`
                    : "—"}
                </p>
                <p className="text-[11px] text-[#71717A]">
                  {matchStats.bestStreakOwner}
                </p>
              </div>

              <div className="rounded-xl border border-zinc-200 bg-[#F8FAFC] p-3.5">
                <p className="text-[11px] font-medium text-[#71717A]">
                  Blackjacks naturales
                </p>
                <p className="mt-1 text-lg font-bold tabular-nums text-[#09090B]">
                  {matchStats.totalBlackjacks}
                </p>
                <p className="text-[11px] text-[#71717A]">
                  21 exacto con 2 cartas
                </p>
              </div>

              <div className="rounded-xl border border-zinc-200 bg-[#F8FAFC] p-3.5">
                <p className="text-[11px] font-medium text-[#71717A]">
                  Mayor ganancia en 1 mano
                </p>
                <p className="mt-1 text-lg font-bold tabular-nums text-[#09090B]">
                  {matchStats.biggestWinVal > 0
                    ? `+${formatCredits(matchStats.biggestWinVal)} cr.`
                    : "—"}
                </p>
                <p className="text-[11px] text-[#71717A]">
                  {matchStats.biggestWinOwner}
                </p>
              </div>
            </div>
          </section>

          {/* Final Standings Table */}
          <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="text-sm font-semibold text-[#09090B]">
              Clasificación Final
            </h2>
            <div className="mt-3 divide-y divide-zinc-100">
              {rankedPodium.map((p, idx) => (
                <div
                  key={p.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`flex h-7 w-7 items-center justify-center rounded-lg font-mono text-xs font-bold ${
                        idx === 0
                          ? "bg-[#18181B] text-white"
                          : "border border-zinc-200 bg-[#F8FAFC] text-[#71717A]"
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-[#09090B]">
                          {p.name}
                        </span>
                        {idx === 0 && (
                          <Crown className="h-3.5 w-3.5 text-[#2563EB]" />
                        )}
                        {p.eliminated && (
                          <span className="rounded bg-[#F4F4F5] px-2 py-0.5 text-[10px] font-semibold text-[#71717A]">
                            Eliminado (Ronda {p.eliminatedAtRound ?? "—"})
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#71717A]">
                        {p.handsWon} victoria(s) · {p.blackjacksCount} Blackjack
                        · Racha máx: {p.bestStreak}
                      </p>
                    </div>
                  </div>

                  <span className="font-mono text-sm font-bold tabular-nums text-[#09090B]">
                    {formatCredits(p.credits)} cr.
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-6 flex flex-wrap gap-3 border-t border-zinc-100 pt-5">
              <button
                type="button"
                onClick={handleQuickRematch}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#18181B] px-5 py-3 text-sm font-semibold text-white hover:bg-zinc-800"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Revancha Rápida</span>
              </button>
              <button
                type="button"
                onClick={handleReturnToSetupLobby}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-white px-5 py-3 text-sm font-semibold text-[#09090B] hover:bg-zinc-50"
              >
                <span>Volver al Lobby</span>
              </button>
            </div>
          </section>
        </main>
      </div>
    );
  }

  // =========================================================
  // PHASE B: MESA EN JUEGO (BETTING -> TURNS -> DEALER -> SETTLEMENT)
  // =========================================================
  const activeTurnPlayer = activeTurnPlayerId
    ? players.find((p) => p.id === activeTurnPlayerId) ?? null
    : null;
  const activeTurnHand = activeTurnPlayerId
    ? hands[activeTurnPlayerId] ?? null
    : null;
  const activeTurnEval = activeTurnHand
    ? evaluateHand(activeTurnHand.cards)
    : null;
  const canActivePlayerDouble = Boolean(
    allowDoubleDown &&
      activeTurnPlayer &&
      activeTurnHand &&
      activeTurnHand.status === "playing" &&
      activeTurnHand.cards.length === 2 &&
      activeTurnPlayer.credits >= activeTurnHand.bet
  );

  const dealerEvalFull = evaluateHand(dealerCards);
  const dealerVisibleEval =
    dealerCards.length > 0 ? evaluateHand([dealerCards[0]!]) : null;

  const eliminatedPlayers = players.filter((p) => p.eliminated);

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <TopNav
        title="21 (Blackjack)"
        showBackToLobby
        onResetGame={handleReturnToSetupLobby}
        resetLabel="Configurar"
      />

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-5 px-4 py-6 sm:px-6 sm:py-8">
        {/* Top Round Bar */}
        <header className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white px-4 py-3 shadow-sm">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#18181B] px-2.5 py-1 text-xs font-semibold tabular-nums text-white">
              <span>
                Ronda {roundNumber}
                {victoryMode === "rounds" ? ` / ${maxRounds}` : ""}
              </span>
            </span>

            <span className="rounded-md border border-zinc-200 bg-[#F8FAFC] px-2.5 py-1 text-xs font-medium text-[#09090B]">
              {gameMode === "dealer"
                ? "Contra la Banca"
                : "Pozo / Todos vs Todos"}
            </span>

            <span className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-[#F8FAFC] px-2.5 py-1 text-xs font-medium tabular-nums text-[#71717A]">
              <Layers className="h-3.5 w-3.5" />
              <span>Mazo: {shoe.length}</span>
            </span>

            {reshuffleBanner && (
              <span className="rounded-md bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-[#2563EB]">
                Mazo rebarajado (4 barajas)
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {roundStep !== "betting" && gameMode === "pot" && (
              <span className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-3 py-1 text-xs font-bold tabular-nums text-[#2563EB]">
                <Coins className="h-3.5 w-3.5" />
                <span>Pozo: {formatCredits(totalCurrentPot)} cr.</span>
              </span>
            )}

            <button
              type="button"
              onClick={() => setSoundEnabled((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-medium text-[#09090B] hover:bg-zinc-100"
            >
              {soundEnabled ? (
                <>
                  <Volume2 className="h-3.5 w-3.5 text-[#2563EB]" />
                  <span className="hidden sm:inline">Sonido</span>
                </>
              ) : (
                <>
                  <VolumeX className="h-3.5 w-3.5 text-zinc-400" />
                  <span className="hidden sm:inline">Silencio</span>
                </>
              )}
            </button>
          </div>
        </header>

        {/* ===================================================== */}
        {/* STEP 1: FASE DE APUESTAS                              */}
        {/* ===================================================== */}
        {roundStep === "betting" && (
          <section className="space-y-5">
            <div className="flex flex-wrap items-end justify-between gap-3 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-6">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
                  Paso 1 · Fase de Apuestas
                </p>
                <h2 className="mt-1 text-xl font-bold text-[#09090B]">
                  {gameMode === "dealer"
                    ? "Define la apuesta de cada jugador"
                    : "Cuota fija al pozo común"}
                </h2>
                <p className="mt-0.5 text-xs text-[#71717A]">
                  Apuesta mínima de mesa:{" "}
                  <strong className="text-[#09090B]">{minBet} cr.</strong>{" "}
                  (quien tenga menos entra automáticamente en All-in).
                </p>
              </div>

              <button
                type="button"
                disabled={!allBetsValid}
                onClick={handleDealCards}
                className="inline-flex items-center gap-2 rounded-xl bg-[#18181B] px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <span>Repartir Cartas</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>

            {/* In Pot Mode, master fixed-stake bar so everyone contributes the same fixed stake */}
            {gameMode === "pot" && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white px-4 py-3.5 shadow-sm sm:px-5">
                <div>
                  <p className="text-xs font-bold text-[#09090B]">
                    Apuesta fija de la ronda:{" "}
                    <span className="font-mono text-[#2563EB]">
                      {formatCredits(potStakeDraft)} cr.
                    </span>
                  </p>
                  <p className="text-[11px] text-[#71717A]">
                    Pozo estimado:{" "}
                    <strong className="text-[#09090B]">
                      {formatCredits(
                        activePlayers.reduce(
                          (s, p) => s + (betDrafts[p.id] ?? 0),
                          0
                        )
                      )}{" "}
                      cr.
                    </strong>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => applyPotStakeToAll(minBet)}
                    className="rounded-lg border border-zinc-200 bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-semibold text-[#71717A] hover:text-[#09090B]"
                  >
                    Mín ({minBet})
                  </button>
                  {([50, 100, 250] as const).map((inc) => (
                    <button
                      key={inc}
                      type="button"
                      onClick={() => applyPotStakeToAll(potStakeDraft + inc)}
                      className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-semibold tabular-nums text-[#09090B] hover:border-[#2563EB] hover:text-[#2563EB]"
                    >
                      +{inc}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      const prevLast = activePlayers[0]?.lastBet ?? minBet;
                      applyPotStakeToAll(prevLast);
                    }}
                    className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#09090B] hover:bg-zinc-50"
                  >
                    Repetir última
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const maxStack = Math.max(
                        ...activePlayers.map((p) => p.credits)
                      );
                      applyPotStakeToAll(maxStack);
                    }}
                    className="rounded-lg bg-[#18181B] px-3 py-1.5 text-xs font-semibold text-white hover:bg-zinc-800"
                  >
                    All-in
                  </button>
                </div>
              </div>
            )}

            {/* Active Players Betting Grid */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {activePlayers.map((p) => {
                const currentDraft = betDrafts[p.id] ?? minBet;
                const { minAllowed, maxAllowed, isForcedAllIn } = getBetBounds(
                  p.credits,
                  minBet
                );
                const isAllIn = currentDraft >= p.credits;

                return (
                  <div
                    key={p.id}
                    className="flex flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="flex h-6 w-6 items-center justify-center rounded-md border border-zinc-200 bg-[#F8FAFC] font-mono text-[11px] font-bold text-[#71717A]">
                            {p.seat}
                          </span>
                          <h3 className="text-sm font-bold text-[#09090B]">
                            {p.name}
                          </h3>
                          {(isForcedAllIn || isAllIn) && (
                            <span className="rounded bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-[#2563EB]">
                              {isForcedAllIn ? "ALL-IN FORZADO" : "ALL-IN"}
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-[#71717A]">
                          Saldo disponible:{" "}
                          <strong className="font-mono text-[#09090B]">
                            {formatCredits(p.credits)} cr.
                          </strong>
                        </p>
                      </div>

                      <div className="text-right">
                        <span className="text-[11px] font-medium text-[#71717A]">
                          Apuesta
                        </span>
                        <p className="font-mono text-lg font-bold tabular-nums text-[#09090B]">
                          {formatCredits(currentDraft)}
                        </p>
                      </div>
                    </div>

                    {gameMode === "dealer" ? (
                      <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-zinc-100 pt-3.5">
                        <button
                          type="button"
                          disabled={isForcedAllIn || currentDraft === minAllowed}
                          onClick={() => adjustPlayerBet(p.id, minAllowed)}
                          className="rounded-lg border border-zinc-200 bg-[#F8FAFC] px-2.5 py-1.5 text-[11px] font-semibold text-[#71717A] hover:text-[#09090B] disabled:opacity-45"
                        >
                          Mín
                        </button>
                        {([50, 100, 250] as const).map((chip) => (
                          <button
                            key={chip}
                            type="button"
                            disabled={currentDraft >= maxAllowed}
                            onClick={() =>
                              adjustPlayerBet(p.id, currentDraft + chip)
                            }
                            className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold tabular-nums text-[#09090B] hover:border-[#2563EB] hover:text-[#2563EB] disabled:opacity-45"
                          >
                            +{chip}
                          </button>
                        ))}
                        <button
                          type="button"
                          disabled={isForcedAllIn}
                          onClick={() => adjustPlayerBet(p.id, p.lastBet)}
                          className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#09090B] hover:bg-zinc-50 disabled:opacity-45"
                        >
                          Repetir ({formatCredits(clampPlayerBet(p.lastBet, p.credits, minBet))})
                        </button>
                        <button
                          type="button"
                          disabled={currentDraft >= maxAllowed}
                          onClick={() => adjustPlayerBet(p.id, maxAllowed)}
                          className="ml-auto rounded-lg bg-[#18181B] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-zinc-800 disabled:opacity-45"
                        >
                          All-in
                        </button>
                      </div>
                    ) : (
                      <p className="mt-3 border-t border-zinc-100 pt-2.5 text-[11px] text-[#71717A]">
                        {isForcedAllIn
                          ? "Aporta todo su saldo restante al pozo común."
                          : "Aporta la cuota fija de la mesa al pozo común."}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            {eliminatedPlayers.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-xs text-[#71717A]">
                <span className="font-semibold text-[#09090B]">
                  Fuera de mesa (0 cr.):
                </span>
                {eliminatedPlayers.map((ep) => (
                  <span
                    key={ep.id}
                    className="rounded-md bg-[#F4F4F5] px-2 py-0.5 text-[11px] font-medium text-[#71717A]"
                  >
                    {ep.name}
                  </span>
                ))}
              </div>
            )}
          </section>
        )}

        {/* ===================================================== */}
        {/* STEPS 2, 3 & 4: CARDS, TURNS, DEALER & SETTLEMENT     */}
        {/* ===================================================== */}
        {roundStep !== "betting" && (
          <div className="space-y-5">
            {/* DEALER PANEL (Contra la Banca mode) */}
            {gameMode === "dealer" && (
              <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-[#71717A]">
                        Banca (CPU)
                      </span>
                      {roundStep === "dealer_turn" && (
                        <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#2563EB]">
                          Jugando turno…
                        </span>
                      )}
                      {dealerRevealed && dealerEvalFull.isNaturalBlackjack && (
                        <span className="rounded-md bg-[#18181B] px-2 py-0.5 text-[10px] font-bold text-white">
                          BLACKJACK
                        </span>
                      )}
                      {dealerRevealed && dealerEvalFull.isBust && (
                        <span className="rounded-md bg-red-50 px-2 py-0.5 text-[10px] font-bold text-[#DC2626]">
                          SE PASÓ ({dealerEvalFull.bestTotal})
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#71717A]">
                      Roba obligatoriamente hasta 16 y se planta en 17 o más.
                    </p>
                  </div>

                  <div className="rounded-xl border border-zinc-200 bg-[#F8FAFC] px-3.5 py-1.5 text-right">
                    <span className="block text-[10px] font-medium uppercase text-[#71717A]">
                      {dealerRevealed ? "Puntaje Banca" : "Carta visible"}
                    </span>
                    <span
                      className={`font-mono text-lg font-bold tabular-nums ${
                        dealerRevealed && dealerEvalFull.isBust
                          ? "text-[#DC2626]"
                          : "text-[#09090B]"
                      }`}
                    >
                      {dealerRevealed
                        ? dealerEvalFull.displayLabel
                        : dealerVisibleEval?.displayLabel ?? "—"}
                    </span>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2.5">
                  {dealerCards.map((c, idx) => (
                    <PlayingCardView
                      key={c.id}
                      card={c}
                      hidden={!dealerRevealed && idx === 1}
                      size="md"
                      index={idx}
                    />
                  ))}
                </div>
              </section>
            )}

            {/* FEATURED ACTIVE PLAYER TURN SPOTLIGHT */}
            {roundStep === "player_turns" &&
              activeTurnPlayer &&
              activeTurnHand &&
              activeTurnEval && (
                <section className="rounded-2xl border-2 border-[#2563EB] bg-white p-5 shadow-sm sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-[#2563EB]">
                          Asiento {activeTurnPlayer.seat} · En turno
                        </span>
                        <span className="text-xs text-[#71717A]">
                          Apuesta:{" "}
                          <strong className="font-mono text-[#09090B]">
                            {formatCredits(activeTurnHand.bet)} cr.
                          </strong>
                          {" · "}Saldo libre:{" "}
                          <strong className="font-mono text-[#09090B]">
                            {formatCredits(activeTurnPlayer.credits)} cr.
                          </strong>
                        </span>
                      </div>
                      <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#09090B]">
                        Turno de {activeTurnPlayer.name}
                      </h2>
                    </div>

                    <div className="flex items-center gap-2">
                      {activeTurnHand.status === "bust" && (
                        <span className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-[#DC2626]">
                          TE PASASTE (BUST)
                        </span>
                      )}
                      {activeTurnHand.status === "stood" &&
                        activeTurnEval.bestTotal === 21 && (
                          <span className="rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-bold text-[#2563EB]">
                            ¡21 EXACTO!
                          </span>
                        )}
                      <div className="rounded-xl border border-zinc-200 bg-[#F8FAFC] px-4 py-2 text-right">
                        <span className="block text-[10px] font-semibold uppercase text-[#71717A]">
                          Puntaje
                        </span>
                        <span
                          className={`font-mono text-2xl font-bold tabular-nums ${
                            activeTurnEval.isBust
                              ? "text-[#DC2626]"
                              : "text-[#09090B]"
                          }`}
                        >
                          {activeTurnEval.displayLabel}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Active Player Cards */}
                  <div className="mt-5 flex flex-wrap items-center gap-3">
                    {activeTurnHand.cards.map((card, idx) => (
                      <PlayingCardView
                        key={card.id}
                        card={card}
                        size="lg"
                        index={idx}
                      />
                    ))}
                  </div>

                  {/* Turn Action Buttons */}
                  <div className="mt-6 flex flex-wrap items-center gap-2.5 border-t border-zinc-100 pt-4">
                    <button
                      type="button"
                      disabled={isTransitioningTurn}
                      onClick={handleHit}
                      className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#18181B] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-zinc-800 disabled:opacity-50 sm:flex-none"
                    >
                      <span>Pedir carta</span>
                      <kbd className="hidden rounded bg-zinc-700 px-1.5 py-0.5 font-mono text-[10px] text-zinc-200 sm:inline">
                        H
                      </kbd>
                    </button>

                    <button
                      type="button"
                      disabled={isTransitioningTurn}
                      onClick={handleStand}
                      className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-white px-5 py-3 text-sm font-semibold text-[#09090B] transition-colors hover:bg-zinc-50 disabled:opacity-50 sm:flex-none"
                    >
                      <span>Plantarse</span>
                      <kbd className="hidden rounded border border-zinc-200 bg-[#F8FAFC] px-1.5 py-0.5 font-mono text-[10px] text-[#71717A] sm:inline">
                        S
                      </kbd>
                    </button>

                    {canActivePlayerDouble && (
                      <button
                        type="button"
                        disabled={isTransitioningTurn}
                        onClick={handleDoubleDown}
                        className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-3 text-sm font-semibold text-[#2563EB] transition-colors hover:bg-blue-100/70 disabled:opacity-50 sm:flex-none"
                      >
                        <span>
                          Doblar (×2 · +{formatCredits(activeTurnHand.bet)})
                        </span>
                        <kbd className="hidden rounded border border-blue-200 bg-white px-1.5 py-0.5 font-mono text-[10px] text-[#2563EB] sm:inline">
                          D
                        </kbd>
                      </button>
                    )}
                  </div>
                </section>
              )}

            {/* SETTLEMENT SUMMARY BANNER */}
            {roundStep === "settlement" && (
              <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-6">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
                    Liquidación · Ronda {roundNumber}
                  </p>
                  <h2 className="mt-1 text-lg font-bold text-[#09090B]">
                    {isCurrentRoundFinal
                      ? "¡Partida decidida! Revisa los pagos finales"
                      : "Resultados de la mano"}
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={handleNextRoundOrFinish}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#18181B] px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-zinc-800"
                >
                  <span>
                    {isCurrentRoundFinal ? "Ver Campeón" : "Siguiente Ronda"}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </section>
            )}

            {/* ALL SEATS OVERVIEW GRID */}
            <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {roundParticipants.map((p) => {
                const hand = hands[p.id];
                if (!hand) return null;
                const ev = evaluateHand(hand.cards);
                const isTurn =
                  roundStep === "player_turns" && activeTurnPlayerId === p.id;
                const dimCard =
                  roundStep === "player_turns" &&
                  activeTurnPlayerId !== null &&
                  !isTurn;

                return (
                  <div
                    key={p.id}
                    className={`rounded-2xl border bg-white p-4 shadow-sm transition-opacity sm:p-5 ${
                      isTurn
                        ? "border-[#2563EB] ring-1 ring-[#2563EB]/30"
                        : "border-zinc-200"
                    } ${dimCard ? "opacity-75" : "opacity-100"}`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="flex h-5 w-5 items-center justify-center rounded border border-zinc-200 bg-[#F8FAFC] font-mono text-[10px] font-bold text-[#71717A]">
                            {p.seat}
                          </span>
                          <h3 className="text-sm font-bold text-[#09090B]">
                            {p.name}
                          </h3>
                          {hand.doubled && (
                            <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-bold text-[#2563EB]">
                              DOBLÓ ×2
                            </span>
                          )}
                          {p.eliminated && roundStep === "settlement" && (
                            <span className="rounded bg-[#F4F4F5] px-2 py-0.5 text-[10px] font-bold text-[#71717A]">
                              ELIMINADO
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-[11px] text-[#71717A]">
                          Apuesta:{" "}
                          <strong className="font-mono text-[#09090B]">
                            {formatCredits(hand.bet)}
                          </strong>{" "}
                          · Saldo:{" "}
                          <strong className="font-mono text-[#09090B]">
                            {formatCredits(p.credits)} cr.
                          </strong>
                        </p>
                      </div>

                      {/* Status / Settlement Outcome Badge */}
                      <div className="flex items-center gap-2">
                        {roundStep === "settlement" && hand.outcome ? (
                          hand.outcome === "blackjack" ? (
                            <span className="rounded-md bg-[#18181B] px-2.5 py-1 text-[11px] font-bold tabular-nums text-white">
                              BLACKJACK (
                              {gameMode === "dealer"
                                ? `+1.5x · +${formatCredits(hand.netDelta ?? 0)}`
                                : `+${formatCredits(hand.netDelta ?? 0)}`}
                              )
                            </span>
                          ) : hand.outcome === "win" ? (
                            <span className="rounded-md bg-blue-50 px-2.5 py-1 text-[11px] font-bold tabular-nums text-[#2563EB]">
                              GANÓ (
                              {gameMode === "dealer"
                                ? `+1x · +${formatCredits(hand.netDelta ?? 0)}`
                                : `+${formatCredits(hand.netDelta ?? 0)}`}
                              )
                            </span>
                          ) : hand.outcome === "push" ? (
                            <span className="rounded-md border border-zinc-200 bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-semibold text-[#71717A]">
                              EMPATE (0)
                            </span>
                          ) : (
                            <span className="rounded-md border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-bold tabular-nums text-[#DC2626]">
                              PERDIÓ (-{formatCredits(hand.bet)})
                            </span>
                          )
                        ) : hand.status === "blackjack" ? (
                          <span className="rounded-md bg-[#18181B] px-2.5 py-1 text-[11px] font-bold text-white">
                            BLACKJACK
                          </span>
                        ) : hand.status === "bust" ? (
                          <span className="rounded-md border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-bold text-[#DC2626]">
                            TE PASASTE (BUST)
                          </span>
                        ) : hand.status === "stood" ? (
                          <span className="rounded-md border border-zinc-200 bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-semibold text-[#09090B]">
                            PLANTADO
                          </span>
                        ) : isTurn ? (
                          <span className="rounded-md bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-[#2563EB]">
                            EN TURNO
                          </span>
                        ) : (
                          <span className="rounded-md bg-[#F8FAFC] px-2 py-1 text-[11px] font-medium text-[#71717A]">
                            Esperando
                          </span>
                        )}

                        <span
                          className={`rounded-lg border border-zinc-200 bg-[#F8FAFC] px-2.5 py-1 font-mono text-xs font-bold tabular-nums ${
                            ev.isBust ? "text-[#DC2626]" : "text-[#09090B]"
                          }`}
                        >
                          {ev.displayLabel}
                        </span>
                      </div>
                    </div>

                    <div className="mt-3.5 flex flex-wrap items-center gap-2">
                      {hand.cards.map((c, idx) => (
                        <PlayingCardView
                          key={c.id}
                          card={c}
                          size="sm"
                          index={idx}
                        />
                      ))}
                    </div>
                  </div>
                );
              })}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
