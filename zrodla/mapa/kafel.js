/* Kafel mapy 3D: pobiera plik, rozpakowuje i buduje siatki (teren, budynki, ulice, woda, zieleń). */
import earcut from "earcut";
const S = 2000, H = 10000; // bok kafla w metrach i połowa boku w dm

async function czytaj(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(r.status + " " + url);
  let b = await r.arrayBuffer();
  const u = new Uint8Array(b);
  if (u[0] === 0x1f && u[1] === 0x8b) b = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  return b;
}
class Bufor { // rosnąca tablica
  constructor(T, n) { this.T = T; this.a = new T(n); this.n = 0; }
  miejsce(k) { if (this.n + k > this.a.length) { const b = new this.T(Math.max(this.a.length * 2, this.n + k)); b.set(this.a); this.a = b; } }
  push2(a, b) { this.miejsce(2); this.a[this.n++] = a; this.a[this.n++] = b; }
  push3(a, b, c) { this.miejsce(3); const x = this.a; x[this.n++] = a; x[this.n++] = b; x[this.n++] = c; }
  push4(a, b, c, d) { this.miejsce(4); const x = this.a; x[this.n++] = a; x[this.n++] = b; x[this.n++] = c; x[this.n++] = d; }
  koniec() { return this.a.slice(0, this.n); }
}
function pierscien(D, p) { // -> [tablica xy, nowa pozycja]
  const n = D[p++], r = new Array(n * 2); let x = 0, y = 0;
  for (let i = 0; i < n; i++) { x += D[p++]; y += D[p++]; r[i * 2] = x; r[i * 2 + 1] = y; }
  return [r, p];
}
const pole2 = r => { let a = 0; for (let i = 0, n = r.length, j = n - 2; i < n; j = i, i += 2) a += r[j] * r[i + 1] - r[i] * r[j + 1]; return a; };
function odwroc(r) { const o = []; for (let i = r.length - 2; i >= 0; i -= 2) o.push(r[i], r[i + 1]); return o; }

function wielokat(r, x, y) { let w = false; for (let i = 0, n = r.length, j = n - 2; i < n; j = i, i += 2) { const a = r[i + 1], b = r[j + 1]; if ((a > y) !== (b > y) && x < (r[j] - r[i]) * (y - a) / (b - a) + r[i]) w = !w; } return w; }
function odleglosc(r, x, y) { let m = 1e9; for (let i = 0, n = r.length, j = n - 2; i < n; j = i, i += 2) { const dx = r[i] - r[j], dy = r[i + 1] - r[j + 1], t = Math.max(0, Math.min(1, ((x - r[j]) * dx + (y - r[j + 1]) * dy) / (dx * dx + dy * dy || 1))); m = Math.min(m, Math.hypot(r[j] + dx * t - x, r[j + 1] + dy * t - y)); } return m; }

