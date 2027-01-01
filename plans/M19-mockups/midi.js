// Reads a standard MIDI file. Pure: bytes in, notes in seconds out.
/** @param {Uint8Array} b @returns {{notes:{at:number,length:number,pitch:number,volume:number,channel:number,program:number}[],length:number}} */
export function readMidi(b) {
  let p = 0;
  const text = (n) => String.fromCharCode(...b.subarray(p, (p += n)));
  const num = (n) => { let v = 0; while (n--) v = v * 256 + b[p++]; return v; };
  const varNum = () => { let v = 0, c; do { c = b[p++]; v = v * 128 + (c & 127); } while (c & 128); return v; };
  if (text(4) !== 'MThd') throw new Error('Das ist keine MIDI-Datei.');
  const headEnd = num(4) + p; num(2); const tracks = num(2), division = num(2); p = headEnd;
  if (division & 0x8000) throw new Error('Diese Art von MIDI-Datei wird noch nicht unterstützt.');
  const tempos = [], raw = [];
  let lastTick = 0;
  for (let t = 0; t < tracks && p < b.length; t++) {
    const id = text(4), end = num(4) + p;
    if (id !== 'MTrk') { p = end; t--; continue; }
    let tick = 0, status = 0;
    while (p < end) {
      tick += varNum();
      if (b[p] & 128) status = b[p++];
      if (status === 255) { const type = b[p++], n = varNum(), next = p + n; if (type === 81) tempos.push({ tick, us: num(3) }); p = next; continue; }
      if (status === 240 || status === 247) { const n = varNum(); p += n; continue; }
      const kind = status >> 4, channel = status & 15, x = b[p++], y = kind === 12 || kind === 13 ? 0 : b[p++];
      if (kind === 8 || kind === 9 || kind === 12) raw.push({ tick, kind: kind === 9 && !y ? 8 : kind, channel, x, y });
    }
    lastTick = Math.max(lastTick, tick); p = end;
  }
  tempos.sort((a, c) => a.tick - c.tick);
  const seconds = (tick) => { let s = 0, from = 0, us = 500000; for (const c of tempos) { if (c.tick >= tick) break; s += (c.tick - from) * us; from = c.tick; us = c.us; } return (s + (tick - from) * us) / division / 1e6; };
  // Same tick: program change, note off, note on
  const order = { 12: 0, 8: 1, 9: 2 };
  raw.sort((a, c) => a.tick - c.tick || order[a.kind] - order[c.kind]);
  const open = new Map(), program = Array(16).fill(0), notes = [];
  const close = (key, at) => { const n = open.get(key)?.shift(); if (n) n.length = Math.max(0.03, at - n.at); };
  for (const e of raw) {
    const key = e.channel * 128 + e.x, at = seconds(e.tick);
    if (e.kind === 12) program[e.channel] = e.x;
    else if (e.kind === 8) close(key, at);
    else { const n = { at, length: 0.2, pitch: e.x, volume: e.y / 127, channel: e.channel, program: program[e.channel] }; notes.push(n); if (!open.has(key)) open.set(key, []); open.get(key).push(n); }
  }
  if (!notes.length) throw new Error('In dieser Datei sind keine Noten.');
  return { notes, length: Math.max(seconds(lastTick), ...[notes[notes.length - 1]].map((n) => n.at + n.length)) };
}
