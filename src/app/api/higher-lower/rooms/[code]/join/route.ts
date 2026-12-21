import { NextRequest, NextResponse } from "next/server";
import { HigherLowerRoomError, joinHLRoom } from "@/lib/higherLowerServer";
import { joinLinkedPartyForRoom } from "@/lib/partyServer";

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
    const result = joinHLRoom(code, playerName, body.playerToken);
    const partySession = joinLinkedPartyForRoom({
      gameId: "higher_lower",
      roomCode: result.code,
      route: `/games/higher-lower/${result.code}`,
      storageKey: `jogo-hl-player-${result.code}`,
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
    if (err instanceof HigherLowerRoomError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "No se pudo unir a la sala." },
      { status: 500 }
    );
  }
}
