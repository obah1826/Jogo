import { NextRequest, NextResponse } from "next/server";
import {
  getHostView,
  getPlayerView,
  RoomError,
} from "@/lib/impostorServer";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const role = request.nextUrl.searchParams.get("role");
    const token =
      request.headers.get("x-room-token") ??
      request.nextUrl.searchParams.get("token") ??
      "";

    if (role === "host") {
      const view = getHostView(code, token);
      return NextResponse.json(view, {
        headers: { "Cache-Control": "no-store" },
      });
    }

    if (role === "player") {
      const view = getPlayerView(code, token);
      return NextResponse.json(view, {
        headers: { "Cache-Control": "no-store" },
      });
    }

    return NextResponse.json(
      { error: "Parámetro role inválido." },
      { status: 400 }
    );
  } catch (err) {
    if (err instanceof RoomError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Error al consultar la sala." },
      { status: 500 }
    );
  }
}
