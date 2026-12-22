import { NextRequest, NextResponse } from "next/server";
import { BastaRoomError, createBastaRoom } from "@/lib/bastaServer";
import { createPartyForNewRoom } from "@/lib/partyServer";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      name?: string;
    };
    const hostName = body.name ?? "";
    const result = createBastaRoom(hostName);
    const partySession = createPartyForNewRoom({
      gameId: "basta",
      roomCode: result.code,
      route: `/games/basta/${result.code}`,
      storageKey: `jogo-basta-player-${result.code}`,
      playerToken: result.playerToken,
      hostName,
    });
    return NextResponse.json(
      { ...result, partySession },
      {
        status: 201,
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (err) {
    if (err instanceof BastaRoomError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Error interno al crear la sala." },
      { status: 500 }
    );
  }
}
