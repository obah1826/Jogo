"use client";

import {
  FormEvent,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useParams, useRouter } from "next/navigation";
import QRCode from "qrcode";
import {
  AlertCircle,
  ArrowRight,
  Check,
  Clock,
  Coins,
  Copy,
  Hash,
  HelpCircle,
  Loader2,
  LogOut,
  Minus,
  Play,
  Plus,
  RotateCcw,
  Trash2,
  Trophy,
  Users,
} from "lucide-react";
import { TopNav } from "@/components/layout/TopNav";
import { GameHowToPlay } from "@/components/layout/GameHowToPlay";
import { useParty } from "@/components/party/PartyProvider";
import { RandomNickButton } from "@/components/ui/RandomNickButton";
import { pickRandomNick } from "@/data/randomNicks";
import {
  CIFRA_CATEGORY_PACKS,
  formatCifraValue,
} from "@/lib/cifraDatasets";
import {
  CifraActionPayload,
  CifraConfig,
  CifraPlayerView,
  CifraTimerSeconds,
} from "@/lib/cifraTypes";
import { playGlobalSound, triggerHaptic } from "@/lib/globalAudio";
import {
  setClientStorageItem,
  useClientStorageItem,
  useSseRoomSync,
} from "@/lib/useImpostorSync";
import {
  AutoPartySessionPayload,
  saveAutoPartySession,
} from "@/lib/partyClientHelper";

const FREE_CHIPS_MAX = 2;

export default function CifraRoomPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
          <TopNav title="Adivina la Cifra" showBackToLobby />
          <div className="flex flex-1 items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" />
          </div>
        </div>
      }
    >
      <CifraRoomContent />
    </Suspense>
  );
}

