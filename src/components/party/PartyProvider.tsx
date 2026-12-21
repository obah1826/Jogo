"use client";

import {
  createContext,
  FormEvent,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Copy,
  Crown,
  Gamepad2,
  Loader2,
  LogOut,
  Plus,
  RefreshCw,
  RotateCcw,
  Trash2,
  Trophy,
  UserMinus,
  Users,
  X,
} from "lucide-react";
import {
  getPartyGameMeta,
  getSingleScreenGameMeta,
  PARTY_GAMES,
  PartyActionPayload,
  PartyGameId,
  PartyView,
  SINGLE_SCREEN_PARTY_GAMES,
  SingleScreenGameId,
} from "@/lib/partyTypes";
import { pickRandomNick } from "@/data/randomNicks";
import { RandomNickButton } from "@/components/ui/RandomNickButton";
import { JoinedRoomRedirect } from "@/lib/roomResolver";
import {
  setClientStorageItem,
  useClientStorageItem,
} from "@/lib/useImpostorSync";

const PARTY_SESSION_KEY = "jogo-party-session";

function clearGameSessionCaches() {
  if (typeof window === "undefined") return;
  try {
    const lsKeys = Object.keys(window.localStorage);
    for (const k of lsKeys) {
      if (k.startsWith("jogo-") && k !== PARTY_SESSION_KEY) {
        setClientStorageItem(k, null);
      }
    }
  } catch {
    // Ignore storage access errors
  }
  try {
    const ssKeys = Object.keys(window.sessionStorage);
    for (const k of ssKeys) {
      if (k.startsWith("jogo-party-handled-")) {
        window.sessionStorage.removeItem(k);
      }
    }
  } catch {
    // Ignore storage access errors
  }
}

interface StoredPartySession {
  code: string;
  memberToken: string;
}

interface PartyContextValue {
  party: PartyView | null;
  isConnected: boolean;
  isActing: boolean;
  isDrawerOpen: boolean;
  openDrawer: (
    initialTab?: "members" | "ranking" | "games",
    joinCodePrefill?: string
  ) => void;
  closeDrawer: () => void;
  launchGameWithParty: (gameId: PartyGameId) => Promise<void>;
  launchSingleScreenWithParty: (gameId: SingleScreenGameId) => Promise<void>;
  returnPartyToLobby: () => Promise<void>;
  jumpToActivePartyRoom: () => void;
  sendPartyAction: (action: PartyActionPayload) => Promise<PartyView | null>;
}

const PartyContext = createContext<PartyContextValue | null>(null);

export function useParty(): PartyContextValue {
  const ctx = useContext(PartyContext);
  if (!ctx) {
    throw new Error("useParty must be used within PartyProvider");
  }
  return ctx;
}

function parseStoredSession(raw: string | null): StoredPartySession | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as StoredPartySession;
    if (parsed?.code && parsed?.memberToken) return parsed;
    return null;
  } catch {
    return null;
  }
}

