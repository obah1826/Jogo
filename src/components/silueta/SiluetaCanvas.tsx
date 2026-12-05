"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Eye, Grid2X2, Loader2, Maximize2, RotateCcw } from "lucide-react";
import { SiluetaRoundVisualMode, SiluetaZoomAnchor } from "@/lib/siluetaTypes";

interface SiluetaCanvasProps {
  imageSrc: string;
  visualMode: SiluetaRoundVisualMode;
  attemptsUsed: number;
  revealed: boolean;
  revealedName?: string;
  zoomAnchor: SiluetaZoomAnchor;
  onImageError?: () => void;
}

interface AnalyzedImage {
  img: HTMLImageElement;
  hasTransparency: boolean;
  contentBox: { x: number; y: number; w: number; h: number };
  silhouetteCanvas: HTMLCanvasElement;
}

const CANVAS_SIZE = 440;

const MODE_LABELS: Record<SiluetaRoundVisualMode, string> = {
  pixelado: "Pixelado Progresivo",
  zoom_out: "Zoom Out (Detalle)",
  silueta: "Silueta Oculta",
};

const MODE_ICONS: Record<SiluetaRoundVisualMode, typeof Grid2X2> = {
  pixelado: Grid2X2,
  zoom_out: Maximize2,
  silueta: Eye,
};

function analyzeLoadedImage(img: HTMLImageElement): AnalyzedImage {
  const analysisSize = 240;
  const off = document.createElement("canvas");
  off.width = analysisSize;
  off.height = analysisSize;
  const ctx = off.getContext("2d", { willReadFrequently: true });

  const fallbackBox = {
    x: 0,
    y: 0,
    w: img.naturalWidth || 1,
    h: img.naturalHeight || 1,
  };

  const silCanvas = document.createElement("canvas");
  silCanvas.width = analysisSize;
  silCanvas.height = analysisSize;

  if (!ctx) {
    return {
      img,
      hasTransparency: false,
      contentBox: fallbackBox,
      silhouetteCanvas: silCanvas,
    };
  }

  // Fit image preserving aspect ratio inside analysisSize square
  const iw = img.naturalWidth || 1;
  const ih = img.naturalHeight || 1;
  const scale = Math.min(analysisSize / iw, analysisSize / ih);
  const dw = Math.max(1, Math.round(iw * scale));
  const dh = Math.max(1, Math.round(ih * scale));
  const ox = Math.floor((analysisSize - dw) / 2);
  const oy = Math.floor((analysisSize - dh) / 2);

  ctx.clearRect(0, 0, analysisSize, analysisSize);
  ctx.drawImage(img, ox, oy, dw, dh);

  let imageData: ImageData;
  try {
    imageData = ctx.getImageData(0, 0, analysisSize, analysisSize);
  } catch {
    return {
      img,
      hasTransparency: false,
      contentBox: fallbackBox,
      silhouetteCanvas: silCanvas,
    };
  }

  const data = imageData.data;
  let transparentCount = 0;
  let minPx = analysisSize;
  let minPy = analysisSize;
  let maxPx = 0;
  let maxPy = 0;
  let lumSum = 0;
  let opaqueCount = 0;

  for (let y = oy; y < oy + dh; y++) {
    for (let x = ox; x < ox + dw; x++) {
      const idx = (y * analysisSize + x) * 4;
      const a = data[idx + 3];
      if (a < 32) {
        transparentCount++;
      } else {
        opaqueCount++;
        if (x < minPx) minPx = x;
        if (x > maxPx) maxPx = x;
        if (y < minPy) minPy = y;
        if (y > maxPy) maxPy = y;
        const lum =
          0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
        lumSum += lum;
      }
    }
  }

  const totalDrawnPixels = Math.max(1, dw * dh);
  const hasTransparency = transparentCount / totalDrawnPixels >= 0.12;

  // Map opaque content bounding box back to original natural image coords
  let contentBox = fallbackBox;
  if (hasTransparency && maxPx > minPx && maxPy > minPy) {
    const bx = Math.max(0, ((minPx - ox) / dw) * iw);
    const by = Math.max(0, ((minPy - oy) / dh) * ih);
    const bw = Math.min(iw - bx, ((maxPx - minPx + 1) / dw) * iw);
    const bh = Math.min(ih - by, ((maxPy - minPy + 1) / dh) * ih);
    if (bw > 8 && bh > 8) {
      contentBox = { x: bx, y: by, w: bw, h: bh };
    }
  }

  // Build silhouette canvas
  const silCtx = silCanvas.getContext("2d");
  if (silCtx) {
    const out = silCtx.createImageData(analysisSize, analysisSize);
    const outData = out.data;

    if (hasTransparency) {
      // Pure crisp cutout silhouette (#18181B)
      for (let i = 0; i < data.length; i += 4) {
        const a = data[i + 3];
        outData[i] = 24;
        outData[i + 1] = 24;
        outData[i + 2] = 27;
        outData[i + 3] = a >= 40 ? 255 : 0;
      }
    } else {
      // Two-tone high-contrast ink shadow silhouette for opaque portraits
      const avgLum = opaqueCount > 0 ? lumSum / opaqueCount : 128;
      const threshold = Math.max(70, Math.min(180, avgLum * 0.92));

      for (let i = 0; i < data.length; i += 4) {
        const a = data[i + 3];
        if (a < 20) {
          outData[i + 3] = 0;
          continue;
        }
        const lum =
          0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
        const isDark = lum < threshold;
        outData[i] = isDark ? 24 : 236;
        outData[i + 1] = isDark ? 24 : 236;
        outData[i + 2] = isDark ? 27 : 240;
        outData[i + 3] = 255;
      }
    }

    silCtx.putImageData(out, 0, 0);
  }

  return {
    img,
    hasTransparency,
    contentBox,
    silhouetteCanvas: silCanvas,
  };
}

