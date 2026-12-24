// Short sounds made in the browser, so there are no audio files to load.
let ctx, on = true;
export const setSound = v => { on = v; };
function note(freq, start, length, type = 'triangle', volume = 0.12) {
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + start;
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(volume, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  o.connect(g).connect(ctx.destination);
  o.start(t); o.stop(t + length);
}
const SOUNDS = {
  join: () => { note(440, 0, .12); note(660, .08, .15); },
  leave: () => { note(440, 0, .12); note(294, .08, .18); },
  correct: () => { note(659, 0, .12); note(880, .09, .22); },
  you: () => [523, 659, 784, 1047].forEach((f, i) => note(f, i * .07, .25)),
  tick: () => note(1200, 0, .05, 'square', .04),
  turn: () => { note(392, 0, .15); note(523, .12, .2); },
  timeUp: () => { note(330, 0, .2); note(247, .16, .35); },
  win: () => [523, 523, 659, 784, 659, 784, 1047].forEach((f, i) => note(f, i * .12, .3))
};
export function play(name) {
  if (!on || !navigator.userActivation?.hasBeenActive) return;
  try { ctx ??= new AudioContext(); ctx.resume(); SOUNDS[name](); } catch { /* sound is optional */ }
}
