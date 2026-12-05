import { NextRequest, NextResponse } from "next/server";
import { getSiluetaRoundImageUrl, SiluetaRoomError } from "@/lib/siluetaServer";

const ALLOWED_IMAGE_DOMAINS = [
  "raw.githubusercontent.com",
  "anilist.co",
  "myanimelist.net",
  "dragonball-api.com",
  "jsdelivr.net",
  "akabab.github.io",
  "ddragon.leagueoflegends.com",
  "valorant-api.com",
  "freetogame.com",
  "steamstatic.com",
  "akamaihd.net",
  "steampowered.com",
  "imagekit.io",
  "rickandmortyapi.com",
  "tvmaze.com",
  "wikia.nocookie.net",
];

function isAllowedImageHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return ALLOWED_IMAGE_DOMAINS.some(
    (domain) => lower === domain || lower.endsWith(`.${domain}`)
  );
}

export async function GET(request: NextRequest) {
  const roomCode = request.nextUrl.searchParams.get("room") ?? "";
  const roundRaw = Number(request.nextUrl.searchParams.get("round") ?? "0");

  if (!roomCode || !Number.isFinite(roundRaw) || roundRaw < 1) {
    return NextResponse.json(
      { error: "Parámetros inválidos." },
      { status: 400 }
    );
  }

  let upstreamUrl: string;
  try {
    upstreamUrl = getSiluetaRoundImageUrl(roomCode, roundRaw);
  } catch (err) {
    if (err instanceof SiluetaRoomError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "No se encontró la imagen." },
      { status: 404 }
    );
  }

  let parsed: URL;
  try {
    parsed = new URL(upstreamUrl);
  } catch {
    return NextResponse.json({ error: "URL inválida." }, { status: 400 });
  }

  if (parsed.protocol !== "https:" || !isAllowedImageHost(parsed.hostname)) {
    return NextResponse.json(
      { error: "Origen de imagen no permitido." },
      { status: 403 }
    );
  }

  try {
    const upstream = await fetch(parsed.toString(), {
      headers: {
        Accept: "image/*,*/*;q=0.8",
        "User-Agent": "JogoPartyPlatform/1.0",
      },
      signal: AbortSignal.timeout(8000),
    });

    if (!upstream.ok) {
      return NextResponse.json(
        { error: `Upstream returned ${upstream.status}` },
        { status: 502 }
      );
    }

    const contentType = upstream.headers.get("content-type") || "image/png";
    if (!contentType.toLowerCase().startsWith("image/")) {
      return NextResponse.json(
        { error: "El recurso no es una imagen válida." },
        { status: 415 }
      );
    }

    const buffer = await upstream.arrayBuffer();
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "private, max-age=300",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "No se pudo descargar la imagen del personaje." },
      { status: 502 }
    );
  }
}
