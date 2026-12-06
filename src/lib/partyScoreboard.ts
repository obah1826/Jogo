import { PartyGameId } from "./partyTypes";

export type PartyMatchRecorder = (
  gameId: PartyGameId,
  roomCode: string,
  matchKey: string,
  winnerNames: string[],
  isDraw?: boolean
) => void;

const globalBridge = globalThis as typeof globalThis & {
  __jogoPartyMatchRecorder?: PartyMatchRecorder;
};

export function registerPartyMatchRecorder(fn: PartyMatchRecorder) {
  globalBridge.__jogoPartyMatchRecorder = fn;
}

export function recordPartyMatchResult(
  gameId: PartyGameId,
  roomCode: string,
  matchKey: string,
  winnerNames: string[],
  isDraw = false
) {
  const recorder = globalBridge.__jogoPartyMatchRecorder;
  if (!recorder) return;
  try {
    recorder(gameId, roomCode, matchKey, winnerNames, isDraw);
  } catch {
    // Ignore scoreboard update errors so gameplay never fails
  }
}
