import { NextRequest, NextResponse } from "next/server";

const ALLOWED_HOSTS = new Set([
  "ddragon.leagueoflegends.com",
  "valorant-api.com",
  "www.freetogame.com",
  "freetogame.com",
  "api.jikan.moe",
  "dragonball-api.com",
  "pokeapi.co",
  "akabab.github.io",
  "hp-api.onrender.com",
  "starwars-databank-server.vercel.app",
  "rickandmortyapi.com",
  "api.tvmaze.com",
  "store.steampowered.com",
  "graphql.anilist.co",
]);

export async function GET(request: NextRequest) {
  const rawUrl = request.nextUrl.searchParams.get("url");
  if (!rawUrl) {
    return NextResponse.json({ error: "Missing url parameter" }, { status: 400 });
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return NextResponse.json({ error: "Invalid url parameter" }, { status: 400 });
  }

  if (parsed.protocol !== "https:" || !ALLOWED_HOSTS.has(parsed.hostname)) {
    return NextResponse.json({ error: "Host not allowed" }, { status: 403 });
  }

  try {
    const upstream = await fetch(parsed.toString(), {
      headers: {
        Accept: "application/json",
        "User-Agent": "JogoPartyPlatform/1.0",
      },
      signal: AbortSignal.timeout(9000),
    });

    if (!upstream.ok) {
      return NextResponse.json(
        { error: `Upstream returned ${upstream.status}` },
        { status: upstream.status }
      );
    }

    const data = await upstream.json();
    return NextResponse.json(data, {
      headers: {
        "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Proxy fetch failed";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
