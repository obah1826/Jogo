"use client";

import { useRef } from "react";

interface ExtraNeedle {
  id: string;
  name: string;
  position: number;
  color?: string;
}

interface WavelengthDialProps {
  leftLabel: string;
  rightLabel: string;
  guessPosition: number;
  targetPosition: number | null;
  showTarget: boolean;
  showNeedle?: boolean;
  interactive?: boolean;
  extraNeedles?: ExtraNeedle[];
  onChangePosition?: (pos: number) => void;
  onCommitPosition?: (pos: number) => void;
}

const CX = 180;
const CY = 186;
const OUTER_R = 148;
const INNER_R = 54;

function posToPoint(pos: number, radius: number): { x: number; y: number } {
  const clamped = Math.max(0, Math.min(100, pos));
  const rad = ((100 - clamped) / 100) * Math.PI;
  return {
    x: CX + radius * Math.cos(rad),
    y: CY - radius * Math.sin(rad),
  };
}

function buildRingSlicePath(
  startPos: number,
  endPos: number,
  innerR: number,
  outerR: number
): string {
  const s = Math.max(0, Math.min(100, startPos));
  const e = Math.max(0, Math.min(100, endPos));
  if (e <= s) return "";

  const p1 = posToPoint(s, outerR);
  const p2 = posToPoint(e, outerR);
  const p3 = posToPoint(e, innerR);
  const p4 = posToPoint(s, innerR);

  // Span is <= 180 deg, so large-arc-flag is 0
  return [
    `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `A ${outerR} ${outerR} 0 0 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    `A ${innerR} ${innerR} 0 0 0 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
    "Z",
  ].join(" ");
}

export function WavelengthDial({
  leftLabel,
  rightLabel,
  guessPosition,
  targetPosition,
  showTarget,
  showNeedle = true,
  interactive = false,
  extraNeedles,
  onChangePosition,
  onCommitPosition,
}: WavelengthDialProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const isDraggingRef = useRef(false);

  const computePosFromPointer = (clientX: number, clientY: number): number => {
    const svg = svgRef.current;
    if (!svg) return guessPosition;
    const rect = svg.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return guessPosition;

    const svgX = ((clientX - rect.left) / rect.width) * 360;
    const svgY = ((clientY - rect.top) / rect.height) * 210;

    const dx = svgX - CX;
    const dy = Math.max(0, CY - svgY);
    const rad = Math.atan2(dy, dx); // 0 on right, PI on left
    const pos = 100 - (rad / Math.PI) * 100;
    return Math.max(0, Math.min(100, Math.round(pos)));
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!interactive) return;
    isDraggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    const next = computePosFromPointer(e.clientX, e.clientY);
    onChangePosition?.(next);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!interactive || !isDraggingRef.current) return;
    const next = computePosFromPointer(e.clientX, e.clientY);
    onChangePosition?.(next);
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!interactive || !isDraggingRef.current) return;
    isDraggingRef.current = false;
    const next = computePosFromPointer(e.clientX, e.clientY);
    onChangePosition?.(next);
    onCommitPosition?.(next);
  };

  const needleTip = posToPoint(guessPosition, OUTER_R + 6);
  const ticks = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100];

  const outerSlice =
    showTarget && targetPosition !== null
      ? buildRingSlicePath(
          targetPosition - 16.5,
          targetPosition + 16.5,
          INNER_R,
          OUTER_R
        )
      : "";
  const midSlice =
    showTarget && targetPosition !== null
      ? buildRingSlicePath(
          targetPosition - 9.5,
          targetPosition + 9.5,
          INNER_R,
          OUTER_R
        )
      : "";
  const bullseyeSlice =
    showTarget && targetPosition !== null
      ? buildRingSlicePath(
          targetPosition - 3.5,
          targetPosition + 3.5,
          INNER_R,
          OUTER_R
        )
      : "";

  const centerBadgePoint =
    showTarget && targetPosition !== null
      ? posToPoint(targetPosition, (INNER_R + OUTER_R) / 2)
      : null;

  return (
    <div className="w-full select-none">
      <svg
        ref={svgRef}
        viewBox="0 0 360 210"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className={`mx-auto w-full max-w-[380px] touch-none ${
          interactive ? "cursor-pointer" : ""
        }`}
      >
        {/* Base semicircle */}
        <path
          d={buildRingSlicePath(0, 100, INNER_R, OUTER_R)}
          fill="#F4F4F5"
          stroke="#E4E4E7"
          strokeWidth="1.5"
        />

        {/* Target scoring bands when visible */}
        {showTarget && targetPosition !== null ? (
          <>
            {outerSlice ? <path d={outerSlice} fill="#DBEAFE" /> : null}
            {midSlice ? <path d={midSlice} fill="#93C5FD" /> : null}
            {bullseyeSlice ? <path d={bullseyeSlice} fill="#2563EB" /> : null}

            {/* Outer ring border over colored bands */}
            <path
              d={buildRingSlicePath(0, 100, INNER_R, OUTER_R)}
              fill="none"
              stroke="#E4E4E7"
              strokeWidth="1.5"
            />

            {centerBadgePoint ? (
              <text
                x={centerBadgePoint.x}
                y={centerBadgePoint.y + 4}
                textAnchor="middle"
                fontSize="12"
                fontWeight="700"
                fill="#FFFFFF"
              >
                4
              </text>
            ) : null}

            {/* Side labels 2 and 3 if within bounds */}
            {targetPosition - 13 >= 3 ? (
              <text
                x={posToPoint(targetPosition - 13, (INNER_R + OUTER_R) / 2).x}
                y={
                  posToPoint(targetPosition - 13, (INNER_R + OUTER_R) / 2).y + 4
                }
                textAnchor="middle"
                fontSize="10"
                fontWeight="700"
                fill="#1E3A8A"
              >
                2
              </text>
            ) : null}
            {targetPosition + 13 <= 97 ? (
              <text
                x={posToPoint(targetPosition + 13, (INNER_R + OUTER_R) / 2).x}
                y={
                  posToPoint(targetPosition + 13, (INNER_R + OUTER_R) / 2).y + 4
                }
                textAnchor="middle"
                fontSize="10"
                fontWeight="700"
                fill="#1E3A8A"
              >
                2
              </text>
            ) : null}
          </>
        ) : (
          <text
            x={CX}
            y={CY - 82}
            textAnchor="middle"
            fontSize="11"
            fontWeight="600"
            fill="#71717A"
          >
            ZONA SECRETA OCULTA
          </text>
        )}

        {/* Degree / percentage tick marks */}
        {ticks.map((t) => {
          const pIn = posToPoint(t, OUTER_R - 7);
          const pOut = posToPoint(t, OUTER_R);
          return (
            <line
              key={t}
              x1={pIn.x}
              y1={pIn.y}
              x2={pOut.x}
              y2={pOut.y}
              stroke="#A1A1AA"
              strokeWidth={t === 50 ? "1.8" : "1"}
            />
          );
        })}

        {/* Inner cutout */}
        <path
          d={`M ${CX - INNER_R} ${CY} A ${INNER_R} ${INNER_R} 0 0 1 ${
            CX + INNER_R
          } ${CY} Z`}
          fill="#FFFFFF"
          stroke="#E4E4E7"
          strokeWidth="1.5"
        />

        {/* Extra player needles (multiplayer reveal) */}
        {extraNeedles && extraNeedles.length > 0
          ? extraNeedles.map((needle, idx) => {
              const tip = posToPoint(needle.position, OUTER_R - 2);
              const badge = posToPoint(
                needle.position,
                OUTER_R + 10 - (idx % 2) * 8
              );
              const stroke = needle.color ?? "#52525B";
              return (
                <g key={needle.id}>
                  <line
                    x1={CX}
                    y1={CY}
                    x2={tip.x}
                    y2={tip.y}
                    stroke="#FFFFFF"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />
                  <line
                    x1={CX}
                    y1={CY}
                    x2={tip.x}
                    y2={tip.y}
                    stroke={stroke}
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />
                  <circle
                    cx={badge.x}
                    cy={badge.y}
                    r="8"
                    fill={stroke}
                    stroke="#FFFFFF"
                    strokeWidth="1.5"
                  />
                  <text
                    x={badge.x}
                    y={badge.y + 3}
                    textAnchor="middle"
                    fontSize="8"
                    fontWeight="700"
                    fill="#FFFFFF"
                  >
                    {needle.name.slice(0, 2).toUpperCase()}
                  </text>
                </g>
              );
            })
          : null}

        {/* Needle */}
        {showNeedle ? (
          <>
            <line
              x1={CX}
              y1={CY}
              x2={needleTip.x}
              y2={needleTip.y}
              stroke="#FFFFFF"
              strokeWidth="5"
              strokeLinecap="round"
            />
            <line
              x1={CX}
              y1={CY}
              x2={needleTip.x}
              y2={needleTip.y}
              stroke="#18181B"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <circle
              cx={CX}
              cy={CY}
              r="9"
              fill="#18181B"
              stroke="#FFFFFF"
              strokeWidth="2.5"
            />
          </>
        ) : (
          <circle
            cx={CX}
            cy={CY}
            r="7"
            fill="#E4E4E7"
            stroke="#FFFFFF"
            strokeWidth="2"
          />
        )}
      </svg>

      {/* Fine slider when interactive */}
      {interactive ? (
        <div className="mx-auto mt-2 max-w-[360px] px-2">
          <input
            type="range"
            min={0}
            max={100}
            value={guessPosition}
            onChange={(e) => onChangePosition?.(Number(e.target.value))}
            onMouseUp={(e) =>
              onCommitPosition?.(Number((e.target as HTMLInputElement).value))
            }
            onTouchEnd={(e) =>
              onCommitPosition?.(Number((e.target as HTMLInputElement).value))
            }
            className="w-full accent-[#2563EB]"
          />
        </div>
      ) : null}

      {/* Opposing spectrum cards */}
      <div className="mt-3 grid grid-cols-2 gap-3">
        <div className="rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-2.5 text-left">
          <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
            Extremo Izquierdo (0)
          </span>
          <span className="mt-0.5 block text-sm font-bold text-[#09090B]">
            {leftLabel}
          </span>
        </div>

        <div className="rounded-lg border border-zinc-200 bg-[#F8FAFC] px-3 py-2.5 text-right">
          <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
            Extremo Derecho (100)
          </span>
          <span className="mt-0.5 block text-sm font-bold text-[#09090B]">
            {rightLabel}
          </span>
        </div>
      </div>
    </div>
  );
}
