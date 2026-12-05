import { NextRequest, NextResponse } from "next/server";
import {
  handleHostAction,
  handlePlayerAction,
  HostActionPayload,
  PlayerActionPayload,
  RoomError,
} from "@/lib/impostorServer";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const token = request.headers.get("x-room-token") ?? "";
    const body = (await request.json()) as {
      role?: "host" | "player";
      action?: HostActionPayload | PlayerActionPayload;
    };

    if (!body.action) {
      return NextResponse.json({ error: "Acción requerida." }, { status: 400 });
    }

    if (body.role === "host") {
      const view = handleHostAction(
        code,
        token,
        body.action as HostActionPayload
      );
      return NextResponse.json(view, {
        headers: { "Cache-Control": "no-store" },
      });
    }

    if (body.role === "player") {
      const view = handlePlayerAction(
        code,
        token,
        body.action as PlayerActionPayload
      );
      return NextResponse.json(view, {
        headers: { "Cache-Control": "no-store" },
      });
    }

    return NextResponse.json({ error: "Rol inválido." }, { status: 400 });
  } catch (err) {
    if (err instanceof RoomError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Error al procesar la acción." },
      { status: 500 }
    );
  }
}
