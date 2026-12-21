import { NextRequest, NextResponse } from "next/server";
import { createHLRoom, HigherLowerRoomError } from "@/lib/higherLowerServer";
import { createPartyForNewRoom } from "@/lib/partyServer";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      name?: string;
    };
    const hostName = body.name ?? "";
    const result = createHLRoom(hostName);
    const partySession = createPartyForNewRoom({
      gameId: "higher_lower",
      roomCode: result.code,
      route: `/games/higher-lower/${result.code}`,
      storageKey: `jogo-hl-player-${result.code}`,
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
    if (err instanceof HigherLowerRoomError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Error interno al crear la sala." },
      { status: 500 }
    );
  }
}
