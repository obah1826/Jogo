"use client";

import {
  FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Coins,
  Layers,
  Loader2,
  Play,
  RotateCcw,
  Smartphone,
  Spade,
  User,
  Users,
  Volume2,
  VolumeX,
} from "lucide-react";
import { TopNav } from "@/components/layout/TopNav";
import { GameHowToPlay } from "@/components/layout/GameHowToPlay";
import { PartyGameBanner } from "@/components/party/PartyGameBanner";
import { RandomNickButton } from "@/components/ui/RandomNickButton";
import {
  AceValueSelectorBar,
  formatCredits,
  HandStatusBadge,
  OutcomeBadge,
  PlayingCardView,
} from "@/components/veintiuno/PlayingCardView";
import { pickRandomNick } from "@/data/randomNicks";
import {
  playBlackjackBustSound,
  playBlackjackWinSound,
  playCardDealSound,
  playChipClickSound,
} from "@/lib/blackjackAudio";
import {
  AceChoicesMap,
  applyPlayerAceChoice,
  BlackjackCard,
  clampPlayerBet,
  createShuffledShoe,
  deriveHandStatusAfterHit,
  deriveInitialHandStatus,
  drawFromShoe,
  evaluateHand,
  getBetBounds,
  HandStatus,
  normalizeAceChoices,
  RoundOutcomeKind,
  settleRoundAgainstDealer,
  SHOE_DECK_COUNT,
  shouldDealerHit,
  shouldReshuffleShoe,
  TOTAL_SHOE_CARDS,
} from "@/lib/blackjackEngine";
import { triggerHaptic } from "@/lib/globalAudio";
import {
  AutoPartySessionPayload,
  saveAutoPartySession,
} from "@/lib/partyClientHelper";
import { setClientStorageItem } from "@/lib/useImpostorSync";

type HubTab = "online" | "solo";
type SoloStep = "betting" | "playing" | "dealer_turn" | "settlement" | "gameover";

