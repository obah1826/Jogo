import { NextRequest, NextResponse } from "next/server";
import { lookupCodeGlobally } from "@/lib/roomResolver";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;
  const result = lookupCodeGlobally(code);
  if (!result) {
    return NextResponse.json(
      { error: "Código no encontrado en ninguna party o sala activa." },
      { status: 404, headers: { "Cache-Control": "no-store" } }
    );
  }
  return NextResponse.json(result, {
    status: 200,
    headers: { "Cache-Control": "no-store" },
  });
}
