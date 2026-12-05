import { NextRequest, NextResponse } from "next/server";
import { createWavelengthRoom, WavelengthRoomError } from "@/lib/wavelengthServer";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      name?: string;
    };
    const result = createWavelengthRoom(body.name ?? "");
    return NextResponse.json(result, {
      status: 201,
      headers: { "Cache-Control": "no-store" },
    });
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
