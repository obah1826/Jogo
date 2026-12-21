"use client";

import { useMemo } from "react";
import { RotateCw } from "lucide-react";
import {
  DrinkingCategory,
  DrinkingCategoryMeta,
  getDrinkingCategoryMeta,
} from "@/data/drinking/prompts";

interface DrinkingWheelProps {
  activeCategories: DrinkingCategory[];
  rotationDeg: number;
  isSpinning: boolean;
  onSpin: () => void;
  disabled?: boolean;
}

export interface WheelSlice {
  index: number;
  meta: DrinkingCategoryMeta;
  startAngle: number;
  endAngle: number;
  midAngle: number;
}

export function buildWheelSlices(
  activeCategories: DrinkingCategory[]
): WheelSlice[] {
  const safeCats: DrinkingCategory[] =
    activeCategories.length > 0 ? activeCategories : ["verdad"];

  // Repeat slices when fewer than 4 categories so the wheel always feels balanced
  let repeated: DrinkingCategory[] = [...safeCats];
  if (safeCats.length === 1) {
    repeated = [safeCats[0], safeCats[0], safeCats[0], safeCats[0]];
  } else if (safeCats.length === 2) {
    repeated = [
      safeCats[0],
      safeCats[1],
      safeCats[0],
      safeCats[1],
      safeCats[0],
      safeCats[1],
    ];
  } else if (safeCats.length === 3) {
    repeated = [...safeCats, ...safeCats];
  }

  const sliceAngle = 360 / repeated.length;
  return repeated.map((catId, idx) => {
    const startAngle = idx * sliceAngle;
    const endAngle = (idx + 1) * sliceAngle;
    return {
      index: idx,
      meta: getDrinkingCategoryMeta(catId),
      startAngle,
      endAngle,
      midAngle: startAngle + sliceAngle / 2,
    };
  });
}

function polarToCartesian(
  cx: number,
  cy: number,
  r: number,
  angleDeg: number
) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function slicePath(
  cx: number,
  cy: number,
  r: number,
  startAngle: number,
  endAngle: number
): string {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? "0" : "1";
  return [
    `M ${cx} ${cy}`,
    `L ${start.x.toFixed(2)} ${start.y.toFixed(2)}`,
    `A ${r} ${r} 0 ${largeArc} 0 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`,
    "Z",
  ].join(" ");
}

export function DrinkingWheel({
  activeCategories,
  rotationDeg,
  isSpinning,
  onSpin,
  disabled = false,
}: DrinkingWheelProps) {
  const slices = useMemo(
    () => buildWheelSlices(activeCategories),
    [activeCategories]
  );

  const cx = 160;
  const cy = 160;
  const radius = 148;

  return (
    <div className="relative mx-auto flex w-full max-w-[320px] flex-col items-center select-none">
      {/* Top Pointer */}
      <div
        aria-hidden="true"
        className="z-20 -mb-2.5 flex flex-col items-center"
      >
        <div className="h-0 w-0 border-x-[10px] border-t-[16px] border-x-transparent border-t-[#18181B]" />
      </div>

      {/* Wheel Container */}
      <div className="relative aspect-square w-full rounded-full border border-zinc-200 bg-white p-2 shadow-sm">
        <div
          className="h-full w-full"
          style={{
            transform: `rotate(${rotationDeg}deg)`,
            transition: isSpinning
              ? "transform 3.1s cubic-bezier(0.14, 0.88, 0.22, 1)"
              : "none",
          }}
        >
          <svg
            viewBox="0 0 320 320"
            className="h-full w-full"
            aria-label="Ruleta de categorías"
          >
            {slices.map((slice) => {
              const labelPos = polarToCartesian(
                cx,
                cy,
                radius * 0.63,
                slice.midAngle
              );
              return (
                <g key={slice.index}>
                  <path
                    d={slicePath(
                      cx,
                      cy,
                      radius,
                      slice.startAngle,
                      slice.endAngle
                    )}
                    fill={slice.meta.wheelBg}
                    stroke="#E4E4E7"
                    strokeWidth="1.5"
                  />
                  <text
                    x={labelPos.x}
                    y={labelPos.y}
                    fill={slice.meta.wheelText}
                    fontSize="12"
                    fontWeight="700"
                    textAnchor="middle"
                    dominantBaseline="middle"
                    transform={`rotate(${slice.midAngle}, ${labelPos.x}, ${labelPos.y})`}
                  >
                    {slice.meta.shortLabel}
                  </text>
                </g>
              );
            })}

            {/* Subtle inner divider ring */}
            <circle
              cx={cx}
              cy={cy}
              r={radius}
              fill="none"
              stroke="#E4E4E7"
              strokeWidth="2"
            />
          </svg>
        </div>

        {/* Center Spin Hub */}
        <button
          type="button"
          onClick={onSpin}
          disabled={isSpinning || disabled}
          aria-label="Girar ruleta"
          className="absolute top-1/2 left-1/2 z-10 flex h-20 w-20 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full border-4 border-white bg-[#18181B] text-white shadow-sm transition-transform hover:bg-zinc-800 active:scale-95 disabled:cursor-not-allowed disabled:opacity-75"
        >
          <RotateCw
            className={`h-5 w-5 ${isSpinning ? "animate-spin" : ""}`}
          />
          <span className="mt-0.5 text-[10px] font-bold uppercase tracking-wider">
            {isSpinning ? "Girando" : "Girar"}
          </span>
        </button>
      </div>
    </div>
  );
}
