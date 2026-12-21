import { NextRequest, NextResponse } from "next/server";
import { joinLinkedPartyForRoom } from "@/lib/partyServer";
import { joinSincroniaRoom, SincroniaRoomError } from "@/lib/sincroniaServer";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const body = (await request.json().catch(() => ({}))) as {
      name?: string;
      playerToken?: string;
    };

    const playerName = body.name ?? "";
    const result = joinSincroniaRoom(code, playerName, body.playerToken);
    const roomCode = result.view.code;
    const partySession = joinLinkedPartyForRoom({
      gameId: "sincronia",
      roomCode,
      route: `/games/sincronia/${roomCode}`,
      storageKey: `jogo-sincronia-player-${roomCode}`,
      playerToken: result.playerToken,
      playerName,
    });
    return NextResponse.json(
      { ...result, ...(partySession ? { partySession } : {}) },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (err) {
    if (err instanceof SincroniaRoomError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "No se pudo unir a la sala." },
      { status: 500 }
    );
  }
}
