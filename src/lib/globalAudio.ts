"use client";

import { useSyncExternalStore } from "react";

let soundEnabled = true;
const listeners = new Set<() => void>();
let sharedAudioCtx: AudioContext | null = null;

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

function getSnapshot(): boolean {
  return soundEnabled;
}

function getServerSnapshot(): boolean {
  return true;
}

export function isGlobalSoundEnabled(): boolean {
  return soundEnabled;
}

export function setGlobalSoundEnabled(enabled: boolean) {
  soundEnabled = enabled;
  for (const cb of listeners) cb();
}

export function toggleGlobalSound(): boolean {
  setGlobalSoundEnabled(!soundEnabled);
  return soundEnabled;
}

export function useGlobalSound(): {
  enabled: boolean;
  toggle: () => void;
} {
  const enabled = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot
  );
  return { enabled, toggle: toggleGlobalSound };
}

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined" || !soundEnabled) return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
  }
  if (sharedAudioCtx.state === "suspended") {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

export function triggerHaptic(durationMs: number | number[] = 20) {
  if (!soundEnabled || typeof navigator === "undefined") return;
  try {
    if (typeof navigator.vibrate === "function") {
      navigator.vibrate(durationMs);
    }
  } catch {
    // Ignore unsupported vibration
  }
}

export type GlobalSoundCue =
  | "tap"
  | "tick"
  | "urgent_tick"
  | "success"
  | "error"
  | "boom"
  | "win";

export function playGlobalSound(cue: GlobalSoundCue) {
  if (!soundEnabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;

    const tone = (
      freq: number,
      duration: number,
      startOffset = 0,
      type: OscillatorType = "sine",
      gainVal = 0.08
    ) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(gainVal, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.02);
    };

    switch (cue) {
      case "tap":
        tone(520, 0.045, 0, "sine", 0.04);
        break;
      case "tick":
        tone(680, 0.05, 0, "triangle", 0.06);
        break;
      case "urgent_tick":
        tone(960, 0.065, 0, "triangle", 0.1);
        triggerHaptic(18);
        break;
      case "success":
        tone(587.33, 0.1, 0, "sine", 0.08);
        tone(880, 0.16, 0.08, "sine", 0.09);
        triggerHaptic(22);
        break;
      case "error":
        tone(220, 0.18, 0, "sawtooth", 0.07);
        triggerHaptic(35);
        break;
      case "boom":
        tone(140, 0.45, 0, "sawtooth", 0.16);
        tone(90, 0.55, 0.05, "square", 0.12);
        triggerHaptic(120);
        break;
      case "win":
        tone(523.25, 0.1, 0, "sine", 0.08);
        tone(659.25, 0.1, 0.09, "sine", 0.08);
        tone(783.99, 0.22, 0.18, "sine", 0.1);
        triggerHaptic(40);
        break;
    }
  } catch {
    // Ignore audio context errors
  }
}