export default function VeintiunoHubPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<HubTab>("online");

  // ==================== ONLINE ROOM CREATION / JOIN ====================
  const [creatorName, setCreatorName] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [onlineError, setOnlineError] = useState<string | null>(null);

  // ==================== SOLO VS CPU DEALER MODE ====================
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [soloCredits, setSoloCredits] = useState(1000);
  const [soloLastBet, setSoloLastBet] = useState(100);
  const [soloBetDraft, setSoloBetDraft] = useState(100);
  const [soloRound, setSoloRound] = useState(1);
  const [soloStep, setSoloStep] = useState<SoloStep>("betting");
  const [soloShoe, setSoloShoe] = useState<BlackjackCard[]>([]);
  const [soloShoeGen, setSoloShoeGen] = useState(1);
  const [soloCards, setSoloCards] = useState<BlackjackCard[]>([]);
  const [soloAceChoices, setSoloAceChoices] = useState<AceChoicesMap>({});
  const [soloStatus, setSoloStatus] = useState<HandStatus>("playing");
  const [soloBetInPlay, setSoloBetInPlay] = useState(100);
  const [soloDoubled, setSoloDoubled] = useState(false);
  const [dealerCards, setDealerCards] = useState<BlackjackCard[]>([]);
  const [dealerRevealed, setDealerRevealed] = useState(false);
  const [soloOutcome, setSoloOutcome] = useState<{
    kind: RoundOutcomeKind;
    netDelta: number;
  } | null>(null);
  const [soloWins, setSoloWins] = useState(0);
  const [soloBestCredits, setSoloBestCredits] = useState(1000);

  const dealerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (dealerTimerRef.current) clearTimeout(dealerTimerRef.current);
    };
  }, []);

  const handleCreateOnlineRoom = async (e: FormEvent) => {
    e.preventDefault();
    setOnlineError(null);
    const chosenName = creatorName.trim() || pickRandomNick();
    if (!creatorName.trim()) setCreatorName(chosenName);
    setIsCreating(true);
    try {
      const res = await fetch("/api/veintiuno/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: chosenName }),
      });
      const data = (await res.json()) as {
        code?: string;
        playerToken?: string;
        partySession?: AutoPartySessionPayload;
        error?: string;
      };
      if (!res.ok || !data.code || !data.playerToken) {
        throw new Error(data.error || "No se pudo crear la sala online.");
      }
      playChipClickSound(soundEnabled);
      saveAutoPartySession(data.partySession);
      setClientStorageItem(
        `jogo-veintiuno-player-${data.code}`,
        data.playerToken
      );
      router.push(`/games/veintiuno/${data.code}`);
    } catch (err) {
      setOnlineError(
        err instanceof Error ? err.message : "Error de conexión."
      );
      setIsCreating(false);
    }
  };

  const handleJoinByCode = async (e: FormEvent) => {
    e.preventDefault();
    setOnlineError(null);
    const clean = joinCode
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "");
    if (clean.length !== 4) {
      setOnlineError("Ingresa un código válido de 4 caracteres.");
      return;
    }
    setIsLookingUp(true);
    try {
      const res = await fetch(`/api/rooms/lookup/${encodeURIComponent(clean)}`);
      if (res.ok) {
        const found = (await res.json()) as { route?: string };
        if (found.route) {
          router.push(found.route);
          return;
        }
      }
      router.push(`/games/veintiuno/${clean}`);
    } catch {
      router.push(`/games/veintiuno/${clean}`);
    } finally {
      setIsLookingUp(false);
    }
  };

  // ==================== SOLO GAMEPLAY LOGIC ====================
  const soloEval = useMemo(
    () => evaluateHand(soloCards, soloAceChoices),
    [soloAceChoices, soloCards]
  );

  const dealerEval = useMemo(() => {
    if (dealerCards.length === 0) return evaluateHand([]);
    if (!dealerRevealed) return evaluateHand([dealerCards[0]!]);
    return evaluateHand(dealerCards);
  }, [dealerCards, dealerRevealed]);

  const finishSoloAgainstDealer = useCallback(
    (
      finalPlayerCards: BlackjackCard[],
      finalAceChoices: AceChoicesMap,
      finalBet: number,
      remainingCredits: number,
      currentDealerCards: BlackjackCard[],
      currentShoe: BlackjackCard[],
      currentGen: number,
      skipDealerDraws: boolean
    ) => {
      setDealerRevealed(true);
      setSoloStep("dealer_turn");

      let workingDealer = [...currentDealerCards];
      let workingShoe = [...currentShoe];
      let workingGen = currentGen;

      const stepDraw = () => {
        if (!skipDealerDraws && shouldDealerHit(workingDealer)) {
          const drawn = drawFromShoe(workingShoe, workingGen);
          if (drawn.emergencyReshuffled) workingGen += 1;
          workingShoe = drawn.remainingShoe;
          workingDealer = [...workingDealer, drawn.card];
          setDealerCards(workingDealer);
          setSoloShoe(workingShoe);
          setSoloShoeGen(workingGen);
          playCardDealSound(soundEnabled);
          dealerTimerRef.current = setTimeout(stepDraw, 550);
          return;
        }

        const [settlement] = settleRoundAgainstDealer(
          [
            {
              playerId: "solo",
              remainingCreditsAfterBet: remainingCredits,
              currentBet: finalBet,
              cards: finalPlayerCards,
              aceChoices: finalAceChoices,
            },
          ],
          workingDealer
        );

        if (!settlement) return;
        setSoloCredits(settlement.newCredits);
        setSoloBestCredits((prev) => Math.max(prev, settlement.newCredits));
        if (settlement.netDelta > 0) {
          setSoloWins((w) => w + 1);
          playBlackjackWinSound(
            soundEnabled,
            settlement.outcome === "blackjack"
          );
        } else if (settlement.netDelta < 0) {
          playBlackjackBustSound(soundEnabled);
        }
        setSoloOutcome({
          kind: settlement.outcome,
          netDelta: settlement.netDelta,
        });
        setSoloStep(settlement.newCredits <= 0 ? "gameover" : "settlement");
      };

      dealerTimerRef.current = setTimeout(stepDraw, 420);
    },
    [soundEnabled]
  );

  const handleSoloDeal = () => {
    let shoe = [...soloShoe];
    let gen = soloShoeGen;
    if (shouldReshuffleShoe(shoe)) {
      gen += 1;
      shoe = createShuffledShoe(SHOE_DECK_COUNT, gen);
    }

    const bet = clampPlayerBet(soloBetDraft, soloCredits, 100);
    const remaining = Math.max(0, soloCredits - bet);

    const drawNext = () => {
      const d = drawFromShoe(shoe, gen);
      if (d.emergencyReshuffled) gen += 1;
      shoe = d.remainingShoe;
      return d.card;
    };

    const p1 = drawNext();
    const d1 = drawNext();
    const p2 = drawNext();
    const d2 = drawNext();

    const pCards = [p1, p2];
    const dCards = [d1, d2];
    const choices = normalizeAceChoices(pCards);
    const status = deriveInitialHandStatus(pCards, choices);

    setSoloShoe(shoe);
    setSoloShoeGen(gen);
    setSoloCredits(remaining);
    setSoloLastBet(bet);
    setSoloBetInPlay(bet);
    setSoloDoubled(false);
    setSoloCards(pCards);
    setSoloAceChoices(choices);
    setSoloStatus(status);
    setDealerCards(dCards);
    setDealerRevealed(false);
    setSoloOutcome(null);
    playCardDealSound(soundEnabled);

    if (status === "blackjack") {
      finishSoloAgainstDealer(
        pCards,
        choices,
        bet,
        remaining,
        dCards,
        shoe,
        gen,
        true
      );
    } else {
      setSoloStep("playing");
    }
  };

  const handleSoloHit = () => {
    if (soloStep !== "playing" || soloStatus !== "playing") return;
    let shoe = [...soloShoe];
    let gen = soloShoeGen;
    const drawn = drawFromShoe(shoe, gen);
    if (drawn.emergencyReshuffled) gen += 1;
    shoe = drawn.remainingShoe;

    const nextCards = [...soloCards, drawn.card];
    const nextChoices = normalizeAceChoices(nextCards, soloAceChoices);
    const nextStatus = deriveHandStatusAfterHit(nextCards, false, nextChoices);

    setSoloShoe(shoe);
    setSoloShoeGen(gen);
    setSoloCards(nextCards);
    setSoloAceChoices(nextChoices);
    setSoloStatus(nextStatus);
    playCardDealSound(soundEnabled);
    triggerHaptic(10);

    if (nextStatus !== "playing") {
      finishSoloAgainstDealer(
        nextCards,
        nextChoices,
        soloBetInPlay,
        soloCredits,
        dealerCards,
        shoe,
        gen,
        nextStatus === "bust"
      );
    }
  };

  const handleSoloStand = () => {
    if (soloStep !== "playing" || soloStatus !== "playing") return;
    setSoloStatus("stood");
    triggerHaptic(10);
    finishSoloAgainstDealer(
      soloCards,
      soloAceChoices,
      soloBetInPlay,
      soloCredits,
      dealerCards,
      soloShoe,
      soloShoeGen,
      false
    );
  };

  const handleSoloDouble = () => {
    if (
      soloStep !== "playing" ||
      soloStatus !== "playing" ||
      soloCards.length !== 2 ||
      soloCredits < soloBetInPlay
    ) {
      return;
    }
    let shoe = [...soloShoe];
    let gen = soloShoeGen;
    const drawn = drawFromShoe(shoe, gen);
    if (drawn.emergencyReshuffled) gen += 1;
    shoe = drawn.remainingShoe;

    const extra = soloBetInPlay;
    const nextRemaining = Math.max(0, soloCredits - extra);
    const nextBet = soloBetInPlay + extra;
    const nextCards = [...soloCards, drawn.card];
    const nextChoices = normalizeAceChoices(nextCards, soloAceChoices);
    const nextStatus = deriveHandStatusAfterHit(nextCards, true, nextChoices);

    setSoloShoe(shoe);
    setSoloShoeGen(gen);
    setSoloCredits(nextRemaining);
    setSoloBetInPlay(nextBet);
    setSoloDoubled(true);
    setSoloCards(nextCards);
    setSoloAceChoices(nextChoices);
    setSoloStatus(nextStatus);
    playChipClickSound(soundEnabled);
    playCardDealSound(soundEnabled);

    finishSoloAgainstDealer(
      nextCards,
      nextChoices,
      nextBet,
      nextRemaining,
      dealerCards,
      shoe,
      gen,
      nextStatus === "bust"
    );
  };

  const handleSoloNextRound = () => {
    setSoloRound((r) => r + 1);
    setSoloBetDraft(clampPlayerBet(soloLastBet, soloCredits, 100));
    setSoloCards([]);
    setSoloAceChoices({});
    setDealerCards([]);
    setDealerRevealed(false);
    setSoloOutcome(null);
    setSoloStep("betting");
  };

  const handleSoloRestart = () => {
    if (dealerTimerRef.current) clearTimeout(dealerTimerRef.current);
    setSoloCredits(1000);
    setSoloLastBet(100);
    setSoloBetDraft(100);
    setSoloRound(1);
    setSoloWins(0);
    setSoloBestCredits(1000);
    setSoloShoe(createShuffledShoe(SHOE_DECK_COUNT, 1));
    setSoloShoeGen(1);
    setSoloCards([]);
    setSoloAceChoices({});
    setDealerCards([]);
    setDealerRevealed(false);
    setSoloOutcome(null);
    setSoloStep("betting");
  };

  const soloBetBounds = getBetBounds(soloCredits, 100);

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <TopNav title="21 (Blackjack)" showBackToLobby />

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6 sm:py-10">
        <PartyGameBanner gameId="veintiuno">
          {/* HEADER + MODE SWITCHER */}
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-[#71717A] shadow-sm">
                <Spade className="h-3.5 w-3.5 text-[#2563EB]" />
                <span>Salas Online (2–8) o 1 Jugador vs Banca · Mazo 4 Barajas</span>
              </div>
              <h1 className="mt-4 text-3xl font-bold tracking-tight text-[#09090B]">
                21 (Blackjack)
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-[#71717A]">
                Juega online desde cada celular con manos secretas en modo Pozo
                o compite contra la Banca automática. Tú decides en todo momento
                si tu As vale 1 u 11.
              </p>
            </div>

            <div className="inline-flex rounded-xl border border-zinc-200 bg-white p-1 shadow-xs">
              <button
                type="button"
                onClick={() => setActiveTab("online")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                  activeTab === "online"
                    ? "bg-[#18181B] text-white"
                    : "text-[#71717A] hover:text-[#09090B]"
                }`}
              >
                <Users className="h-3.5 w-3.5" />
                <span>Salas Online</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("solo")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                  activeTab === "solo"
                    ? "bg-[#18181B] text-white"
                    : "text-[#71717A] hover:text-[#09090B]"
                }`}
              >
                <User className="h-3.5 w-3.5" />
                <span>1 Jugador (Solo)</span>
              </button>
            </div>
          </div>

          {activeTab === "online" ? (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {/* CREATE ROOM CARD */}
              <form
                onSubmit={handleCreateOnlineRoom}
                className="flex flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm"
              >
                <div>
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-zinc-200 bg-[#F8FAFC] text-[#09090B]">
                    <Smartphone className="h-5 w-5 text-[#2563EB]" />
                  </div>
                  <h2 className="mt-4 text-lg font-bold text-[#09090B]">
                    Crear Mesa Online
                  </h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#71717A]">
                    Abre una sala con código y QR para hasta 8 jugadores. Cada
                    uno apuesta, pide cartas y elige el valor de sus Ases desde
                    su propia pantalla.
                  </p>

                  {onlineError ? (
                    <div className="mt-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-[#DC2626]">
                      <AlertCircle className="h-4 w-4 shrink-0" />
                      <span>{onlineError}</span>
                    </div>
                  ) : null}

                  <div className="mt-5">
                    <label className="block text-xs font-semibold text-[#09090B]">
                      Tu nombre de anfitrión
                    </label>
                    <div className="mt-1.5 flex items-center gap-2">
                      <input
                        type="text"
                        maxLength={20}
                        value={creatorName}
                        onChange={(e) => setCreatorName(e.target.value)}
                        placeholder="Ej. Juanito 6 Brazos (o vacío)"
                        className="flex-1 rounded-xl border border-zinc-200 bg-[#F8FAFC] px-3.5 py-2.5 text-sm font-medium text-[#09090B] placeholder:text-zinc-400 focus:border-[#2563EB] focus:bg-white focus:outline-none"
                      />
                      <RandomNickButton
                        currentValue={creatorName}
                        onPick={setCreatorName}
                      />
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isCreating}
                  className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#18181B] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-zinc-800 disabled:opacity-50"
                >
                  {isCreating ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <>
                      <span>Crear Mesa Online</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </form>

              {/* JOIN ROOM BY CODE CARD */}
              <form
                onSubmit={handleJoinByCode}
                className="flex flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm"
              >
                <div>
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-zinc-200 bg-[#F8FAFC] text-[#09090B]">
                    <Users className="h-5 w-5" />
                  </div>
                  <h2 className="mt-4 text-lg font-bold text-[#09090B]">
                    Unirse con Código
                  </h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#71717A]">
                    ¿Tu grupo ya abrió una sala o una Party? Escribe el código
                    de 4 letras para sentarte directamente en la mesa.
                  </p>

                  <div className="mt-5">
                    <label className="block text-xs font-semibold text-[#09090B]">
                      Código de 4 letras
                    </label>
                    <input
                      type="text"
                      maxLength={4}
                      value={joinCode}
                      onChange={(e) =>
                        setJoinCode(e.target.value.toUpperCase())
                      }
                      placeholder="ABCD"
                      className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-[#F8FAFC] px-4 py-2.5 text-center font-mono text-lg font-bold tracking-[0.3em] text-[#09090B] uppercase placeholder:text-zinc-300 focus:border-[#2563EB] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLookingUp}
                  className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-zinc-300 bg-white px-5 py-3 text-sm font-semibold text-[#09090B] transition-colors hover:bg-zinc-50 disabled:opacity-50"
                >
                  {isLookingUp ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <>
                      <span>Entrar con código</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </form>
            </div>
          ) : (
            /* ==================== SOLO VS DEALER VIEW ==================== */
            <div className="space-y-5">
              {/* Solo Header Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-200 bg-white px-4 py-3 shadow-sm">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="rounded-lg bg-[#18181B] px-2.5 py-1 text-xs font-bold text-white">
                    Mano #{soloRound}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-[#2563EB]">
                    <Coins className="h-3.5 w-3.5" />
                    <span>Saldo: {formatCredits(soloCredits)} cr.</span>
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-[#F8FAFC] px-2.5 py-1 text-xs font-medium text-[#71717A]">
                    <Layers className="h-3.5 w-3.5" />
                    <span>
                      Mazo: {soloShoe.length || TOTAL_SHOE_CARDS}
                    </span>
                  </span>
                  <span className="text-xs text-[#71717A]">
                    Récord:{" "}
                    <strong className="text-[#09090B]">
                      {formatCredits(soloBestCredits)} cr.
                    </strong>{" "}
                    · Ganadas: {soloWins}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSoundEnabled((v) => !v)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-medium text-[#09090B]"
                  >
                    {soundEnabled ? (
                      <Volume2 className="h-3.5 w-3.5 text-[#2563EB]" />
                    ) : (
                      <VolumeX className="h-3.5 w-3.5 text-[#71717A]" />
                    )}
                    <span>Sonido</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSoloRestart}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#09090B] hover:bg-zinc-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Reiniciar</span>
                  </button>
                </div>
              </div>

              {soloStep === "betting" ? (
                <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <h2 className="text-lg font-bold text-[#09090B]">
                        Haz tu apuesta contra la Banca
                      </h2>
                      <p className="mt-1 text-xs text-[#71717A]">
                        Apuesta mínima: 100 cr. · Blackjack Natural paga 3:2.
                      </p>
                    </div>
                    <div className="rounded-xl border border-zinc-200 bg-[#F8FAFC] px-4 py-2 text-right">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
                        Apuesta
                      </p>
                      <p className="font-mono text-2xl font-bold text-[#09090B]">
                        {formatCredits(
                          clampPlayerBet(soloBetDraft, soloCredits, 100)
                        )}{" "}
                        cr.
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        playChipClickSound(soundEnabled);
                        setSoloBetDraft(soloBetBounds.minAllowed);
                      }}
                      className="rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#09090B]"
                    >
                      Mín ({formatCredits(soloBetBounds.minAllowed)})
                    </button>
                    {[50, 100, 250].map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => {
                          playChipClickSound(soundEnabled);
                          setSoloBetDraft((prev) =>
                            clampPlayerBet(prev + chip, soloCredits, 100)
                          );
                        }}
                        className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#09090B] hover:border-[#2563EB]"
                      >
                        +{chip}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => {
                        playChipClickSound(soundEnabled);
                        setSoloBetDraft(soloBetBounds.maxAllowed);
                      }}
                      className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-[#2563EB]"
                    >
                      All-in ({formatCredits(soloBetBounds.maxAllowed)})
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleSoloDeal}
                    className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#18181B] px-5 py-3 text-sm font-semibold text-white hover:bg-zinc-800"
                  >
                    <Play className="h-4 w-4" />
                    <span>Repartir Cartas</span>
                  </button>
                </section>
              ) : (
                <div className="space-y-4">
                  {/* Dealer Box */}
                  <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
                          Banca Automática (17+)
                        </p>
                        <h3 className="text-base font-bold text-[#09090B]">
                          Mano de la Banca
                        </h3>
                      </div>
                      <div className="rounded-xl border border-zinc-200 bg-[#F8FAFC] px-3.5 py-2 text-center">
                        <p className="text-[10px] font-semibold uppercase text-[#71717A]">
                          {dealerRevealed ? "Puntaje" : "Visible"}
                        </p>
                        <p className="font-mono text-xl font-bold text-[#09090B]">
                          {dealerEval.displayLabel}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2.5">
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

                  {/* Solo Player Box */}
                  <section className="rounded-2xl border-2 border-[#2563EB] bg-white p-5 shadow-sm">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-xs text-[#71717A]">
                          Apuesta:{" "}
                          <strong className="text-[#09090B]">
                            {formatCredits(soloBetInPlay)} cr.
                          </strong>
                          {soloDoubled ? " (Doblada)" : ""}
                        </p>
                        <h3 className="mt-1 text-xl font-bold text-[#09090B]">
                          Tu Mano
                        </h3>
                      </div>

                      <div className="flex items-center gap-2.5">
                        {soloOutcome ? (
                          <OutcomeBadge
                            outcome={soloOutcome.kind}
                            netDelta={soloOutcome.netDelta}
                          />
                        ) : (
                          <HandStatusBadge
                            status={soloStatus}
                            isTurn={soloStep === "playing"}
                          />
                        )}
                        <div className="min-w-[74px] rounded-xl border border-zinc-200 bg-[#F8FAFC] px-3.5 py-2 text-center">
                          <p className="text-[10px] font-semibold uppercase text-[#71717A]">
                            Puntaje
                          </p>
                          <p
                            className={`font-mono text-2xl font-bold ${
                              soloEval.isBust
                                ? "text-[#DC2626]"
                                : "text-[#09090B]"
                            }`}
                          >
                            {soloEval.displayLabel}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-3 pb-1">
                      {soloCards.map((c, idx) => {
                        const aceVal = soloEval.resolvedAceChoices[c.id];
                        const opt = soloEval.aceOptions.find(
                          (o) => o.cardId === c.id
                        );
                        const canToggle = Boolean(
                          soloStep === "playing" &&
                            soloStatus === "playing" &&
                            c.rank === "A" &&
                            opt &&
                            (opt.chosenValue === 11 || opt.canChoose11)
                        );
                        return (
                          <PlayingCardView
                            key={c.id}
                            card={c}
                            size="lg"
                            index={idx}
                            aceChoiceValue={aceVal}
                            canToggleAce={canToggle}
                            onToggleAce={() => {
                              if (!opt) return;
                              const nextVal: 1 | 11 =
                                opt.chosenValue === 11 ? 1 : 11;
                              if (nextVal === 11 && !opt.canChoose11) return;
                              playChipClickSound(soundEnabled);
                              setSoloAceChoices((prev) =>
                                applyPlayerAceChoice(soloCards, prev, c.id, nextVal)
                              );
                            }}
                          />
                        );
                      })}
                    </div>

                    {soloStep === "playing" &&
                    soloStatus === "playing" &&
                    soloEval.aceOptions.length > 0 ? (
                      <div className="mt-4">
                        <AceValueSelectorBar
                          aceOptions={soloEval.aceOptions}
                          onSelectValue={(cardId, value) => {
                            playChipClickSound(soundEnabled);
                            setSoloAceChoices((prev) =>
                              applyPlayerAceChoice(
                                soloCards,
                                prev,
                                cardId,
                                value
                              )
                            );
                          }}
                        />
                      </div>
                    ) : null}

                    {soloStep === "playing" ? (
                      <div className="mt-5 flex flex-wrap gap-2.5 border-t border-zinc-100 pt-4">
                        <button
                          type="button"
                          onClick={handleSoloHit}
                          className="rounded-xl bg-[#18181B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800"
                        >
                          Pedir carta
                        </button>
                        <button
                          type="button"
                          onClick={handleSoloStand}
                          className="rounded-xl border border-zinc-300 bg-white px-5 py-2.5 text-sm font-semibold text-[#09090B] hover:bg-zinc-50"
                        >
                          Plantarse
                        </button>
                        {soloCards.length === 2 &&
                        soloCredits >= soloBetInPlay ? (
                          <button
                            type="button"
                            onClick={handleSoloDouble}
                            className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm font-semibold text-[#2563EB] hover:bg-blue-100/70"
                          >
                            Doblar (×2 · +{formatCredits(soloBetInPlay)})
                          </button>
                        ) : null}
                      </div>
                    ) : soloStep === "settlement" ? (
                      <div className="mt-5 border-t border-zinc-100 pt-4">
                        <button
                          type="button"
                          onClick={handleSoloNextRound}
                          className="inline-flex items-center gap-2 rounded-xl bg-[#18181B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800"
                        >
                          <span>Siguiente Mano</span>
                          <ArrowRight className="h-4 w-4" />
                        </button>
                      </div>
                    ) : soloStep === "gameover" ? (
                      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-4">
                        <p className="text-xs font-semibold text-[#DC2626]">
                          Te quedaste sin créditos · Récord alcanzado:{" "}
                          {formatCredits(soloBestCredits)} cr.
                        </p>
                        <button
                          type="button"
                          onClick={handleSoloRestart}
                          className="inline-flex items-center gap-2 rounded-xl bg-[#18181B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800"
                        >
                          <RotateCcw className="h-4 w-4" />
                          <span>Empezar de nuevo (1.000 cr.)</span>
                        </button>
                      </div>
                    ) : null}
                  </section>
                </div>
              )}
            </div>
          )}

          <GameHowToPlay gameId="veintiuno" />
        </PartyGameBanner>
      </main>
    </div>
  );
}
