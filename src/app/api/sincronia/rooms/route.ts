import { NextRequest, NextResponse } from "next/server";
import { createSincroniaRoom, SincroniaRoomError } from "@/lib/sincroniaServer";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      name?: string;
    };
    const result = createSincroniaRoom(body.name ?? "");
    return NextResponse.json(result, {
      status: 201,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    if (err instanceof SincroniaRoomError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Error interno al crear la sala de sincronía." },
      { status: 500 }
    );
  }
}
