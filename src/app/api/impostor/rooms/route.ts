import { NextResponse } from "next/server";
import { createRoom, RoomError } from "@/lib/impostorServer";

export async function POST() {
  try {
    const result = createRoom();
    return NextResponse.json(result, {
      status: 201,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    if (err instanceof RoomError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Error interno al crear la sala." },
      { status: 500 }
    );
  }
}
