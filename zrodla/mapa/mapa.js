/* Mapa 3D AM Nieruchomości: Kraków i cztery powiaty.
   Własny silnik na three.js. Dane: budynki OpenStreetMap i wysokości z rejestrów państwowych,
   rzeźba terenu z pomiarów laserowych, warstwy z urzędów (opis w docs/MAPA-3D.md).
   Układ: metry od Rynku Głównego, x na wschód, z na południe, y w górę. */
import {
  BufferAttribute, BufferGeometry, Color, DataTexture, DynamicDrawUsage, GLSL3, Group, LinearFilter, LineSegments, Mesh,
  PerspectiveCamera, RawShaderMaterial, RedFormat, RGBAFormat, Scene, Sphere, Texture, UnsignedByteType, Vector2, Vector3, Vector4, WebGLRenderer,
  AdditiveBlending, NormalBlending, DoubleSide, ClampToEdgeWrapping, LinearMipmapLinearFilter,
} from "three";

const S = 2000, RAD = Math.PI / 180;
const ogr = (x, a, b) => Math.max(a, Math.min(b, x));
const mieszaj = (a, b, t) => a + (b - a) * t;
const gladko = t => t * t * (3 - 2 * t);

/* ---------- shadery ---------- */
const WSP = `
precision highp float; precision highp sampler2D;
uniform vec3 uOko; uniform vec3 uTlo; uniform float uMgla, uOdl, uCzas; uniform vec4 uWar; uniform vec4 uFala; uniform vec2 uSrodek; uniform sampler2D uSwiatla; uniform vec4 uObszar;
`;
const MGLA = `
vec3 mgla(vec3 c, vec3 w){ float d = distance(uOko, w); float f = 1. - exp(-pow(d / uMgla, 1.7)); return mix(c, uTlo, clamp(f, 0., 1.)); }
float swiatlo(vec2 p){ return texture(uSwiatla, vec2((p.x - uObszar.x) / uObszar.z, (p.y - uObszar.y) / uObszar.w)).r; }
`;
/* Kolor warstw: uWar = widoczność (powódź, zabytki, lotnisko, -), uFala = zasięg rozchodzącej się fali w metrach */
const WARSTWY = `
uniform sampler2D uM1, uM2; uniform vec4 uKafel; uniform vec2 uJest;
const vec3 WODA = vec3(.36,.66,.86), WODA2 = vec3(.25,.47,.66), ZLOTO = vec3(.93,.74,.40), LOT = vec3(.95,.52,.40);
float brzeg(float m, float szer){ float f = fwidth(m) * szer + 1e-4; return (1. - smoothstep(0., f, abs(m - .5))) * step(.001, m) ; }
float wew(float m){ float f = max(fwidth(m), 1e-4); return smoothstep(.5 - f, .5 + f, m); }
vec4 warstwy(vec2 p, float moc){
  vec4 k = vec4(0.); vec2 uv = (p - uKafel.xy) / uKafel.zw; float d = distance(p, uSrodek);
  if (uJest.x > .5 && (uWar.x > 0. || uWar.y > 0.)) {
    vec4 a = texture(uM1, uv);
    if (uWar.x > 0. && d < uFala.x) {
      float q1 = wew(a.r), q5 = wew(a.g), w = wew(a.b) * (1. - max(q1, q5));
      float pas = smoothstep(.62, .70, abs(fract((p.x + p.y) / max(26., uOdl * .012)) - .5) * 2.);
      float s = max(q1 * .60, max(q5 * .42, w * (.08 + .22 * pas)));
      vec3 c = mix(WODA2, WODA, q1); s = max(s, max(brzeg(a.r, 1.6), max(brzeg(a.g, 1.4) * .9, brzeg(a.b, 1.2) * .45)));
      float cz = smoothstep(uFala.x, uFala.x - uOdl * .12, d); s = max(s * cz, (1. - smoothstep(0., uOdl * .03, abs(d - uFala.x))) * max(q5, w) * .8) * uWar.x; k = vec4(mix(k.rgb, c, s), max(k.a, s * moc));
    }
    if (uWar.y > 0. && d < uFala.y) {
      float z = wew(a.a), s = max(z * .20, brzeg(a.a, 1.8) * .95) * uWar.y * smoothstep(uFala.y, uFala.y - uOdl * .12, d); k = vec4(mix(k.rgb, ZLOTO, s / max(s + k.a, 1e-3)), max(k.a, s * moc));
    }
  }
  if (uJest.y > .5 && uWar.z > 0. && d < uFala.z) {
    vec4 b = texture(uM2, uv); float s = max(max(wew(b.r) * .20, wew(b.g) * .32), wew(b.b) * .52); s = max(s, max(brzeg(b.r, 1.8), max(brzeg(b.g, 1.6), brzeg(b.b, 1.6))) * .95) * uWar.z * smoothstep(uFala.z, uFala.z - uOdl * .12, d);
    k = vec4(mix(k.rgb, LOT, s / max(s + k.a, 1e-3)), max(k.a, s * moc));
  }
  return k;
}
`;
const V_TEREN = WSP + `
uniform mat4 modelMatrix, viewMatrix, projectionMatrix; in vec4 position; in vec4 normal; out vec3 vW; out vec3 vN;
void main(){ vec4 w = modelMatrix * vec4(position.xyz, 1.); vW = w.xyz; vN = normal.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const F_TEREN = WSP + MGLA + WARSTWY + `
in vec3 vW; in vec3 vN; out vec4 o; uniform vec4 uZaj; uniform sampler2D uZajete; uniform float uOgolny, uWejscie;
void main(){
  vec2 p = vec2(vW.x, -vW.z);
  if (uOgolny > .5) { vec2 k = (p / 2000. - uZaj.xy) / uZaj.zw; if (texture(uZajete, k).r > .5) discard; }
  vec3 n = normalize(vN); float s = dot(n, normalize(vec3(-.45, .62, -.55))); float g = max(0., s);
  vec3 c = mix(vec3(.032,.033,.039), vec3(.118,.118,.126), smoothstep(.15, 1., g));
  float h = vW.y / 10., fw = fwidth(h), lin = 1. - smoothstep(0., 1.2, abs(fract(h - .5) - .5) / max(fw, 1e-4)); lin *= smoothstep(.55, .12, fw) * smoothstep(3200., 6500., uOdl);
  c += vec3(.72,.55,.30) * lin * .085;
  float sw = swiatlo(p); float dal = smoothstep(8000., 24000., uOdl);
  c += vec3(.98,.70,.34) * pow(sw, 1.15) * mix(.12, 1.05, max(dal, .30 * smoothstep(5000., 15000., distance(uOko, vW)))) ;
  vec4 l = warstwy(p, 1.); c = mix(c, l.rgb * mix(1., .9, l.a), l.a * .92);
  o = vec4(mgla(c, vW), 1.);
}`;
const V_BUD = WSP + `
uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform float uRosnie; in vec4 position; in vec4 aA; out vec3 vW; out vec3 vI; out float vZ;
void main(){ vec3 p = position.xyz; p.y -= (1. - uRosnie) * aA.x * aA.z * 1020.; vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz; vI = aA.xyz; vZ = aA.w; gl_Position = projectionMatrix * viewMatrix * w; }`;
const F_BUD = WSP + MGLA + WARSTWY + `
in vec3 vW; in vec3 vI; in float vZ; out vec4 o; uniform float uOkna;
float los(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
void main(){
  vec3 n = normalize(cross(dFdx(vW), dFdy(vW))); if (dot(n, uOko - vW) < 0.) n = -n;
  float dach = smoothstep(.35, .7, n.y), ks = max(0., dot(n, normalize(vec3(-.45,.62,-.55)))), cie = max(0., dot(n, normalize(vec3(.70,.18,.45))));
  float wys = vI.z * 102., d = distance(uOko, vW); vec2 p = vec2(vW.x, -vW.z);
  vec3 sciana = mix(vec3(.050,.050,.056), vec3(.235,.232,.236), ks) + vec3(.62,.41,.18) * cie * cie * .62;
  vec3 dachC = mix(vec3(.120,.122,.134), vec3(.365,.366,.380), ks * ks);
  vec3 c = mix(sciana, dachC, dach); c *= 1.18 + .24 * vI.y; c += vec3(.30,.215,.10) * smoothstep(22., 90., wys) * .35;
  float dol = vI.x * wys; c += vec3(.95,.62,.26) * exp(-dol / 5.) * .13 * (1. - dach) * (.35 + swiatlo(p));
  if (uOkna > 0. && dach < .2 && wys > 5.) {
    vec2 t = normalize(vec2(-n.z, n.x)); float u = dot(vW.xz, t) / 2.7, v = (dol - .9) / 3.1; vec2 k = floor(vec2(u, v)), f = fract(vec2(u, v));
    float fx = max(fwidth(u), fwidth(v)), m = smoothstep(.24, .24 + fx, f.x) * smoothstep(.76 + fx, .76, f.x) * smoothstep(.20, .20 + fx, f.y) * smoothstep(.78 + fx, .78, f.y);
    float r = los(vec3(k, floor(vI.y * 255.))); float z = step(.80, r) * step(0., v) * step(dol + 2.2, wys); m *= smoothstep(.55, .15, fx);
    c += mix(vec3(1.,.68,.32), vec3(1.,.83,.56), fract(r * 37.)) * m * z * uOkna * (.35 + .5 * fract(r * 91.)); c = mix(c, c * .62, m * (1. - z) * uOkna * .8);
  }
  vec4 l = warstwy(p, 1.); c = mix(c, c * .55 + l.rgb * (.22 + .30 * ks + .25 * dach), l.a * .80);
  float zb = vZ * uWar.y * step(distance(p, uSrodek), uFala.y); c = mix(c, vec3(.99,.77,.38) * (.34 + .62 * ks + .20 * cie), zb * .92);
  o = vec4(mgla(c, vW), 1.);
}`;
const V_KR = WSP + `
uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform float uRosnie; in vec4 position; in vec4 aA; out vec3 vW; out float vZ;
void main(){ vec3 p = position.xyz; p.y -= (1. - uRosnie) * aA.x * aA.z * 1020.; vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz; vZ = aA.w; vec4 e = viewMatrix * w; e.xyz *= .9994; gl_Position = projectionMatrix * e; }`;
const F_KR = WSP + MGLA + `
in vec3 vW; in float vZ; out vec4 o; uniform float uKreska;
void main(){ float d = distance(uOko, vW); float zb = vZ * uWar.y; float a = uKreska * exp(-pow(d / (uOdl * 1.15 + 260.), 2.2)); if (a < .012) discard; o = vec4(mix(vec3(.80,.63,.36), vec3(1.,.90,.66), zb), a * mix(.40, .8, zb)); }`;
const V_UL = WSP + `
uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform float uPx; in vec4 position; in vec4 aA; out vec3 vW; out float vS; out float vK;
const float SZ[8] = float[8](15., 12., 9.5, 8., 5.5, 4.5, 2.6, 5.);
void main(){ int k = int(position.w + .5); vec4 w = modelMatrix * vec4(position.xyz, 1.); float d = distance(uOko, w.xyz); float s = max(SZ[k] * .5, d * uPx * (k < 4 ? .80 : .42)) * mix(.62, 1., smoothstep(500., 2200., uOdl)); w.xz += aA.xy * 1.058 * s; w.y += min(d * .0012, 6.); vW = w.xyz; vS = aA.z; vK = float(k); gl_Position = projectionMatrix * viewMatrix * w; }`;
const F_UL = WSP + MGLA + `
in vec3 vW; in float vS; in float vK; out vec4 o;
void main(){ float d = distance(uOko, vW); float e = 1. - smoothstep(.55, 1., abs(vS)); vec3 c; float a;
  if (vK > 6.5) { c = vec3(.10,.17,.22); a = .9; }
  else if (vK > 5.5) { c = vec3(.46,.43,.40); a = .40; }
  else { float g = vK < .5 ? 1. : vK < 1.5 ? .92 : vK < 2.5 ? .74 : vK < 3.5 ? .56 : .30; c = mix(vec3(.62,.44,.22), vec3(1.,.77,.44), g); a = mix(.24, .92, g) * mix(1., .70, smoothstep(6000., 1500., uOdl) * step(vK, 2.5)); if (vK > 3.5) a *= smoothstep(uOdl * 2.6 + 1200., uOdl * .8 + 300., d); }
  float f = exp(-pow(d / uMgla, 1.7)); a *= e * f; a *= mix(.62, 1., smoothstep(400., 2400., uOdl)) * smoothstep(26000., 15000., uOdl); if (a < .01) discard; o = vec4(c, a); }`;
const V_PL = WSP + `uniform mat4 modelMatrix, viewMatrix, projectionMatrix; in vec4 position; out vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position.xyz, 1.); w.y += min(distance(uOko, w.xyz) * .0008, 4.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const F_WODA = WSP + MGLA + WARSTWY + `
in vec3 vW; out vec4 o;
void main(){ vec2 p = vW.xz; float d = distance(uOko, vW); vec3 v = normalize(uOko - vW); float t = uCzas * .35;
  float f = sin(p.x * .045 + p.y * .031 + t) + sin(p.x * -.028 + p.y * .062 - t * 1.3) + sin((p.x + p.y) * .11 + t * 1.7) * .5; f *= smoothstep(6000., 600., d);
  float b = pow(1. - max(0., v.y), 3.); vec3 c = mix(vec3(.022,.044,.064), vec3(.130,.175,.205), b * .8) + vec3(.90,.64,.32) * pow(max(0., f * .28), 5.) * .30 + vec3(.55,.40,.20) * swiatlo(vec2(p.x, -p.y)) * .10;
  vec4 l = warstwy(vec2(vW.x, -vW.z), .7); c = mix(c, l.rgb, l.a * .7); o = vec4(mgla(c, vW), 1.); }`;
const F_ZIEL = WSP + MGLA + WARSTWY + `in vec3 vW; out vec4 o; void main(){ float sz = fract(sin(dot(floor(vW.xz / 7.), vec2(12.9, 78.2))) * 43758.5); vec3 c = vec3(.062,.088,.070) * (.86 + .28 * sz * smoothstep(5000., 900., distance(uOko, vW))); vec4 l = warstwy(vec2(vW.x, -vW.z), 1.); c = mix(c, l.rgb, l.a * .92); o = vec4(mgla(c, vW), 1.); }`;
const V_OF = WSP + `uniform mat4 modelMatrix, viewMatrix, projectionMatrix; in vec4 position; in vec4 aA; out vec3 vW; out float vH; void main(){ vec4 w = modelMatrix * vec4(position.xyz, 1.); vW = w.xyz; vH = aA.x; gl_Position = projectionMatrix * viewMatrix * w; }`;
const F_OF = WSP + `in vec3 vW; in float vH; out vec4 o; uniform float uWybrana;
void main(){ vec3 n = normalize(cross(dFdx(vW), dFdy(vW))); if (dot(n, uOko - vW) < 0.) n = -n; float k = max(0., dot(n, normalize(vec3(-.45,.62,-.55)))), c2 = max(0., dot(n, normalize(vec3(.7,.2,.45)))); float t = .5 + .5 * sin(uCzas * 1.6); vec3 c = mix(vec3(.78,.53,.20), vec3(1.,.87,.58), k * .8 + c2 * .35) * (.80 + .25 * vH + uWybrana * (.10 + .08 * t)); o = vec4(c, 1.); }`;
const V_SL = WSP + `uniform mat4 modelMatrix, viewMatrix, projectionMatrix; in vec3 position; in vec2 uv; out vec2 vU; void main(){ vU = uv; vec4 w = modelMatrix * vec4(0., position.y, 0., 1.); vec3 pr = normalize(vec3(viewMatrix[0][0], 0., viewMatrix[2][0])); w.xyz += pr * position.x; gl_Position = projectionMatrix * viewMatrix * w; }`;
const F_SL = WSP + `in vec2 vU; out vec4 o; uniform float uWybrana; void main(){ float x = 1. - abs(vU.x * 2. - 1.); float a = pow(x, 3.) * pow(1. - vU.y, 1.6) * (.62 + .30 * uWybrana); o = vec4(vec3(1., .80, .46) * a, a); }`;
const V_LIN = WSP + `uniform mat4 modelMatrix, viewMatrix, projectionMatrix; in vec3 position; out vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; w.y += distance(uOko, w.xyz) * .004; gl_Position = projectionMatrix * viewMatrix * w; }`;
const F_LIN = WSP + `in vec3 vW; out vec4 o; uniform vec4 uKolor; void main(){ float d = distance(uOko, vW); float a = uKolor.a * exp(-pow(d / (uMgla * 1.5), 2.)); o = vec4(uKolor.rgb, a); }`;

const V_KUR = WSP + `uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform float uWysK; in vec4 position; out vec3 vW; out float vT; void main(){ vec4 w = modelMatrix * vec4(position.xyz, 1.); w.y += position.w * uWysK; vW = w.xyz; vT = position.w; gl_Position = projectionMatrix * viewMatrix * w; }`;
const F_KUR = WSP + `in vec3 vW; in float vT; out vec4 o; uniform float uMoc; void main(){ float d = distance(uOko, vW); float a = (pow(1. - vT, 2.0) * .62 + (1. - smoothstep(0., .035, vT)) * .8) * uMoc * exp(-pow(d / (uMgla * 1.6), 2.)); o = vec4(vec3(1., .78, .42) * a, a); }`;

/* ---------- silnik ---------- */
export class Mapa {
  constructor(pole, opcje) {
    this.pole = pole; this.o = Object.assign({ dane: "", teksty: {}, ruch: true }, opcje);
    this.tel = matchMedia("(pointer:coarse)").matches; this.maly = Math.min(innerWidth, innerHeight) < 700;
    this.plotno = document.createElement("canvas"); this.plotno.className = "m3-plotno"; this.plotno.setAttribute("aria-hidden", "true"); pole.prepend(this.plotno);
    this.etyk = document.createElement("div"); this.etyk.className = "m3-etykiety"; pole.appendChild(this.etyk);
    const r = this.r = new WebGLRenderer({ canvas: this.plotno, antialias: true, powerPreference: "high-performance", alpha: false });
    r.info.autoReset = true; r.sortObjects = true;
    this.dpr = Math.min(devicePixelRatio || 1, this.maly ? 2 : 1.75);
    this.sc = new Scene(); this.kam = new PerspectiveCamera(38, 1, 5, 90000);
    const tlo = new Color(0x0a0a0b); r.setClearColor(tlo, 1); r.outputColorSpace = "srgb-linear"; // kolory w shaderach podane wprost
    const pusta = new DataTexture(new Uint8Array(4), 1, 1); pusta.needsUpdate = true; this.pusta = pusta;
    this.u = {
      uOko: { value: new Vector3() }, uTlo: { value: new Vector3(tlo.r, tlo.g, tlo.b).set(.0392, .0392, .0431) }, uMgla: { value: 20000 }, uOdl: { value: 5000 }, uCzas: { value: 0 }, uPx: { value: .001 },
      uWar: { value: new Vector4() }, uFala: { value: new Vector4() }, uSrodek: { value: new Vector2() }, uSwiatla: { value: pusta }, uObszar: { value: new Vector4(0, 0, 1, 1) },
      uM1: { value: pusta }, uM2: { value: pusta }, uKafel: { value: new Vector4(0, 0, 1, 1) }, uJest: { value: new Vector2() }, uRosnie: { value: 1 }, uOkna: { value: 1 }, uKreska: { value: 1 },
      uZaj: { value: new Vector4(0, 0, 1, 1) }, uZajete: { value: pusta }, uOgolny: { value: 0 }, uWybrana: { value: 0 }, uKolor: { value: new Vector4(1, 1, 1, 1) },
    };
    const mat = (v, f, o = {}) => { const { u, ...z } = o; return new RawShaderMaterial({ glslVersion: GLSL3, vertexShader: v, fragmentShader: f, uniforms: Object.assign({}, this.u, u || {}), ...z }); };
    this.m = {
      teren: mat(V_TEREN, F_TEREN), bud: mat(V_BUD, F_BUD, { side: DoubleSide }), kr: mat(V_KR, F_KR, { transparent: true, depthWrite: false }),
      ul: mat(V_UL, F_UL, { transparent: true, depthWrite: false, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
      woda: mat(V_PL, F_WODA, { side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), ziel: mat(V_PL, F_ZIEL, { side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
      ogolny: mat(V_TEREN, F_TEREN, { u: { uOgolny: { value: 1 } } }), of: mat(V_OF, F_OF, { side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
      slup: mat(V_SL, F_SL, { transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide }), gran: mat(V_LIN, F_LIN, { transparent: true, depthWrite: false }), rzeki: mat(V_LIN, F_LIN, { transparent: true, depthWrite: false }),
      kurtyna: mat(V_KUR, F_KUR, { transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, u: { uWysK: { value: 100 }, uMoc: { value: 0 } } }),
    };
    this.kafle = new Map(); this.kolejka = []; this.wDrodze = 0; this.warstwy = { powodz: 0, zabytki: 0, lotnisko: 0 }; this.cele = { powodz: 0, zabytki: 0, lotnisko: 0 };
    this.v = { x: 150, y: -350, d: 2600, a: -28, p: 34 }; this.c = { ...this.v }; this.lot = null; this.oferty = []; this.miejsca = []; this.brudne = true; this.czas = 0; this.ost = 0; this.widoczna = true; this.dziala = true; this.auto = this.o.ruch; this.srFps = 16;
    this.maxKafli = this.maly ? 34 : this.tel ? 48 : 90; this.nZadan = this.maly ? 3 : 5;
    this.gotowa = this.start();
  }
  async start() {
    const b = this.o.dane, f = await Promise.all([fetch(b + "indeks.json").then(r => r.json()), this.gz(b + "teren.bin"), this.gz(b + "przeglad.bin")]);
    this.idx = new Map(f[0].kafle.map(k => [k[0] + "_" + k[1], k])); this.idxW = new Map((f[0].warstwy || []).map(k => [k[0] + "_" + k[1], k[2]]));
    this.terenOgolny(f[1], f[2], f[0]);
    const n = Math.max(1, Math.min(this.maly ? 2 : 3, (navigator.hardwareConcurrency || 4) - 1)); this.prac = [];
    for (let i = 0; i < n; i++) { const w = new Worker(this.o.pracownik); w.onmessage = e => this.przyszlo(e.data); w.wolny = 0; this.prac.push(w); }
    this.sterowanie(); new ResizeObserver(() => this.rozmiar()).observe(this.pole); this.rozmiar();
    new IntersectionObserver(e => { this.widoczna = e[e.length - 1].isIntersecting; if (this.widoczna) this.obudz(); }, { rootMargin: "80px" }).observe(this.pole);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) this.obudz(); });
    const im = new Image(); im.onload = () => { const t = new Texture(im); t.generateMipmaps = true; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.needsUpdate = true; this.u.uSwiatla.value = t; this.brudne = true; this.obudz(); }; im.src = b + "swiatla.webp";
    this.obudz(); return this;
  }
  async gz(u) { const r = await fetch(u); if (!r.ok) throw new Error(u); let b = await r.arrayBuffer(); const h = new Uint8Array(b); if (h[0] === 0x1f && h[1] === 0x8b) b = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer(); return b; }
  terenOgolny(b, w, idx) {
    const [x0, y0, nx, ny] = new Int32Array(b, 0, 4), D = new Int16Array(b, 16), K = idx.krok, H = this.H = new Float32Array(nx * ny); let q = 0;
    for (let j = 0; j < ny; j++) { let s = j ? H[(j - 1) * nx] * 10 : 0; for (let i = 0; i < nx; i++) { s += D[q++]; H[j * nx + i] = s / 10; } }
    this.siatka = { x0, y0, nx, ny, K }; const P = new Float32Array(nx * ny * 4), N = new Int8Array(nx * ny * 4), I = new Uint32Array((nx - 1) * (ny - 1) * 6); let k = 0;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const g = j * nx + i, h = (a, c) => H[ogr(c, 0, ny - 1) * nx + ogr(a, 0, nx - 1)], dx = (h(i + 1, j) - h(i - 1, j)) / (2 * K), dy = (h(i, j + 1) - h(i, j - 1)) / (2 * K), l = 127 / Math.hypot(dx * 2, dy * 2, 1);
      P[g * 4] = x0 + i * K; P[g * 4 + 1] = H[g] - 6; P[g * 4 + 2] = -(y0 + j * K); N[g * 4] = -dx * 2 * l; N[g * 4 + 1] = l; N[g * 4 + 2] = dy * 2 * l;
      if (i < nx - 1 && j < ny - 1) { I[k++] = g; I[k++] = g + 1; I[k++] = g + nx + 1; I[k++] = g; I[k++] = g + nx + 1; I[k++] = g + nx; }
    }
    const G = new BufferGeometry(); G.setAttribute("position", new BufferAttribute(P, 4)); G.setAttribute("normal", new BufferAttribute(N, 4, true)); G.setIndex(new BufferAttribute(I, 1)); G.boundingSphere = new Sphere(new Vector3(), 2e5);
    this.u.uObszar.value.set(x0, y0, (nx - 1) * K, (ny - 1) * K);
    // które kafle są już wczytane (teren ogólny ustępuje dokładnemu)
    const Z = this.zaj = { x: -25, y: -35, w: 64, h: 64 }; Z.d = new Uint8Array(Z.w * Z.h); Z.t = new DataTexture(Z.d, Z.w, Z.h, RedFormat, UnsignedByteType); Z.t.needsUpdate = true; this.u.uZajete.value = Z.t; this.u.uZaj.value.set(Z.x, Z.y, Z.w, Z.h);
    // przegląd warstw dla widoku z daleka
    const W = new Uint32Array(w, 0, 2), m = new Uint8Array(w, 8), A = new Uint8Array(W[0] * W[1] * 4), B = new Uint8Array(W[0] * W[1] * 4);
    for (let y = 0; y < W[1]; y++) for (let x = 0; x < W[0]; x++) { const v = m[y * W[0] + x]; if (!v) continue; const g = ((W[1] - 1 - y) * W[0] + x) * 4; for (let c = 0; c < 4; c++) if (v & (1 << c)) A[g + c] = 255; const s = v & 48; if (s) { B[g] = 255; if (s >= 32) B[g + 1] = 255; if (s === 48) B[g + 2] = 255; } }
    const tx = (a) => { const t = new DataTexture(a, W[0], W[1], RGBAFormat); t.magFilter = t.minFilter = LinearFilter; t.needsUpdate = true; return t; };
    const M = this.m.ogolny.uniforms; this.p1 = tx(A); this.p2 = tx(B); M.uM1 = { value: this.p1 }; M.uM2 = { value: this.p2 }; M.uKafel = { value: this.u.uObszar.value }; M.uJest = { value: new Vector2(1, 1) };
    const msh = new Mesh(G, this.m.ogolny); msh.frustumCulled = false; msh.renderOrder = -10; this.sc.add(msh);
    const linie = (L, kolor, mt, dy) => { const V = []; for (const l of L) for (let i = 1; i < l.length; i++) { const [a, c] = [l[i - 1], l[i]], n = Math.max(1, Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]) / 300)); for (let s = 0; s < n; s++) for (const t of [s / n, (s + 1) / n]) { const x = mieszaj(a[0], c[0], t), y = mieszaj(a[1], c[1], t); V.push(x, this.wys(x, y) + dy, -y); } } const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(V), 3)); mt.uniforms.uKolor = { value: new Vector4(...kolor) }; const o = new LineSegments(g, mt); o.frustumCulled = false; o.renderOrder = 6; this.sc.add(o); return o; };
    this.lGran = linie(idx.granice.map(g => g[1]), [.86, .68, .40, .55], this.m.gran, 14); this.lRz = linie(idx.rzeki, [.36, .52, .62, .5], this.m.rzeki, 2);
  }
  wys(x, y) { const s = this.siatka; if (!s) return 210; let u = ogr((x - s.x0) / s.K, 0, s.nx - 1.001), v = ogr((y - s.y0) / s.K, 0, s.ny - 1.001); const i = Math.floor(u), j = Math.floor(v); u -= i; v -= j; const H = this.H, n = s.nx, a = j * n + i; return (H[a] * (1 - u) + H[a + 1] * u) * (1 - v) + (H[a + n] * (1 - u) + H[a + n + 1] * u) * v; }
  wysD(x, y) { const k = this.kafle.get(Math.floor(x / S) + "_" + Math.floor(y / S)); if (!k || !k.siatka) return this.wys(x, y); const { N, h } = k.siatka, u = ogr((x - k.i * S) / S * (N - 1), 0, N - 1.001), v = ogr((y - k.j * S) / S * (N - 1), 0, N - 1.001), i = Math.floor(u), j = Math.floor(v), a = j * N + i, p = u - i, q = v - j; return ((h[a] * (1 - p) + h[a + 1] * p) * (1 - q) + (h[a + N] * (1 - p) + h[a + N + 1] * p) * q) / 10; }

  /* kafle */
  potrzebne() {
    const c = this.c, R = [], zas = c.d > 24000 ? 0 : ogr(c.d * 2.1 + 1500, 2600, this.maly ? 7000 : 11000), kier = c.a * RAD, wp = c.d * .55 * Math.cos(c.p * RAD), fx = c.x + Math.sin(kier) * wp, fy = c.y + Math.cos(kier) * wp;
    if (zas) for (let i = Math.floor((fx - zas) / S); i <= Math.floor((fx + zas) / S); i++) for (let j = Math.floor((fy - zas) / S); j <= Math.floor((fy + zas) / S); j++) {
      const id = i + "_" + j; if (!this.idx.has(id)) continue; const x = (i + .5) * S, y = (j + .5) * S, d1 = Math.hypot(x - c.x, y - c.y), d = Math.min(d1, Math.hypot(x - fx, y - fy)); if (d > zas) continue;
      const bok = (x - this.u.uOko.value.x) * Math.sin(kier) + (y + this.u.uOko.value.z) * Math.cos(kier); if (bok < -S * 1.2) continue; R.push([d, id, i, j]);
    }
    R.sort((a, b) => a[0] - b[0]); return R.slice(0, this.maxKafli);
  }
  zaplanuj() {
    if (!this.prac) return; const R = this.potrzebne(), chce = new Set(R.map(r => r[1]));
    for (const [id, k] of this.kafle) if (!chce.has(id)) { k.nieuz = (k.nieuz || 0) + 1; if (k.stan === 2 && (k.nieuz > 40 || this.kafle.size > this.maxKafli * 1.35)) this.usun(id, k); } else k.nieuz = 0;
    for (const [d, id, i, j] of R) { let k = this.kafle.get(id); if (k) { k.dal = d; continue; } if (this.wDrodze >= this.nZadan) break; this.kafle.set(id, k = { i, j, stan: 1, dal: d }); this.zlec(id, k); }
    if (Object.values(this.cele).some(Boolean)) for (const [d, id] of R) { const k = this.kafle.get(id); if (!k || k.stan !== 2 || k.maska || !this.idxW.has(id)) continue; if (this.wDrodze >= this.nZadan) break; k.maska = 1; this.wDrodze++; this.pracownik().postMessage({ maska: true, id, M: 512, url: this.o.dane + "w_" + id + ".bin" }); }
  }
  pracownik() { let w = this.prac[0]; for (const p of this.prac) if (p.wolny < w.wolny) w = p; w.wolny++; return w; }
  zlec(id, k) { this.wDrodze++; const pkt = this.oferty.filter(o => !o.obrys && Math.floor(o.x / S) === k.i && Math.floor(o.y / S) === k.j).map(o => [o.id, (o.x - (k.i + .5) * S) * 10, (o.y - (k.j + .5) * S) * 10]); this.pracownik().postMessage({ id, url: this.o.dane + id + ".bin", punkty: pkt.length ? pkt : null }); }
  przyszlo(w) {
    this.wDrodze--; for (const p of this.prac) if (p.wolny) { p.wolny--; break; }
    const k = this.kafle.get(w.id); if (!k) return this.obudz();
    if (w.maska) { if (w.blad) return; const tx = a => { const t = new DataTexture(a, 512, 512, RGBAFormat); t.minFilter = t.magFilter = LinearFilter; t.wrapS = t.wrapT = ClampToEdgeWrapping; t.needsUpdate = true; return t; }; k.mGot = true; k.m1 = w.A && tx(w.A); k.m2 = w.B && tx(w.B); this.brudne = true; return this.obudz(); }
    if (w.blad) { this.kafle.delete(w.id); this.idx.delete(w.id); return this.obudz(); }
    const g = k.g = new Group(); g.position.set((k.i + .5) * S, 0, -(k.j + .5) * S); g.scale.setScalar(.1); g.updateMatrixWorld(true); g.matrixAutoUpdate = false; k.siatka = w.siatka; k.czas = this.czas; k.mGot = !this.idxW.has(w.id); k.start = w.B.start; k.startK = w.B.startK; k.nb = w.B.start.length - 1; k.geo = [];
    const kula = new Sphere(new Vector3(0, (w.T.mn + w.B.maxY) / 2 || 0, 0), Math.hypot(14300, Math.max(400, (w.B.maxY - w.T.mn) / 2 || 400)));
    const geo = (atr, I) => { const q = new BufferGeometry(); for (const n in atr) q.setAttribute(n, atr[n]); q.setIndex(new BufferAttribute(I, 1)); q.boundingSphere = kula; k.geo.push(q); return q; };
    const przed = (m, mt) => { m.onBeforeRender = () => { const u = mt.uniforms; if (k.mGot) { u.uM1.value = k.m1 || this.pusta; u.uM2.value = k.m2 || this.pusta; u.uJest.value.set(k.m1 ? 1 : 0, k.m2 ? 1 : 0); u.uKafel.value.set(k.i * S, k.j * S, S, S); } else { u.uM1.value = this.p1; u.uM2.value = this.p2; u.uJest.value.set(1, 1); u.uKafel.value.copy(this.u.uObszar.value); } u.uRosnie.value = this.o.ruch ? gladko(ogr((this.czas - k.czas) / 1.1, 0, 1)) : 1; mt.uniformsNeedUpdate = true; }; m.matrixAutoUpdate = false; g.add(m); m.updateMatrixWorld(true); return m; };
    przed(new Mesh(geo({ position: new BufferAttribute(w.T.P, 4), normal: new BufferAttribute(w.T.No, 4, true) }, w.T.I), this.m.teren), this.m.teren);
    if (w.Z.I.length) przed(new Mesh(geo({ position: new BufferAttribute(w.Z.P, 4) }, w.Z.I), this.m.ziel), this.m.ziel).renderOrder = 1;
    if (w.W.I.length) przed(new Mesh(geo({ position: new BufferAttribute(w.W.P, 4) }, w.W.I), this.m.woda), this.m.woda).renderOrder = 2;
    if (w.U.I.length) przed(new Mesh(geo({ position: new BufferAttribute(w.U.P, 4), aA: new BufferAttribute(w.U.A, 4, true) }, w.U.I), this.m.ul), this.m.ul).renderOrder = 3;
    if (w.B.I.length) { const P = new BufferAttribute(w.B.P, 4), A = new BufferAttribute(w.B.A, 4, true); k.mb = przed(new Mesh(geo({ position: P, aA: A }, w.B.I), this.m.bud), this.m.bud); k.mk = przed(new LineSegments(geo({ position: P, aA: A }, w.B.K), this.m.kr), this.m.kr); k.mk.renderOrder = 4;
      for (const id in w.B.trafienia) this.budynekOferty(id, w.B.trafienia[id], P, A, w.B.I.subarray(w.B.start[w.B.trafienia[id].b], w.B.start[w.B.trafienia[id].b + 1]), k); }
    k.stan = 2; this.sc.add(g); this.zaj.d[(k.j - this.zaj.y) * this.zaj.w + k.i - this.zaj.x] = 255; this.zaj.t.needsUpdate = true; this.brudne = true; this.obudz();
  }
  usun(id, k) { this.kafle.delete(id); if (k.g) { this.sc.remove(k.g); k.geo.forEach(g => g.dispose()); } k.m1 && k.m1.dispose(); k.m2 && k.m2.dispose(); for (const o of this.oferty) if (o.kafel === k) { if (o.bryla) { this.sc.remove(o.bryla); o.bryla.geometry.dispose(); o.bryla = null; } o.kafel = null; } this.zaj.d[(k.j - this.zaj.y) * this.zaj.w + k.i - this.zaj.x] = 0; this.zaj.t.needsUpdate = true; this.brudne = true; }

  /* oferty */
  ustawOferty(L) {
    for (const o of this.oferty) { o.el.remove(); o.slup && this.sc.remove(o.slup); o.bryla && this.sc.remove(o.bryla); }
    this.oferty = L.map(q => { const o = { ...q, id: String(q.id) }; o.el = document.createElement("button"); o.el.type = "button"; o.el.className = "m3-oferta"; o.el.setAttribute("aria-label", q.opis || q.etykieta); const s = document.createElement("span"); s.textContent = q.etykieta; o.el.appendChild(s); o.el.addEventListener("click", e => { e.stopPropagation(); this.wybierz(o.id); }); this.etyk.appendChild(o.el);
      const g = new BufferGeometry(), h = 1, b = 1; g.setAttribute("position", new BufferAttribute(new Float32Array([-b, 0, 0, b, 0, 0, b, h, 0, -b, h, 0]), 3)); g.setAttribute("uv", new BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.boundingSphere = new Sphere(new Vector3(), 1e5); const m = o.slup = new Mesh(g, this.m.slup); m.frustumCulled = false; m.renderOrder = 8; m.onBeforeRender = () => { this.m.slup.uniforms.uWybrana.value = o.id === this.wybrana ? 1 : 0; this.m.slup.uniformsNeedUpdate = true; }; this.sc.add(m); o.szczyt = 12; if (o.obrys) this.wlasnaBryla(o); return o; });
    this.pokazOferty = true; for (const [id, k] of this.kafle) if (this.oferty.some(o => !o.obrys && Math.floor(o.x / S) === k.i && Math.floor(o.y / S) === k.j)) this.usun(id, k); this.brudne = true; this.obudz();
  }
  budynekOferty(id, t, P, A, I, k) { const o = this.oferty.find(q => q.id === id); if (!o) return; const g = new BufferGeometry(); g.setAttribute("position", P); g.setAttribute("aA", A); g.setIndex(new BufferAttribute(I, 1)); g.boundingSphere = new Sphere(new Vector3(), 1e6); const m = new Mesh(g, this.m.of); m.position.copy(k.g.position); m.scale.setScalar(.1); this.dodajBryle(o, m); o.kafel = k; o.szczyt = t.h / 10; o.grunt = t.g / 10; }
  dodajBryle(o, m) { m.frustumCulled = false; m.renderOrder = 5; m.onBeforeRender = () => { this.m.of.uniforms.uWybrana.value = o.id === this.wybrana ? 1 : 0; this.m.of.uniformsNeedUpdate = true; }; o.bryla = m; this.sc.add(m); }
  wlasnaBryla(o) { // budynek, którego nie ma jeszcze na mapie: obrys z programu (metry względem punktu oferty) i wysokość
    const h = o.wysokosc || 9, n = o.obrys.length, P = [], A = [], I = []; o.obrys.forEach(([x, y]) => { P.push(x, 0, -y, 0, x, h, -y, 0); A.push(0, 0, 0, 0, 255, 0, 0, 0); }); for (let i = 0; i < n; i++) { const j = (i + 1) % n; I.push(i * 2, j * 2, i * 2 + 1, j * 2, j * 2 + 1, i * 2 + 1); } for (let i = 1; i < n - 1; i++) I.push(1, i * 2 + 1, (i + 1) * 2 + 1);
    const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(P), 4)); g.setAttribute("aA", new BufferAttribute(new Uint8Array(A), 4, true)); g.setIndex(I); g.boundingSphere = new Sphere(new Vector3(), 1e6); const m = new Mesh(g, this.m.of); m.position.set(o.x, this.wys(o.x, o.y), -o.y); this.dodajBryle(o, m); o.szczyt = h; o.wlasna = true;
  }
  wybierz(id, lec = true) { this.wybrana = id; const o = this.oferty.find(q => q.id === id); for (const q of this.oferty) q.el.classList.toggle("wyb", q === o); if (o && lec) this.lec({ x: o.x, y: o.y, d: 420, p: 32 }); this.o.naWybor && this.o.naWybor(o || null); this.brudne = true; this.obudz(); }

  /* nazwy miejsc */
  ustawMiejsca(L) { this.miejsca = L.map(([nazwa, x, y, r]) => { const el = document.createElement("span"); el.className = "m3-nazwa r" + r; el.textContent = nazwa; this.etyk.appendChild(el); return { nazwa, x, y, r, el, a: 0 }; }); this.brudne = true; }
  ustawKadr(przes, strefy, dol = 0) { this.przes = przes; this.przesY = dol; this.strefy = strefy; this.brudne = true; this.obudz(); }
  warstwa(id, tak) { this.cele[id] = tak ? 1 : 0; if (tak) { const k = { powodz: "x", zabytki: "y", lotnisko: "z" }[id]; this.u.uFala.value[k] = this.o.ruch ? 0 : 1e6; this.fale = this.fale || {}; this.fale[id] = this.czas; this.u.uSrodek.value.set(this.c.x, this.c.y); } this.obudz(); }

  /* granica dzielnicy albo gminy: złota kurtyna światła. L = [x, y, x, y, …] w metrach, null = zgaś */
  granica(L) {
    if (this.kur) { this.sc.remove(this.kur); this.kur.geometry.dispose(); this.kur = null; } this.brudne = true; this.obudz(); if (!L) return;
    const P = [], I = [], n = L.length / 2; let k = 0;
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, x = L[i * 2], y = L[i * 2 + 1], dx = L[j * 2] - x, dy = L[j * 2 + 1] - y, m = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 160)); for (let s = 0; s < m; s++) { const a = x + dx * s / m, b = y + dy * s / m, h = this.wys(a, b) + 1; P.push(a, h, -b, 0, a, h, -b, 1); k++; } }
    for (let i = 0; i < k; i++) { const j = (i + 1) % k; I.push(i * 2, j * 2, i * 2 + 1, j * 2, j * 2 + 1, i * 2 + 1); }
    const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(P), 4)); g.setIndex(new BufferAttribute(new Uint32Array(I), 1)); g.boundingSphere = new Sphere(new Vector3(), 1e6);
    const m = this.kur = new Mesh(g, this.m.kurtyna); m.frustumCulled = false; m.renderOrder = 7; this.kurOd = this.czas; this.sc.add(m);
  }

  /* kamera */
  lec(c, czas) { const z = { ...this.v }, k = { ...this.v, ...c }; k.a = z.a + ((((k.a - z.a) % 360) + 540) % 360) - 180; this.auto = false; this.v = k; if (!this.o.ruch) { this.c = { ...k }; this.lot = null; } else { const l = Math.hypot(k.x - z.x, k.y - z.y); this.lot = { z: { ...this.c }, k, t: 0, T: czas || ogr(1.3 + Math.log2(1 + l / 900) * .55 + Math.abs(Math.log2(k.d / this.c.d)) * .22, 1.3, 4.6), garb: Math.max(0, Math.log2((l * .62 + 1) / Math.max(this.c.d, k.d))) }; } this.obudz(); }
  przerwij() { if (this.lot) { this.v = { ...this.c }; this.lot = null; } this.auto = false; }
  ogranicz() { const v = this.v, s = this.siatka; v.d = ogr(v.d, 160, 62000); v.p = ogr(v.p, v.d > 9000 ? mieszaj(18, 48, ogr((v.d - 9000) / 30000, 0, 1)) : 12, 88); if (s) { v.x = ogr(v.x, -30000, 47000); v.y = ogr(v.y, -49000, 28000); } }
  przesun(dx, dy) { const v = this.v, m = v.d * this.pxNaM, a = v.a * RAD, k = 1 / Math.max(.32, Math.sin(v.p * RAD)); const u = -dx * m, w = dy * m * k; v.x += u * Math.cos(a) + w * Math.sin(a); v.y += -u * Math.sin(a) + w * Math.cos(a); }
  promien(px, py) { const r = this.plotno.getBoundingClientRect(), k = this.kam, v = new Vector3((px - r.left) / r.width * 2 - 1, 1 - (py - r.top) / r.height * 2, .5).unproject(k).sub(k.position).normalize(); if (v.y > -.02) return null; const h = this.wysD(this.c.x, this.c.y), t = (h - k.position.y) / v.y; return t > 0 && t < this.c.d * 6 ? [k.position.x + v.x * t, -(k.position.z + v.z * t)] : null; }
  zoom(f, px, py) { const p = px == null ? null : this.promien(px, py), v = this.v, d = ogr(v.d * f, 160, 62000), g = d / v.d; if (p) { v.x = p[0] + (v.x - p[0]) * g; v.y = p[1] + (v.y - p[1]) * g; } v.d = d; }
  sterowanie() {
    const el = this.pole, P = new Map(); let ost = null, tryb = null; this.pelny = false;
    const pol = () => { const q = [...P.values()]; return { x: (q[0].x + q[1].x) / 2, y: (q[0].y + q[1].y) / 2, l: Math.hypot(q[0].x - q[1].x, q[0].y - q[1].y), k: Math.atan2(q[1].y - q[0].y, q[1].x - q[0].x) }; };
    const cel = this.plotno;
    cel.addEventListener("pointerdown", e => { cel.setPointerCapture(e.pointerId); P.set(e.pointerId, { x: e.clientX, y: e.clientY }); this.przerwij(); tryb = e.button === 2 || e.ctrlKey || e.shiftKey ? "obrot" : "ruch"; ost = P.size === 2 ? pol() : null; this.klik = { x: e.clientX, y: e.clientY }; el.classList.add("m3-trzyma"); });
    cel.addEventListener("pointermove", e => {
      const p = P.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
      if (P.size >= 2) { const n = pol(); if (ost) { this.przesun(n.x - ost.x, (n.y - ost.y) * .55); this.v.p = ogr(this.v.p + (n.y - ost.y) * .10, 12, 88); this.zoom(ost.l / Math.max(20, n.l), n.x, n.y); let k = (n.k - ost.k) / RAD; if (k > 180) k -= 360; if (k < -180) k += 360; this.v.a -= k; } ost = n; }
      else if (tryb === "obrot") { this.v.a += dx * .28; this.v.p += dy * .22; }
      else if (e.pointerType === "touch" && !this.pelny) { this.v.a += dx * .30; } // na stronie palec w bok obraca, w pionie przewija stronę
      else this.przesun(dx, dy);
      this.ogranicz(); this.obudz();
    });
    const kon = e => { P.delete(e.pointerId); ost = P.size === 2 ? pol() : null; if (!P.size) el.classList.remove("m3-trzyma"); };
    cel.addEventListener("pointerup", kon); cel.addEventListener("pointercancel", kon); cel.addEventListener("contextmenu", e => e.preventDefault());
    cel.addEventListener("dblclick", e => { this.przerwij(); this.zoom(.5, e.clientX, e.clientY); this.ogranicz(); this.obudz(); });
    cel.addEventListener("wheel", e => { if (!this.pelny && !e.ctrlKey && !e.metaKey) { this.o.naPodpowiedz && this.o.naPodpowiedz(); return; } e.preventDefault(); this.przerwij(); this.zoom(Math.exp(ogr(e.deltaY * (e.deltaMode ? 24 : 1), -240, 240) * (e.ctrlKey && Math.abs(e.deltaY) < 30 ? .012 : .0016)), e.clientX, e.clientY); this.ogranicz(); this.obudz(); }, { passive: false });
    el.addEventListener("keydown", e => { if (e.target !== el) return; const k = { ArrowLeft: [70, 0], ArrowRight: [-70, 0], ArrowUp: [0, 70], ArrowDown: [0, -70] }[e.key]; if (k) { this.przerwij(); this.przesun(...k); } else if (e.key === "+" || e.key === "=") { this.przerwij(); this.zoom(.72); } else if (e.key === "-") { this.przerwij(); this.zoom(1.38); } else return; e.preventDefault(); this.ogranicz(); this.obudz(); });
  }
  ustawPelny(t) { this.pelny = t; this.plotno.style.touchAction = t ? "none" : "pan-y"; this.rozmiar(); }
  rozmiar() { const w = this.pole.clientWidth, h = this.pole.clientHeight; if (!w || !h) return; this.w = w; this.h = h; this.r.setPixelRatio(this.dpr); this.r.setSize(w, h, false); this.kam.aspect = w / h; this.kam.fov = w / h < .8 ? 50 : 38; this.kam.updateProjectionMatrix(); this.pxNaM = 2 * Math.tan(this.kam.fov * RAD / 2) / h; this.u.uPx.value = 2 * Math.tan(this.kam.fov * RAD / 2) / (h * this.dpr) * 1.0 * this.dpr; this.brudne = true; this.obudz(); }

  /* pętla */
  obudz() { if (!this.raf && this.dziala) this.raf = requestAnimationFrame(t => this.klatka(t)); }
  klatka(t) {
    this.raf = 0; if (!this.widoczna || document.hidden || !this.siatka) { this.ost = 0; return; } const dt = this.ost ? Math.min(.1, (t - this.ost) / 1000) : .016; this.ost = t; this.czas += dt; const c = this.c, v = this.v; let ruch = false;
    if (this.lot) { const l = this.lot; l.t = Math.min(1, l.t + dt / l.T); const e = l.t < .5 ? 4 * l.t ** 3 : 1 - (-2 * l.t + 2) ** 3 / 2, m = Math.sin(Math.PI * e) * l.garb; c.d = Math.exp(mieszaj(Math.log(l.z.d), Math.log(l.k.d), e) + m * Math.LN2 * .85); c.x = mieszaj(l.z.x, l.k.x, e); c.y = mieszaj(l.z.y, l.k.y, e); c.a = mieszaj(l.z.a, l.k.a, e); c.p = mieszaj(l.z.p, l.k.p, e) + Math.sin(Math.PI * e) * Math.min(14, l.garb * 6); if (l.t >= 1) { this.lot = null; this.v = { ...l.k }; } ruch = true; }
    else { if (this.auto) { v.a += dt * 1.5; ruch = true; } const k = 1 - Math.exp(-dt * 9); for (const q of ["x", "y", "a", "p"]) { const r = v[q] - c[q]; if (Math.abs(r) > (q === "x" || q === "y" ? c.d * .0002 : .01)) { c[q] += r * k; ruch = true; } else c[q] = v[q]; } const ld = Math.log(v.d / c.d); if (Math.abs(ld) > .0005) { c.d *= Math.exp(ld * k); ruch = true; } else c.d = v.d; }
    const zaj = this.zaplanujCo = (this.zaplanujCo || 0) + dt; if (zaj > .16) { this.zaplanujCo = 0; this.zaplanuj(); }
    const W = this.u.uWar.value, F = this.u.uFala.value; for (const [id, k] of [["powodz", "x"], ["zabytki", "y"], ["lotnisko", "z"]]) { const r = this.cele[id] - W[k]; if (Math.abs(r) > .004) { W[k] += r * (1 - Math.exp(-dt * 7)); ruch = true; } else W[k] = this.cele[id]; if (this.cele[id] && F[k] < 9e4) { F[k] = Math.min(1e5, F[k] + dt * Math.max(c.d * 1.1, F[k] * 2.4)); ruch = true; } }
    let rosnie = !!this.kur && this.czas - this.kurOd < 1.8; for (const k of this.kafle.values()) if (k.czas !== undefined && this.czas - k.czas < 1.2) rosnie = true;
    const woda = this.o.ruch && c.d < 9000; const rys = ruch || rosnie || this.brudne || woda || this.wybrana;
    if (rys) { if (ruch || rosnie || this.brudne || (this.co = (this.co || 0) + dt) > .04) { this.co = 0; this.brudne = false; this.rysuj(); if (ruch) this.jakosc(dt); } }
    if (ruch || rosnie || woda || this.wybrana || this.wDrodze || this.brudne) this.obudz(); else if (!this.czeka) { this.czeka = setTimeout(() => { this.czeka = 0; this.zaplanuj(); if (this.wDrodze) this.obudz(); }, 200); }
  }
  jakosc(dt) { this.srFps = this.srFps * .95 + dt * 1000 * .05; if (this.czas - (this.zmJ || 0) < 2.5) return; if (this.srFps > 30 && this.dpr > .8) { this.dpr = Math.max(.8, this.dpr * .82); this.maxKafli = Math.max(18, Math.round(this.maxKafli * .82)); this.zmJ = this.czas; this.srFps = 20; this.rozmiar(); } }
  ustawKamere() {
    const c = this.c, k = this.kam, p = c.p * RAD, a = c.a * RAD, h = this.wysD(c.x, c.y), r = Math.cos(p) * c.d; let ox = c.x - Math.sin(a) * r, oy = c.y - Math.cos(a) * r, oz = h + Math.sin(p) * c.d; oz = Math.max(oz, this.wysD(ox, oy) + 45);
    k.position.set(ox, oz, -oy); k.up.set(0, 1, 0); k.lookAt(c.x, h + Math.min(40, c.d * .02), -c.y); { const cx = this.o.ruch ? mieszaj(this.przX || 0, this.przes || 0, .09) : this.przes || 0; if (Math.abs(cx - (this.przX || 0)) > .3) this.brudne = true; this.przX = Math.abs(cx - (this.przes || 0)) < .5 ? this.przes || 0 : cx; const cy = this.o.ruch ? mieszaj(this.przY || 0, this.przesY || 0, .09) : this.przesY || 0; if (Math.abs(cy - (this.przY || 0)) > .3) this.brudne = true; this.przY = Math.abs(cy - (this.przesY || 0)) < .5 ? this.przesY || 0 : cy; if (this.przX || this.przY) k.setViewOffset(this.w, this.h, -this.przX, this.przY, this.w, this.h); else if (k.view && k.view.enabled) k.clearViewOffset(); } k.near = Math.max(4, c.d * .03); k.far = Math.max(16000, c.d * 9); k.updateProjectionMatrix(); k.updateMatrixWorld(true);
    const u = this.u; u.uOko.value.copy(k.position); u.uOdl.value = c.d; u.uMgla.value = c.d < 9000 ? 5200 + c.d * 2.0 : 23200 + (c.d - 9000) * 3.4; u.uCzas.value = this.czas; u.uOkna.value = ogr(1.35 - c.d / 2600, 0, 1); u.uKreska.value = c.d < 900 ? 1 : ogr(1.12 - (c.d - 900) / 4200, 0, 1) * .82;
  }
  rysuj() {
    this.ustawKamere(); const c = this.c, oko = this.kam.position;
    for (const k of this.kafle.values()) { if (!k.mb) continue; const d = Math.hypot((k.i + .5) * S - oko.x, (k.j + .5) * S + oko.z), u = d < 3400 ? 1 : d < 5200 ? .62 : d < 8000 ? .34 : .18, n = Math.max(1, Math.floor(k.nb * u)); k.mb.geometry.setDrawRange(0, k.start[n]); k.mb.visible = c.d < 26000; k.mk.visible = d < c.d * 1.5 + 2200 && c.d < 7000; if (k.mk.visible) k.mk.geometry.setDrawRange(0, k.startK[n]); }
    if (this.kur) { const q = this.o.ruch ? ogr((this.czas - this.kurOd) / 1.6, 0, 1) : 1; this.m.kurtyna.uniforms.uMoc.value = gladko(q); this.m.kurtyna.uniforms.uWysK.value = ogr(c.d * .055, 40, 900) * gladko(q); }
    this.lRz.visible = c.d > 9000; this.lGran.visible = c.d > 4500; this.m.gran.uniforms.uKolor.value.w = ogr((c.d - 4500) / 9000, 0, .6);
    for (const o of this.oferty) { const h = o.wlasna ? this.wys(o.x, o.y) : (o.grunt != null && o.kafel ? o.grunt : this.wysD(o.x, o.y)); o.z = h; if (o.wlasna) o.bryla.position.y = this.wysD(o.x, o.y); const s = o.slup; s.visible = this.pokazOferty; if (o.bryla) o.bryla.visible = this.pokazOferty; const sk = Math.hypot(o.x - oko.x, h - oko.y, -o.y - oko.z); s.position.set(o.x, h, -o.y); o.baza = o.szczyt + Math.max(26, sk * .075); s.scale.set(Math.max(2.2, sk * .0042), o.baza * (o.dl || 1), 1); s.updateMatrixWorld(); }
    this.r.render(this.sc, this.kam); this.napisy(); this.o.naRuch && this.o.naRuch(c);
  }
  napisy() {
    const c = this.c, w = this.w, h = this.h, V = new Vector3(), zaj = this.strefy ? this.strefy.slice() : []; const rz = (x, y, z) => { V.set(x, z, -y).project(this.kam); return V.z < 1 && Math.abs(V.x) < 1.05 && Math.abs(V.y) < 1.05 ? [(V.x + 1) / 2 * w, (1 - V.y) / 2 * h] : null; };
    /* ceny: bliższa stoi niżej, a gdy dwie na siebie wchodzą, dalsza dostaje dłuższy promień i staje nad nią */
    const ceny = this.oferty.map(o => [o, this.pokazOferty && o.baza && rz(o.x, o.y, o.z + o.baza * .86)]).sort((a, b) => (b[1] ? b[1][1] : 0) - (a[1] ? a[1][1] : 0)), pola = [];
    for (const [o, p] of ceny) {
      let dl = 1; const kry = p && this.strefy && this.strefy.some(b => p[0] > b[0] - 30 && p[0] < b[2] + 30 && p[1] > b[1] && p[1] < b[3] + 40); o.el.style.display = p && !kry ? "" : "none";
      if (p && !kry) { const sz = o.sz || (o.sz = o.el.offsetWidth), y0 = p[1]; for (let k = 0; k < 6; k++) { const b = pola.find(b => p[0] - sz / 2 < b[2] && p[0] + sz / 2 > b[0] && p[1] - 44 < b[3] && p[1] > b[1]); if (!b) break; p[1] = b[1] - 1; }
        if (p[1] < y0) { const q = rz(o.x, o.y, o.z); if (q) dl = Math.min(4, 1 + (y0 - p[1]) / Math.max(8, q[1] - y0) * .9); }
        pola.push([p[0] - sz / 2 - 6, p[1] - 40, p[0] + sz / 2 + 6, p[1]]); o.el.style.transform = `translate(-50%,-100%) translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px)`; o.el.style.zIndex = Math.round(y0) + 10; zaj.push([p[0] - sz / 2 - 6, p[1] - 44, p[0] + sz / 2 + 6, y0 + 4]); }
      if (Math.abs((o.dl || 1) - dl) > .02) { o.dl = dl; this.brudne = true; }
    }
    const kol = a => zaj.some(b => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]);
    for (const m of this.miejsca) { // r: 0 miasto, 1 miasteczko, 2 dzielnica, 3 gmina, 4 punkt
      let t = m.r === 0 ? c.d > 15000 : m.r === 1 ? c.d > 2200 : m.r === 2 ? c.d > 1500 && c.d < 15500 : m.r === 3 ? c.d > 2200 && c.d < (this.maly ? 26000 : 46000) : c.d < 6500; let p = null;
      if (t) { p = rz(m.x, m.y, this.wys(m.x, m.y) + (m.r === 4 ? 70 : 30)); if (p) { const dl = Math.hypot(m.x - this.kam.position.x, m.y + this.kam.position.z); if (dl > this.u.uMgla.value * 1.15) p = null; } }
      if (p) { const sz = m.sz || (m.sz = m.el.offsetWidth), wy = m.r < 2 ? 22 : 17, b = [p[0] - sz / 2 - 8, p[1] - wy, p[0] + sz / 2 + 8, p[1] + 6]; if (b[1] < 0 || kol(b)) p = null; else zaj.push(b); }
      if (p) m.el.style.transform = `translate(-50%,-100%) translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px)`; const a = p ? 1 : 0; if (a !== m.a) { m.a = a; m.el.classList.toggle("wid", !!a); }
    }
  }
}
