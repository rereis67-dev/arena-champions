// Весь звук синтезируется на лету: сталь, удары, гром, толпа, барабаны.
let A = null, out, sfx, mus, crowdG, crowdF, noiseB, tm = 0, step = 0, level = 0;
export const vol = { sfx: .8, music: .5 };
export function start() {
  if (A) { A.resume?.(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; A = new C(); out = A.createDynamicsCompressor(); out.threshold.value = -16; out.connect(A.destination); sfx = A.createGain(); mus = A.createGain(); sfx.connect(out); mus.connect(out);
  noiseB = A.createBuffer(1, A.sampleRate * 2, A.sampleRate); const d = noiseB.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const n = A.createBufferSource(); n.buffer = noiseB; n.loop = true; n.playbackRate.value = .7; crowdF = A.createBiquadFilter(); crowdF.type = 'bandpass'; crowdF.frequency.value = 320; crowdF.Q.value = .9; const f2 = A.createBiquadFilter(); f2.type = 'peaking'; f2.frequency.value = 950; f2.gain.value = 0; crowdG = A.createGain(); crowdG.gain.value = .02; n.connect(crowdF).connect(f2).connect(crowdG).connect(sfx); n.start();
  const l = A.createOscillator(), lg = A.createGain(); l.frequency.value = .23; lg.gain.value = 90; l.connect(lg).connect(crowdF.frequency); l.start(); apply();
}
export function apply() { if (!A) return; sfx.gain.value = vol.sfx; mus.gain.value = vol.music; }
export function crowd(e) { if (A) crowdG.gain.setTargetAtTime(.022 + e * e * .05, A.currentTime, .25); }
const env = (g, t, a, p, d) => { g.gain.setValueAtTime(1e-4, t); g.gain.exponentialRampToValueAtTime(p, t + a); g.gain.exponentialRampToValueAtTime(1e-4, t + a + d); };
function noise(t, type, f, f2, q, a, p, d, bus = sfx) { const s = A.createBufferSource(), b = A.createBiquadFilter(), g = A.createGain(); s.buffer = noiseB; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(Math.max(30, f2), t + a + d); env(g, t, a, p, d); s.connect(b).connect(g).connect(bus); s.start(t, Math.random()); s.stop(t + a + d + .05); }
function tone(t, type, f, f2, p, d, a = .002, bus = sfx) { const o = A.createOscillator(), g = A.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + a + d); env(g, t, a, p, d); o.connect(g).connect(bus); o.start(t); o.stop(t + a + d + .05); }
const clang = (t, k, b = 1) => { const f = (820 + Math.random() * 380) * b; [1, 1.47, 2.09, 2.56, 3.42, 4.18].forEach((m, i) => tone(t, 'sine', f * m, f * m * .995, .10 * k / (1 + i * .5), .5 / (1 + i * .35) + Math.random() * .15)); noise(t, 'highpass', 3500, 5000, .7, .001, .18 * k, .05); };
const last = {};
const HV = new Set(['axe', 'great', 'butcher', 'fists']);
export function play(n, st) {
  if (!A || A.state !== 'running') return; const t = A.currentTime + .005, gap = { step: .12, hit: .04, whoosh: .04 }[n] ?? .05; if (t - (last[n] || 0) < gap) return; last[n] = t; const v = .85 + Math.random() * .3;
  switch (n) {
    case 'whoosh': noise(t, 'bandpass', HV.has(st) ? 260 : 700, HV.has(st) ? 900 : 2200, 1.6, .10, .14 * v, .14); break;
    case 'hit': noise(t, 'lowpass', 1500 * v, 260, .8, .002, .5, .11); tone(t, 'sine', 150 * v, 55, .42, .12); if (Math.random() < .4) clang(t, .28, 1.3); break;
    case 'crit': noise(t, 'lowpass', 2600, 240, .9, .002, .75, .19); tone(t, 'sine', 170, 42, .65, .2); clang(t, .5, 1.1); noise(t + .03, 'bandpass', 1800, 700, 2, .01, .18, .16); break;
    case 'heavy': tone(t, 'sine', 95, 28, .95, .5); noise(t, 'lowpass', 900, 90, .7, .003, .85, .4); noise(t + .08, 'highpass', 2600, 1400, .5, .05, .07, .5); break;
    case 'block': clang(t, 1, .8); tone(t, 'triangle', 210, 120, .3, .10); break; case 'dodge': noise(t, 'bandpass', 900, 300, 1, .05, .09, .13); break;
    case 'ice': noise(t, 'highpass', 5200, 2400, .8, .002, .30, .5); [2093, 2794, 3520, 4186].forEach((f, i) => tone(t + i * .035, 'sine', f * v, f * .98, .07, .7)); tone(t, 'sine', 120, 50, .3, .3); break; case 'ice2': noise(t, 'bandpass', 3800, 1700, 2, .01, .12, .16); tone(t, 'sine', 1900 * v, 1300, .05, .22); break;
    case 'stone': noise(t, 'lowpass', 700, 160, .9, .01, .7, .6); for (let i = 0; i < 6; i++) noise(t + i * .055, 'bandpass', 900 - i * 60, 380, 3, .002, .22, .05); break; case 'dark': tone(t, 'sawtooth', 92 * v, 58, .16, .42, .05); tone(t, 'sine', 185 * v, 92, .14, .35, .04); noise(t, 'bandpass', 500, 1500, 2.5, .12, .10, .22); break;
    case 'chain': for (let i = 0; i < 7; i++) clang(t + i * .035, .16, 1.7 + Math.random() * .5); noise(t, 'bandpass', 700, 1900, 1.4, .05, .2, .2); tone(t + .24, 'sine', 120, 50, .5, .16); break; case 'revive': [73, 110, 147, 220].forEach((f, i) => tone(t + i * .12, 'triangle', f, f * 1.01, .15, 1.5, .3)); noise(t, 'bandpass', 260, 1600, 1.4, 1.1, .20, .5); break;
    case 'storm': for (let i = 0; i < 5; i++) noise(t + i * .16, 'bandpass', 500, 2400, 1.5, .07, .20, .10); break; case 'requiem': tone(t, 'sawtooth', 55, 41, .22, 1.5, .08); [220, 233, 330].forEach(f => tone(t, 'sine', f, f * .5, .08, 1.3, .1)); noise(t, 'lowpass', 1600, 120, .7, .02, .6, 1.1); break;
    case 'shield': tone(t, 'sine', 440, 880, .12, .4, .03); tone(t, 'triangle', 660, 1320, .05, .35, .05); noise(t, 'bandpass', 1800, 3200, 3, .06, .08, .2); break; case 'poison': for (let i = 0; i < 5; i++) tone(t + i * .05, 'sine', 260 + Math.random() * 320, 180, .10, .10, .01); noise(t, 'highpass', 3000, 4600, 1, .05, .12, .4); break;
    case 'zap': noise(t, 'highpass', 2600, 5200, 1, .001, .16, .07); tone(t, 'sawtooth', 900 * v, 140, .06, .09); break;
    case 'bow': noise(t, 'bandpass', 1900, 500, 3, .002, .25, .07); tone(t, 'triangle', 190, 120, .22, .12); break; case 'fire': noise(t, 'lowpass', 500, 1500, .6, .06, .4, .5); noise(t, 'bandpass', 2600, 900, .8, .02, .08, .5); break;
    case 'thunder': noise(t, 'highpass', 1800, 700, .6, .001, .5, .10); noise(t + .02, 'lowpass', 900, 60, .6, .01, .85, 1.0); tone(t, 'sine', 80, 26, .6, .7); break; case 'net': noise(t, 'bandpass', 1200, 420, .9, .05, .16, .25); break; case 'poison': noise(t, 'bandpass', 700, 260, 5, .05, .22, .4); break;
    case 'bite': tone(t, 'sawtooth', 130 * v, 62, .20, .24, .03); noise(t + .12, 'lowpass', 1400, 300, 1, .002, .35, .09); break; case 'step': noise(t, 'lowpass', 700, 240, .6, .008, .07 * v, .08); break;
    case 'horn': for (const [i, f] of [98, 147, 196].entries()) tone(t, 'sawtooth', f * .97, f, .07 / (1 + i * .4), 1.3, .12); break; case 'ult': noise(t, 'bandpass', 220, 1300, 1.2, .3, .24, .2); tone(t, 'sine', 60, 105, .28, .35, .2); break;
    case 'death': tone(t, 'sine', 70, 24, .9, .9); noise(t + 1.15, 'lowpass', 600, 90, .7, .004, .7, .3); break; case 'coin': [2100, 3150, 4300].forEach((f, i) => tone(t + i * .02, 'sine', f * v, f * v, .05, .22)); break;
    case 'buy': noise(t, 'lowpass', 1200, 300, 1, .002, .22, .07); [1700, 2550].forEach((f, i) => tone(t + .03 + i * .03, 'sine', f, f, .045, .22)); break; case 'tap': noise(t, 'bandpass', 1100, 700, 2, .001, .12, .035); break; case 'up': clang(t, .4, .7); tone(t, 'sine', 196, 196, .14, .5); break; case 'roll': for (let i = 0; i < 4; i++) noise(t + i * .045, 'bandpass', 900 + i * 180, 600, 2, .001, .12, .035); break;
    case 'guard': tone(t, 'triangle', 330, 660, .16, .25, .01); clang(t, .35, .7); break; case 'parry': clang(t, 1.3, .6); clang(t + .02, .9, 1.2); tone(t, 'sine', 110, 40, .8, .5); [880, 1320, 1760].forEach((f, i) => tone(t + .04 + i * .05, 'sine', f, f, .09, .9)); break;
    case 'fury': tone(t, 'sawtooth', 70, 130, .24, .45, .06); tone(t, 'sawtooth', 105, 190, .12, .4, .06); noise(t, 'bandpass', 420, 1200, 1.2, .08, .3, .4); break; case 'focus': [262, 392, 523, 784].forEach((f, i) => tone(t + i * .05, 'triangle', f, f, .09, .6, .02)); break;
    case 'gong': [73, 110, 146, 183].forEach((f, i) => tone(t, 'sine', f, f * .99, .24 / (1 + i * .5), 1.9, .01)); noise(t, 'bandpass', 900, 300, .7, .01, .12, .8); break; case 'lux': [1047, 1319, 1568, 2093].forEach((f, i) => tone(t + i * .06, 'sine', f, f, .07, .6)); break; case 'level': for (const [i, f] of [196, 247, 294, 392, 587].entries()) tone(t + i * .09, 'triangle', f, f, .11, .9, .02); break;
    case 'win': for (const [i, f] of [147, 220, 294, 440].entries()) tone(t + i * .10, 'sawtooth', f, f, .05, 1.2, .05); break; case 'lose': for (const [i, f] of [147, 139, 98].entries()) tone(t + i * .22, 'sawtooth', f, f * .98, .05, 1.0, .08); break;
  }
}
// Барабаны: редкий пульс в подготовке, плотный ритм в бою
export function music(l) { level = l; }
export function tick() {
  if (!A || A.state !== 'running') return; const bpm = level > 2 ? 132 : level > 1 ? 104 : 66, s = 60 / bpm / 2; if (tm < A.currentTime) tm = A.currentTime + .05;
  while (tm < A.currentTime + .25) { const i = step % 16, d = (f, p, l) => { tone(tm, 'sine', f, f * .42, p, l, .002, mus); noise(tm, 'lowpass', 420, 90, .7, .002, p * .35, l * .5, mus); }; if (level > 1) { if ([0, 3, 6, 10, 12].includes(i)) d(i === 0 ? 74 : 92, i === 0 ? .8 : .5, .34); if ([4, 7, 13, 14, 15].includes(i)) d(168, .16, .12); } else if (level) { if (i === 0) d(66, .5, .7); if (i === 11) d(88, .22, .4); } if (level && step % 32 === 0) for (const f of [55, 82.4, 110.3]) tone(tm, 'triangle', f, f * (level > 1 ? 1.0 : .995), .075, s * 28, s * 8, mus); tm += s; step++; }
}