/* punkty: oferty w tym kaflu [id, x, y] w decymetrach od środka kafla; zwraca budynek, w którym leży punkt (albo najbliższy do 12 m) */
/* plik x_i_j.bin: dachy policzone z obrysów (dane-skrypty/dachy.py) i alejki */
function szczegoly(b) {
  const g = new Int32Array(b, 0, 8), nb = g[1]; let o = 32; const kod = new Uint8Array(b, o, nb), rz = new Uint8Array(b, o + nb, nb); o += nb * 2;
  const c = n => { const a = new Int16Array(b, o, n); o += n * 2; return a; }; return { kod, rz, ile: c(g[2]), x: c(g[3]), y: c(g[4]), z: c(g[5]), f: c(g[6]), sc: c(g[7]), pi: 0, pv: 0, pf: 0 };
}
/* przesunięcie wierzchołka pierścienia do środka budynku o d (dm), z przyciętym narożnikiem */
function wglab(r, i, d) { const n = r.length / 2, a = (i + n - 1) % n, c = (i + 1) % n, x = r[i * 2], y = r[i * 2 + 1]; let ax = x - r[a * 2], ay = y - r[a * 2 + 1], bx = r[c * 2] - x, by = r[c * 2 + 1] - y; const la = Math.hypot(ax, ay) || 1, lb = Math.hypot(bx, by) || 1; ax /= la; ay /= la; bx /= lb; by /= lb; const k = d / Math.max(.45, 1 + ax * bx + ay * by); return [x + (-ay - by) * k, y + (ax + bx) * k]; }
function budynki(D, nb, punkty, X, blisko, wieza) {
  const trafienia = {};
  const P = new Bufor(Int16Array, nb * 60), A = new Bufor(Uint8Array, nb * 60), C = new Bufor(Uint8Array, nb * 60), I = new Bufor(Uint32Array, nb * 80), K = new Bufor(Uint32Array, nb * 40), J = new Bufor(Uint32Array, nb * 30);
  const start = new Uint32Array(nb + 1), startK = new Uint32Array(nb + 1), info = new Int16Array(nb * 4), obj = new Float32Array(nb);
  let p = 0, maxY = -1e9, minY = 1e9;
  let zabytek = 0, srodek = 0, baza = 0, pelna = 1, okW = 0, typB = 0, ilum = 0, zloto = 0;
  const v = (x, y, z, w, los, wys) => { P.push4(x, z, -y, srodek); A.push4(Math.max(0, Math.min(255, Math.round((z - baza) / pelna * 255))), los, wys, zabytek); C.push4(okW, typB, ilum, zloto); return P.n / 4 - 1; };
  /* skrzynka: komin, nadbudówka, szyb windy; a i b = połowy boków, (cx, cy) = kierunek dłuższego */
  const pudlo = (x, y, a, b, cx, cy, z0, z1, los, wys) => { const q = []; for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const px = x + cx * a * s - cy * b * t, py = y + cy * a * s + cx * b * t; q.push(v(px, py, z0, 0, los, wys), v(px, py, z1, 0, los, wys)); } for (let i = 0; i < 4; i++) { const c = (i + 1) % 4; J.push3(q[i * 2], q[c * 2], q[i * 2 + 1]); J.push3(q[c * 2], q[c * 2 + 1], q[i * 2 + 1]); } J.push3(q[1], q[3], q[5]); J.push3(q[1], q[5], q[7]); };
  for (let b = 0; b < nb; b++) {
    const f = D[p++], typ = f & 15, zr = (f >> 4) & 3, zab = f & 64 ? 255 : 0, nr = D[p++], g = D[p++], h = D[p++], mh = D[p++]; let rh = D[p++];
    const R = [];
    for (let k = 0; k < nr; k++) { let r; [r, p] = pierscien(D, p); if (r.length < 6) { if (k === 0) R.push(null); continue; } const a = pole2(r); R.push((k === 0) === (a > 0) ? r : odwroc(r)); }
    start[b] = I.n; startK[b] = K.n; zabytek = zab;
    const e = R[0]; if (!e) continue;
    if (punkty) for (const q of punkty) { const d = wielokat(e, q[1], q[2]) ? 0 : odleglosc(e, q[1], q[2]); if (d <= 120 && (!trafienia[q[0]] || d < trafienia[q[0]].d || (d === 0 && h > trafienia[q[0]].h))) trafienia[q[0]] = { d, b, h, g, obrys: e }; }
    const los = (Math.abs(e[0] * 73 + e[1] * 151) % 255), ar = Math.abs(pole2(e)) / 200; obj[b] = ar * h / 10;
    let x0 = 0, y0 = 0; for (let i = 0; i < e.length; i += 2) { x0 += e[i]; y0 += e[i + 1]; } const nE = e.length / 2; x0 /= nE; y0 /= nE; { const q = t => Math.max(0, Math.min(255, Math.round((t + H) / (2 * H) * 255))); srodek = q(x0) + q(y0) * 256 - 32768; } // środek budynku: jeden kolor dachu na cały budynek
    info[b * 4] = h; info[b * 4 + 1] = g; info[b * 4 + 2] = zr; info[b * 4 + 3] = mh;
    let ksz = typ; if (R.length > 1) ksz = 0; if ((ksz === 1 || ksz === 2) && nE !== 4) ksz = 0;
    const bok = Math.sqrt(ar) * 10; let kod = X ? X.kod[b] & 15 : 5; typB = X ? X.kod[b] >> 4 : 1; const wzn = X ? X.rz[b] : 0, rnd = k => { const q = Math.sin(e[0] * 12.9898 + e[1] * 78.233 + k * 37.719) * 43758.5453; return q - Math.floor(q); };
    if (kod !== 5) ksz = 0; if ((kod === 2 || kod === 3) && R.length === 1 && nE === 4) { ksz = kod - 1; rh = wzn; } else if (kod === 2 || kod === 3) kod = 1;
    const spad = kod === 2 || kod === 3 || kod === 4;
    if (spad) rh = Math.min(wzn, Math.max(6, h * 1.3 - 24)); else if (ksz || typ) { if (!rh) rh = typ >= 3 && typ < 5 ? Math.min(h - mh, bok * 0.6) : Math.min((h - mh) * 0.4, bok * 0.35); rh = Math.min(rh, h - mh); }
    const top = spad ? Math.round(g + h + rh * .3) : g + h, okap = ksz || spad ? top - rh : (typ && typ !== 0 && !ksz ? Math.round(top - rh * 0.5) : top), dol = mh ? g + mh : g - 40, attyka = kod === 1 && ar > 40 ? (typB === 3 ? 9 : 6) : 0, wys = Math.min(255, Math.ceil((Math.max(top, okap) + attyka - g) / 4)); baza = g; pelna = wys * 4; okW = Math.min(255, Math.round((okap - g) / 4)); zloto = typB === 6 && typ === 4 && wieza && Math.hypot(wieza[0] + x0 / 10 + 133, wieza[1] + y0 / 10 + 803) < 9 ? 255 : 0; ilum = typB === 6 ? 255 : typB === 7 ? 210 : 0;
    if (top > maxY) maxY = top; if (dol < minY) minY = dol;
    const gory = [];
    for (const r of R) {
      const n = r.length / 2, b0 = P.n / 4;
      for (let i = 0; i < n; i++) { v(r[i * 2], r[i * 2 + 1], dol, 0, los, wys); v(r[i * 2], r[i * 2 + 1], okap + attyka, 255, los, wys); }
      for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = b0 + i * 2, c = b0 + j * 2; if (okap > dol) { I.push3(a, c, a + 1); I.push3(c, c + 1, a + 1); } K.push2(a + 1, c + 1); K.push2(a, a + 1); }
      gory.push(b0);
    }
    const q = i => gory[0] + i * 2 + 1;
    if (kod === 4) { // dach z pliku: wierzchołki okapu są wspólne ze ścianami, kalenice i kosze dochodzą
      const nw = X.ile[X.pi++], nf = X.ile[X.pi++], baz = []; R.forEach((r, k) => { for (let i = 0; i < r.length / 2; i++) baz.push(gory[k] + i * 2 + 1); }); const m = baz.length, sk = wzn ? rh / wzn : 1, sz = []; let mz = 0;
      for (let i = 0; i < nw; i++) { const x = e[0] + X.x[X.pv], y = e[1] + X.y[X.pv], q = X.z[X.pv++]; baz.push(v(x, y, okap + q * sk, 0, los, wys)); mz = Math.max(mz, q); sz.push([x, y, q]); }
      for (let i = 0; i < nf; i++) { I.push3(baz[X.f[X.pf]], baz[X.f[X.pf + 1]], baz[X.f[X.pf + 2]]); X.pf += 3; }
      if (blisko && (typB === 1 || typB === 7 && ar > 200 || typB === 0 && rnd(5) < .7) && mz > 8) { const g2 = sz.filter(q => q[2] > mz * .82), ile = typB === 1 ? Math.min(4, 1 + Math.floor(ar / 130)) : 1, a = Math.atan2(e[3] - e[1], e[2] - e[0]); for (let i = 0; i < ile && g2.length; i++) { const q = g2[Math.floor(rnd(i + 9) * g2.length)], t = rnd(i + 21) * .8 + .1, q2 = g2[Math.floor(rnd(i + 33) * g2.length)], x = q[0] + (q2[0] - q[0]) * t, y = q[1] + (q2[1] - q[1]) * t; if (!wielokat(e, x, y)) continue; pudlo(x, y, typB === 1 ? 8 + 7 * rnd(i + 3) : 5, 3.5, Math.cos(a), Math.sin(a), okap + q[2] * sk * .55, top + 9 + 7 * rnd(i + 2), los, wys); } }
    } else if (ksz === 0) {
      const w = [], dz = [], id = [];
      R.forEach((r, k) => { if (k) dz.push(w.length / 2); for (let i = 0; i < r.length / 2; i++) { w.push(r[i * 2], r[i * 2 + 1]); id.push(gory[k] + i * 2 + 1); } });
      if (attyka) { // attyka: korona muru, ścianka od środka i dach niżej
        id.length = 0; R.forEach((r, k) => { const n = r.length / 2, b0 = P.n / 4, o = w.length; for (let i = 0; i < n; i++) { const [x, y] = wglab(r, i, 3.5); v(x, y, okap + attyka, 0, los, wys); v(x, y, okap, 0, los, wys); } const po = k ? dz[k - 1] : 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = gory[k] + i * 2 + 1, c = gory[k] + j * 2 + 1, p1 = b0 + i * 2, p2 = b0 + j * 2; I.push3(a, c, p1); I.push3(c, p2, p1); I.push3(p1, p2, p1 + 1); I.push3(p2, p2 + 1, p1 + 1); id.push(b0 + i * 2 + 1); } });
        if ((typB === 2 || typB === 3 || typB === 5) && ar > 150) { let m = 0, kx = 1, ky = 0; for (let i = 0; i < nE; i++) { const j = (i + 1) % nE, dx = e[j * 2] - e[i * 2], dy = e[j * 2 + 1] - e[i * 2 + 1], l = Math.hypot(dx, dy); if (l > m) { m = l; kx = dx / l; ky = dy / l; } }
          const ile = Math.min(blisko ? 9 : 3, 1 + Math.floor(ar / (typB === 2 ? 190 : 330))), rx = m * .46, ry = Math.min(m * .46, ar * 100 / m * .36); for (let i = 0; i < ile; i++) { const s = (i + .5) / ile * 2 - 1 + (rnd(i) - .5) * .3, t = (rnd(i + 40) - .5) * 1.3, x = x0 + kx * rx * s - ky * ry * t, y = y0 + ky * rx * s + kx * ry * t, duzy = i % 3 === 0 && typB !== 5, a = duzy ? 17 + 12 * rnd(i + 7) : 6 + 8 * rnd(i + 8), c = duzy ? 15 + 6 * rnd(i + 11) : 5 + 5 * rnd(i + 12); let ok = true; for (const [p1, p2] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) if (!wielokat(e, x + (kx * a * p1 - ky * c * p2) * 1.3, y + (ky * a * p1 + kx * c * p2) * 1.3)) ok = false; if (ok) pudlo(x, y, a, c, kx, ky, okap, okap + (duzy ? 24 + 8 * rnd(i + 5) : 9 + 7 * rnd(i + 6)), los, wys); } } }
      const t = earcut(w, dz); for (let i = 0; i < t.length; i += 3) { const [a, c, d] = [t[i], t[i + 1], t[i + 2]]; const s = (w[c * 2] - w[a * 2]) * (w[d * 2 + 1] - w[a * 2 + 1]) - (w[d * 2] - w[a * 2]) * (w[c * 2 + 1] - w[a * 2 + 1]); s > 0 ? I.push3(id[a], id[c], id[d]) : I.push3(id[a], id[d], id[c]); }
    } else if (ksz === 1 || ksz === 2) {
      const d = i => Math.hypot(e[(i * 2 + 2) % 8] - e[i * 2], e[(i * 2 + 3) % 8] - e[i * 2 + 1]);
      const s = d(0) + d(2) > d(1) + d(3) ? 1 : 0; // krótszy bok: s, s+2
      const m = i => [(e[(i % 4) * 2] + e[((i + 1) % 4) * 2]) / 2, (e[(i % 4) * 2 + 1] + e[((i + 1) % 4) * 2 + 1]) / 2];
      let m1 = m(s), m2 = m(s + 2); const L = Math.hypot(m2[0] - m1[0], m2[1] - m1[1]);
      if (ksz === 2) { const u = Math.min(0.45, d(s) / 2 / L); const a = m1.slice(); m1 = [m1[0] + (m2[0] - m1[0]) * u, m1[1] + (m2[1] - m1[1]) * u]; m2 = [m2[0] + (a[0] - m2[0]) * u, m2[1] + (a[1] - m2[1]) * u]; }
      const k1 = v(m1[0], m1[1], top, 255, los, wys), k2 = v(m2[0], m2[1], top, 255, los, wys), a = q(s), c = q((s + 1) % 4), dd = q((s + 2) % 4), ee = q((s + 3) % 4);
      I.push3(a, c, k1); I.push3(c, dd, k2); I.push3(c, k2, k1); I.push3(dd, ee, k2); I.push3(ee, a, k1); I.push3(ee, k1, k2);
      if (blisko && typB === 0 && rnd(5) < .75) { const t = .25 + .5 * rnd(6), l = Math.hypot(m2[0] - m1[0], m2[1] - m1[1]) || 1; pudlo(m1[0] + (m2[0] - m1[0]) * t, m1[1] + (m2[1] - m1[1]) * t, 5, 3.4, (m2[0] - m1[0]) / l, (m2[1] - m1[1]) / l, top - rh * .5, top + 9, los, wys); }
      K.push2(k1, k2); if (ksz === 1) { K.push2(a, k1); K.push2(c, k1); K.push2(dd, k2); K.push2(ee, k2); } else { K.push2(a, k1); K.push2(c, k1); K.push2(dd, k2); K.push2(ee, k2); }
    } else if (ksz === 3) {
      const k = v(x0, y0, top, 255, los, wys); for (let i = 0; i < nE; i++) { I.push3(q(i), q((i + 1) % nE), k); if (nE < 13) K.push2(q(i), k); }
    } else { // kopuła, mansarda
      const poz = ksz === 4 ? [[0.92, 0.38], [0.71, 0.71], [0.38, 0.92], [0, 1]] : [[0.72, 1]]; let pop = i => q(i);
      for (const [s, u] of poz) {
        if (s === 0) { const k = v(x0, y0, top, 255, los, wys); for (let i = 0; i < nE; i++) I.push3(pop(i), pop((i + 1) % nE), k); break; }
        const b1 = P.n / 4; for (let i = 0; i < nE; i++) v(x0 + (e[i * 2] - x0) * s, y0 + (e[i * 2 + 1] - y0) * s, okap + rh * u, 255, los, wys);
        for (let i = 0; i < nE; i++) { const j = (i + 1) % nE, a = pop(i), c = pop(j); I.push3(a, c, b1 + i); I.push3(c, b1 + j, b1 + i); if (ksz === 5) { K.push2(b1 + i, b1 + j); } }
        pop = i => b1 + i;
        if (ksz === 5) { const w = []; for (let i = 0; i < nE; i++) w.push(e[i * 2], e[i * 2 + 1]); const t = earcut(w); for (let i = 0; i < t.length; i += 3) I.push3(b1 + t[i], b1 + t[i + 2], b1 + t[i + 1]); }
      }
    }
  }
  start[nb] = I.n; startK[nb] = K.n;
  return { P: P.koniec(), A: A.koniec(), C: C.koniec(), I: I.koniec(), J: J.koniec(), K: K.koniec(), start, startK, info, obj, minY, maxY, trafienia };
}

