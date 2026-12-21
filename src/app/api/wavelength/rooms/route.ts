import { NextRequest, NextResponse } from "next/server";
import { createPartyForNewRoom } from "@/lib/partyServer";
import { createWavelengthRoom, WavelengthRoomError } from "@/lib/wavelengthServer";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      name?: string;
    };
    const hostName = body.name ?? "";
    const result = createWavelengthRoom(hostName);
    const partySession = createPartyForNewRoom({
      gameId: "wavelength",
      roomCode: result.code,
      route: `/games/wavelength/${result.code}`,
      storageKey: `jogo-wavelength-player-${result.code}`,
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
    if (err instanceof WavelengthRoomError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Error interno al crear la sala de Wavelength." },
      { status: 500 }
    );
  }
}