function parseNumericInput(raw: string): number | null {
  const cleaned = raw.trim().replace(/\s+/g, "").replace(",", ".");
  if (!cleaned) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

function CifraRoomContent() {
  const params = useParams<{ code: string }>();
  const router = useRouter();
  const { party, returnPartyToLobby } = useParty();
  const code = (params.code ?? "").toUpperCase();

  const storageKey = `jogo-cifra-player-${code}`;
  const { value: playerToken, hydrated: tokenChecked } =
    useClientStorageItem(storageKey);

  const [nickname, setNickname] = useState("");
  const [isJoining, setIsJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isActing, setIsActing] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [showBetHelp, setShowBetHelp] = useState(false);

  // Drafts keyed by `${round}-${phase}` so changing rounds resets cleanly without effect setState
  const [guessDraftState, setGuessDraftState] = useState<{
    key: string;
    value: string;
  }>({ key: "", value: "" });

  const [betDraftState, setBetDraftState] = useState<{
    key: string;
    free: Record<string, number>;
    bonus: Record<string, number>;
  }>({ key: "", free: {}, bonus: {} });

  // Countdown tick
  const [nowTs, setNowTs] = useState<number>(() => Date.now());
  const prevPhaseKeyRef = useRef<string>("");

  const handleAuthInvalid = useCallback(() => {
    setClientStorageItem(storageKey, null);
  }, [storageKey]);

  const encoded = encodeURIComponent(code);
  const {
    data: room,
    setData,
    error: syncError,
    isLoading,
    isConnected,
  } = useSseRoomSync<CifraPlayerView>({
    fetchUrl: code ? `/api/cifra/rooms/${encoded}` : "",
    eventsUrl: code ? `/api/cifra/rooms/${encoded}/events` : "",
    token: playerToken,
    enabled: tokenChecked && Boolean(playerToken) && Boolean(code),
    onAuthInvalid: handleAuthInvalid,
  });

  const joinUrl = useMemo(() => {
    if (typeof window === "undefined") return "";
    return `${window.location.origin}/games/cifra/${code}`;
  }, [code]);

  useEffect(() => {
    if (!joinUrl) return;
    QRCode.toDataURL(joinUrl, {
      width: 220,
      margin: 1,
      color: { dark: "#09090B", light: "#FFFFFF" },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(null));
  }, [joinUrl]);

  const sendAction = useCallback(
    async (action: CifraActionPayload) => {
      if (!playerToken || !code) return;
      setActionError(null);
      setIsActing(true);
      try {
        const res = await fetch(`/api/cifra/rooms/${encoded}/action`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-room-token": playerToken,
          },
          body: JSON.stringify({ action }),
        });
        const data = (await res.json()) as CifraPlayerView & { error?: string };
        if (!res.ok) {
          setActionError(data.error ?? "No se pudo completar la acción.");
          return;
        }
        setData(data);
      } catch {
        setActionError("Error de conexión con la sala.");
      } finally {
        setIsActing(false);
      }
    },
    [code, encoded, playerToken, setData]
  );

  const phaseKey = room ? `${room.round}-${room.phase}` : "";

  const guessDraft =
    guessDraftState.key === phaseKey
      ? guessDraftState.value
      : room?.me.myGuess !== null && room?.me.myGuess !== undefined
        ? String(room.me.myGuess)
        : "";

  const setGuessDraft = useCallback(
    (value: string) => {
      setGuessDraftState({ key: phaseKey, value });
    },
    [phaseKey]
  );

  const freeDraft = useMemo(() => {
    if (betDraftState.key === phaseKey) return betDraftState.free;
    const init: Record<string, number> = {};
    for (const b of room?.me.myBets ?? []) {
      if (b.freeChips > 0) init[b.slotId] = b.freeChips;
    }
    return init;
  }, [betDraftState, phaseKey, room]);

  const bonusDraft = useMemo(() => {
    if (betDraftState.key === phaseKey) return betDraftState.bonus;
    const init: Record<string, number> = {};
    for (const b of room?.me.myBets ?? []) {
      if (b.bonusChips > 0) init[b.slotId] = b.bonusChips;
    }
    return init;
  }, [betDraftState, phaseKey, room]);

  // Play sound/haptic cues whenever round or phase changes
  useEffect(() => {
    if (!room) return;
    if (prevPhaseKeyRef.current !== phaseKey) {
      prevPhaseKeyRef.current = phaseKey;
      if (room.phase === "guessing" || room.phase === "betting") {
        playGlobalSound("tap");
      } else if (room.phase === "reveal") {
        playGlobalSound("success");
        triggerHaptic(30);
      } else if (room.phase === "finished") {
        playGlobalSound("win");
        triggerHaptic([40, 40, 60]);
      }
    }
  }, [room, phaseKey]);

  // Countdown clock and automatic timer sync
  useEffect(() => {
    if (!room?.phaseEndsAt) return;
    const id = setInterval(() => {
      const now = Date.now();
      setNowTs(now);
      if (room.phaseEndsAt && now >= room.phaseEndsAt) {
        clearInterval(id);
        sendAction({ type: "check_timer" });
      }
    }, 500);
    return () => clearInterval(id);
  }, [room?.phaseEndsAt, sendAction]);

  const remainingSeconds = useMemo(() => {
    if (!room?.phaseEndsAt) return null;
    return Math.max(0, Math.ceil((room.phaseEndsAt - nowTs) / 1000));
  }, [room?.phaseEndsAt, nowTs]);

  const totalFreeUsed = useMemo(
    () => Object.values(freeDraft).reduce((sum, n) => sum + n, 0),
    [freeDraft]
  );

  const totalBonusUsed = useMemo(
    () => Object.values(bonusDraft).reduce((sum, n) => sum + n, 0),
    [bonusDraft]
  );

  const handleJoinRoom = async (e: FormEvent) => {
    e.preventDefault();
    const clean = nickname.trim() || pickRandomNick();
    setJoinError(null);
    setIsJoining(true);
    try {
      const res = await fetch(`/api/cifra/rooms/${encoded}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: clean }),
      });
      const data = (await res.json()) as {
        playerToken?: string;
        partySession?: AutoPartySessionPayload;
        error?: string;
      };
      if (!res.ok || !data.playerToken) {
        setJoinError(data.error ?? "No se pudo entrar a la sala.");
        setIsJoining(false);
        return;
      }
      saveAutoPartySession(data.partySession);
      setClientStorageItem(storageKey, data.playerToken);
      playGlobalSound("success");
    } catch {
      setJoinError("Error de conexión al entrar a la sala.");
    } finally {
      setIsJoining(false);
    }
  };

  const handleCopyLink = async () => {
    if (!joinUrl) return;
    try {
      await navigator.clipboard.writeText(joinUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleToggleCategory = (catId: string) => {
    if (!room || !room.me.isCreator) return;
    const current = room.config.categoryIds;
    const next = current.includes(catId)
      ? current.filter((id) => id !== catId)
      : [...current, catId];
    sendAction({ type: "update_config", config: { categoryIds: next } });
  };

  const handleSubmitGuess = (e: FormEvent) => {
    e.preventDefault();
    const parsed = parseNumericInput(guessDraft);
    if (parsed === null) {
      setActionError("Ingresa una cifra numérica válida (ej. 1995 o 9.58).");
      return;
    }
    playGlobalSound("success");
    sendAction({ type: "submit_guess", value: parsed });
  };

  const adjustFreeChip = (slotId: string, delta: number) => {
    setBetDraftState((prev) => {
      const baseFree = prev.key === phaseKey ? prev.free : freeDraft;
      const baseBonus = prev.key === phaseKey ? prev.bonus : bonusDraft;
      const currentVal = baseFree[slotId] ?? 0;
      const used = Object.values(baseFree).reduce((s, n) => s + n, 0);
      if (delta > 0 && used >= FREE_CHIPS_MAX) return prev;
      const nextVal = Math.max(0, currentVal + delta);
      const nextFree = { ...baseFree };
      if (nextVal === 0) delete nextFree[slotId];
      else nextFree[slotId] = nextVal;
      return { key: phaseKey, free: nextFree, bonus: baseBonus };
    });
    playGlobalSound("tap");
  };

  const adjustBonusChip = (slotId: string, delta: number) => {
    if (!room) return;
    setBetDraftState((prev) => {
      const baseFree = prev.key === phaseKey ? prev.free : freeDraft;
      const baseBonus = prev.key === phaseKey ? prev.bonus : bonusDraft;
      const currentVal = baseBonus[slotId] ?? 0;
      const used = Object.values(baseBonus).reduce((s, n) => s + n, 0);
      if (delta > 0 && used >= room.me.maxBonusChips) return prev;
      const nextVal = Math.max(0, currentVal + delta);
      const nextBonus = { ...baseBonus };
      if (nextVal === 0) delete nextBonus[slotId];
      else nextBonus[slotId] = nextVal;
      return { key: phaseKey, free: baseFree, bonus: nextBonus };
    });
    playGlobalSound("tap");
  };

  const betAllFreeOnSlot = (slotId: string) => {
    setBetDraftState((prev) => {
      const baseBonus = prev.key === phaseKey ? prev.bonus : bonusDraft;
      return {
        key: phaseKey,
        free: { [slotId]: FREE_CHIPS_MAX },
        bonus: baseBonus,
      };
    });
    playGlobalSound("tap");
  };

  const betAllInOnSlot = (slotId: string) => {
    if (!room) return;
    setBetDraftState({
      key: phaseKey,
      free: { [slotId]: FREE_CHIPS_MAX },
      bonus:
        room.me.maxBonusChips > 0
          ? { [slotId]: room.me.maxBonusChips }
          : {},
    });
    playGlobalSound("success");
    triggerHaptic(20);
  };

  const clearAllBets = () => {
    setBetDraftState({ key: phaseKey, free: {}, bonus: {} });
    playGlobalSound("tap");
  };

  const handleLockBets = () => {
    if (!room) return;
    const slotIds = new Set([
      ...Object.keys(freeDraft),
      ...Object.keys(bonusDraft),
    ]);
    const bets = [...slotIds]
      .map((slotId) => ({
        slotId,
        freeChips: freeDraft[slotId] ?? 0,
        bonusChips: bonusDraft[slotId] ?? 0,
      }))
      .filter((b) => b.freeChips > 0 || b.bonusChips > 0);
    playGlobalSound("success");
    sendAction({ type: "submit_bets", bets });
  };

  const handleLeave = async () => {
    if (party) {
      if (party.me.isLeader) {
        await returnPartyToLobby();
      }
      return;
    }
    await sendAction({ type: "leave" });
    setClientStorageItem(storageKey, null);
    router.push("/games/cifra");
  };

  // Loading token
  if (!tokenChecked) {
    return (
      <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
        <TopNav title="Adivina la Cifra" showBackToLobby />
        <div className="flex flex-1 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" />
        </div>
      </div>
    );
  }

  // Join view (no token yet)
  if (!playerToken) {
    return (
      <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
        <TopNav title={`Sala ${code}`} showBackToLobby />
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-12">
          <form
            onSubmit={handleJoinRoom}
            className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-7"
          >
            <div className="flex items-center justify-between">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-200 bg-[#F8FAFC] text-[#09090B]">
                <Hash className="h-5 w-5" />
              </div>
              <span className="rounded-md border border-zinc-200 bg-[#F8FAFC] px-2.5 py-1 font-mono text-xs font-semibold tracking-widest text-[#09090B]">
                {code}
              </span>
            </div>

            <h1 className="mt-5 text-xl font-bold text-[#09090B]">
              Entrar a Adivina la Cifra
            </h1>
            <p className="mt-1 text-xs text-[#71717A]">
              Escribe el nombre con el que aparecerás en el tapete de apuestas.
            </p>

            <label className="mt-5 block text-xs font-medium text-[#09090B]">
              Tu nombre (o genera uno al azar)
            </label>
            <div className="mt-1.5 flex items-center gap-1.5">
              <input
                type="text"
                maxLength={20}
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="Ej. Juanito 6 Brazos (o vacío = aleatorio)"
                autoFocus
                className="w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2.5 text-sm text-[#09090B] outline-none focus:border-[#2563EB]"
              />
              <RandomNickButton
                currentValue={nickname}
                onPick={setNickname}
                compact
                className="h-[42px] w-[42px]"
              />
            </div>

            {joinError && (
              <p className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                {joinError}
              </p>
            )}

            <button
              type="submit"
              disabled={isJoining}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#18181B] px-4 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-60"
            >
              {isJoining ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  <span>Entrar</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>
        </main>
      </div>
    );
  }

  // Loading room state
  if (isLoading && !room) {
    return (
      <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
        <TopNav title={`Sala ${code}`} showBackToLobby />
        <div className="flex flex-1 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" />
        </div>
      </div>
    );
  }

  // Room error (expired / not found)
  if (!room) {
    return (
      <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
        <TopNav title={`Sala ${code}`} showBackToLobby />
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-4 text-center">
          <div className="w-full rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
            <AlertCircle className="mx-auto h-8 w-8 text-red-500" />
            <h1 className="mt-3 text-lg font-semibold text-[#09090B]">
              No se pudo abrir la sala
            </h1>
            <p className="mt-1.5 text-xs text-[#71717A]">
              {syncError ?? "La sala no existe o expiró por inactividad."}
            </p>
            <button
              type="button"
              onClick={() => router.push("/games/cifra")}
              className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-[#18181B] px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800"
            >
              Volver a Adivina la Cifra
            </button>
          </div>
        </main>
      </div>
    );
  }

  const sortedStandings = [...room.players].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.closestWins !== a.closestWins) return b.closestWins - a.closestWins;
    return b.exactHits - a.exactHits;
  });

  const canStart = room.players.length >= 2;
  const roundOptions: Array<CifraConfig["totalRounds"]> = [5, 7, 9];
  const timerOptions: Array<{ value: CifraTimerSeconds; label: string }> = [
    { value: 0, label: "Sin límite" },
    { value: 20, label: "20s" },
    { value: 30, label: "30s" },
    { value: 45, label: "45s" },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <TopNav title={`Adivina la Cifra · ${room.code}`} showBackToLobby />

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-5 px-4 py-6 sm:px-6 sm:py-8">
        {/* Top Status Bar */}
        <header className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white px-4 py-3 shadow-sm">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 bg-[#F8FAFC] px-2.5 py-1 font-mono text-xs font-bold tracking-widest text-[#09090B]">
              {room.code}
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#71717A]">
              <span
                className={`h-2 w-2 rounded-full ${
                  isConnected ? "bg-emerald-500" : "bg-amber-400"
                }`}
              />
              <span>
                {room.phase === "lobby"
                  ? "Sala de espera"
                  : `Ronda ${room.round} / ${room.config.totalRounds}`}
              </span>
            </span>
            <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-2.5 py-1 text-xs font-semibold text-[#2563EB]">
              <Coins className="h-3.5 w-3.5" />
              <span>{room.me.score} pts</span>
            </span>
          </div>

          <div className="flex items-center gap-2">
            {remainingSeconds !== null &&
              (room.phase === "guessing" || room.phase === "betting") && (
                <span
                  className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-semibold tabular-nums ${
                    remainingSeconds <= 5
                      ? "border-red-200 bg-red-50 text-red-700"
                      : "border-zinc-200 bg-[#F8FAFC] text-[#09090B]"
                  }`}
                >
                  <Clock className="h-3.5 w-3.5" />
                  <span>{remainingSeconds}s</span>
                </span>
              )}
            {(!party || party.me.isLeader) && (
              <button
                type="button"
                onClick={handleLeave}
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-[#71717A] hover:bg-zinc-50 hover:text-[#09090B]"
                title={
                  party?.me.isLeader
                    ? "Volver al Lobby con toda la Party"
                    : "Salir de la sala"
                }
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">
                  {party?.me.isLeader ? "Cambiar juego" : "Salir"}
                </span>
              </button>
            )}
          </div>
        </header>

        {actionError && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700">
            <span>{actionError}</span>
            <button
              type="button"
              onClick={() => setActionError(null)}
              className="text-red-500 hover:text-red-800"
            >
              Cerrar
            </button>
          </div>
        )}

        {/* ==================== LOBBY ==================== */}
        {room.phase === "lobby" && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            {/* Left: QR + Players */}
            <div className="flex flex-col gap-5 lg:col-span-2">
              <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wider text-[#71717A]">
                      Código de sala
                    </p>
                    <p className="mt-1 font-mono text-4xl font-bold tracking-[0.2em] text-[#09090B]">
                      {room.code}
                    </p>
                    <button
                      type="button"
                      onClick={handleCopyLink}
                      className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-1.5 text-xs font-medium text-[#09090B] hover:bg-zinc-100"
                    >
                      {copiedLink ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                          <span>Enlace copiado</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>Copiar enlace</span>
                        </>
                      )}
                    </button>
                  </div>

                  {qrDataUrl && (
                    <div className="rounded-xl border border-zinc-200 bg-white p-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={qrDataUrl}
                        alt={`QR sala ${room.code}`}
                        className="h-28 w-28"
                      />
                    </div>
                  )}
                </div>
              </section>

              <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
                <div className="flex items-center justify-between">
                  <h2 className="flex items-center gap-2 text-sm font-semibold text-[#09090B]">
                    <Users className="h-4 w-4 text-[#2563EB]" />
                    <span>Jugadores ({room.players.length}/10)</span>
                  </h2>
                  {!canStart && (
                    <span className="text-xs text-[#71717A]">
                      Mínimo 2 jugadores (ideal 3–10)
                    </span>
                  )}
                </div>

                <ul className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {room.players.map((p) => (
                    <li
                      key={p.id}
                      className="flex items-center justify-between rounded-xl border border-zinc-200 bg-[#F8FAFC] px-3.5 py-2.5"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-[#09090B]">
                          {p.name}
                        </span>
                        {p.isCreator && (
                          <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-[#2563EB]">
                            Host
                          </span>
                        )}
                        {p.id === room.me.id && (
                          <span className="text-[11px] text-[#71717A]">
                            (tú)
                          </span>
                        )}
                      </div>
                      {room.me.isCreator && p.id !== room.me.id && (
                        <button
                          type="button"
                          onClick={() =>
                            sendAction({ type: "kick_player", playerId: p.id })
                          }
                          className="rounded p-1 text-zinc-400 hover:bg-zinc-200 hover:text-red-600"
                          title="Expulsar"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            </div>

            {/* Right: Settings */}
            <aside className="flex flex-col justify-between gap-5 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
              <div className="space-y-5">
                <h2 className="text-sm font-semibold text-[#09090B]">
                  Configuración
                </h2>

                <div>
                  <p className="text-xs font-medium text-[#71717A]">
                    Número de rondas
                  </p>
                  <div className="mt-2 grid grid-cols-3 gap-2">
                    {roundOptions.map((r) => {
                      const active = room.config.totalRounds === r;
                      return (
                        <button
                          key={r}
                          type="button"
                          disabled={!room.me.isCreator}
                          onClick={() =>
                            sendAction({
                              type: "update_config",
                              config: { totalRounds: r },
                            })
                          }
                          className={`rounded-lg border py-2 text-xs font-semibold transition-colors ${
                            active
                              ? "border-[#18181B] bg-[#18181B] text-white"
                              : "border-zinc-200 bg-white text-[#09090B] hover:bg-zinc-50"
                          } disabled:cursor-default disabled:opacity-70`}
                        >
                          {r}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <p className="text-xs font-medium text-[#71717A]">
                    Temporizador por fase
                  </p>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    {timerOptions.map((opt) => {
                      const active = room.config.timerSeconds === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          disabled={!room.me.isCreator}
                          onClick={() =>
                            sendAction({
                              type: "update_config",
                              config: { timerSeconds: opt.value },
                            })
                          }
                          className={`rounded-lg border py-2 text-xs font-semibold transition-colors ${
                            active
                              ? "border-[#18181B] bg-[#18181B] text-white"
                              : "border-zinc-200 bg-white text-[#09090B] hover:bg-zinc-50"
                          } disabled:cursor-default disabled:opacity-70`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <p className="text-xs font-medium text-[#71717A]">
                    Regla ganadora
                  </p>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    {(
                      [
                        {
                          value: "not_over" as const,
                          label: "Sin pasarse",
                          hint: "Clásico Wits & Wagers",
                        },
                        {
                          value: "closest" as const,
                          label: "Más cercano",
                          hint: "Aunque se pase",
                        },
                      ] as const
                    ).map((opt) => {
                      const active = room.config.winRule === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          disabled={!room.me.isCreator}
                          onClick={() =>
                            sendAction({
                              type: "update_config",
                              config: { winRule: opt.value },
                            })
                          }
                          className={`rounded-lg border px-2.5 py-2 text-left transition-colors ${
                            active
                              ? "border-[#18181B] bg-[#18181B] text-white"
                              : "border-zinc-200 bg-white text-[#09090B] hover:bg-zinc-50"
                          } disabled:cursor-default disabled:opacity-70`}
                        >
                          <span className="block text-xs font-semibold">
                            {opt.label}
                          </span>
                          <span
                            className={`block text-[10px] ${
                              active ? "text-zinc-300" : "text-[#71717A]"
                            }`}
                          >
                            {opt.hint}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <p className="text-xs font-medium text-[#71717A]">
                    Categorías{" "}
                    <span className="text-zinc-400">
                      (
                      {room.config.categoryIds.length === 0
                        ? "Todas"
                        : `${room.config.categoryIds.length} elegidas`}
                      )
                    </span>
                  </p>
                  <div className="mt-2 grid grid-cols-2 gap-1.5 rounded-xl border border-zinc-200/80 bg-[#F8FAFC] p-1.5">
                    {CIFRA_CATEGORY_PACKS.map((cat) => {
                      const active = room.config.categoryIds.includes(cat.id);
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          disabled={!room.me.isCreator}
                          onClick={() => handleToggleCategory(cat.id)}
                          className={`truncate rounded-lg border px-2.5 py-1.5 text-left text-[11px] font-medium transition-colors ${
                            active
                              ? "border-[#18181B] bg-[#18181B] text-white"
                              : "border-zinc-200/80 bg-white text-[#71717A] hover:text-[#09090B]"
                          } disabled:cursor-default`}
                        >
                          {cat.shortLabel}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {room.me.isCreator ? (
                <button
                  type="button"
                  disabled={!canStart || isActing}
                  onClick={() => sendAction({ type: "start_match" })}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#18181B] px-4 py-3 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
                >
                  {isActing ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <>
                      <Play className="h-4 w-4" />
                      <span>Iniciar partida</span>
                    </>
                  )}
                </button>
              ) : (
                <div className="rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-2.5 text-center text-xs text-[#71717A]">
                  Esperando a que el anfitrión inicie la partida…
                </div>
              )}
            </aside>
          </div>
        )}

        {/* ==================== GUESSING ==================== */}
        {room.phase === "guessing" && room.question && (
          <div className="flex flex-col gap-5">
            <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="rounded-full border border-zinc-200 bg-[#F8FAFC] px-3 py-1 text-xs font-medium text-[#71717A]">
                  {room.question.categoryLabel}
                </span>
                <span className="text-xs font-medium text-[#71717A]">
                  {room.guessedCount} / {room.players.length} respondieron
                </span>
              </div>

              <h1 className="mt-5 text-xl font-bold leading-snug text-[#09090B] sm:text-3xl">
                {room.question.question}
              </h1>
              <p className="mt-2 text-xs font-medium text-[#71717A]">
                Responde en:{" "}
                <span className="font-semibold text-[#09090B]">
                  {room.question.unit}
                </span>
              </p>

              <form
                onSubmit={handleSubmitGuess}
                className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-end"
              >
                <div className="flex-1">
                  <label className="block text-xs font-medium text-[#09090B]">
                    Tu estimación secreta
                  </label>
                  <div className="mt-1.5 flex items-center gap-2 rounded-xl border border-zinc-200 bg-[#F8FAFC] px-3.5 py-2.5 focus-within:border-[#2563EB] focus-within:bg-white">
                    <input
                      type="text"
                      inputMode="decimal"
                      value={guessDraft}
                      onChange={(e) => setGuessDraft(e.target.value)}
                      placeholder="Ej. 1995"
                      className="w-full bg-transparent text-lg font-bold tabular-nums text-[#09090B] outline-none"
                    />
                    <span className="shrink-0 text-xs font-medium text-[#71717A]">
                      {room.question.unit}
                    </span>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isActing}
                  className="inline-flex h-[50px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[#18181B] px-6 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-60"
                >
                  {room.me.hasSubmittedGuess ? (
                    <>
                      <Check className="h-4 w-4" />
                      <span>Actualizar</span>
                    </>
                  ) : (
                    <>
                      <span>Enviar cifra</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </form>

              {room.me.hasSubmittedGuess && room.me.myGuess !== null && (
                <p className="mt-3 text-xs font-medium text-emerald-700">
                  Tu estimación secreta quedó guardada:{" "}
                  <span className="font-bold tabular-nums">
                    {formatCifraValue(
                      room.me.myGuess,
                      room.question.decimals,
                      room.question.unit
                    )}{" "}
                    {room.question.unit}
                  </span>
                  . Puedes cambiarla hasta que cierren la ronda.
                </p>
              )}
            </section>

            {/* Player status grid */}
            <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#71717A]">
                  Estado de respuestas
                </p>
                {room.me.isCreator && (
                  <button
                    type="button"
                    disabled={isActing}
                    onClick={() => sendAction({ type: "advance_to_betting" })}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#09090B] hover:bg-zinc-100"
                  >
                    <span>Ordenar y pasar a apuestas</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {room.players.map((p) => (
                  <span
                    key={p.id}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
                      p.hasSubmittedGuess
                        ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                        : "border-zinc-200 bg-[#F8FAFC] text-[#71717A]"
                    }`}
                  >
                    {p.hasSubmittedGuess ? (
                      <Check className="h-3 w-3" />
                    ) : (
                      <Clock className="h-3 w-3" />
                    )}
                    <span>{p.name}</span>
                  </span>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* ==================== BETTING ==================== */}
        {room.phase === "betting" && room.question && (
          <div className="flex flex-col gap-5">
            <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <span className="rounded-full border border-zinc-200 bg-[#F8FAFC] px-2.5 py-0.5 text-[11px] font-medium text-[#71717A]">
                    Fase de apuestas · {room.question.categoryLabel}
                  </span>
                  <h1 className="mt-2 text-lg font-bold text-[#09090B] sm:text-xl">
                    {room.question.question}
                  </h1>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span
                    title="Recibes 2 fichas gratis en cada ronda. Si fallas no pierdes puntos."
                    className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 font-semibold text-[#2563EB]"
                  >
                    <Coins className="h-3.5 w-3.5" />
                    <span>
                      Gratis (sin riesgo): {FREE_CHIPS_MAX - totalFreeUsed}/
                      {FREE_CHIPS_MAX}
                    </span>
                  </span>
                  {room.me.maxBonusChips > 0 && (
                    <span
                      title="Opcional: arriesga hasta 5 de tus puntos acumulados para multiplicar más si aciertas."
                      className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 font-semibold text-amber-800"
                    >
                      <span>
                        Tus puntos (opcional):{" "}
                        {room.me.maxBonusChips - totalBonusUsed}/
                        {room.me.maxBonusChips}
                      </span>
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowBetHelp((v) => !v)}
                    className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 font-medium text-[#71717A] hover:border-zinc-300 hover:text-[#09090B]"
                  >
                    <HelpCircle className="h-3.5 w-3.5 text-[#2563EB]" />
                    <span>{showBetHelp ? "Ocultar ayuda" : "¿Cómo apostar?"}</span>
                  </button>
                </div>
              </div>

              <p className="mt-2 text-xs text-[#71717A]">
                Gana la cifra{" "}
                <strong className="text-[#09090B]">
                  {room.config.winRule === "closest"
                    ? "más cercana (sin importar si se pasa)"
                    : "más cercana sin pasarse"}
                </strong>
                . Pon tus 2 fichas gratis donde creas que está la ganadora
                (nunca restan).
              </p>

              {showBetHelp && (
                <div className="mt-3 grid grid-cols-1 gap-2.5 rounded-xl border border-zinc-200 bg-[#F8FAFC] p-4 text-xs sm:grid-cols-3">
                  <div>
                    <p className="font-semibold text-[#09090B]">
                      1. Multiplicador (Paga ×2 a ×6)
                    </p>
                    <p className="mt-1 leading-relaxed text-[#71717A]">
                      Indica cuántos puntos ganas por cada ficha si esa casilla
                      es la ganadora. Los extremos y «Menor que todas» pagan más
                      porque son más arriesgados.
                    </p>
                  </div>
                  <div>
                    <p className="font-semibold text-[#2563EB]">
                      2. Fichas gratis (Sin riesgo)
                    </p>
                    <p className="mt-1 leading-relaxed text-[#71717A]">
                      Cada ronda recibes 2 fichas gratis. Si aciertas suman
                      puntos multiplicados; si fallas no te restan nada (0).
                      ¡Úsalas siempre!
                    </p>
                  </div>
                  <div>
                    <p className="font-semibold text-amber-800">
                      3. Apostar tus puntos (Opcional)
                    </p>
                    <p className="mt-1 leading-relaxed text-[#71717A]">
                      Si estás muy seguro o necesitas remontar, puedes arriesgar
                      hasta 5 de tus propios puntos: si aciertas también se
                      multiplican, pero si fallas los pierdes.
                    </p>
                  </div>
                </div>
              )}

              {/* Betting Mat */}
              <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {room.slots.map((slot) => {
                  const freeHere = freeDraft[slot.id] ?? 0;
                  const bonusHere = bonusDraft[slot.id] ?? 0;
                  const hasMyChips = freeHere > 0 || bonusHere > 0;
                  const potentialWin = (freeHere + bonusHere) * slot.odds;

                  return (
                    <div
                      key={slot.id}
                      className={`flex flex-col justify-between rounded-xl border p-4 transition-colors ${
                        hasMyChips
                          ? "border-[#2563EB] bg-blue-50/40"
                          : "border-zinc-200 bg-[#F8FAFC]"
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span
                            title={`Cada ficha puesta aquí suma +${slot.odds} puntos si esta casilla gana.`}
                            className="rounded-md bg-[#18181B] px-2 py-0.5 text-[11px] font-bold tabular-nums text-white"
                          >
                            Paga ×{slot.odds}
                          </span>
                          {slot.totalChips > 0 && (
                            <span className="text-[11px] font-medium text-[#71717A]">
                              {slot.totalChips} ficha(s) en mesa
                            </span>
                          )}
                        </div>

                        {slot.kind === "under" ? (
                          <div className="mt-3">
                            <p className="text-base font-bold text-[#09090B]">
                              Menor que todas
                            </p>
                            <p className="text-[11px] text-[#71717A]">
                              Gana solo si todos se pasaron de la cifra real
                            </p>
                          </div>
                        ) : (
                          <div className="mt-3">
                            <p className="text-2xl font-bold tabular-nums text-[#09090B]">
                              {formatCifraValue(
                                slot.value ?? 0,
                                room.question?.decimals ?? 0,
                                room.question?.unit
                              )}{" "}
                              <span className="text-xs font-medium text-[#71717A]">
                                {room.question?.unit}
                              </span>
                            </p>
                            <p className="mt-0.5 text-[11px] text-[#71717A]">
                              {slot.authorNames.join(", ")}
                            </p>
                          </div>
                        )}
                      </div>

                      {/* Chip controls */}
                      <div className="mt-4 space-y-2 border-t border-zinc-200/80 pt-3">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <span className="block text-[11px] font-medium text-[#09090B]">
                              Fichas gratis
                            </span>
                            <span className="text-[10px] text-[#71717A]">
                              Sin riesgo si falla
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={freeHere <= 0}
                              onClick={() => adjustFreeChip(slot.id, -1)}
                              className="flex h-6 w-6 items-center justify-center rounded border border-zinc-200 bg-white text-[#09090B] hover:bg-zinc-100 disabled:opacity-40"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="w-5 text-center text-xs font-bold tabular-nums text-[#09090B]">
                              {freeHere}
                            </span>
                            <button
                              type="button"
                              disabled={totalFreeUsed >= FREE_CHIPS_MAX}
                              onClick={() => adjustFreeChip(slot.id, 1)}
                              className="flex h-6 w-6 items-center justify-center rounded border border-zinc-200 bg-white text-[#09090B] hover:bg-zinc-100 disabled:opacity-40"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>
                        </div>

                        {room.me.maxBonusChips > 0 && (
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <span className="block text-[11px] font-medium text-amber-800">
                                Apostar tus puntos
                              </span>
                              <span className="text-[10px] text-amber-700/80">
                                +{slot.odds} si gana · -1 si falla
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={bonusHere <= 0}
                                onClick={() => adjustBonusChip(slot.id, -1)}
                                className="flex h-6 w-6 items-center justify-center rounded border border-amber-200 bg-white text-amber-900 hover:bg-amber-50 disabled:opacity-40"
                              >
                                <Minus className="h-3 w-3" />
                              </button>
                              <span className="w-5 text-center text-xs font-bold tabular-nums text-amber-900">
                                {bonusHere}
                              </span>
                              <button
                                type="button"
                                disabled={
                                  totalBonusUsed >= room.me.maxBonusChips
                                }
                                onClick={() => adjustBonusChip(slot.id, 1)}
                                className="flex h-6 w-6 items-center justify-center rounded border border-amber-200 bg-white text-amber-900 hover:bg-amber-50 disabled:opacity-40"
                              >
                                <Plus className="h-3 w-3" />
                              </button>
                            </div>
                          </div>
                        )}

                        {/* Quick 1-click betting buttons */}
                        <div className="flex gap-1.5 pt-1">
                          <button
                            type="button"
                            onClick={() => betAllFreeOnSlot(slot.id)}
                            className={`flex-1 rounded-md border px-2 py-1.5 text-[11px] font-semibold transition-colors ${
                              freeHere === FREE_CHIPS_MAX && bonusHere === 0
                                ? "border-[#2563EB] bg-[#2563EB] text-white"
                                : "border-zinc-200 bg-white text-[#09090B] hover:border-[#2563EB] hover:text-[#2563EB]"
                            }`}
                          >
                            Todo gratis ({FREE_CHIPS_MAX})
                          </button>
                          {room.me.maxBonusChips > 0 && (
                            <button
                              type="button"
                              onClick={() => betAllInOnSlot(slot.id)}
                              className={`flex-1 rounded-md border px-2 py-1.5 text-[11px] font-semibold transition-colors ${
                                freeHere === FREE_CHIPS_MAX &&
                                bonusHere === room.me.maxBonusChips
                                  ? "border-amber-600 bg-amber-600 text-white"
                                  : "border-amber-200 bg-amber-50/70 text-amber-900 hover:bg-amber-100"
                              }`}
                            >
                              All-in ({FREE_CHIPS_MAX}+{room.me.maxBonusChips})
                            </button>
                          )}
                        </div>

                        {hasMyChips && (
                          <div className="flex items-center justify-between rounded-md bg-white px-2.5 py-1.5 text-[11px] ring-1 ring-zinc-200/80">
                            <span className="font-semibold text-emerald-700">
                              Si gana: +{potentialWin} pts
                            </span>
                            <span
                              className={`font-medium ${
                                bonusHere > 0
                                  ? "text-red-600"
                                  : "text-[#71717A]"
                              }`}
                            >
                              {bonusHere > 0
                                ? `Si falla: -${bonusHere} pt${bonusHere === 1 ? "" : "s"}`
                                : "Si falla: 0"}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-4">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#71717A]">
                  <span>
                    {room.lockedBetsCount} / {room.players.length} confirmaron
                    apuesta
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {(totalFreeUsed > 0 || totalBonusUsed > 0) && (
                    <button
                      type="button"
                      onClick={clearAllBets}
                      className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-3 py-2.5 text-xs font-medium text-[#71717A] hover:text-[#09090B]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Limpiar</span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={isActing}
                    onClick={handleLockBets}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#18181B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-60"
                  >
                    {room.me.hasLockedBets ? (
                      <>
                        <Check className="h-4 w-4" />
                        <span>Actualizar apuesta</span>
                      </>
                    ) : (
                      <>
                        <Coins className="h-4 w-4" />
                        <span>Confirmar apuesta</span>
                      </>
                    )}
                  </button>

                  {room.me.isCreator && (
                    <button
                      type="button"
                      disabled={isActing}
                      onClick={() => sendAction({ type: "advance_to_reveal" })}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-4 py-2.5 text-xs font-semibold text-[#09090B] hover:bg-zinc-50"
                    >
                      <span>Revelar ya</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </section>
          </div>
        )}

        {/* ==================== REVEAL ==================== */}
        {room.phase === "reveal" && room.question && (
          <div className="flex flex-col gap-5">
            <section className="rounded-2xl border border-zinc-200 bg-white p-6 text-center shadow-sm sm:p-8">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#71717A]">
                Respuesta real · {room.question.categoryLabel}
              </p>
              <p className="mt-1 text-sm text-[#71717A]">
                {room.question.question}
              </p>
              <p className="mt-4 text-4xl font-bold tabular-nums tracking-tight text-[#09090B] sm:text-5xl">
                {formatCifraValue(
                  room.question.answer ?? 0,
                  room.question.decimals,
                  room.question.unit
                )}{" "}
                <span className="text-xl font-medium text-[#71717A]">
                  {room.question.unit}
                </span>
              </p>
              {room.question.fact && (
                <p className="mx-auto mt-3 max-w-xl text-xs leading-relaxed text-[#71717A]">
                  {room.question.fact}
                </p>
              )}
            </section>

            {/* Mat result highlight */}
            <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {room.slots.map((slot) => {
                const wentOver =
                  room.config.winRule === "not_over" &&
                  slot.kind === "guess" &&
                  slot.value !== null &&
                  room.question?.answer !== null &&
                  room.question?.answer !== undefined &&
                  slot.value > room.question.answer;

                return (
                  <div
                    key={slot.id}
                    className={`rounded-xl border p-4 ${
                      slot.isWinner
                        ? "border-emerald-500 bg-emerald-50/70"
                        : wentOver
                          ? "border-red-200 bg-red-50/40"
                          : "border-zinc-200 bg-white opacity-75"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                          slot.isWinner
                            ? "bg-emerald-600 text-white"
                            : "bg-zinc-200 text-zinc-700"
                        }`}
                      >
                        Paga ×{slot.odds}
                      </span>
                      {slot.isWinner ? (
                        <span className="text-[11px] font-bold text-emerald-700">
                          GANADORA
                        </span>
                      ) : wentOver ? (
                        <span className="rounded bg-red-100 px-1.5 py-0.5 text-[10px] font-bold text-red-700">
                          SE PASÓ
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-2.5 text-lg font-bold tabular-nums text-[#09090B]">
                      {slot.kind === "under"
                        ? "Menor que todas"
                        : `${formatCifraValue(slot.value ?? 0, room.question?.decimals ?? 0, room.question?.unit)} ${room.question?.unit ?? ""}`}
                    </p>
                    {slot.authorNames.length > 0 && (
                      <p className="text-[11px] text-[#71717A]">
                        Por: {slot.authorNames.join(", ")}
                      </p>
                    )}
                    {slot.bettors.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1 border-t border-zinc-200/70 pt-2">
                        {slot.bettors.map((b) => (
                          <span
                            key={b.playerId}
                            className="rounded border border-zinc-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-[#09090B]"
                          >
                            {b.playerName}:{" "}
                            {[
                              b.freeChips > 0 ? `${b.freeChips} gratis` : null,
                              b.bonusChips > 0 ? `${b.bonusChips} extra` : null,
                            ]
                              .filter(Boolean)
                              .join(" + ")}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </section>

            {/* Round results table */}
            <section className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
              <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-3.5">
                <h2 className="text-sm font-semibold text-[#09090B]">
                  Resultados de la ronda {room.round}
                </h2>
                {room.me.isCreator ? (
                  <button
                    type="button"
                    disabled={isActing}
                    onClick={() => sendAction({ type: "next_round" })}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#18181B] px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800"
                  >
                    <span>
                      {room.round >= room.config.totalRounds
                        ? "Ver podio final"
                        : "Siguiente ronda"}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                ) : (
                  <span className="text-xs text-[#71717A]">
                    Esperando al anfitrión…
                  </span>
                )}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F8FAFC] text-[#71717A]">
                    <tr>
                      <th className="px-4 py-2.5 font-medium">Jugador</th>
                      <th className="px-4 py-2.5 font-medium">Cifra</th>
                      <th className="px-4 py-2.5 font-medium">Aproximación</th>
                      <th className="px-4 py-2.5 font-medium">Apuestas</th>
                      <th className="px-4 py-2.5 text-right font-medium">
                        Cambio
                      </th>
                      <th className="px-4 py-2.5 text-right font-medium">
                        Total
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {room.roundResults.map((res) => (
                      <tr key={res.playerId}>
                        <td className="px-4 py-2.5 font-medium text-[#09090B]">
                          {res.playerName}
                        </td>
                        <td className="px-4 py-2.5 tabular-nums text-[#71717A]">
                          {res.guess !== null
                            ? formatCifraValue(
                                res.guess,
                                room.question?.decimals ?? 0,
                                room.question?.unit
                              )
                            : "—"}
                        </td>
                        <td className="px-4 py-2.5">
                          {res.wasExact ? (
                            <span className="rounded bg-emerald-50 px-1.5 py-0.5 font-semibold text-emerald-700">
                              Exacto (+{res.closestBonus + res.exactBonus})
                            </span>
                          ) : res.wasClosest ? (
                            <span className="rounded bg-blue-50 px-1.5 py-0.5 font-semibold text-[#2563EB]">
                              Más cercano (+{res.closestBonus})
                            </span>
                          ) : (
                            <span className="text-zinc-400">—</span>
                          )}
                        </td>
                        <td className="px-4 py-2.5 tabular-nums text-[#71717A]">
                          {res.freeBetWin > 0 ? `+${res.freeBetWin} gratis` : "0"}
                          {res.bonusBetDelta !== 0
                            ? ` · ${res.bonusBetDelta > 0 ? "+" : ""}${res.bonusBetDelta} extra`
                            : ""}
                        </td>
                        <td
                          className={`px-4 py-2.5 text-right font-bold tabular-nums ${
                            res.netDelta > 0
                              ? "text-emerald-700"
                              : res.netDelta < 0
                                ? "text-red-600"
                                : "text-zinc-400"
                          }`}
                        >
                          {res.netDelta > 0 ? "+" : ""}
                          {res.netDelta}
                        </td>
                        <td className="px-4 py-2.5 text-right font-bold tabular-nums text-[#09090B]">
                          {res.newScore}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {/* ==================== FINISHED ==================== */}
        {room.phase === "finished" && (
          <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">
            <div className="text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
                <Trophy className="h-6 w-6" />
              </div>
              <h1 className="mt-4 text-2xl font-bold text-[#09090B]">
                Clasificación final
              </h1>
              {sortedStandings[0] && (
                <p className="mt-1 text-sm text-[#71717A]">
                  Ganador:{" "}
                  <strong className="text-[#09090B]">
                    {sortedStandings[0].name}
                  </strong>{" "}
                  con {sortedStandings[0].score} pts
                </p>
              )}
            </div>

            <div className="mt-6 space-y-2">
              {sortedStandings.map((p, idx) => (
                <div
                  key={p.id}
                  className={`flex items-center justify-between rounded-xl border px-4 py-3 ${
                    idx === 0
                      ? "border-amber-200 bg-amber-50/70"
                      : "border-zinc-200 bg-[#F8FAFC]"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="w-6 text-center text-sm font-bold text-[#71717A]">
                      #{idx + 1}
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-[#09090B]">
                        {p.name}
                      </p>
                      <p className="text-[11px] text-[#71717A]">
                        {p.closestWins} más cercano(s) · {p.exactHits} exacto(s)
                      </p>
                    </div>
                  </div>
                  <span className="text-base font-bold tabular-nums text-[#09090B]">
                    {p.score} pts
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              {room.me.isCreator && (
                <button
                  type="button"
                  disabled={isActing}
                  onClick={() => sendAction({ type: "reset_to_lobby" })}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#18181B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Jugar de nuevo</span>
                </button>
              )}
              {!party || party.me.isLeader ? (
                <button
                  type="button"
                  onClick={() => {
                    if (party?.me.isLeader) {
                      void returnPartyToLobby();
                    } else {
                      router.push("/");
                    }
                  }}
                  className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-5 py-2.5 text-sm font-semibold text-[#09090B] hover:bg-zinc-50"
                >
                  {party?.me.isLeader
                    ? "Volver al lobby con la Party"
                    : "Volver al lobby"}
                </button>
              ) : (
                <span className="text-xs font-medium text-[#71717A]">
                  Esperando a {party.leaderName} para la siguiente partida…
                </span>
              )}
            </div>
          </section>
        )}

        <GameHowToPlay gameId="cifra" />
      </main>
    </div>
  );
}
