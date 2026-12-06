import { NextRequest, NextResponse } from "next/server";
import { BombaRoomError, getBombaPlayerView } from "@/lib/bombaServer";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const token =
      request.headers.get("x-room-token") ??
      request.nextUrl.searchParams.get("token") ??
      "";

    const view = getBombaPlayerView(code, token);
    return NextResponse.json(view, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    if (err instanceof BombaRoomError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Error al consultar la sala." },
      { status: 500 }
    );
  }
}
