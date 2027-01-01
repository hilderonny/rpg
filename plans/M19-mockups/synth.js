// 8-bit sound from simple waves (Web Audio). No samples.
let ctx, out, noise; const pulses = {};
export function audio() {
  if (!ctx) {
    ctx = new AudioContext(); out = ctx.createGain(); out.gain.value = 0.7;
    const limit = ctx.createDynamicsCompressor(); out.connect(limit).connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0);
    for (let i = 0, v = 0; i < d.length; i++) { if (i % 4 === 0) v = Math.random() * 2 - 1; d[i] = v; }
  }
  ctx.resume(); return { ctx, out };
}
function pulse(duty) {
  if (!pulses[duty]) { const n = 32, re = new Float32Array(n), im = new Float32Array(n); for (let k = 1; k < n; k++) re[k] = (2 / (k * Math.PI)) * Math.sin(Math.PI * k * duty); pulses[duty] = ctx.createPeriodicWave(re, im); }
  return pulses[duty];
}
function envelope(at, length, level, target, fade = 0.04) {
  const g = ctx.createGain(); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(level, at + 0.004);
  g.gain.linearRampToValueAtTime(level * 0.6, at + length); g.gain.linearRampToValueAtTime(0, at + length + fade); g.connect(target); return g;
}
function hiss(at, length, level, rate, target) {
  const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true; s.playbackRate.value = rate;
  const g = ctx.createGain(); g.gain.setValueAtTime(level, at); g.gain.exponentialRampToValueAtTime(0.001, at + length); s.connect(g).connect(target); s.start(at); s.stop(at + length);
}
const hz = (pitch) => 440 * 2 ** ((pitch - 69) / 12);
/** Plays one MIDI note. Channel 10 is drums, basses are triangles, the rest are pulses. */
export function playNote(n, at, target) {
  if (n.channel === 9) {
    if (n.pitch === 35 || n.pitch === 36) { const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(160, at); o.frequency.exponentialRampToValueAtTime(40, at + 0.12); o.connect(envelope(at, 0.1, n.volume * 0.4, target)); o.start(at); o.stop(at + 0.16); return; }
    const high = n.pitch === 42 || n.pitch === 44 || n.pitch >= 46; hiss(at, high ? 0.05 : 0.14, n.volume * (high ? 0.1 : 0.2), high ? 1.6 : 0.7, target); return;
  }
  const bass = n.program >= 32 && n.program < 40, o = ctx.createOscillator();
  if (bass) o.type = 'triangle'; else o.setPeriodicWave(pulse(n.program % 2 ? 0.25 : 0.5));
  o.frequency.value = hz(n.pitch); o.connect(envelope(at, n.length, n.volume * (bass ? 0.3 : 0.13), target)); o.start(at); o.stop(at + n.length + 0.05);
}
/** Loops a song until stop() is called. Notes are scheduled shortly ahead of time. */
export function playSong(song) {
  const { ctx, out } = audio(), bus = ctx.createGain(); bus.connect(out);
  const start = ctx.currentTime + 0.08, notes = [...song.notes].sort((a, b) => a.at - b.at); let i = 0, round = 0;
  const tick = () => { for (;;) { const at = start + round * song.length + notes[i].at; if (at > ctx.currentTime + 0.3) break; if (at > ctx.currentTime - 0.05) playNote(notes[i], Math.max(at, ctx.currentTime), bus); if (++i === notes.length) { i = 0; round++; } } };
  const timer = setInterval(tick, 60); tick();
  return { position: () => Math.max(0, ctx.currentTime - start) % song.length, stop() { clearInterval(timer); bus.gain.setTargetAtTime(0, ctx.currentTime, 0.02); setTimeout(() => bus.disconnect(), 600); } };
}
/** @param {{pitch:number,length:number,slide:number,noise:number,steps?:number[],wave?:number}} r slide in semitones, noise 0..1, steps = semitones played one after another */
export function playSound(r) {
  const { ctx, out } = audio(), at = ctx.currentTime + 0.01, steps = r.steps || [0], part = r.length / steps.length;
  if (r.noise < 1) { const o = ctx.createOscillator(); o.setPeriodicWave(pulse(r.wave || 0.5)); steps.forEach((s, i) => { const f = hz(r.pitch + s); o.frequency.setValueAtTime(f, at + i * part); if (r.slide) o.frequency.exponentialRampToValueAtTime(f * 2 ** (r.slide / 12), at + (i + 1) * part - 0.001); }); o.connect(envelope(at, r.length, 0.3 * (1 - r.noise), out)); o.start(at); o.stop(at + r.length + 0.05); }
  if (r.noise > 0) hiss(at, r.length, 0.45 * r.noise, hz(r.pitch) / 440, out);
}
