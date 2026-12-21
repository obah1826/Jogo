import { NextRequest, NextResponse } from "next/server";
import {
  attachPartyForStandaloneRoom,
  joinParty,
  PartyError,
} from "@/lib/partyServer";
import { resolveAndJoinAnyGameRoom } from "@/lib/roomResolver";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const body = (await request.json().catch(() => ({}))) as {
      name?: string;
      memberToken?: string;
    };
    const playerName = body.name ?? "";

    try {
      const result = joinParty(code, playerName, body.memberToken);
      return NextResponse.json(result, {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      });
    } catch (partyErr) {
      // If no Party exists with this code, check if it's an active game room code
      if (partyErr instanceof PartyError && partyErr.status === 404) {
        try {
          const joinedRoom = resolveAndJoinAnyGameRoom(code, playerName);
          if (joinedRoom) {
            // Always return a valid { memberToken, view, joinedRoom } so both new and cached clients redirect seamlessly!
            const attached = attachPartyForStandaloneRoom(
              joinedRoom,
              playerName
            );
            return NextResponse.json(
              { ...attached, joinedRoom },
              { status: 200, headers: { "Cache-Control": "no-store" } }
            );
          }
        } catch (roomErr) {
          const msg =
            roomErr instanceof Error
              ? roomErr.message
              : "No se pudo unir a la sala.";
          const status =
            typeof (roomErr as { status?: number })?.status === "number"
              ? (roomErr as { status: number }).status
              : 400;
          return NextResponse.json({ error: msg }, { status });
        }
      }
      throw partyErr;
    }
  } catch (err) {
    if (err instanceof PartyError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "No se pudo unir a la party o sala." },
      { status: 500 }
    );
  }
}
