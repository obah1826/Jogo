import { NextRequest, NextResponse } from "next/server";
import { BlindRankingRoomError, createBRRoom } from "@/lib/blindRankingServer";
import { createPartyForNewRoom } from "@/lib/partyServer";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      name?: string;
    };
    const hostName = body.name ?? "";
    const result = createBRRoom(hostName);
    const partySession = createPartyForNewRoom({
      gameId: "blind_ranking",
      roomCode: result.code,
      route: `/games/blind-ranking/${result.code}`,
      storageKey: `jogo-br-player-${result.code}`,
      playerToken: result.playerToken,
      hostName,
    });
    return NextResponse.json(
      { ...result, ...(partySession ? { partySession } : {}) },
      {
        status: 201,
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (err) {
    if (err instanceof BlindRankingRoomError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Error interno al crear la sala de Blind Ranking." },
      { status: 500 }
    );
  }
}