function drawFitted(
  ctx: CanvasRenderingContext2D,
  source: CanvasImageSource,
  srcW: number,
  srcH: number,
  destSize: number,
  padding = 16
) {
  const avail = destSize - padding * 2;
  const scale = Math.min(avail / srcW, avail / srcH);
  const dw = srcW * scale;
  const dh = srcH * scale;
  const dx = (destSize - dw) / 2;
  const dy = (destSize - dh) / 2;
  ctx.drawImage(source, 0, 0, srcW, srcH, dx, dy, dw, dh);
}

function drawSubtleGrid(ctx: CanvasRenderingContext2D, size: number) {
  ctx.fillStyle = "#F8FAFC";
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = "#E4E4E7";
  ctx.lineWidth = 1;
  const step = 22;
  ctx.beginPath();
  for (let p = step; p < size; p += step) {
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
  }
  ctx.stroke();
}

export function SiluetaCanvas({
  imageSrc,
  visualMode,
  attemptsUsed,
  revealed,
  revealedName,
  zoomAnchor,
  onImageError,
}: SiluetaCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [erroredKey, setErroredKey] = useState<string | null>(null);
  const [analyzed, setAnalyzed] = useState<AnalyzedImage | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);

  const loadKey = `${imageSrc}::${retryNonce}`;
  const isLoading = loadedKey !== loadKey && erroredKey !== loadKey;
  const hasError = erroredKey === loadKey;

  const onImageErrorRef = useRef(onImageError);
  useEffect(() => {
    onImageErrorRef.current = onImageError;
  }, [onImageError]);

  useEffect(() => {
    let cancelled = false;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";

    img.onload = () => {
      if (cancelled) return;
      const result = analyzeLoadedImage(img);
      setAnalyzed(result);
      setLoadedKey(loadKey);
      setErroredKey(null);
    };

    img.onerror = () => {
      if (cancelled) return;
      setAnalyzed(null);
      setErroredKey(loadKey);
      onImageErrorRef.current?.();
    };

    img.src =
      retryNonce > 0
        ? `${imageSrc}${imageSrc.includes("?") ? "&" : "?"}retry=${retryNonce}`
        : imageSrc;

    return () => {
      cancelled = true;
    };
  }, [imageSrc, loadKey, retryNonce]);

  // Stage: 0 (Attempt 1), 1 (Attempt 2), 2 (Attempt 3), 3 (Revealed)
  const stage = useMemo(() => {
    if (revealed) return 3;
    return Math.max(0, Math.min(2, attemptsUsed));
  }, [attemptsUsed, revealed]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !analyzed || loadedKey !== loadKey) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const { img, hasTransparency, contentBox, silhouetteCanvas } = analyzed;
    const iw = img.naturalWidth || 1;
    const ih = img.naturalHeight || 1;

    drawSubtleGrid(ctx, CANVAS_SIZE);

    if (stage === 3) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.filter = "none";
      drawFitted(ctx, img, iw, ih, CANVAS_SIZE, hasTransparency ? 20 : 0);
      return;
    }

    if (visualMode === "pixelado") {
      const gridSizes = [9, 17, 32];
      const grid = gridSizes[stage] ?? 32;
      const tmp = document.createElement("canvas");
      tmp.width = grid;
      tmp.height = grid;
      const tctx = tmp.getContext("2d");
      if (tctx) {
        tctx.clearRect(0, 0, grid, grid);
        // Sample from contentBox so cutouts fill the mosaic cleanly
        tctx.drawImage(
          img,
          contentBox.x,
          contentBox.y,
          contentBox.w,
          contentBox.h,
          0,
          0,
          grid,
          grid
        );
        ctx.imageSmoothingEnabled = false;
        ctx.filter = "none";
        drawFitted(
          ctx,
          tmp,
          grid,
          grid,
          CANVAS_SIZE,
          hasTransparency ? 20 : 0
        );
      }
      return;
    }

    if (visualMode === "zoom_out") {
      const zoomScales = [5.2, 2.65, 1.52];
      const zoom = zoomScales[stage] ?? 1.52;

      const baseW = contentBox.w;
      const baseH = contentBox.h;
      const cropW = Math.max(16, baseW / zoom);
      const cropH = Math.max(16, baseH / zoom);

      const centerX = contentBox.x + zoomAnchor.x * baseW;
      const centerY = contentBox.y + zoomAnchor.y * baseH;

      const minX = contentBox.x;
      const minY = contentBox.y;
      const maxX = contentBox.x + baseW - cropW;
      const maxY = contentBox.y + baseH - cropH;

      const sx = Math.max(minX, Math.min(maxX, centerX - cropW / 2));
      const sy = Math.max(minY, Math.min(maxY, centerY - cropH / 2));

      ctx.imageSmoothingEnabled = true;
      ctx.filter = stage === 0 ? "blur(1.5px)" : "none";
      ctx.drawImage(
        img,
        sx,
        sy,
        cropW,
        cropH,
        0,
        0,
        CANVAS_SIZE,
        CANVAS_SIZE
      );
      ctx.filter = "none";
      return;
    }

    // visualMode === "silueta"
    if (stage === 0) {
      ctx.imageSmoothingEnabled = true;
      ctx.filter = hasTransparency ? "none" : "blur(3px)";
      drawFitted(
        ctx,
        silhouetteCanvas,
        silhouetteCanvas.width,
        silhouetteCanvas.height,
        CANVAS_SIZE,
        hasTransparency ? 20 : 0
      );
      ctx.filter = "none";
      return;
    }

    if (stage === 1) {
      // Faint darkened mosaic hint
      const grid = hasTransparency ? 15 : 22;
      const tmp = document.createElement("canvas");
      tmp.width = grid;
      tmp.height = grid;
      const tctx = tmp.getContext("2d");
      if (tctx) {
        tctx.drawImage(img, 0, 0, iw, ih, 0, 0, grid, grid);
        ctx.imageSmoothingEnabled = false;
        ctx.filter = hasTransparency
          ? "brightness(0.28) contrast(1.25)"
          : "grayscale(0.85) brightness(0.42) contrast(1.3)";
        drawFitted(
          ctx,
          tmp,
          grid,
          grid,
          CANVAS_SIZE,
          hasTransparency ? 20 : 0
        );
        ctx.filter = "none";
      }
      return;
    }

    // stage === 2: darkened low-res color preview
    const grid = 30;
    const tmp = document.createElement("canvas");
    tmp.width = grid;
    tmp.height = grid;
    const tctx = tmp.getContext("2d");
    if (tctx) {
      tctx.drawImage(img, 0, 0, iw, ih, 0, 0, grid, grid);
      ctx.imageSmoothingEnabled = false;
      ctx.filter = "brightness(0.58) contrast(1.15)";
      drawFitted(
        ctx,
        tmp,
        grid,
        grid,
        CANVAS_SIZE,
        hasTransparency ? 20 : 0
      );
      ctx.filter = "none";
    }
  }, [analyzed, loadKey, loadedKey, stage, visualMode, zoomAnchor]);

  const ModeIcon = MODE_ICONS[visualMode];
  const stageBadge = revealed
    ? "Personaje revelado"
    : `Pista ${stage + 1} de 3`;

  return (
    <div className="relative overflow-hidden rounded-xl border border-zinc-200 bg-[#F8FAFC]">
      {/* Top status bar */}
      <div className="flex items-center justify-between border-b border-zinc-200 bg-white px-3.5 py-2.5">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#09090B]">
          <ModeIcon className="h-3.5 w-3.5 text-[#2563EB]" />
          <span>{MODE_LABELS[visualMode]}</span>
        </div>
        <span
          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
            revealed
              ? "border border-emerald-200 bg-emerald-50 text-emerald-700"
              : "border border-zinc-200 bg-[#F8FAFC] text-[#71717A]"
          }`}
        >
          {stageBadge}
        </span>
      </div>

      {/* Canvas area */}
      <div className="relative mx-auto aspect-square w-full max-w-[380px] p-3">
        <div className="relative h-full w-full overflow-hidden rounded-lg border border-zinc-200 bg-[#F8FAFC]">
          <canvas
            ref={canvasRef}
            width={CANVAS_SIZE}
            height={CANVAS_SIZE}
            aria-label={
              revealed && revealedName ? revealedName : "Personaje oculto"
            }
            className="h-full w-full object-contain"
          />

          {isLoading ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#F8FAFC]">
              <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" />
              <span className="text-xs font-medium text-[#71717A]">
                Preparando imagen…
              </span>
            </div>
          ) : null}

          {hasError ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#F8FAFC] p-5 text-center">
              <AlertTriangle className="h-6 w-6 text-amber-600" />
              <p className="text-xs font-medium text-[#71717A]">
                No se pudo cargar la imagen desde el servidor externo.
              </p>
              <button
                type="button"
                onClick={() => setRetryNonce((n) => n + 1)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#09090B] hover:bg-zinc-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reintentar</span>
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
