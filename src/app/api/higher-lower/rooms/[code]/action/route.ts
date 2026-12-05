import { NextRequest, NextResponse } from "next/server";
import {
  handleHLAction,
  HigherLowerRoomError,
} from "@/lib/higherLowerServer";
import { HigherLowerActionPayload } from "@/lib/higherLowerTypes";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const token = request.headers.get("x-room-token") ?? "";
    const body = (await request.json().catch(() => ({}))) as {
      action?: HigherLowerActionPayload;
    };

    if (!body.action) {
      return NextResponse.json(
        { error: "Acción requerida." },
        { status: 400 }
      );
    }

    const view = handleHLAction(code, token, body.action);
    return NextResponse.json(view, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    if (err instanceof HigherLowerRoomError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Error al procesar la acción." },
      { status: 500 }
    );
  }
}
