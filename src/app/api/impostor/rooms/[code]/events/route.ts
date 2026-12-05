import { NextRequest, NextResponse } from "next/server";
import { RoomError, subscribeToRoom } from "@/lib/impostorServer";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;
  const encoder = new TextEncoder();

  let unsubscribe: (() => void) | null = null;
  let heartbeat: ReturnType<typeof setInterval> | null = null;
  let closed = false;

  const cleanup = () => {
    if (closed) return;
    closed = true;
    if (heartbeat) {
      clearInterval(heartbeat);
      heartbeat = null;
    }
    if (unsubscribe) {
      unsubscribe();
      unsubscribe = null;
    }
  };

  try {
    // Validate room existence before opening stream
    let pushUpdate: ((updatedAt: number) => void) | null = null;

    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        const sendEvent = (event: string, data: string) => {
          if (closed) return;
          try {
            controller.enqueue(
              encoder.encode(`event: ${event}\ndata: ${data}\n\n`)
            );
          } catch {
            cleanup();
          }
        };

        pushUpdate = (updatedAt: number) => {
          sendEvent("update", JSON.stringify({ updatedAt }));
        };

        try {
          unsubscribe = subscribeToRoom(code, pushUpdate);
        } catch {
          sendEvent(
            "room_error",
            JSON.stringify({ error: "Sala no encontrada" })
          );
          cleanup();
          controller.close();
          return;
        }

        sendEvent("ready", JSON.stringify({ ok: true }));

        heartbeat = setInterval(() => {
          sendEvent("ping", JSON.stringify({ ts: Date.now() }));
        }, 20000);

        request.signal.addEventListener("abort", () => {
          cleanup();
          try {
            controller.close();
          } catch {
            // Stream already closed
          }
        });
      },
      cancel() {
        cleanup();
      },
    });

    return new NextResponse(stream, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (err) {
    cleanup();
    if (err instanceof RoomError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "No se pudo abrir el stream de la sala." },
      { status: 500 }
    );
  }
}
