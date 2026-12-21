"use client";

import { setClientStorageItem } from "./useImpostorSync";

export interface AutoPartySessionPayload {
  code: string;
  memberToken: string;
  launchId: string;
}

/**
 * Stores a Party session returned automatically when creating or joining a game room,
 * marking the current room launch as already handled so PartyProvider does not bounce the user.
 */
export function saveAutoPartySession(
  partySession?: AutoPartySessionPayload | null
) {
  if (!partySession?.code || !partySession?.memberToken) return;
  try {
    if (typeof window !== "undefined") {
      window.sessionStorage.setItem(
        `jogo-party-handled-${partySession.code}`,
        partySession.launchId
      );
    }
  } catch {
    // Ignore storage errors
  }
  setClientStorageItem(
    "jogo-party-session",
    JSON.stringify({
      code: partySession.code,
      memberToken: partySession.memberToken,
    })
  );
}
