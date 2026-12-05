import { NextRequest, NextResponse } from "next/server";
import { BlindRankingRoomError, createBRRoom } from "@/lib/blindRankingServer";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      name?: string;
    };
    const result = createBRRoom(body.name ?? "");
    return NextResponse.json(result, {
      status: 201,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    if (err instanceof BlindRankingRoomError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Error interno al crear la sala de Blind Ranking." },
      { status: 500 }
    );
  }
}
