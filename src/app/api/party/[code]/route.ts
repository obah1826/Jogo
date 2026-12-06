import { NextRequest, NextResponse } from "next/server";
import { getPartyView, PartyError } from "@/lib/partyServer";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const token =
      request.headers.get("x-party-token") ??
      request.nextUrl.searchParams.get("token") ??
      "";

    const view = getPartyView(code, token);
    return NextResponse.json(view, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    if (err instanceof PartyError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Error al consultar la party." },
      { status: 500 }
    );
  }
}