export function PartyProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { value: sessionRaw, hydrated } =
    useClientStorageItem(PARTY_SESSION_KEY);
  const session = useMemo(() => parseStoredSession(sessionRaw), [sessionRaw]);

  const [party, setParty] = useState<PartyView | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [isActing, setIsActing] = useState(false);
  const [globalNotice, setGlobalNotice] = useState<string | null>(null);

  // Drawer & modals
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<"members" | "ranking" | "games">(
    "members"
  );
  const [createName, setCreateName] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [joinName, setJoinName] = useState("");
  const [invitedPartyCode, setInvitedPartyCode] = useState<string | null>(null);
  const [drawerError, setDrawerError] = useState<string | null>(null);
  const [blockedGameId, setBlockedGameId] = useState<PartyGameId | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);

  // Subset selector modal when party size > game maxPlayers (e.g. 1v1 games)
  const [pendingSubsetGame, setPendingSubsetGame] =
    useState<PartyGameId | null>(null);
  const [selectedParticipantIds, setSelectedParticipantIds] = useState<
    string[]
  >([]);

  const fetchingRef = useRef(false);
  const lastHandledLaunchRef = useRef<string | null>(null);
  const hadActiveLaunchRef = useRef<boolean>(false);
  const prevMemberCountRef = useRef<number | null>(null);

  const clearLocalParty = useCallback(
    (toastMsg?: string) => {
      setClientStorageItem(PARTY_SESSION_KEY, null);
      clearGameSessionCaches();
      lastHandledLaunchRef.current = null;
      hadActiveLaunchRef.current = false;
      prevMemberCountRef.current = null;
      setBlockedGameId(null);
      setDrawerError(null);
      setParty(null);
      setIsConnected(false);
      if (toastMsg) setGlobalNotice(toastMsg);
      if (
        typeof window !== "undefined" &&
        window.location.pathname.startsWith("/games/")
      ) {
        router.push("/");
      }
    },
    [router]
  );

  const applyAssignmentIfNew = useCallback(
    (view: PartyView) => {
      const launchKey = `jogo-party-handled-${view.code}`;

      let storedHandled: string | null = null;
      try {
        storedHandled = sessionStorage.getItem(launchKey);
      } catch {
        storedHandled = null;
      }

      // If an active launch was cleared by the leader (`return_to_lobby`), bring everyone back to `/`!
      if (!view.activeLaunch) {
        if (hadActiveLaunchRef.current || storedHandled) {
          hadActiveLaunchRef.current = false;
          lastHandledLaunchRef.current = null;
          try {
            sessionStorage.removeItem(launchKey);
          } catch {
            // Ignore
          }
          setIsDrawerOpen(false);
          if (
            typeof window !== "undefined" &&
            window.location.pathname.startsWith("/games/")
          ) {
            router.push("/");
          }
        }
        return;
      }

      hadActiveLaunchRef.current = true;
      if (
        lastHandledLaunchRef.current === view.activeLaunch.launchId ||
        storedHandled === view.activeLaunch.launchId
      ) {
        return;
      }

      lastHandledLaunchRef.current = view.activeLaunch.launchId;
      try {
        sessionStorage.setItem(launchKey, view.activeLaunch.launchId);
      } catch {
        // Ignore
      }

      setIsDrawerOpen(false);

      if (view.activeLaunch.mode === "single_screen") {
        if (view.me.isLeader && view.activeLaunch.route) {
          router.push(view.activeLaunch.route);
        } else if (
          !view.me.isLeader &&
          typeof window !== "undefined" &&
          window.location.pathname.startsWith("/games/")
        ) {
          router.push("/");
        }
        return;
      }

      if (!view.myAssignment) return;
      const a = view.myAssignment;
      setClientStorageItem(a.storageKey, a.token);
      router.push(a.route);
    },
    [router]
  );

  const refreshParty = useCallback(
    async (force = false): Promise<PartyView | null> => {
      if (!session || (fetchingRef.current && !force)) return null;
      fetchingRef.current = true;
      try {
        const res = await fetch(
          `/api/party/${encodeURIComponent(session.code)}`,
          {
            headers: { "x-party-token": session.memberToken },
            cache: "no-store",
          }
        );
        if (res.status === 403 || res.status === 404 || res.status === 410) {
          clearLocalParty(
            "La party ya no está disponible. Todos quedaron sueltos."
          );
          return null;
        }
        if (!res.ok) return null;
        const view = (await res.json()) as PartyView;
        if (view.disbanded) {
          clearLocalParty("La party fue eliminada. Todos quedaron sueltos.");
          return null;
        }
        if (
          prevMemberCountRef.current !== null &&
          view.members.length > prevMemberCountRef.current
        ) {
          setDrawerError(null);
        }
        prevMemberCountRef.current = view.members.length;
        setParty(view);
        applyAssignmentIfNew(view);
        return view;
      } catch {
        return null;
      } finally {
        fetchingRef.current = false;
      }
    },
    [applyAssignmentIfNew, clearLocalParty, session]
  );

  // SSE subscription for Party
  useEffect(() => {
    if (!hydrated || !session) return;

    const timer = setTimeout(() => {
      refreshParty();
    }, 0);

    const es = new EventSource(
      `/api/party/${encodeURIComponent(session.code)}/events`
    );

    es.addEventListener("ready", () => {
      setIsConnected(true);
    });

    es.addEventListener("update", () => {
      refreshParty();
    });

    es.addEventListener("disbanded", () => {
      clearLocalParty("El líder eliminó la party. Todos quedaron sueltos.");
    });

    es.addEventListener("party_error", () => {
      setIsConnected(false);
      refreshParty();
    });

    es.onerror = () => {
      setIsConnected(false);
    };

    const pollId = setInterval(() => {
      if (document.visibilityState === "visible") {
        refreshParty();
      }
    }, 5000);

    return () => {
      clearTimeout(timer);
      es.close();
      clearInterval(pollId);
    };
  }, [clearLocalParty, hydrated, refreshParty, session]);

  // Check ?party=CODE query param on mount so QR scans / invite links auto-open direct join
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const partyParam = params.get("party");
    if (partyParam && partyParam.trim().length >= 4) {
      const clean = partyParam
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, "")
        .slice(0, 4);
      if (clean.length === 4) {
        if (session?.code === clean) return;
        const t = setTimeout(() => {
          if (session && session.code !== clean) {
            clearLocalParty();
          }
          setInvitedPartyCode(clean);
          setJoinCode(clean);
          setDrawerError(null);
          setIsDrawerOpen(true);
        }, 0);
        return () => clearTimeout(t);
      }
    }
  }, [clearLocalParty, session]);

  const inviteUrl = useMemo(() => {
    if (typeof window === "undefined" || !party) return "";
    return `${window.location.origin}/?party=${party.code}`;
  }, [party]);

  useEffect(() => {
    if (!inviteUrl) return;
    QRCode.toDataURL(inviteUrl, {
      width: 220,
      margin: 1,
      color: { dark: "#09090B", light: "#FFFFFF" },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(null));
  }, [inviteUrl]);

  const openDrawer = useCallback(
    (
      initialTab: "members" | "ranking" | "games" = "members",
      joinCodePrefill?: string
    ) => {
      setDrawerError(null);
      setDrawerTab(initialTab);
      if (joinCodePrefill) {
        setJoinCode(joinCodePrefill);
        setInvitedPartyCode(joinCodePrefill);
      } else {
        setInvitedPartyCode(null);
      }
      setIsDrawerOpen(true);
    },
    []
  );

  const closeDrawer = useCallback(() => {
    setDrawerError(null);
    setBlockedGameId(null);
    setIsDrawerOpen(false);
  }, []);

  const sendPartyAction = useCallback(
    async (action: PartyActionPayload): Promise<PartyView | null> => {
      if (!session) return null;
      setDrawerError(null);
      setIsActing(true);
      try {
        const res = await fetch(
          `/api/party/${encodeURIComponent(session.code)}/action`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-party-token": session.memberToken,
            },
            body: JSON.stringify({ action }),
          }
        );
        const payload = (await res.json()) as PartyView & { error?: string };
        if (!res.ok) {
          throw new Error(payload.error || "No se pudo completar la acción.");
        }
        if (payload.disbanded) {
          clearLocalParty(
            action.type === "disband_party"
              ? "Eliminaste la party. Todos quedaron sueltos."
              : "Saliste de la party."
          );
          setIsDrawerOpen(false);
          return null;
        }
        setParty(payload);
        applyAssignmentIfNew(payload);
        return payload;
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "Error de conexión con la party.";
        setDrawerError(msg);
        setGlobalNotice(msg);
        return null;
      } finally {
        setIsActing(false);
      }
    },
    [applyAssignmentIfNew, clearLocalParty, session]
  );

  const launchGameWithParty = useCallback(
    async (gameId: PartyGameId) => {
      if (!party) return;
      if (!party.me.isLeader) {
        setGlobalNotice(
          `Solo ${party.leaderName} (líder de la party) puede abrir un nuevo juego.`
        );
        return;
      }

      setDrawerError(null);
      const meta = getPartyGameMeta(gameId);
      let currentParty = party;
      if (currentParty.members.length < meta.minPlayers) {
        const fresh = await refreshParty(true);
        if (fresh) currentParty = fresh;
      }

      if (currentParty.members.length < meta.minPlayers) {
        setBlockedGameId(gameId);
        setDrawerError(
          `${meta.title} requiere al menos ${meta.minPlayers} jugadores en la party (tienen ${currentParty.members.length}).`
        );
        setDrawerTab("members");
        setIsDrawerOpen(true);
        return;
      }

      setBlockedGameId(null);
      if (currentParty.members.length > meta.maxPlayers) {
        setSelectedParticipantIds(
          currentParty.members.slice(0, meta.maxPlayers).map((m) => m.id)
        );
        setPendingSubsetGame(gameId);
        return;
      }

      await sendPartyAction({ type: "launch_game", gameId });
    },
    [party, refreshParty, sendPartyAction]
  );

  const launchSingleScreenWithParty = useCallback(
    async (gameId: SingleScreenGameId) => {
      if (!party) return;
      if (!party.me.isLeader) {
        setGlobalNotice(
          `Solo ${party.leaderName} (líder de la party) puede abrir un nuevo juego.`
        );
        return;
      }
      const meta = getSingleScreenGameMeta(gameId);
      let currentParty = party;
      if (currentParty.members.length < meta.minPlayers) {
        const fresh = await refreshParty(true);
        if (fresh) currentParty = fresh;
      }
      if (currentParty.members.length < meta.minPlayers) {
        setDrawerError(
          `${meta.title} requiere al menos ${meta.minPlayers} jugadores en la party (tienen ${currentParty.members.length}).`
        );
        setDrawerTab("members");
        setIsDrawerOpen(true);
        return;
      }
      await sendPartyAction({ type: "launch_single_screen", gameId });
    },
    [party, refreshParty, sendPartyAction]
  );

  const returnPartyToLobby = useCallback(async () => {
    if (!party) {
      router.push("/");
      return;
    }
    if (!party.me.isLeader) {
      setGlobalNotice(
        `Solo ${party.leaderName} (líder) puede devolver toda la party al lobby.`
      );
      return;
    }
    if (party.activeLaunch) {
      await sendPartyAction({ type: "return_to_lobby" });
    }
    router.push("/");
  }, [party, router, sendPartyAction]);

  const jumpToActivePartyRoom = useCallback(() => {
    if (!party?.activeLaunch) return;
    setIsDrawerOpen(false);
    if (party.activeLaunch.mode === "single_screen") {
      if (party.me.isLeader && party.activeLaunch.route) {
        router.push(party.activeLaunch.route);
      }
      return;
    }
    if (party.myAssignment) {
      setClientStorageItem(
        party.myAssignment.storageKey,
        party.myAssignment.token
      );
      router.push(party.myAssignment.route);
    }
  }, [party, router]);

  const handleCreateParty = async (e: FormEvent) => {
    e.preventDefault();
    setDrawerError(null);
    const effectiveName = createName.trim() || pickRandomNick();
    if (effectiveName.length < 2) {
      setDrawerError("Escribe tu nombre (mínimo 2 caracteres).");
      return;
    }
    setIsActing(true);
    try {
      const res = await fetch("/api/party", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: effectiveName }),
      });
      const data = (await res.json()) as {
        code?: string;
        memberToken?: string;
        view?: PartyView;
        error?: string;
      };
      if (!res.ok || !data.code || !data.memberToken || !data.view) {
        throw new Error(data.error || "No se pudo crear la party.");
      }

      clearGameSessionCaches();
      lastHandledLaunchRef.current = null;
      setClientStorageItem(
        PARTY_SESSION_KEY,
        JSON.stringify({ code: data.code, memberToken: data.memberToken })
      );
      setParty(data.view);
      setCreateName("");
      setGlobalNotice(null);
      if (
        typeof window !== "undefined" &&
        window.location.pathname.startsWith("/games/")
      ) {
        router.push("/");
      }
    } catch (err) {
      setDrawerError(
        err instanceof Error ? err.message : "Error creando la party."
      );
    } finally {
      setIsActing(false);
    }
  };

  const handleJoinParty = async (e: FormEvent) => {
    e.preventDefault();
    setDrawerError(null);
    const clean = joinCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (clean.length !== 4) {
      setDrawerError("El código debe tener 4 caracteres.");
      return;
    }
    const effectiveName = joinName.trim() || pickRandomNick();
    if (effectiveName.length < 2) {
      setDrawerError("Escribe tu nombre (mínimo 2 caracteres).");
      return;
    }
    setIsActing(true);
    try {
      const res = await fetch(`/api/party/${encodeURIComponent(clean)}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: effectiveName }),
      });
      const data = (await res.json()) as {
        memberToken?: string;
        view?: PartyView;
        joinedRoom?: JoinedRoomRedirect;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || "No se pudo unir a la party o sala.");
      }

      // If the code belonged to a standalone (or party-linked) game room, jump straight into it
      if (data.joinedRoom) {
        if (data.memberToken && data.view) {
          if (data.view.activeLaunch) {
            lastHandledLaunchRef.current = data.view.activeLaunch.launchId;
            try {
              sessionStorage.setItem(
                `jogo-party-handled-${data.view.code}`,
                data.view.activeLaunch.launchId
              );
            } catch {
              // Ignore storage errors
            }
          }
          setClientStorageItem(
            PARTY_SESSION_KEY,
            JSON.stringify({
              code: data.view.code,
              memberToken: data.memberToken,
            })
          );
          setParty(data.view);
        }
        setClientStorageItem(data.joinedRoom.storageKey, data.joinedRoom.token);
        setJoinName("");
        setJoinCode("");
        setInvitedPartyCode(null);
        setIsDrawerOpen(false);
        setGlobalNotice(
          `Entraste como ${effectiveName} a ${data.joinedRoom.gameTitle} · Sala ${data.joinedRoom.roomCode}`
        );
        router.push(data.joinedRoom.route);
        return;
      }

      if (!data.memberToken || !data.view) {
        throw new Error(data.error || "No se pudo unir a la party.");
      }

      clearGameSessionCaches();
      lastHandledLaunchRef.current = null;
      setClientStorageItem(
        PARTY_SESSION_KEY,
        JSON.stringify({ code: data.view.code, memberToken: data.memberToken })
      );
      setParty(data.view);
      setJoinName("");
      setInvitedPartyCode(null);
      setGlobalNotice(null);
      if (typeof window !== "undefined" && window.location.search.includes("party=")) {
        window.history.replaceState({}, "", window.location.pathname);
      }
      if (data.view.activeLaunch && data.view.myAssignment) {
        applyAssignmentIfNew(data.view);
      } else if (
        typeof window !== "undefined" &&
        window.location.pathname.startsWith("/games/")
      ) {
        router.push("/");
      }
    } catch (err) {
      setDrawerError(
        err instanceof Error ? err.message : "Error uniéndose a la party o sala."
      );
    } finally {
      setIsActing(false);
    }
  };

  const handleCopyInvite = async () => {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopiedInvite(true);
      setTimeout(() => setCopiedInvite(false), 2000);
    } catch {
      // Ignore
    }
  };

  const subsetMeta = pendingSubsetGame
    ? getPartyGameMeta(pendingSubsetGame)
    : null;

  return (
    <PartyContext.Provider
      value={{
        party,
        isConnected,
        isActing,
        isDrawerOpen,
        openDrawer,
        closeDrawer,
        launchGameWithParty,
        launchSingleScreenWithParty,
        returnPartyToLobby,
        jumpToActivePartyRoom,
        sendPartyAction,
      }}
    >
      {/* Reconfiguration banner when leader left and a new leader was promoted */}
      {party?.reconfigRequired ? (
        <div className="border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-950">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" />
              <span className="font-medium">
                {party.notice ||
                  `${party.leaderName} es ahora el nuevo líder de la party (${party.members.length} jugadores).`}
              </span>
            </div>
            {party.me.isLeader ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openDrawer("games")}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#18181B] px-3 py-1.5 text-xs font-semibold text-white hover:bg-zinc-800"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>
                    Configurar nueva sala ({party.members.length})
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => sendPartyAction({ type: "clear_reconfig" })}
                  className="rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-xs font-medium text-amber-900"
                >
                  Descartar
                </button>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* Toast notice (e.g. disbanded party or errors) */}
      {globalNotice ? (
        <div className="border-b border-zinc-200 bg-white px-4 py-2 text-xs text-[#09090B]">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-2">
            <span className="font-medium">{globalNotice}</span>
            <button
              type="button"
              onClick={() => setGlobalNotice(null)}
              className="rounded p-1 text-zinc-400 hover:text-zinc-700"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      ) : null}

      {children}

      {/* Subset Picker Modal (when party size > game maxPlayers, e.g. 1v1 games) */}
      {pendingSubsetGame && subsetMeta && party ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-[#09090B]">
                  Elegir participantes · {subsetMeta.title}
                </h3>
                <p className="mt-1 text-xs text-[#71717A]">
                  Tu party tiene {party.members.length} personas, pero este
                  juego admite máximo {subsetMeta.maxPlayers}. Los demás siguen
                  en la party para el próximo juego.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPendingSubsetGame(null)}
                className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-2">
              {party.members.map((m) => {
                const selected = selectedParticipantIds.includes(m.id);
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setSelectedParticipantIds((prev) => {
                        if (prev.includes(m.id)) {
                          return prev.filter((id) => id !== m.id);
                        }
                        if (prev.length >= subsetMeta.maxPlayers) {
                          return [...prev.slice(1), m.id];
                        }
                        return [...prev, m.id];
                      });
                    }}
                    className={`flex w-full items-center justify-between rounded-lg border px-3.5 py-2.5 text-left text-xs font-semibold ${
                      selected
                        ? "border-[#2563EB] bg-blue-50/50 text-[#09090B]"
                        : "border-zinc-200 bg-[#F8FAFC] text-[#71717A]"
                    }`}
                  >
                    <span>
                      {m.name} {m.isLeader ? "(Líder)" : ""}
                    </span>
                    <span
                      className={`flex h-4 w-4 items-center justify-center rounded border ${
                        selected
                          ? "border-[#2563EB] bg-[#2563EB] text-white"
                          : "border-zinc-300 bg-white"
                      }`}
                    >
                      {selected ? <Check className="h-3 w-3" /> : null}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => setPendingSubsetGame(null)}
                className="flex-1 rounded-lg border border-zinc-200 bg-white px-4 py-2.5 text-xs font-semibold text-[#09090B]"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={
                  isActing ||
                  selectedParticipantIds.length < subsetMeta.minPlayers
                }
                onClick={async () => {
                  const target = pendingSubsetGame;
                  setPendingSubsetGame(null);
                  await sendPartyAction({
                    type: "launch_game",
                    gameId: target,
                    participantIds: selectedParticipantIds,
                  });
                }}
                className="flex-1 rounded-lg bg-[#18181B] px-4 py-2.5 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
              >
                Abrir Sala ({selectedParticipantIds.length}/
                {subsetMeta.maxPlayers})
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Persistent Slide-Over Party Drawer */}
      {isDrawerOpen ? (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/35">
          <div className="flex h-full w-full max-w-md flex-col border-l border-zinc-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#18181B] text-white">
                  <Users className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-[#09090B]">
                    {party ? `Party ${party.code}` : "Armar o Unirse a Party"}
                  </h2>
                  <p className="text-[11px] text-[#71717A]">
                    {party
                      ? `${party.members.length} conectado(s) · Líder: ${party.leaderName}`
                      : "Jueguen varios minijuegos seguidos sin volver a crear salas"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeDrawer}
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="minimal-scroll flex-1 overflow-y-auto p-5">
              {drawerError ? (
                <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                  {drawerError}
                </div>
              ) : null}

              {!party ? (
                invitedPartyCode ? (
                  <div className="space-y-4">
                    <form
                      onSubmit={handleJoinParty}
                      className="rounded-xl border border-blue-200 bg-white p-5 shadow-sm"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center rounded-lg bg-[#18181B] px-2.5 py-1 font-mono text-xs font-bold tracking-widest text-white">
                          {invitedPartyCode}
                        </span>
                        <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#2563EB]">
                          Invitación directa
                        </span>
                      </div>

                      <h3 className="mt-4 text-sm font-bold text-[#09090B]">
                        Unirme a la Party {invitedPartyCode}
                      </h3>
                      <p className="mt-1 text-xs text-[#71717A]">
                        Escribe tu nombre para entrar directo al grupo.
                      </p>

                      <label className="mt-4 block text-xs font-semibold text-[#09090B]">
                        Tu nombre (o genera uno al azar)
                      </label>
                      <div className="mt-1.5 flex items-center gap-1.5">
                        <input
                          type="text"
                          maxLength={20}
                          autoFocus
                          value={joinName}
                          onChange={(e) => setJoinName(e.target.value)}
                          placeholder="Ej. Juanito 6 Brazos (o vacío)"
                          className="w-full rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-2.5 text-sm text-[#09090B] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                        />
                        <RandomNickButton
                          currentValue={joinName}
                          onPick={setJoinName}
                          compact
                          className="h-[42px] w-[42px]"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={isActing || joinCode.trim().length !== 4}
                        className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-3 text-xs font-semibold text-white hover:bg-blue-700 disabled:bg-zinc-200 disabled:text-zinc-500"
                      >
                        {isActing ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <>
                            <span>Entrar ahora</span>
                            <ArrowRight className="h-3.5 w-3.5" />
                          </>
                        )}
                      </button>
                    </form>

                    <button
                      type="button"
                      onClick={() => {
                        setInvitedPartyCode(null);
                        setJoinCode("");
                        if (
                          typeof window !== "undefined" &&
                          window.location.search.includes("party=")
                        ) {
                          window.history.replaceState({}, "", window.location.pathname);
                        }
                      }}
                      className="w-full text-center text-xs font-medium text-[#71717A] hover:text-[#09090B] hover:underline"
                    >
                      ¿Prefieres crear una Party nueva o usar otro código?
                    </button>
                  </div>
                ) : (
                  <div className="space-y-5">
                    <form
                      onSubmit={handleCreateParty}
                      className="rounded-xl border border-zinc-200 bg-[#F8FAFC] p-4"
                    >
                      <h3 className="text-xs font-bold text-[#09090B]">
                        Crear una Party nueva
                      </h3>
                      <p className="mt-1 text-[11px] text-[#71717A]">
                        Serás el líder y podrás cambiar entre todos los juegos con
                        el mismo grupo. Si dejas el nombre vacío se asignará uno
                        aleatorio.
                      </p>
                      <div className="mt-3 flex items-center gap-1.5">
                        <input
                          type="text"
                          maxLength={20}
                          value={createName}
                          onChange={(e) => setCreateName(e.target.value)}
                          placeholder="Tu nombre (opcional)"
                          className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-[#09090B] focus:border-[#2563EB] focus:outline-none"
                        />
                        <RandomNickButton
                          currentValue={createName}
                          onPick={setCreateName}
                          compact
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={isActing}
                        className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#18181B] px-3 py-2.5 text-xs font-semibold text-white hover:bg-zinc-800 disabled:bg-zinc-200 disabled:text-zinc-500"
                      >
                        {isActing ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Plus className="h-3.5 w-3.5" />
                        )}
                        <span>Crear Party</span>
                      </button>
                    </form>

                    <form
                      onSubmit={handleJoinParty}
                      className="rounded-xl border border-zinc-200 bg-white p-4"
                    >
                      <h3 className="text-xs font-bold text-[#09090B]">
                        Unirse con código (Party o Sala)
                      </h3>
                      <p className="mt-1 text-[11px] text-[#71717A]">
                        Funciona tanto con códigos de Party como con códigos de
                        cualquier sala de juego abierta.
                      </p>
                      <div className="mt-3 flex items-center gap-1.5">
                        <input
                          type="text"
                          maxLength={4}
                          value={joinCode}
                          onChange={(e) =>
                            setJoinCode(
                              e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "")
                            )
                          }
                          placeholder="ABCD"
                          className="w-20 shrink-0 rounded-lg border border-zinc-200 bg-[#F8FAFC] px-2 py-2 text-center font-mono text-xs font-bold uppercase tracking-widest text-[#09090B] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                        />
                        <input
                          type="text"
                          maxLength={20}
                          value={joinName}
                          onChange={(e) => setJoinName(e.target.value)}
                          placeholder="Tu nick (o vacío)"
                          className="min-w-0 flex-1 rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-2 text-xs text-[#09090B] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                        />
                        <RandomNickButton
                          currentValue={joinName}
                          onPick={setJoinName}
                          compact
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={isActing || joinCode.trim().length !== 4}
                        className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#2563EB] px-3 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:bg-zinc-200 disabled:text-zinc-500"
                      >
                        <span>Entrar con código</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </form>
                  </div>
                )
              ) : (
                <div className="space-y-4">
                  {/* Tabs: Members vs Ranking vs Switch Game */}
                  <div className="grid grid-cols-3 gap-1 rounded-lg border border-zinc-200 bg-[#F8FAFC] p-1">
                    <button
                      type="button"
                      onClick={() => {
                        setDrawerError(null);
                        setDrawerTab("members");
                      }}
                      className={`rounded-md py-1.5 text-xs font-semibold ${
                        drawerTab === "members"
                          ? "bg-white text-[#09090B] shadow-sm"
                          : "text-[#71717A]"
                      }`}
                    >
                      Grupo ({party.members.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDrawerError(null);
                        setDrawerTab("ranking");
                      }}
                      className={`inline-flex items-center justify-center gap-1 rounded-md py-1.5 text-xs font-semibold ${
                        drawerTab === "ranking"
                          ? "bg-white text-[#09090B] shadow-sm"
                          : "text-[#71717A]"
                      }`}
                    >
                      <Trophy className="h-3 w-3 text-amber-600" />
                      <span>Ranking</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDrawerError(null);
                        setDrawerTab("games");
                      }}
                      className={`rounded-md py-1.5 text-xs font-semibold ${
                        drawerTab === "games"
                          ? "bg-white text-[#09090B] shadow-sm"
                          : "text-[#71717A]"
                      }`}
                    >
                      Juegos
                    </button>
                  </div>

                  {blockedGameId &&
                  party.me.isLeader &&
                  party.members.length >=
                    getPartyGameMeta(blockedGameId).minPlayers ? (
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50/70 p-3.5">
                      <div>
                        <p className="text-xs font-bold text-[#09090B]">
                          ¡Listo! Ya son {party.members.length} en la party
                        </p>
                        <p className="text-[11px] text-[#71717A]">
                          Ya pueden entrar a{" "}
                          {getPartyGameMeta(blockedGameId).title}.
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={isActing}
                        onClick={() => launchGameWithParty(blockedGameId)}
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#18181B] px-3 py-2 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-60"
                      >
                        <span>Abrir</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : null}

                  {drawerTab === "members" ? (
                    <div className="space-y-4">
                      {/* Active Launch Quick Jump */}
                      {party.activeLaunch && party.myAssignment ? (
                        <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-3.5">
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#2563EB]">
                            Sala actual de la party
                          </p>
                          <div className="mt-1 flex items-center justify-between gap-2">
                            <p className="text-xs font-bold text-[#09090B]">
                              {party.activeLaunch.gameTitle} ·{" "}
                              <span className="font-mono">
                                {party.activeLaunch.roomCode}
                              </span>
                            </p>
                            <button
                              type="button"
                              onClick={() => {
                                const a = party.myAssignment!;
                                setClientStorageItem(a.storageKey, a.token);
                                closeDrawer();
                                router.push(a.route);
                              }}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#2563EB] px-2.5 py-1 text-[11px] font-semibold text-white"
                            >
                              <span>Entrar</span>
                              <ArrowRight className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      ) : null}

                      {/* Invite QR */}
                      <div className="rounded-xl border border-zinc-200 bg-[#F8FAFC] p-3.5">
                        <p className="text-[11px] font-medium text-[#71717A]">
                          Invita una sola vez con este QR o código:
                        </p>
                        <div className="mt-2.5 flex items-center gap-3">
                          {qrDataUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={qrDataUrl}
                              alt={`QR Party ${party.code}`}
                              className="h-20 w-20 rounded-lg border border-zinc-200 bg-white p-1"
                            />
                          ) : null}
                          <div className="flex-1 space-y-2">
                            <p className="font-mono text-xl font-bold tracking-widest text-[#09090B]">
                              {party.code}
                            </p>
                            <button
                              type="button"
                              onClick={handleCopyInvite}
                              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#09090B] hover:bg-zinc-50"
                            >
                              {copiedInvite ? (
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
                        </div>
                      </div>

                      {/* Members List */}
                      <div className="space-y-2">
                        {party.members.map((m) => (
                          <div
                            key={m.id}
                            className="flex items-center justify-between rounded-lg border border-zinc-200 bg-white px-3 py-2.5"
                          >
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-semibold text-[#09090B]">
                                {m.name} {m.id === party.me.id ? "(Tú)" : ""}
                              </span>
                              {m.isLeader ? (
                                <span className="inline-flex items-center gap-1 rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 ring-1 ring-amber-200">
                                  <Crown className="h-2.5 w-2.5" />
                                  <span>Líder</span>
                                </span>
                              ) : null}
                            </div>

                            {party.me.isLeader && !m.isLeader ? (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={isActing}
                                  onClick={() =>
                                    sendPartyAction({
                                      type: "transfer_leader",
                                      memberId: m.id,
                                    })
                                  }
                                  title="Nombrar líder"
                                  className="rounded p-1.5 text-zinc-400 hover:bg-amber-50 hover:text-amber-700"
                                >
                                  <Crown className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={isActing}
                                  onClick={() =>
                                    sendPartyAction({
                                      type: "kick_member",
                                      memberId: m.id,
                                    })
                                  }
                                  title="Sacar de la party"
                                  className="rounded p-1.5 text-zinc-400 hover:bg-red-50 hover:text-red-600"
                                >
                                  <UserMinus className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            ) : null}
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : drawerTab === "ranking" ? (
                    <div className="space-y-4">
                      <div className="rounded-xl border border-zinc-200 bg-[#F8FAFC] p-3.5">
                        <div className="flex items-center justify-between">
                          <p className="text-xs font-bold text-[#09090B]">
                            Ranking de Sesión · Party {party.code}
                          </p>
                          <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-[#71717A] ring-1 ring-zinc-200">
                            {party.matchesCompleted}{" "}
                            {party.matchesCompleted === 1
                              ? "partida"
                              : "partidas"}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-[#71717A]">
                          +3 pts ganar · +2 pts empate/equipo · +1 pt jugar. Se
                          reinicia al cerrar la Party.
                        </p>
                      </div>

                      <div className="space-y-2">
                        {party.scoreboard.map((entry, idx) => (
                          <div
                            key={entry.memberId}
                            className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 ${
                              idx === 0 && entry.points > 0
                                ? "border-amber-200 bg-amber-50/40"
                                : "border-zinc-200 bg-white"
                            }`}
                          >
                            <div className="flex items-center gap-2.5">
                              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#F8FAFC] font-mono text-xs font-bold text-[#09090B] ring-1 ring-zinc-200">
                                {idx + 1}
                              </span>
                              <div>
                                <p className="text-xs font-bold text-[#09090B]">
                                  {entry.name}
                                  {entry.memberId === party.me.id
                                    ? " (Tú)"
                                    : ""}
                                </p>
                                <p className="text-[11px] text-[#71717A]">
                                  {entry.wins}{" "}
                                  {entry.wins === 1 ? "victoria" : "victorias"} ·{" "}
                                  {entry.gamesPlayed}{" "}
                                  {entry.gamesPlayed === 1
                                    ? "jugada"
                                    : "jugadas"}
                                </p>
                              </div>
                            </div>

                            <span className="font-mono text-sm font-bold text-[#2563EB]">
                              {entry.points} pts
                            </span>
                          </div>
                        ))}
                      </div>

                      {party.matchHistory.length > 0 ? (
                        <div className="rounded-xl border border-zinc-200 bg-white p-3.5">
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
                            Historial de esta sesión
                          </p>
                          <div className="mt-2 space-y-1.5">
                            {party.matchHistory.map((item, i) => (
                              <div
                                key={`${item.completedAt}-${i}`}
                                className="flex items-center justify-between text-xs"
                              >
                                <span className="font-medium text-[#09090B]">
                                  {item.gameTitle}
                                </span>
                                <span className="text-[#71717A]">
                                  {item.winners.length > 0
                                    ? `Ganó ${item.winners.join(", ")}`
                                    : "Completada"}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <p className="rounded-xl border border-dashed border-zinc-200 bg-white px-4 py-5 text-center text-xs text-[#71717A]">
                          Aún no terminan ningún minijuego en esta Party. Al
                          completar una partida (o votar los duelos en Subasta),
                          los puntos aparecerán aquí automáticamente.
                        </p>
                      )}

                      {party.me.isLeader && party.matchesCompleted > 0 ? (
                        <button
                          type="button"
                          disabled={isActing}
                          onClick={() =>
                            sendPartyAction({ type: "reset_scoreboard" })
                          }
                          className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-[#71717A] hover:text-[#09090B]"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span>Reiniciar marcador de sesión</span>
                        </button>
                      ) : null}
                    </div>
                  ) : (
                    /* Games Launcher Tab */
                    <div className="space-y-2.5">
                      {!party.me.isLeader ? (
                        <p className="rounded-xl border border-zinc-200 bg-[#F8FAFC] p-3.5 text-xs text-[#71717A]">
                          Solo <strong className="text-[#09090B]">{party.leaderName}</strong>{" "}
                          (líder) puede lanzar un nuevo juego para toda la party.
                        </p>
                      ) : null}

                      {PARTY_GAMES.map((g) => (
                        <button
                          key={g.id}
                          type="button"
                          disabled={!party.me.isLeader || isActing}
                          onClick={() => launchGameWithParty(g.id)}
                          className="flex w-full items-center justify-between rounded-xl border border-zinc-200 bg-white p-3 text-left transition-colors hover:border-[#2563EB] hover:bg-blue-50/40 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          <div>
                            <p className="text-xs font-bold text-[#09090B]">
                              {g.title}
                            </p>
                            <p className="text-[11px] text-[#71717A]">
                              {g.playersHint}
                            </p>
                          </div>
                          <span className="inline-flex items-center gap-1 rounded-lg bg-[#18181B] px-2.5 py-1 text-[11px] font-semibold text-white">
                            <Gamepad2 className="h-3 w-3" />
                            <span>Abrir</span>
                          </span>
                        </button>
                      ))}

                      <p className="pt-2 text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
                        Modo 1 Pantalla (en dispositivo del Líder)
                      </p>
                      {SINGLE_SCREEN_PARTY_GAMES.map((g) => (
                        <button
                          key={g.id}
                          type="button"
                          disabled={!party.me.isLeader || isActing}
                          onClick={() => launchSingleScreenWithParty(g.id)}
                          className="flex w-full items-center justify-between rounded-xl border border-zinc-200 bg-[#F8FAFC] p-3 text-left transition-colors hover:border-[#2563EB] hover:bg-blue-50/40 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          <div>
                            <p className="text-xs font-bold text-[#09090B]">
                              {g.title}
                            </p>
                            <p className="text-[11px] text-[#71717A]">
                              {g.playersHint}
                            </p>
                          </div>
                          <span className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#09090B]">
                            <Gamepad2 className="h-3 w-3" />
                            <span>1 Pantalla</span>
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {party ? (
              <div className="border-t border-zinc-200 bg-[#F8FAFC] px-5 py-3.5">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={isActing}
                    onClick={() => sendPartyAction({ type: "leave_party" })}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-[#09090B] hover:bg-zinc-50"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>
                      {party.me.isLeader && party.members.length > 1
                        ? "Salir (nombrar nuevo líder)"
                        : "Salir de la party"}
                    </span>
                  </button>

                  {party.me.isLeader ? (
                    <button
                      type="button"
                      disabled={isActing}
                      onClick={() => sendPartyAction({ type: "disband_party" })}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Eliminar Party</span>
                    </button>
                  ) : null}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </PartyContext.Provider>
  );
}
