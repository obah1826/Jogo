"use client";

import { setClientStorageItem } from "./useImpostorSync";

export interface AutoPartySessionPayload {
  code: string;
  memberToken: string;
  launchId: string;
}

/**
 * Stores a Party session returned automatically when creating or joining a game room,
 * NEVER overwriting an existing active Party session unless joining that exact same Party.
 */
export function saveAutoPartySession(
  partySession?: AutoPartySessionPayload | null
) {
  if (!partySession?.code || !partySession?.memberToken) return;
  try {
    if (typeof window !== "undefined") {
      const existingRaw = window.localStorage.getItem("jogo-party-session");
      if (existingRaw) {
        try {
          const parsed = JSON.parse(existingRaw) as {
            code?: string;
            memberToken?: string;
          };
          // Never hijack/overwrite a different active Party session!
          if (
            parsed?.code &&
            parsed?.memberToken &&
            parsed.code.toUpperCase() !== partySession.code.toUpperCase()
          ) {
            return;
          }
        } catch {
          // Ignore malformed JSON and replace cleanly
        }
      }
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
