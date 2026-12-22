import { NextRequest, NextResponse } from "next/server";
import { subscribeToVeintiunoRoom } from "@/lib/veintiunoServer";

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

        try {
          unsubscribe = subscribeToVeintiunoRoom(code, (updatedAt) => {
            sendEvent("update", JSON.stringify({ updatedAt }));
          });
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
            // Already closed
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
      },
    });
  } catch {
    cleanup();
    return NextResponse.json(
      { error: "No se pudo abrir el stream." },
      { status: 500 }
    );
  }
}
