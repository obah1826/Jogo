"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

const localListeners = new Map<string, Set<() => void>>();

export function setClientStorageItem(key: string, value: string | null) {
  try {
    if (value === null) {
      localStorage.removeItem(key);
    } else {
      localStorage.setItem(key, value);
    }
  } catch {
    // Ignore storage quota / privacy errors
  }
  const subs = localListeners.get(key);
  if (subs) {
    for (const cb of subs) cb();
  }
}

export function useClientStorageItem(key: string): {
  value: string | null;
  hydrated: boolean;
} {
  const subscribe = useCallback(
    (onStoreChange: () => void) => {
      let set = localListeners.get(key);
      if (!set) {
        set = new Set();
        localListeners.set(key, set);
      }
      set.add(onStoreChange);

      const onStorage = (e: StorageEvent) => {
        if (e.key === key) onStoreChange();
      };
      window.addEventListener("storage", onStorage);

      return () => {
        window.removeEventListener("storage", onStorage);
        const current = localListeners.get(key);
        if (current) {
          current.delete(onStoreChange);
          if (current.size === 0) localListeners.delete(key);
        }
      };
    },
    [key]
  );

  const hydrated = useSyncExternalStore(
    useCallback(() => () => {}, []),
    () => true,
    () => false
  );

  const value = useSyncExternalStore(
    subscribe,
    () => {
      try {
        return localStorage.getItem(key);
      } catch {
        return null;
      }
    },
    () => null
  );

  return { value, hydrated };
}

interface UseRoomSyncOptions {
  code: string;
  role: "host" | "player";
  token: string | null;
  enabled?: boolean;
  onAuthInvalid?: () => void;
}

export function useImpostorRoomSync<T>({
  code,
  role,
  token,
  enabled = true,
  onAuthInvalid,
}: UseRoomSyncOptions) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hasLoadedOnce, setHasLoadedOnce] = useState<boolean>(false);
  const [isConnected, setIsConnected] = useState<boolean>(false);

  const fetchingRef = useRef(false);
  const onAuthInvalidRef = useRef(onAuthInvalid);
  useEffect(() => {
    onAuthInvalidRef.current = onAuthInvalid;
  }, [onAuthInvalid]);

  const refresh = useCallback(async () => {
    if (!enabled || !code || !token || fetchingRef.current) return;
    fetchingRef.current = true;
    try {
      const res = await fetch(
        `/api/impostor/rooms/${encodeURIComponent(code)}?role=${role}`,
        {
          headers: { "x-room-token": token },
          cache: "no-store",
        }
      );
      if (!res.ok) {
        const payload = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        if (res.status === 403 && onAuthInvalidRef.current) {
          onAuthInvalidRef.current();
          return;
        }
        setError(payload.error || "No se pudo sincronizar la sala.");
        return;
      }
      const view = (await res.json()) as T;
      setData(view);
      setError(null);
    } catch {
      setError("Error de conexión con el servidor.");
    } finally {
      fetchingRef.current = false;
      setHasLoadedOnce(true);
    }
  }, [code, enabled, role, token]);

  useEffect(() => {
    if (!enabled || !code || !token) {
      return;
    }

    const initialTimer = setTimeout(() => {
      refresh();
    }, 0);

    const eventSource = new EventSource(
      `/api/impostor/rooms/${encodeURIComponent(code)}/events`
    );

    eventSource.addEventListener("ready", () => {
      setIsConnected(true);
    });

    eventSource.addEventListener("update", () => {
      refresh();
    });

    eventSource.addEventListener("room_error", () => {
      setIsConnected(false);
      refresh();
    });

    eventSource.onerror = () => {
      setIsConnected(false);
    };

    const pollId = setInterval(() => {
      if (document.visibilityState === "visible") {
        refresh();
      }
    }, 4500);

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        refresh();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      clearTimeout(initialTimer);
      eventSource.close();
      clearInterval(pollId);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [code, enabled, refresh, token]);

  const isLoading = Boolean(enabled && code && token) && !hasLoadedOnce;

  return {
    data,
    setData,
    error,
    setError,
    isLoading,
    isConnected,
    refresh,
  };
}

export function useSyncedCountdown(
  endsAt: number | null,
  pausedRemainingMs: number | null
): number | null {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (pausedRemainingMs !== null || endsAt === null) {
      return;
    }
    const startId = setTimeout(() => setNowMs(Date.now()), 0);
    const id = setInterval(() => setNowMs(Date.now()), 250);
    return () => {
      clearTimeout(startId);
      clearInterval(id);
    };
  }, [endsAt, pausedRemainingMs]);

  if (pausedRemainingMs !== null) {
    return Math.ceil(pausedRemainingMs / 1000);
  }
  if (endsAt === null) {
    return null;
  }
  return Math.max(0, Math.ceil((endsAt - nowMs) / 1000));
}

export function formatSecondsClock(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}
