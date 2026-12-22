// A short coin chime and a buzz for the moment the envelope opens. The sound is
// synthesized, so there is no audio file to load. Browsers only allow audio after
// a tap, so `prime()` runs in the tap handler and `celebrate()` runs later.

let ctx: AudioContext | null = null;

export function prime() {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
  } catch {
    ctx = null;
  }
}

function bell(at: number, freq: number, gain: number) {
  if (!ctx) return;
  // A bell is a fundamental plus a few inharmonic partials that die away quickly.
  for (const [mult, g] of [
    [1, 1],
    [2.76, 0.35],
    [5.4, 0.15],
  ] as const) {
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq * mult;
    amp.gain.setValueAtTime(0, at);
    amp.gain.linearRampToValueAtTime(gain * g, at + 0.005);
    amp.gain.exponentialRampToValueAtTime(0.0001, at + 0.9 / mult);
    osc.connect(amp).connect(ctx.destination);
    osc.start(at);
    osc.stop(at + 1);
  }
}

export function celebrate() {
  navigator.vibrate?.([30, 50, 30, 50, 80]);
  if (!ctx || ctx.state !== "running") return;
  const t = ctx.currentTime + 0.02;
  [1318.5, 1568, 2093, 2637].forEach((f, i) => bell(t + i * 0.09, f, 0.16));
  bell(t + 0.45, 3136, 0.12);
}
