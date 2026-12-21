import { NextRequest, NextResponse } from "next/server";
import { createPartyForNewRoom } from "@/lib/partyServer";
import { createSincroniaRoom, SincroniaRoomError } from "@/lib/sincroniaServer";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      name?: string;
    };
    const hostName = body.name ?? "";
    const result = createSincroniaRoom(hostName);
    const partySession = createPartyForNewRoom({
      gameId: "sincronia",
      roomCode: result.code,
      route: `/games/sincronia/${result.code}`,
      storageKey: `jogo-sincronia-player-${result.code}`,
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
    if (err instanceof SincroniaRoomError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Error interno al crear la sala de sincronía." },
      { status: 500 }
    );
  }
}
