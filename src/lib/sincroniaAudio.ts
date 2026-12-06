"use client";

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  freq: number,
  durationSec: number,
  type: OscillatorType = "sine",
  gainValue = 0.08,
  delaySec = 0
) {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime + delaySec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainValue, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

export function playCountdownTone(isGo: boolean) {
  if (isGo) {
    playTone(880, 0.24, "triangle", 0.12);
  } else {
    playTone(440, 0.11, "sine", 0.08);
  }
}

export function playTickTone(urgency: "calm" | "medium" | "critical") {
  if (urgency === "calm") {
    playTone(620, 0.045, "sine", 0.035);
  } else if (urgency === "medium") {
    playTone(740, 0.055, "triangle", 0.06);
  } else {
    playTone(960, 0.065, "square", 0.065);
  }
}

export function playMissPenaltyTone() {
  playTone(220, 0.12, "sawtooth", 0.07, 0);
  playTone(175, 0.18, "sawtooth", 0.07, 0.09);
}

export function playSyncSuccessTone() {
  playTone(523.25, 0.14, "triangle", 0.09, 0);
  playTone(659.25, 0.14, "triangle", 0.09, 0.09);
  playTone(783.99, 0.28, "triangle", 0.1, 0.18);
}

export function playZeroCreditsTone() {
  playTone(300, 0.2, "sawtooth", 0.08, 0);
  playTone(240, 0.2, "sawtooth", 0.08, 0.18);
  playTone(180, 0.38, "sawtooth", 0.09, 0.36);
}
