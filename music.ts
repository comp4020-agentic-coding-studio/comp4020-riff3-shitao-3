// Background music for the studio: a small generative pentatonic drone
// built from the Web Audio API rather than a licensed recording, so there's
// no asset to source or attribute — it just plays live in the browser. The
// "now playing" popup mirrors that honestly (it names itself as generative,
// not as a real track) instead of pretending to be a shipped song file.
// AudioContext doesn't exist in jsdom, so it's constructed lazily on the
// toggle's click handler (a real user gesture) rather than at module load —
// the spec suite imports this module without ever clicking the button.

const toggle = document.querySelector<HTMLButtonElement>(
  '[data-testid="music-toggle"]',
);
const player = document.querySelector<HTMLElement>(
  '[data-testid="music-player"]',
);
const icon = toggle?.querySelector<HTMLElement>(".music-icon") ?? null;

// A minor pentatonic across two octaves, in the register a guqin sits in.
const SCALE = [220.0, 246.94, 293.66, 329.63, 392.0, 440.0, 493.88, 587.33];

let audioCtx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let playing = false;
let schedulerId: number | null = null;

function ensureAudioGraph(): AudioContext | null {
  if (audioCtx) return audioCtx;
  const AudioCtxCtor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtxCtor) return null;
  audioCtx = new AudioCtxCtor();
  masterGain = audioCtx.createGain();
  masterGain.gain.value = 0;
  const filter = audioCtx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 2200;
  masterGain.connect(filter);
  filter.connect(audioCtx.destination);
  return audioCtx;
}

function pluck(freq: number, when: number, duration: number): void {
  if (!audioCtx || !masterGain) return;
  const osc = audioCtx.createOscillator();
  osc.type = "sine";
  osc.frequency.value = freq;
  const gain = audioCtx.createGain();
  gain.gain.setValueAtTime(0, when);
  gain.gain.linearRampToValueAtTime(0.5, when + 0.03);
  gain.gain.exponentialRampToValueAtTime(0.001, when + duration);
  osc.connect(gain);
  gain.connect(masterGain);
  osc.start(when);
  osc.stop(when + duration + 0.05);
}

function scheduleNote(): void {
  if (!audioCtx || !playing) return;
  const freq = SCALE[Math.floor(Math.random() * SCALE.length)]!;
  const duration = 1.6 + Math.random() * 1.2;
  pluck(freq, audioCtx.currentTime + 0.05, duration);
  const nextDelay = 900 + Math.random() * 900;
  schedulerId = window.setTimeout(scheduleNote, nextDelay);
}

function start(): void {
  const ctx = ensureAudioGraph();
  if (!ctx || !masterGain) return;
  if (ctx.state === "suspended") void ctx.resume();
  playing = true;
  masterGain.gain.cancelScheduledValues(ctx.currentTime);
  masterGain.gain.linearRampToValueAtTime(0.22, ctx.currentTime + 0.8);
  scheduleNote();
}

function stop(): void {
  playing = false;
  if (schedulerId !== null) {
    window.clearTimeout(schedulerId);
    schedulerId = null;
  }
  if (audioCtx && masterGain) {
    masterGain.gain.cancelScheduledValues(audioCtx.currentTime);
    masterGain.gain.linearRampToValueAtTime(0, audioCtx.currentTime + 0.5);
  }
}

if (toggle && player) {
  toggle.addEventListener("click", () => {
    const next = toggle.getAttribute("aria-pressed") !== "true";
    toggle.setAttribute("aria-pressed", String(next));
    toggle.setAttribute(
      "aria-label",
      next ? "Pause background music" : "Play background music",
    );
    if (icon) icon.textContent = next ? "⏸" : "♪";
    player.hidden = !next;
    if (next) start();
    else stop();
  });
}
