import { NextRequest, NextResponse } from "next/server";
import { createGridRoom, GridRoomError } from "@/lib/gridServer";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      name?: string;
    };
    const result = createGridRoom(body.name ?? "");
    return NextResponse.json(result, {
      status: 201,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    if (err instanceof GridRoomError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Error interno al crear la sala de Grid 3x3." },
      { status: 500 }
    );
  }
}
