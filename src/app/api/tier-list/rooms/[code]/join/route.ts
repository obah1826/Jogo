import { NextRequest, NextResponse } from "next/server";
import { joinTierListRoom, TierListRoomError } from "@/lib/tierListServer";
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
    const result = joinTierListRoom(code, playerName, body.playerToken);
    const partySession = joinLinkedPartyForRoom({
      gameId: "tier_list",
      roomCode: result.code,
      route: `/games/tier-list/${result.code}`,
      storageKey: `jogo-tier-list-player-${result.code}`,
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
    if (err instanceof TierListRoomError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "No se pudo unir a la sala." },
      { status: 500 }
    );
  }
}
