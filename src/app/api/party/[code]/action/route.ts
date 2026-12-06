import { NextRequest, NextResponse } from "next/server";
import { handlePartyAction, PartyError } from "@/lib/partyServer";
import { PartyActionPayload } from "@/lib/partyTypes";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const token = request.headers.get("x-party-token") ?? "";
    const body = (await request.json().catch(() => ({}))) as {
      action?: PartyActionPayload;
    };

    if (!body.action) {
      return NextResponse.json(
        { error: "Acción requerida." },
        { status: 400 }
      );
    }

    const view = handlePartyAction(code, token, body.action);
    return NextResponse.json(view, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    if (err instanceof PartyError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Error al procesar la acción de la party." },
      { status: 500 }
    );
  }
}
