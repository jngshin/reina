// Opens a file packed with `xz --format=lzma`: about a sixth smaller than what a web server's own packing gives.
export function unpack(d) {
  let p = d[0], range = -1 >>> 0, code = 0, at = 13; const lc = p % 9, lp = (p = p / 9 | 0) % 5, pb = p / 5 | 0, many = (n) => new Uint16Array(n).fill(1024);
  let out = new Uint8Array(d.length * 5), n = 0, state = 0, r0 = 0, r1 = 0, r2 = 0, r3 = 0, i, len;
  for (i = 0; i < 5; i++) code = (code << 8 | d[at++]) >>> 0;
  const bit = (t, k) => { const m = (range >>> 11) * t[k]; let b; if (code < m) { range = m; t[k] += 2048 - t[k] >> 5; b = 0; } else { range -= m; code -= m; t[k] -= t[k] >> 5; b = 1; } if (range < 16777216) { range = range * 256 >>> 0; code = (code << 8 | d[at++]) >>> 0; } return b; };
  const flat = (k) => { let x = 0; while (k--) { range >>>= 1; const b = code >= range ? 1 : 0; if (b) code -= range; x = x * 2 + b; if (range < 16777216) { range = range * 256 >>> 0; code = (code << 8 | d[at++]) >>> 0; } } return x; };
  const tree = (t, o, k) => { let m = 1; for (let j = 0; j < k; j++) m = m * 2 + bit(t, o + m); return m - (1 << k); };
  const back = (t, o, k) => { let m = 1, x = 0; for (let j = 0; j < k; j++) { const b = bit(t, o + m); m = m * 2 + b; x |= b << j; } return x; };
  const lit = many(768 << lc + lp), match = many(192), rep = many(12), rep0 = many(12), rep1 = many(12), rep2 = many(12), long0 = many(192), slots = many(256), dist = many(128), align = many(16);
  const sizes = () => { const c = many(2), low = many(128), mid = many(128), high = many(256); return (s) => (bit(c, 0) ? bit(c, 1) ? 16 + tree(high, 0, 8) : 8 + tree(mid, s * 8, 3) : tree(low, s * 8, 3)); }, sizeA = sizes(), sizeB = sizes();
  for (;;) {
    if (n + 300 > out.length) { const o = new Uint8Array(out.length * 2); o.set(out); out = o; }
    const s = n & (1 << pb) - 1;
    if (!bit(match, state * 16 + s)) {
      const o = 768 * (((n & (1 << lp) - 1) << lc) + ((n ? out[n - 1] : 0) >> 8 - lc)); let m = 1;
      if (state > 6) { let w = out[n - r0 - 1]; do { const h = w >> 7 & 1, b = bit(lit, o + (1 + h << 8) + m); w <<= 1; m = m * 2 + b; if (h !== b) break; } while (m < 256); }
      while (m < 256) m = m * 2 + bit(lit, o + m);
      out[n++] = m; state = state < 4 ? 0 : state < 10 ? state - 3 : state - 6; continue;
    }
    if (bit(rep, state)) {
      if (!bit(rep0, state)) { if (!bit(long0, state * 16 + s)) { state = state < 7 ? 9 : 11; out[n] = out[n - r0 - 1]; n++; continue; } }
      else { let x; if (!bit(rep1, state)) x = r1; else { if (!bit(rep2, state)) x = r2; else { x = r3; r3 = r2; } r2 = r1; } r1 = r0; r0 = x; }
      len = sizeB(s); state = state < 7 ? 8 : 11;
    } else {
      r3 = r2; r2 = r1; r1 = r0; len = sizeA(s); state = state < 7 ? 7 : 10;
      const slot = tree(slots, Math.min(len, 3) * 64, 6); r0 = slot;
      if (slot > 3) { const k = (slot >> 1) - 1; r0 = (2 | slot & 1) * 2 ** k; if (slot < 14) r0 += back(dist, r0 - slot, k); else r0 += flat(k - 4) * 16 + back(align, 0, 4); if (r0 >= 4294967295) return out.subarray(0, n); }
    }
    for (len += 2; len--; n++) out[n] = out[n - r0 - 1];
  }
}
