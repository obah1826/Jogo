import { NextRequest, NextResponse } from "next/server";
import { PartyError, subscribeToParty } from "@/lib/partyServer";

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
          unsubscribe = subscribeToParty(code, (event, updatedAt) => {
            sendEvent(event, JSON.stringify({ updatedAt }));
            if (event === "disbanded") {
              cleanup();
              try {
                controller.close();
              } catch {
                // Already closed
              }
            }
          });
        } catch {
          sendEvent(
            "party_error",
            JSON.stringify({ error: "Party no encontrada" })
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
    if (err instanceof PartyError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "No se pudo abrir el stream de la party." },
      { status: 500 }
    );
  }
}
