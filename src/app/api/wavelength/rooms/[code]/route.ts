import { NextRequest, NextResponse } from "next/server";
import {
  getWavelengthPlayerView,
  WavelengthRoomError,
} from "@/lib/wavelengthServer";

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

    const view = getWavelengthPlayerView(code, token);
    return NextResponse.json(view, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    if (err instanceof WavelengthRoomError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Error al consultar la sala de Wavelength." },
      { status: 500 }
    );
  }
}
