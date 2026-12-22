import { NextRequest, NextResponse } from "next/server";
import { createPartyForNewRoom } from "@/lib/partyServer";
import {
  createVeintiunoRoom,
  VeintiunoRoomError,
} from "@/lib/veintiunoServer";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      name?: string;
    };
    const hostName = body.name ?? "";
    const result = createVeintiunoRoom(hostName);
    const partySession = createPartyForNewRoom({
      gameId: "veintiuno",
      roomCode: result.code,
      route: `/games/veintiuno/${result.code}`,
      storageKey: `jogo-veintiuno-player-${result.code}`,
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
    if (err instanceof VeintiunoRoomError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Error interno al crear la sala de 21." },
      { status: 500 }
    );
  }
}
