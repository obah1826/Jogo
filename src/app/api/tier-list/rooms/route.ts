import { NextRequest, NextResponse } from "next/server";
import { createTierListRoom, TierListRoomError } from "@/lib/tierListServer";
import { createPartyForNewRoom } from "@/lib/partyServer";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      name?: string;
    };
    const hostName = body.name ?? "";
    const result = createTierListRoom(hostName);
    const partySession = createPartyForNewRoom({
      gameId: "tier_list",
      roomCode: result.code,
      route: `/games/tier-list/${result.code}`,
      storageKey: `jogo-tier-list-player-${result.code}`,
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
    if (err instanceof TierListRoomError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Error interno al crear la sala." },
      { status: 500 }
    );
  }
}