function teren(D, N) {
  const M = N + 2, h = new Int16Array(M * M); let q = 0;
  for (let j = 0; j < M; j++) { let s = j ? h[(j - 1) * M] : 0; for (let i = 0; i < M; i++) { s += D[q++]; h[j * M + i] = s; } }
  const n = N * N + N * 4, P = new Int16Array(n * 4), No = new Int8Array(n * 4), I = new Uint16Array((N - 1) * (N - 1) * 6 + (N - 1) * 4 * 6), kr = 2 * H / (N - 1);
  let mn = 1e9, mx = -1e9, k = 0;
  const at = (i, j) => h[(j + 1) * M + i + 1];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const y = at(i, j), g = j * N + i; mn = Math.min(mn, y); mx = Math.max(mx, y);
    P[g * 4] = -H + i * kr; P[g * 4 + 1] = y; P[g * 4 + 2] = H - j * kr;
    const dx = (at(i + 1, j) - at(i - 1, j)) / (2 * kr), dy = (at(i, j + 1) - at(i, j - 1)) / (2 * kr), l = 127 / Math.hypot(dx, dy, 1);
    No[g * 4] = -dx * l; No[g * 4 + 1] = l; No[g * 4 + 2] = dy * l;
    if (i < N - 1 && j < N - 1) { I[k++] = g; I[k++] = g + 1; I[k++] = g + N + 1; I[k++] = g; I[k++] = g + N + 1; I[k++] = g + N; }
  }
  // falbana zakrywająca szpary między kaflami
  const kraw = [i => i, i => (N - 1) * N + (N - 1 - i), i => (N - 1 - i) * N, i => i * N + N - 1];
  kraw.forEach((f, s) => { const b = N * N + s * N; for (let i = 0; i < N; i++) { const g = f(i); for (let c = 0; c < 3; c++) { P[(b + i) * 4 + c] = P[g * 4 + c]; No[(b + i) * 4 + c] = No[g * 4 + c]; } P[(b + i) * 4 + 1] -= 300;
    if (i < N - 1) { const g2 = f(i + 1); I[k++] = g; I[k++] = b + i; I[k++] = g2; I[k++] = g2; I[k++] = b + i; I[k++] = b + i + 1; } } });
  const z = (x, y) => { let u = (x + H) / kr, w = (y + H) / kr; let i = Math.max(0, Math.min(N - 2, Math.floor(u))), j = Math.max(0, Math.min(N - 2, Math.floor(w))); u -= i; w -= j; const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1); return u > w ? a + (b - a) * u + (c - b) * w : a + (c - d) * u + (d - a) * w; };
  return { P, No, I, mn, mx, z, kr };
}

