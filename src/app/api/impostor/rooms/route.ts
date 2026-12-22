import { NextRequest, NextResponse } from "next/server";
import { createRoom, RoomError } from "@/lib/impostorServer";
import { createPartyForNewRoom } from "@/lib/partyServer";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      name?: string;
      hostJoinsAsPlayer?: boolean;
    };
    const hostName = body.name?.trim() || "Anfitrión";
    const hostJoinsAsPlayer = body.hostJoinsAsPlayer !== false;
    const result = createRoom({ hostName, hostJoinsAsPlayer });
    const partySession = createPartyForNewRoom({
      gameId: "impostor",
      roomCode: result.code,
      route: `/games/impostor/host/${result.code}`,
      storageKey: `jogo-impostor-host-${result.code}`,
      playerToken: result.hostToken,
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
    if (err instanceof RoomError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Error interno al crear la sala." },
      { status: 500 }
    );
  }
}
