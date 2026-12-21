import { NextRequest, NextResponse } from "next/server";
import { createPartyForNewRoom } from "@/lib/partyServer";
import { createSubastaRoom, SubastaRoomError } from "@/lib/subastaServer";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      name?: string;
    };
    const hostName = body.name ?? "";
    const result = createSubastaRoom(hostName);
    const partySession = createPartyForNewRoom({
      gameId: "subasta",
      roomCode: result.code,
      route: `/games/subasta/${result.code}`,
      storageKey: `jogo-subasta-player-${result.code}`,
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
    if (err instanceof SubastaRoomError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Error interno al crear la sala de subasta." },
      { status: 500 }
    );
  }
}