/* ulice i alejki: wstęgi [x, z, y, klasa], kierunek w poprzek i droga wzdłuż (m). Latarnie: [x, z, y, moc]: wzdłuż ulic naprzemiennie, w alejkach z jednej strony */
const ODST = [300, 300, 300, 310, 330, 230, 0, 0, 270, 330, 0], BOK = [95, 80, 66, 58, 42, 26, 0, 0, 16, 18, 0], MOC = [1.25, 1.15, 1.05, .95, .82, .80, 0, 0, .62, .6, 0];
function ulice(D, n, T, sc) {
  const P = new Bufor(Int16Array, n * 40), A = new Bufor(Int8Array, n * 40), Q = new Bufor(Float32Array, n * 20), I = new Bufor(Uint32Array, n * 60), L = new Bufor(Float32Array, n * 40), kr = Math.min(T.kr / 1.5, 220);
  const jedna = (kl, r, most) => {
    const pts = []; let dl = 0;
    for (let i = 0; i < r.length / 2; i++) { const x = r[i * 2], y = r[i * 2 + 1]; if (i) { const a = pts[pts.length - 1], l = Math.hypot(x - a[0], y - a[1]), m = most ? 1 : Math.max(1, Math.ceil(l / kr)); for (let k = 1; k <= m; k++) { dl += l / m; pts.push([a[0] + (x - a[0]) * k / m, a[1] + (y - a[1]) * k / m, dl]); } } else pts.push([x, y, 0]); }
    if (pts.length < 2) return; const b = P.n / 4, wz = c => most ? most[0] + (most[1] - most[0]) * c[2] / dl : T.z(c[0], c[1]), od = ODST[kl]; let na = od ? od * (.3 + .4 * Math.abs(Math.sin(r[0] * .37 + r[1]))) : 1e9, str = Math.sin(r[0]) > 0 ? 1 : -1;
    pts.forEach((c, i) => { const a = pts[Math.max(0, i - 1)], d = pts[Math.min(pts.length - 1, i + 1)]; let nx = -(d[1] - a[1]), ny = d[0] - a[0]; const l = Math.hypot(nx, ny) || 1; nx = nx / l * 120; ny = ny / l * 120;
      const z = wz(c) + 4; P.push4(c[0], z, -c[1], kl); A.push4(nx, -ny, 127, 0); P.push4(c[0], z, -c[1], kl); A.push4(-nx, ny, -127, 0); Q.push2(c[2] / 10, c[2] / 10);
      if (i) { const k = b + i * 2; I.push3(k - 2, k - 1, k); I.push3(k, k - 1, k + 1);
        const p = pts[i - 1], dx = c[0] - p[0], dy = c[1] - p[1], m = c[2] - p[2]; while (na <= c[2] && m > 0) { const t = (na - p[2]) / m, x = p[0] + dx * t - dy / m * BOK[kl] * str, y = p[1] + dy * t + dx / m * BOK[kl] * str; if (Math.abs(x) < H && Math.abs(y) < H) L.push4(x, (most ? wz([0, 0, na]) : T.z(x, y)) + (kl > 7 ? 42 : kl === 5 ? 55 : 88), -y, MOC[kl]); na += od; if (kl < 4) str = -str; } } });
  };
  let p = 0; for (let q = 0; q < n; q++) { const f = D[p++]; let m = null, r; if (f & 16) m = [D[p++], D[p++]]; [r, p] = pierscien(D, p); jedna(f & 15, r, m); }
  if (sc) for (let p = 0; p < sc.length;) { const kl = sc[p++]; let r; [r, p] = pierscien(sc, p); jedna(kl, r, null); }
  return { P: P.koniec(), A: A.koniec(), Q: Q.koniec(), I: I.koniec(), L: L.koniec() };
}
/* drzewa: punkty w poszarpanej siatce wewnątrz zieleni; [x, wysokość, z, wielkość w dm + los * 256] */
function drzewa(r, dziury, rodz, T, W, limit) {
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < r.length; i += 2) { x0 = Math.min(x0, r[i]); x1 = Math.max(x1, r[i]); y0 = Math.min(y0, r[i + 1]); y1 = Math.max(y1, r[i + 1]); }
  const ob = Math.abs(pole2(r)) / 200, gest = rodz === 1 ? 1 : .42, k = Math.max(rodz === 1 ? 105 : 120, Math.sqrt(ob * gest / limit) * 10), P = [r, ...dziury];
  for (let y = Math.floor(y0 / k) * k; y < y1; y += k) {
    const X = []; for (const q of P) for (let i = 0, n = q.length, j = n - 2; i < n; j = i, i += 2) { const a = q[i + 1], b = q[j + 1]; if ((a > y) !== (b > y)) X.push((q[j] - q[i]) * (y - a) / (b - a) + q[i]); } X.sort((a, b) => a - b);
    for (let s = 0; s + 1 < X.length; s += 2) for (let x = Math.ceil(X[s] / k) * k; x < X[s + 1]; x += k) { const h = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453, l = h - Math.floor(h), m = Math.sin(x * 39.346 + y * 11.135) * 24634.6345, l2 = m - Math.floor(m); if (l > gest * 1.02) continue;
      const px = x + (l2 - .5) * k * .8, py = y + (l / gest - .5) * k * .8; if (Math.abs(px) > H || Math.abs(py) > H) continue; W.push4(px, T.z(px, py), -py, Math.round(Math.min(250, k * (.62 + .5 * l2))) + Math.floor(l2 * 127) * 256); }
  }
}
function plamy(D, n, T, drz) {
  const O = [0, 1].map(() => ({ P: new Bufor(Int16Array, 4000), I: new Bufor(Uint32Array, 6000) })); let p = 0;
  for (let q = 0; q < n; q++) {
    const rodz = D[p++], nr = D[p++], w = [], dz = [], pier = []; for (let k = 0; k < nr; k++) { let r; [r, p] = pierscien(D, p); if (r.length < 6) continue; if (k) dz.push(w.length / 2); for (const c of r) w.push(c); pier.push(r); }
    const o = O[rodz ? 1 : 0], zw = rodz === 0 ? D[p++] : 0, b = o.P.n / 4, t = earcut(w, dz);
    for (let i = 0; i < w.length; i += 2) o.P.push4(w[i], rodz === 0 ? zw + 6 : T.z(w[i], w[i + 1]) + 3, -w[i + 1], rodz);
    for (let i = 0; i < t.length; i += 3) o.I.push3(b + t[i], b + t[i + 1], b + t[i + 2]);
    if (rodz && drz && pier.length && drz.n < 9000 * 4) drzewa(pier[0], pier.slice(1), rodz, T, drz, Math.max(60, 5200 - drz.n / 8));
  }
  return O.map(o => ({ P: o.P.koniec(), I: o.I.koniec() }));
}
self.onmessage = async ev => {
  const { url, id, punkty, pole, drz: urlD, szcz, lekki } = ev.data; // lekki: daleki kafel, tylko większe budynki i główne latarnie
  if (pole) return polewarstwy(ev.data);
  try {
    const [b, bd, bx] = await Promise.all([czytaj(url), urlD ? czytaj(urlD).catch(() => null) : null, szcz ? czytaj(szcz).catch(() => null) : null]), X = bx ? szczegoly(bx) : null, g = new Uint32Array(b, 0, 8), N = g[1]; let o = 32; const cz = l => { const a = new Int16Array(b, o, l); o += l * 2; return a; };
    const dt = cz((N + 2) * (N + 2)), db = cz(g[3]), dd = cz(g[4]), dw = cz(g[5]);
    const T = teren(dt, N), B = budynki(db, lekki ? Math.ceil(g[2] * .36) : g[2], punkty, X, N > 60 && !lekki, [(+id.split("_")[0] + .5) * S, (+id.split("_")[1] + .5) * S]), U = ulice(dd, g[6], T, X && !lekki && X.sc), drz = new Bufor(Float32Array, 4000), [W, Z] = plamy(dw, g[7], T, lekki ? null : drz);
    if (bd && !lekki) { const q = new Int16Array(bd), n = q.length / 3; for (let i = 0; i < n; i++) { const x = q[i], y = q[n + i], l = Math.abs(x * 31 + y * 17) % 127; drz.push4(x, T.z(x, y), -y, Math.min(250, q[2 * n + i]) + l * 256); } } const Dr = drz.koniec();
    const h = new Int16Array(N * N); for (let i = 0; i < N * N; i++) h[i] = T.P[i * 4 + 1];
    const w = { id, lekki: !!lekki, T: { P: T.P, No: T.No, I: T.I, mn: T.mn, mx: T.mx }, siatka: { N, h }, B, U, W, Z, D: Dr };
    const tr = [T.P, T.No, T.I, B.P, B.A, B.C, B.J, B.I, B.K, B.start, B.startK, B.info, B.obj, U.P, U.A, U.Q, U.I, U.L, W.P, W.I, Z.P, Z.I, Dr].map(a => a.buffer);
    self.postMessage(w, [...new Set(tr)]);
  } catch (e) { self.postMessage({ id, blad: String(e) }); }
};

/* Pole odległości warstwy: kanały po kolei, różnice w pionie i poziomie (dużo mniejszy plik), na teksturę RGBA. */
async function polewarstwy({ url, id, pole, w, h }) {
  try {
    const d = new Uint8Array(await czytaj(url)), n = w * h, c = Math.round(d.length / n), A = new Uint8Array(n * 4).fill(1);
    for (let q = 0; q < c; q++) {
      const o = d.subarray(q * n, (q + 1) * n);
      for (let y = 1; y < h; y++) for (let x = 0, a = y * w, b = a - w; x < w; x++) o[a + x] += o[b + x];
      for (let y = 0; y < h; y++) for (let x = 1, a = y * w; x < w; x++) o[a + x] += o[a + x - 1];
      for (let i = 0; i < n; i++) A[i * 4 + q] = o[i];
    }
    self.postMessage({ id, pole, w, h, A }, [A.buffer]);
  } catch (e) { self.postMessage({ id, pole, blad: String(e) }); }
}
