import { NextRequest, NextResponse } from "next/server";
import { joinLinkedPartyForRoom } from "@/lib/partyServer";
import {
  joinWavelengthRoom,
  WavelengthRoomError,
} from "@/lib/wavelengthServer";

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
    const result = joinWavelengthRoom(code, playerName, body.playerToken);
    const partySession = joinLinkedPartyForRoom({
      gameId: "wavelength",
      roomCode: result.code,
      route: `/games/wavelength/${result.code}`,
      storageKey: `jogo-wavelength-player-${result.code}`,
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
    if (err instanceof WavelengthRoomError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "No se pudo unir a la sala." },
      { status: 500 }
    );
  }
}
