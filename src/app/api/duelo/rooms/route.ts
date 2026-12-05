import { NextRequest, NextResponse } from "next/server";
import { createDueloRoom, DueloRoomError } from "@/lib/dueloServer";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      name?: string;
    };
    const result = createDueloRoom(body.name ?? "");
    return NextResponse.json(result, {
      status: 201,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    if (err instanceof DueloRoomError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Error interno al crear la sala de duelo." },
      { status: 500 }
    );
  }
}
