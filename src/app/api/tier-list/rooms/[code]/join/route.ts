import { NextRequest, NextResponse } from "next/server";
import { joinTierListRoom, TierListRoomError } from "@/lib/tierListServer";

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

    const result = joinTierListRoom(code, body.name ?? "", body.playerToken);
    return NextResponse.json(result, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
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
