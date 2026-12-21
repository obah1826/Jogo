import { NextRequest, NextResponse } from "next/server";
import { CharadasRoomError, createCharadasRoom } from "@/lib/charadasServer";
import { createPartyForNewRoom } from "@/lib/partyServer";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      name?: string;
    };
    const hostName = body.name ?? "";
    const result = createCharadasRoom(hostName);
    const partySession = createPartyForNewRoom({
      gameId: "charadas",
      roomCode: result.code,
      route: `/games/charadas/${result.code}`,
      storageKey: `jogo-charadas-player-${result.code}`,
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
    if (err instanceof CharadasRoomError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Error interno al crear la sala de Charadas." },
      { status: 500 }
    );
  }
}
