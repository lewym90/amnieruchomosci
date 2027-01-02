/* Mapa 3D AM Nieruchomości: Kraków i cztery powiaty.
   Własny silnik na three.js. Dane: budynki OpenStreetMap i wysokości z rejestrów państwowych,
   rzeźba terenu z pomiarów laserowych, warstwy z urzędów (opis w docs/MAPA-3D.md).
   Układ: metry od Rynku Głównego, x na wschód, z na południe, y w górę. */
import {
  BufferAttribute, BufferGeometry, Color, DataTexture, DynamicDrawUsage, GLSL3, Group, LinearFilter, LineSegments, Mesh,
  InstancedBufferAttribute, InstancedBufferGeometry, Matrix4, PerspectiveCamera, RawShaderMaterial, RGBAFormat, RGFormat, Scene, Sphere, Texture, UnsignedByteType, Vector2, Vector3, Vector4, WebGLRenderer, WebGLRenderTarget, OrthographicCamera, DepthTexture, UnsignedShortType, DepthFormat, NearestFilter, LessEqualCompare, RedFormat,
  DoubleSide, Points, CustomBlending, SrcAlphaFactor, OneMinusSrcAlphaFactor, OneFactor, ZeroFactor, ClampToEdgeWrapping, LinearMipmapLinearFilter,
} from "three";
import { STYLE } from "./style.js";

/* mieszanie: kanał alfa obrazu mówi, gdzie jest woda (0) i gdzie jej nie ma (1) */
const MIES = { transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: SrcAlphaFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: OneFactor, blendDstAlpha: OneMinusSrcAlphaFactor }, MWODA = { ...MIES, blendSrcAlpha: ZeroFactor }, MBLASK = { ...MIES, blendDst: OneFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor };
const S = 2000, RAD = Math.PI / 180;
const ogr = (x, a, b) => Math.max(a, Math.min(b, x));
const mieszaj = (a, b, t) => a + (b - a) * t;
const gladko = t => t * t * (3 - 2 * t);
const POLA = ["powodz", "zabytki", "lotnisko", "grunt"], BLISKO = 110, DALEKO = 52000;
/* korona drzewa: czubek i cztery pierścienie po siedem punktów */
const DRZEWO = (() => { const p = [0, 1.04, 0], i = [], W = 7, R = [[.27, .94], [.46, .68], [.50, .42], [.34, .20]]; for (const [r, y] of R) for (let k = 0; k < W; k++) p.push(Math.cos(k * 2 * Math.PI / W + y * 3) * r, y, Math.sin(k * 2 * Math.PI / W + y * 3) * r); for (let k = 0; k < W; k++) { const a = 1 + k, b = 1 + (k + 1) % W; i.push(0, b, a); for (let w = 0; w < (R.length - 1) * W; w += W) i.push(a + w, b + w, a + w + W, b + w, b + w + W, a + w + W); } return { p: new BufferAttribute(new Float32Array(p), 3), i: new BufferAttribute(new Uint16Array(i), 1) }; })();
/* z daleka: pięć boków, dwa pierścienie */
const DRZEWKO = (() => { const p = [0, 1.02, 0], i = [], W = 5; for (const [r, y] of [[.47, .68], [.42, .24]]) for (let k = 0; k < W; k++) p.push(Math.cos(k * 2 * Math.PI / W + y * 2) * r, y, Math.sin(k * 2 * Math.PI / W + y * 2) * r); for (let k = 0; k < W; k++) { const a = 1 + k, b = 1 + (k + 1) % W; i.push(0, b, a, a, b, a + W, b, b + W, a + W); } return { p: new BufferAttribute(new Float32Array(p), 3), i: new BufferAttribute(new Uint16Array(i), 1) }; })();
function zwolnij() { this.array = null; } // dane są już w karcie graficznej, kopia w pamięci niepotrzebna

/* ---------- shadery ---------- */
const WSP = `
precision highp float; precision highp sampler2D;
uniform vec3 uOko; uniform vec3 uTlo; uniform float uMgla, uOdl, uCzas; uniform vec4 uWar; uniform vec4 uFala; uniform vec2 uSrodek; uniform sampler2D uSwiatla; uniform vec4 uObszar; uniform sampler2D uPokr; uniform vec4 uZaj; uniform vec3 uSl, uSk, uNi; uniform float uLam, uPrzyg; uniform vec4 uSnop; uniform vec3 uOf; uniform vec3 uPuste[8];
uniform sampler2D uZiem; uniform vec4 uKZ; uniform vec3 uC[14]; uniform vec4 uG, uKa; uniform float uKm, uWl; uniform vec2 uU, uPr;
/* światła zapalają się falą od Rynku: uWl = dokąd już doszła (m) */
float wlacz(vec2 p){ return uLam * smoothstep(uWl, uWl - 900., length(p)); }
`;
/* pokrycie: 1 tam, gdzie stoi dokładne miasto, łagodnie do 0 przy brzegu wczytanych kafli */
const POKR = `
float pokrycie(vec2 p){ return smoothstep(.50, .94, texture(uPokr, (p / 2000. - uZaj.xy) / uZaj.zw).g); }
`;
const MGLA = POKR + `
/* Złota godzina: cienie z mapy głębi widzianej od słońca, zaciemnienie podwórek z mapy wysokości widzianej z góry.
   Obie mapy leżą w świecie, więc przy obracaniu i małych ruchach zostają te same (cienie()). uProb = ile próbek na piksel. */
uniform highp sampler2DShadow uCien; uniform sampler2D uGora; uniform mat4 uMC, uMG; uniform ivec2 uProb; uniform vec4 uTex;
float skraj(vec2 c){ vec2 e = abs(c - .5); return smoothstep(.5, .43, max(e.x, e.y)); }
float cien(vec3 w){ if (uProb.x == 0) return .8; vec3 c = (uMC * vec4(w, 1.)).xyz * .5 + .5; float k = skraj(c.xy); if (k <= 0.) return .82; float s = 0., r = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) * 6.28, n = float(uProb.x); for (int i = 0; i < uProb.x; i++) { float a = float(i) * 2.399 + r, l = sqrt((float(i) + .5) / n) * 2.; s += texture(uCien, vec3(c.xy + vec2(cos(a), sin(a)) * l * uTex.x, c.z - .0001)); } return mix(.82, s / n, k); }
float zakam(vec3 w, float prom){ if (uProb.y == 0) return .86; vec3 c = (uMG * vec4(w, 1.)).xyz * .5 + .5; float k = skraj(c.xy); if (k <= 0.) return .86; float s = 0., sk = max(prom * .5 * uMG[0][0], uTex.y * 1.5), r = fract(sin(dot(gl_FragCoord.xy, vec2(39.346, 11.135))) * 24634.63) * 6.28, n = float(uProb.y); for (int i = 0; i < uProb.y; i++) { float a = float(i) * 2.399 + r, l = sqrt((float(i) + .5) / n), h = texture(uGora, c.xy + vec2(cos(a), sin(a)) * l * sk).r; s += clamp((c.z - h) * uTex.w, 0., 1.) * (1. - l * .55); } return mix(.86, 1. - clamp(s / n * 1.55, 0., .86), k); }
/* naświetlenie filmowe; kolory są naturalne, robi je samo światło. uPrzyg: miasto gaśnie, gdy świeci warstwa */
vec3 filmowo(vec3 x){ x *= uG.z; vec3 y = clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); y = mix(y, y * y * (3. - 2. * y), uG.y); y = max(mix(vec3(dot(y, vec3(.30,.56,.14))), y, uG.x), 0.); return mix(y, vec3(dot(y, vec3(.33))) * vec3(.40,.385,.37) * uPr.x + vec3(.010,.010,.012) + uPr.y * vec3(1.,.97,.92), uPrzyg); }
vec3 dzien(vec3 alb, vec3 n, vec3 w, float prom){ float nl = max(0., dot(n, uSl)), sh = nl > 0. ? cien(w + n * (prom < 12. ? uTex.z : .6)) : 0., ao = zakam(w + vec3(0., .6, 0.), prom); return alb * (uSk * nl * sh + uNi * (.50 + .50 * n.y) * ao + uSk * .10 * max(0., dot(n, normalize(vec3(-uSl.x, .25, -uSl.z)))) * ao); }

vec3 mgla(vec3 c, vec3 w){ float d = distance(uOko, w); float f = 1. - exp(-pow(d / uMgla, 1.7)); c *= 1. - uSnop.w * smoothstep(uSnop.z * .55, uSnop.z * 2.6, distance(vec2(w.x, -w.z), uSnop.xy)); c = mix(c, uTlo, (1. - uKm) * smoothstep(uKa.z, uKa.w, distance(vec2(w.x, -w.z), uKa.xy))); return mix(c, uTlo, clamp(f, 0., 1.)); }
/* cienki złoty krąg na ziemi wokół wybranej oferty i ciepły odblask w środku */
vec3 krag(vec2 p){ if (uSnop.w < .01) return vec3(0.); float d = distance(p, uSnop.xy), r = uSnop.z * .5, f = max(fwidth(d), .15); return (vec3(.95,.74,.40) * (1. - smoothstep(f * .5, f * 1.5, abs(d - r))) + vec3(.34,.23,.10) * smoothstep(r, 0., d)) * uSnop.w * 1.3; }
/* Światło latarni na ziemi i na fasadach: mapa widziana z góry, rysowana razem z cieniami (cienie()). Poza jej zasięgiem gęstość zabudowy */
uniform sampler2D uLampy;
float swiatlo(vec2 p){ return texture(uSwiatla, vec2((p.x - uObszar.x) / uObszar.z, (p.y - uObszar.y) / uObszar.w)).r; }
const vec3 LAMPA = vec3(1., .615, .285);
float lampy(vec3 w){ if (uLam <= 0.) return 0.; vec2 c = (uMG * vec4(w, 1.)).xy * .5 + .5; float k = skraj(c); return mix(swiatlo(vec2(w.x, -w.z)) * .34, k > 0. ? texture(uLampy, c).r : 0., k) * wlacz(vec2(w.x, -w.z)); }
float szum(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec4 h = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + vec2(1., 0.), vec2(127.1, 311.7)), dot(i + vec2(0., 1.), vec2(127.1, 311.7)), dot(i + 1., vec2(127.1, 311.7)))) * 43758.5453); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }
`;
/* Ziemia ze zdjęć satelitarnych (10 m na piksel): x roślinność, y jasność, z ciepło barwy. Z bliska wygładzona i lekko poszarpana, żeby brzegi trawników były naturalne */
const ZIEMIA = `
vec3 zb(vec2 uv){ vec2 s = vec2(textureSize(uZiem, 0)), q = uv * s - .5, f = fract(q), i = floor(q), f2 = f * f, f3 = f2 * f; vec2 w0 = (1. - f) * (1. - f) * (1. - f) / 6., w1 = (4. - 6. * f2 + 3. * f3) / 6., w3 = f3 / 6., w2 = 1. - w0 - w1 - w3, g0 = w0 + w1, g1 = w2 + w3, a = (i - .5 + w1 / g0) / s, b = (i + 1.5 + w3 / g1) / s; return g0.y * (g0.x * texture(uZiem, a).rgb + g1.x * texture(uZiem, vec2(b.x, a.y)).rgb) + g1.y * (g0.x * texture(uZiem, vec2(a.x, b.y)).rgb + g1.x * texture(uZiem, b).rgb); }
vec3 podloze(vec2 p, float dk, float og){
  float bl = smoothstep(4600., 900., dk), w = smoothstep(4500., 12000., dk), s1 = mix(szum(p * .045), szum(p * .0065 + 9.), w), s2 = szum(p * .29); vec2 q = p + bl * (vec2(szum(p * .10), szum(p * .10 + 71.)) - .5) * 9.; vec3 z = bl > .01 ? zb(q * uKZ.zw + uKZ.xy) : texture(uZiem, p * uKZ.zw + uKZ.xy).rgb;
  float v = smoothstep(.24, .60, z.x + bl * (s2 - .5) * .18), las = smoothstep(.445, .365, z.y), rola = smoothstep(.49, .62, z.z) * smoothstep(.42, .60, z.y);
  vec3 t = mix(mix(uC[1], uC[2], las), uC[3], rola) * clamp(z.y / .43, .62, 1.45) * (.84 + .32 * s1) * (1. + bl * .42 * (s2 - .5)), m = uC[0] * clamp(z.y / .60, .55, 1.30) * (1. + bl * .12 * (s2 - .5)) * (1. + smoothstep(700., 200., dk) * .22 * (fract(sin(dot(floor(p / vec2(.9, .6) + .5 * mod(floor(p.y / .6), 2.) * vec2(1., 0.)), vec2(12.9898, 78.233))) * 43758.5453) - .5)); vec3 a = mix(m, t, v);
  return mix(a, uC[10] * 1.4, og * smoothstep(.20, .08, z.x) * smoothstep(.42, .34, z.y)); }
`;
/* Warstwy: każda tekstura trzyma odległość od granicy strefy w metrach (w środku dodatnia), więc brzeg jest gładki przy każdym zbliżeniu.
   uWar = widoczność (powódź, zabytki, lotnisko, grunt), uFala = zasięg rozchodzącej się fali, uK = położenie tekstury, uRz = jej zakres w metrach */
const WARSTWY = `
uniform sampler2D uM0, uM1, uM2, uM3; uniform vec4 uK[4]; uniform vec4 uRz;
vec3 pole(sampler2D t, vec4 k, float rz, vec2 p){ return (texture(t, p * k.zw + k.xy).rgb * 255. - 128.) / 127. * rz; }
float wnet(float d){ float f = max(fwidth(d), 1e-3); return smoothstep(-f, f, d); }
float kres(float d, float sz){ float f = max(fwidth(d), 1e-3); return 1. - smoothstep(sz * f, (sz + 1.2) * f, abs(d)); }
float prazki(float u, float sz){ float f = fwidth(u), t = abs(fract(u) - .5) * 2.; return smoothstep(1. - sz - f * 2.5, 1. - sz, t) * smoothstep(.55, .18, f); }
float kreski(vec2 p, vec2 n, float baza, float sz){ float q = log2(max(uOdl, 200.) / 200.), b = floor(q), o = baza * exp2(b), u = dot(p, n); return mix(prazki(u / o, sz), prazki(u / o * .5, sz * .5), smoothstep(.55, 1., q - b)); }
vec4 zloz(vec4 k, vec3 c, float a){ float o = a + k.a * (1. - a); return vec4((c * a + k.rgb * k.a * (1. - a)) / max(o, 1e-4), o); }
float fala(float z, float d){ return smoothstep(z, z - uOdl * .14, d); }
float poza(float d, float rz, float g){ return exp(min(d, 0.) / g) * smoothstep(-rz * .96, -rz * .45, d); }
vec4 warstwy(vec2 p, float h){
  vec4 k = vec4(0.); float d = distance(p, uSrodek), gl = clamp(uOdl * .0055, 9., 90.);
  if (uWar.x > .003) {
    vec3 q = pole(uM0, uK[0], uRz.x, p); float w1 = wnet(q.r), w5 = wnet(q.g), ww = wnet(q.b), t = uCzas * .55;
    float fa = sin(p.x * .021 + p.y * .013 + t) + sin(p.y * .027 - p.x * .012 - t * 1.2) + sin((p.x + p.y) * .043 + t * 1.6) * .6, bl = pow(max(0., 1. - abs(fa * .62)), 7.) * smoothstep(5200., 1100., uOdl);
    vec4 f = zloz(vec4(0.), vec3(.27,.55,.68), ww * (1. - w5) * (.06 + .42 * kreski(p, vec2(.7071), 5.5, .17)));
    f = zloz(f, vec3(.34,.62,.76), kres(q.b, .4) * .55 * (1. - w5));
    f = zloz(f, vec3(.065,.205,.300), w5 * .66); f = zloz(f, vec3(.36,.68,.84), kres(q.g, .5) * mix(.80, .40, smoothstep(4500., 12000., uOdl)) * (1. - w1));
    f = zloz(f, vec3(.30,.72,.92), poza(q.r, uRz.x, gl * .5) * .26 * (1. - w1));
    f = zloz(f, mix(vec3(.050,.245,.350), vec3(.125,.470,.610), exp(-max(q.r, 0.) / gl)) + vec3(.26,.42,.46) * bl * .55, w1 * .80);
    f = zloz(f, vec3(.72,.95,1.), kres(q.r, .9) * .96); f.a *= uWar.x * fala(uFala.x, d); f = zloz(f, vec3(.55,.88,1.), (1. - smoothstep(0., uOdl * .035, abs(d - uFala.x))) * max(w5, ww) * .6 * uWar.x); k = f;
  }
  if (uWar.y > .003) {
    vec3 q = pole(uM1, uK[1], uRz.y, p); float w = wnet(q.r); vec4 f = zloz(vec4(0.), vec3(.95,.74,.38), w * (.055 + .20 * exp(-max(q.r, 0.) / gl)) + poza(q.r, uRz.y, gl * .4) * .10 * (1. - w));
    f = zloz(f, vec3(1.,.86,.56), kres(q.r, .8) * .92); f.a *= uWar.y * fala(uFala.y, d); k = zloz(k, f.rgb, f.a);
  }
  if (uWar.z > .003) {
    vec3 q = pole(uM2, uK[2], uRz.z, p); float c = wnet(q.r), b = wnet(q.g), a = wnet(q.b); vec3 kc = vec3(.93,.47,.40);
    vec4 f = zloz(vec4(0.), kc, c * (.13 + .16 * exp(-max(q.r, 0.) / (gl * 1.4)))); f = zloz(f, kc, b * (.12 + .14 * exp(-max(q.g, 0.) / (gl * 1.4)))); f = zloz(f, mix(kc, vec3(1.,.62,.50), .4), a * (.20 + .30 * kreski(p, vec2(.7071, -.7071), 5., .16)));
    f = zloz(f, kc, poza(q.r, uRz.z, gl * .5) * .20 * (1. - c)); f = zloz(f, vec3(1.,.68,.58), max(kres(q.r, .9), max(kres(q.g, .5) * .8, kres(q.b, .5) * .9)) * .95); f.a *= uWar.z * fala(uFala.z, d); k = zloz(k, f.rgb, f.a);
  }
  if (uWar.w > .003) {
    vec3 q = pole(uM3, uK[3], uRz.w, p); float o = wnet(q.r), z = wnet(q.g), m = wnet(q.b);
    vec4 f = zloz(vec4(0.), vec3(.66,.52,.88), z * (1. - o) * (.05 + .34 * kreski(p, vec2(.7071), 5.5, .15))); f = zloz(f, vec3(.70,.58,.92), kres(q.g, .35) * .45 * (1. - o));
    f = zloz(f, vec3(.62,.44,.92), poza(q.r, uRz.w, gl * .4) * .22 * (1. - o)); f = zloz(f, mix(vec3(.190,.130,.300), vec3(.420,.300,.640), exp(-max(q.r, 0.) / gl)), o * .78);
    if (h > -1e4) { float kr = uOdl < 2600. ? 2.5 : uOdl < 8000. ? 5. : 10.; f = zloz(f, vec3(.82,.70,1.), prazki(h / kr + uCzas * .05, .20) * o * .62); }
    f = zloz(f, vec3(.90,.82,1.), kres(q.r, .7) * .92);
    f = zloz(f, vec3(.78,.93,.95), m * (.07 + .20 * exp(-max(q.b, 0.) / (gl * 1.6)) + .26 * max(kreski(p, vec2(.7071), 7., .10), kreski(p, vec2(.7071, -.7071), 7., .10)))); f = zloz(f, vec3(.78,.95,1.), poza(q.b, uRz.w, gl * .6) * .24 * (1. - m)); f = zloz(f, vec3(.90,1.,1.), kres(q.b, 1.1) * .97);
    f.a *= uWar.w * fala(uFala.w, d); k = zloz(k, f.rgb, f.a);
  }
  return k;
}
`;
const V_TEREN = WSP + `
uniform mat4 modelMatrix, viewMatrix, projectionMatrix; in vec4 position; in vec4 normal; out vec3 vW; out vec3 vN;
void main(){ vec4 w = modelMatrix * vec4(position.xyz, 1.); vW = w.xyz; vN = normal.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const F_TEREN = WSP + MGLA + ZIEMIA + WARSTWY + `
in vec3 vW; in vec3 vN; out vec4 o; uniform float uOgolny;
void main(){
  vec2 p = vec2(vW.x, -vW.z), kz = p / 2000. - uZaj.xy;
  if (uOgolny > .5 && kz.x >= 0. && kz.y >= 0. && kz.x < uZaj.z && kz.y < uZaj.w && texelFetch(uPokr, ivec2(floor(kz)), 0).r > .5) discard;
  vec3 n = normalize(vN); float g = max(0., dot(n, normalize(vec3(-.45, .62, -.55)))), dk = distance(uOko, vW), po = uOgolny > .5 ? 0. : pokrycie(p);
  float dal = smoothstep(7000., 20000., dk), lm = lampy(vW); vec3 al = podloze(p, dk, uOgolny), c = dzien(al, n, vW, 15.);
  float dd = .35 + .65 * smoothstep(500., 2200., dk); c += (mix(al, vec3(dot(al, vec3(.3,.56,.14))) * mix(vec3(1.), vec3(1.,.96,.88), dd), dd) * mix(3.6, 2.6, dd) + .020) * LAMPA * lm + vec3(1.,.66,.32) * pow(swiatlo(p), 1.5) * uG.w * dal * 1.1 * mix(1., wlacz(p), step(.01, uLam));
  float h = vW.y / 10., fw = fwidth(h), lin = 1. - smoothstep(0., 1.2, abs(fract(h - .5) - .5) / max(fw, 1e-4)); lin *= smoothstep(.55, .12, fw) * smoothstep(3200., 6500., uOdl);
  c = filmowo(c) + uC[12] * lin * uU.y * .22 * (1. - uPrzyg * .6);
  vec4 l = warstwy(p, vW.y); c = mix(c, l.rgb * (.80 + .34 * g), l.a);
  o = vec4(mgla(c, vW) + krag(p), 1.);
}`;
const V_BUD = WSP + POKR + `
uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform float uRosnie; in vec4 position; in vec4 aA; in vec4 aB; out vec3 vW; out vec3 vI; out float vZ; out vec2 vC; out vec4 vB;
void main(){ vec3 p = position.xyz; vec4 w0 = modelMatrix * vec4(p, 1.); float po = pokrycie(vec2(w0.x, -w0.z)); p.y -= (1. - uRosnie * po) * aA.x * aA.z * 1020. + (1. - step(.02, po)) * 900.; vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz; vI = aA.xyz; vZ = aA.w; vB = aB; { float q = position.w + 32768., y = floor(q / 256.); vec4 s = modelMatrix * vec4((q - y * 256.) / 255. * 20000. - 10000., 0., 10000. - y / 255. * 20000., 1.); vC = vec2(s.x, -s.z); } gl_Position = projectionMatrix * viewMatrix * w; }`;
/* Budynek: tynk z gzymsem i cokołem, okna zależne od rodzaju (dom, kamienica, blok, biurowiec, hala, kościół), sklepy na parterach przy jasnych ulicach,
   dachówka i okna dachowe. vB: okap (0,4 m), rodzaj, podświetlenie. Z daleka okna zlewają się w średnią, żeby nic nie migotało */
const F_BUD = WSP + MGLA + ZIEMIA + WARSTWY + `
in vec3 vW; in vec3 vI; in float vZ; in vec2 vC; in vec4 vB; out vec4 o; uniform float uOkna;
float los(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float pud(vec2 f, vec2 a, vec2 b, vec2 w){ vec2 q = smoothstep(a - w, a + w, f) * smoothstep(b + w, b - w, f); return q.x * q.y; }
const vec4 SI[8] = vec4[8](vec4(3.3, 2.9, .38, .46), vec4(2.55, 3.65, .41, .56), vec4(2.9, 2.8, .50, .50), vec4(1.7, 3.5, .84, .66), vec4(3., 3., 0., 0.), vec4(4., 4.6, .70, .26), vec4(4.6, 9., 0., 0.), vec4(4.3, 5.4, .27, .44));
const float SZ[8] = float[8](.30, .36, .42, .34, 0., .10, 0., .13);
void main(){ float uWz = wlacz(vec2(vW.x, -vW.z));
  vec3 n = normalize(cross(dFdx(vW), dFdy(vW))); if (dot(n, uOko - vW) < 0.) n = -n;
  float d = distance(uOko, vW), wys = vI.z * 102., dol = vI.x * wys, ok = vB.x * 102., bl = smoothstep(1500., 350., d), dach = smoothstep(.28, .50, n.y), plaski = smoothstep(.95, .99, n.y); vec2 p = vec2(vW.x, -vW.z); int t = int(vB.y * 255. + .5);
  float ks = max(0., dot(n, normalize(vec3(-.45,.62,-.55)))), cie = max(0., dot(n, normalize(vec3(.70,.18,.45)))), nr = floor(vI.y * 255. + .5), r1 = los(vec3(nr, 3., 7.)), r2 = los(vec3(nr, 11., 2.)), r3 = los(vec3(nr, 5., 19.));
  vec3 zs = textureLod(uZiem, vC * uKZ.zw + uKZ.xy, 0.).rgb; float ceg = smoothstep(.535, .565, zs.z + (r1 - .5) * .09) * (1. - plaski);
  vec3 t2 = normalize(vec3(-n.z, 0., n.x) + 1e-4); float ul = dot(vW.xz - vec2(vC.x, -vC.y), t2.xz), fm = max(fwidth(ul), fwidth(dol)); /* metry na piksel na tej ścianie */
  vec3 tynk = mix(uC[4], uC[5], r1) * (.80 + .36 * r2) * mix(vec3(1.), vec3(1.04, .96, .86), r3), kd = mix(uC[6] * clamp(zs.y / .60, .72, 1.4), uC[7], ceg) * (.80 + .40 * r2), em = vec3(0.);
  float lm = lampy(vW + vec3(n.x, 0., n.z) * 4.2), gora = exp(-pow(max(dol - 5.5, 0.) / 7.5, 1.25));
  if (dach < .99 && t != 4) {
    vec4 si = SI[t]; if (t == 1) si.x += .35 * r3; if (t == 7) tynk = mix(tynk, vec3(.60,.49,.35), .7); if (t == 6) tynk = mix(vec3(.50,.35,.235), vec3(.60,.48,.34), r1) * (.9 + .2 * r2); float sciana = (1. - dach) * step(dol, ok + .05); vec2 g = vec2(ul, dol - .75) / si.xy, k = floor(g), f = fract(g), w = vec2(fm) / si.xy * .5, pol = si.zw * .5;
    float det = smoothstep(1.35, .55, fm), pi = step(0., k.y) * step((k.y + 1.) * si.y + .15, ok), sklep = t == 1 ? step(dol, 3.9) * smoothstep(.10, .30, lm) : 0.;
    float m = pud(f, .5 - pol, .5 + pol, w) * pi * (1. - step(.01, sklep)), r = t == 3 ? los(vec3(floor(k.x / 5.), k.y, nr)) : los(vec3(k, nr)), sw = step(r, SZ[t]) , q = los(vec3(k.y, k.x, nr + 5.)), q2 = los(vec3(k.x + 3., k.y, nr + 9.));
    vec3 kol = mix(vec3(1.,.52,.18), vec3(1.,.74,.40), q2); kol = mix(kol, vec3(.80,.86,.95) * .8, step(.93, q)); float fy = (f.y - .5) / max(si.w, .01) + .5, fxx = (f.x - .5) / max(si.z, .01) + .5;
    float wn = mix(.62, 1.15, smoothstep(0., .9, fy)) * (.45 + .85 * q); wn *= mix(1., smoothstep(.0, .035 + fm * .5, abs(fxx - .5)) * smoothstep(.0, .03 + fm * .5, abs(fy - .66)), bl * .8 * step(float(t), 2.5)); wn *= 1. - .5 * step(.72, q2) * step(fxx, .5) * bl;
    /* obramienia, gzymsy i pas między piętrami: tylko z bliska */
    float ram = t == 1 || t == 7 ? pud(f, .5 - pol - vec2(.055, .035), .5 + pol + vec2(.055, .05), w) * pi - m : 0.; tynk *= 1. + bl * (.34 * clamp(ram, 0., 1.) + (t == 1 ? .22 * smoothstep(.05, .0, f.y) * step(1., k.y) : 0.)); 
    tynk *= mix(1., mix(.60, 1., smoothstep(.55, .75, dol)), bl); tynk *= 1. + (t == 1 || t == 6 ? .38 : .15) * smoothstep(ok - .62, ok - .50, dol) * bl; tynk *= 1. - .45 * bl * smoothstep(.55, .0, abs(ok - .85 - dol)) * (t == 1 ? 1. : .5);
    vec3 szyba = vec3(.012,.018,.030) + uNi * .10; tynk = mix(tynk, szyba, m * det * sciana * .92); em += kol * wn * m * sw * det * sciana * 1.25 * uWz;
    em += vec3(1.,.59,.25) * (1. - det) * SZ[t] * si.z * si.w * (.35 + 1.1 * r2) * .95 * step(1.5, ok) * sciana * uWz;
    if (sklep > 0.) { float gs = ul / 4.4 + r1, ks = floor(gs), fs = fract(gs), ss = los(vec3(ks, 77., nr)), ms = smoothstep(.10 - fm * .1, .10 + fm * .1, fs) * smoothstep(.90 + fm * .1, .90 - fm * .1, fs) * smoothstep(.45, .6, dol) * smoothstep(3.15, 3.0, dol); tynk = mix(tynk, szyba, ms * det); em += mix(vec3(1.,.60,.24), vec3(1.,.82,.56), los(vec3(ks, 5., nr))) * ms * step(ss, .62) * (.55 + .7 * ss) * sklep * sciana * uWz * mix(.55, 1., det); tynk = mix(tynk, tynk * .6 + LAMPA * .10 * lm, smoothstep(3.1, 3.25, dol) * smoothstep(3.75, 3.6, dol) * bl); }
    if (t == 6) { float fl = fract(ul / 4.8) - .5, hg = ok * .74, sz = .145 * sqrt(clamp((hg - dol) / 2.4, 0., 1.)), w6 = step(7.5, ok), l = smoothstep(sz + fm * .2, sz - fm * .1, abs(fl)) * smoothstep(2.8, 3.2, dol) * w6, la = bl * smoothstep(.018 + fm * .1, .008, abs(abs(fl) - .055)); tynk *= 1. + w6 * .30 * smoothstep(.40, .44, abs(fl)) * (1. - .6 * smoothstep(ok * .78, ok * .9, dol)) - w6 * .22 * smoothstep(.06, .0, abs(abs(fl) - .385)); tynk = mix(tynk, vec3(.03,.028,.035), l * .95); em += mix(vec3(1.,.56,.24), vec3(.75,.50,.55), step(.7, los(vec3(floor(ul / 4.8), floor(dol * .9), nr)))) * l * (1. - la) * .20 * uWz; }
  }
  vec3 a = tynk;
  if (dach > .01) { /* rzędy dachówki, okna w połaci, na płaskim papa i jaśniejsza korona attyki */
    float rz = vW.y / (.34 * max(n.y, .3)) , fr = fwidth(rz), rzad = smoothstep(.75, .25, fr) * (1. - plaski); vec3 kdd = kd * (1. - rzad * .30 * smoothstep(.30, .0, fract(rz))) * (1. + rzad * .22 * (los(vec3(floor(rz), floor(ul / .42 + .5 * mod(floor(rz), 2.)), 3.)) - .5));
    kdd *= 1. + plaski * (.28 * (szum(p * .55) - .5) * bl + .55 * smoothstep(.25, .45, dol - ok)); float po = dol - ok;
    if (t <= 1 && plaski < .5) { float gs = ul / 3.7 + r3, ks = floor(gs), fs = abs(fract(gs) - .5) * 3.7, w = max(fm * .6, .03), ms = smoothstep(.46 + w, .46 - w, fs) * smoothstep(.95 - w, .95 + w, po) * smoothstep(1.95 + w, 1.95 - w, po) * step(los(vec3(ks, 41., nr)), t == 1 ? .30 : .14) * smoothstep(.9, .3, fm); kdd = mix(kdd, vec3(.015,.022,.035), ms); em += vec3(1.,.60,.24) * ms * step(los(vec3(ks, 13., nr)), .45) * .55 * uWz; }
    if (t >= 6) kdd = mix(kdd, r1 < .45 ? vec3(.20,.30,.25) : vec3(.34,.16,.10), .55 * (1. - plaski)); if (vB.w > .5) { kdd = vec3(.95,.62,.20); em += vec3(1.,.62,.20) * .30 * (.4 + max(0., n.y)) * uWz; } a = mix(a, kdd, dach); }
  float fl = vB.z * uWz * (1. + 1.9 * smoothstep(800., 3200., d)); vec3 c = dzien(a, n, vW, 11.); c *= mix(.66, 1., smoothstep(0., 5., dol + dach * 9.));
  c += a * LAMPA * lm * mix(gora * 1.75, .17, dach) + a * vec3(1.,.66,.31) * fl * mix(.50 * exp(-dol / 17.) + .17, .16, dach) + em; c = filmowo(c);
  if (uWar.x + uWar.z + uWar.w > .003) { vec4 l = warstwy(p, -1e5); float b2 = smoothstep(9000., 2200., uOdl), wo = mix(.62, max(.20, .94 * smoothstep(6., .4, dol)), b2), in_ = mix(.60, .46, b2), mo = mix(in_, wo, step(.5, uWar.x)); c = mix(c, l.rgb * (.42 + .70 * ks + .42 * cie + .18 * dach) * 1.35, l.a * mo); }
  float zb = vZ * uWar.y * step(distance(p, uSrodek), uFala.y); c = mix(c, vec3(1.,.77,.37) * (.30 + .66 * ks + .34 * cie + .10 * dach) + vec3(.35,.22,.06) * exp(-dol / 7.) * (1. - dach), zb * .94);
  o = vec4(mgla(c, vW), 1.);
}`;
const V_KR = WSP + POKR + `
uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform float uRosnie; in vec4 position; in vec4 aA; out vec3 vW; out float vZ;
void main(){ vec3 p = position.xyz; vec4 w0 = modelMatrix * vec4(p, 1.); float po = pokrycie(vec2(w0.x, -w0.z)); p.y -= (1. - uRosnie * po) * aA.x * aA.z * 1020. + (1. - step(.02, po)) * 900.; vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz; vZ = aA.w; vec4 e = viewMatrix * w; e.xyz *= .9994; gl_Position = projectionMatrix * e; }`;
const F_KR = WSP + MGLA + `
in vec3 vW; in float vZ; out vec4 o; uniform float uKreska;
void main(){ float d = distance(uOko, vW); float zb = vZ * uWar.y; float a = uKreska * exp(-pow(d / (uOdl * 1.15 + 260.), 2.2)); if (a < .012) discard; if (uSnop.w > 0.) a *= 1. - uSnop.w * smoothstep(uSnop.z * .55, uSnop.z * 2.6, distance(vec2(vW.x, -vW.z), uSnop.xy)); o = vec4(mix(uC[12], vec3(1.,.90,.66), zb), a * mix(uU.y * (1. - .7 * uPrzyg), .8, zb)); }`;
/* ulice: asfalt w świetle latarni, pasy i przejścia z bliska, a na głównych powolny ruch świateł. vK: klasa 0-5 ulice, 6 tory, 7 rzeka, 8 alejka, 9 rowery, 10 przejście */
const V_UL = WSP + `
uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform float uPx; in vec4 position; in vec4 aA; in float aS; out vec3 vW; out float vS; out float vK; out float vD;
const float SZ[11] = float[11](15., 12., 10., 8.4, 6.4, 5.4, 2.6, 5., 2.5, 2.4, 4.2);
void main(){ int k = int(position.w + .5); vec4 w = modelMatrix * vec4(position.xyz, 1.); float d = distance(uOko, w.xyz); float s = max(SZ[k] * .5, d * uPx * (k < 4 ? .80 : .42)); w.xz += aA.xy * 1.058 * s; w.y += min(d * .0012, 6.) + (k > 9 ? .05 : 0.); vW = w.xyz; vS = aA.z; vK = float(k); vD = aS; gl_Position = projectionMatrix * viewMatrix * w; }`;
const F_UL = WSP + MGLA + `
in vec3 vW; in float vS; in float vK; in float vD; out vec4 o;
float ls(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float auta(float pas, float kier, float okres, float fd){ float x = vD * kier - uCzas * 11.5 + pas * 977., c = floor(x / okres), j = ls(vec2(c, pas)); float e = (x - (c + .2 + .6 * j) * okres), dl = max(3.2, fd * 1.3); return step(j, .74) * exp(-e * e / (dl * dl)) * min(1., 3.2 / dl * 1.6); }
void main(){ float d = distance(uOko, vW), fd = fwidth(vD) + 1e-4, fs = fwidth(vS), e = 1. - smoothstep(1. - max(fs * 1.5, .06), 1., abs(vS)); vec3 c; float a;
  float sh = cien(vW), lm = lampy(vW), g = vK < .5 ? 1. : vK < 1.5 ? .92 : vK < 2.5 ? .74 : vK < 3.5 ? .56 : .30, noc = step(.01, uLam), bl = smoothstep(.55, .12, fd) ;
  vec3 al = vK > 9.5 ? mix(vec3(.05), vec3(.62,.58,.50), smoothstep(.25 - fd, .25 + fd, abs(fract(vD / 1.05) - .5))) : vK > 7.5 ? vec3(.150,.132,.105) : mix(uC[11] * .8, vec3(.072,.070,.070), noc);
  if (vK < 3.5) { float os = smoothstep(.035 + fs, .035, abs(vS)) * (vK < 1.5 ? 1. : smoothstep(.0, .05, .34 - abs(fract(vD / 9.) - .5))); al += vec3(.34,.31,.25) * (os + smoothstep(.02 + fs, .02, abs(abs(vS) - .91)) * .7) * bl * noc; }
  c = al * (uSk * uSl.y * sh + uNi * .9) * mix(1. - .75 * step(.01, uG.w), 1., noc) + (al * 4.2 + .10 * step(vK, 5.5)) * LAMPA * lm;
  c += uC[11] * uG.w * (vK < 3.5 ? 1. : .40) * mix(1., .46 * smoothstep(1100., 4200., d) * g * g * wlacz(vec2(vW.x, -vW.z)), noc);
  if (vK < 3.5 && uLam > 0. && uPrzyg < .5) { float ok = vK < 1.5 ? 74. : 120., r = vK < 1.5 ? .42 : .46, q = max(.16, fs * 1.1), po = exp(-pow((vS - r) / q, 2.)), pz = exp(-pow((vS + r) / q, 2.)); float w1 = auta(1. + vK, 1., ok, fd), w2 = auta(5. + vK, -1., ok, fd); c += (vec3(1.,.80,.52) * w1 * po + vec3(1.,.30,.07) * .75 * w2 * pz) * 1.15 * uLam * smoothstep(9000., 4500., d); }
  if (vK > 6.5 && vK < 7.5) c = uC[10]; c = filmowo(c);
  a = mix(.24, .92, g); if (vK > 3.5) a *= smoothstep(uOdl * 2.6 + 1200., uOdl * .8 + 300., d); a = (vK > 5.5 && vK < 7.5 ? .34 : vK > 9.5 ? .85 * smoothstep(3400., 1700., d) : vK > 7.5 || vK > 4.5 && vK < 5.5 ? .85 * smoothstep(3400., 1700., d) * smoothstep(.30, .55, texture(uZiem, vec2(vW.x, -vW.z) * uKZ.zw + uKZ.xy).r) : max(a, .62)) * mix(uU.x, 1., noc * smoothstep(2600., 900., d));
  c *= 1. - uSnop.w * smoothstep(uSnop.z * .55, uSnop.z * 2.6, distance(vec2(vW.x, -vW.z), uSnop.xy));
  float f = exp(-pow(d / uMgla, 1.7)); a *= e * f * pokrycie(vec2(vW.x, -vW.z)) * smoothstep(26000., 15000., uOdl); if (a < .01) discard; o = vec4(c, a); }`;
/* latarnie: V_LM rysuje plamy światła na mapie z góry, V_LA to same punkty świecące w kadrze */
const V_LM = `precision highp float; uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform float uPlama; in vec4 aL; out float vM; void main(){ gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(aL.xyz, 1.); float r = (aL.w > .9 ? 23. : aL.w > .7 ? 18. : 13.) * 2. * uPlama, q = max(r, 3.); gl_PointSize = q; vM = aL.w * (r / q) * (r / q) * (aL.w < .7 ? clamp(uPlama * 2.4, .30, 1.) : 1.); }`;
const F_LM = `precision mediump float; in float vM; out vec4 o; void main(){ vec2 c = gl_PointCoord * 2. - 1.; float d = dot(c, c); if (d > 1.) discard; float f = 1. - d; o = vec4(f * f * f * .38 * vM + f * .075 * vM); }`;
const V_LA = WSP + POKR + `uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform float uPkt; in vec4 aL; out float vM; void main(){ vec4 w = modelMatrix * vec4(aL.xyz, 1.); float d = distance(uOko, w.xyz), r = 3.4 * uPkt / d, q = clamp(r, 2.6, 42.); gl_Position = projectionMatrix * viewMatrix * w; gl_Position.z -= .0004 * gl_Position.w; gl_PointSize = q; float pelna = pow(min(1., r / q), 1.15) * (aL.w < .7 ? mix(.28, 1., smoothstep(3000., 900., d)) : 1.); vM = aL.w * wlacz(vec2(w.x, -w.z)) * pelna * smoothstep(0., .6, pokrycie(vec2(w.x, -w.z))) * (1. - .88 * uPrzyg) * (1. - uSnop.w * smoothstep(uSnop.z * .55, uSnop.z * 2.6, distance(vec2(w.x, -w.z), uSnop.xy))) * exp(-pow(d / uMgla, 1.7)) * (1. - (1. - uKm) * smoothstep(uKa.z, uKa.w, distance(vec2(w.x, -w.z), uKa.xy))); if (vM < .012) gl_Position = vec4(2., 2., 2., 1.); }`;
const F_LA = `precision mediump float; in float vM; out vec4 o; void main(){ vec2 c = gl_PointCoord * 2. - 1.; float d = dot(c, c); if (d > 1.) discard; float f = 1. - sqrt(d); o = vec4((vec3(1.,.64,.30) * f * f * .75 + vec3(1.,.88,.68) * smoothstep(.55, 1., f) * 1.4) * vM, 1.); }`;
const V_PL = WSP + `uniform mat4 modelMatrix, viewMatrix, projectionMatrix; in vec4 position; out vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position.xyz, 1.); w.y += min(distance(uOko, w.xyz) * .0008, 4.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const F_WODA = WSP + MGLA + WARSTWY + `
in vec3 vW; out vec4 o;
void main(){ vec2 p = vW.xz, q = vec2(p.x, -p.y); float d = distance(uOko, vW); vec3 v = normalize(uOko - vW); float t = uCzas * .35;
  float f = sin(p.x * .045 + p.y * .031 + t) + sin(p.x * -.028 + p.y * .062 - t * 1.3) + sin((p.x + p.y) * .11 + t * 1.7) * .5; f *= smoothstep(6000., 600., d);
  float b = pow(1. - max(0., v.y), 3.), m = szum(p * vec2(.02, .09) + t * .5) * smoothstep(3200., 500., d);
  vec3 n = normalize(vec3(f * .020 + (m - .3) * .05, 1., f * .016)), h = normalize(v + uSl); float fr = pow(1. - max(0., dot(n, v)), 4.), sh = cien(vW);
  vec3 c = mix(uC[10] * (1. + .55 * uLam * smoothstep(900., 3500., d)), uNi * 1.05 + uSk * .09, clamp(.05 + fr, 0., 1.)) + uSk * (pow(max(0., dot(n, h)), 70.) * mix(.9, .10, uLam) * sh + pow(max(0., f * .28), 5.) * .020 * sh); c = filmowo(c * mix(.72, 1., sh));
  vec4 l = warstwy(q, -1e5); c = mix(c, l.rgb * (.86 + .10 * f), l.a * .74); o = vec4(mgla(c, vW), pokrycie(q)); }`;
/* drzewa: niskie bryły rozrzucone po parkach i lasach, tylko z bliska */
const V_DRZ = WSP + POKR + `
uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform float uRosnie; in vec3 position; in vec4 aD; out vec3 vW; out vec3 vN; out vec3 vQ; out float vL;
void main(){ float s = mod(aD.w, 256.), l = floor(aD.w / 256.) / 127., k = l * 6.2832; vec3 q = position; q.xz = mat2(cos(k), -sin(k), sin(k), cos(k)) * q.xz; vec4 b = modelMatrix * vec4(aD.xyz, 1.); float d = distance(uOko, b.xyz), u = uRosnie * pokrycie(vec2(b.x, -b.z)) * smoothstep(3400., 2500., d); for (int i = 0; i < 8; i++) u *= step(uPuste[i].z, distance(b.xz, uPuste[i].xy)); vec3 w = b.xyz + q * vec3(1.06, 1.16 + .45 * l, 1.06) * s * .1 * u - vec3(0., (1. - step(.02, u)) * 60., 0.); vW = w; vN = q - vec3(0., .48, 0.); vQ = q * s * .1 + l * 37.; vL = l; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`;
const F_DRZ = WSP + MGLA + WARSTWY + `in vec3 vW; in vec3 vN; in vec3 vQ; in float vL; out vec4 o;
float los3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float sz3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(los3(i), los3(i + vec3(1,0,0)), f.x), mix(los3(i + vec3(0,1,0)), los3(i + vec3(1,1,0)), f.x), f.y), mix(mix(los3(i + vec3(0,0,1)), los3(i + vec3(1,0,1)), f.x), mix(los3(i + vec3(0,1,1)), los3(i + vec3(1,1,1)), f.x), f.y), f.z); }
/* kępy liści: szum postrzępił brzeg korony i rozbił jej światło; z daleka zostaje gładka bryła */
void main(){ vec3 n = normalize(vN), v = normalize(uOko - vW); float d = distance(uOko, vW), bl = smoothstep(1500., 500., d), ke = bl > 0. ? sz3(vQ * 1.15) * .65 + sz3(vQ * 2.9) * .35 : .5; if (bl > 0. && dot(n, v) < (.62 - ke) * .95 * bl + .02) discard;
  n = normalize(n + (ke - .5) * 1.1 * bl * vec3(.6, 1., .6)); float gl = mix(1., smoothstep(.18, .72, ke) * 1.25 + .18, bl), sp = smoothstep(-.35, .55, vN.y); vec3 al = mix(uC[8], uC[9], vL) * gl * (.45 + .55 * sp);
  vec3 c = dzien(al, n, vW, 8.) + uSk * .006; float k = max(0., dot(n, normalize(vec3(-.45,.62,-.55)))); c += al * LAMPA * lampy(vW) * mix(3.6, 1.1, sp); c = filmowo(c); vec4 l = warstwy(vec2(vW.x, -vW.z), -1e5); c = mix(c, c * .8 + l.rgb * (.55 + 1.1 * k), l.a * .62); o = vec4(mgla(c, vW), 1.); }`;
/* wstęga o stałej grubości na ekranie: przewody i słupy linii wysokiego napięcia */
const V_WST = WSP + `uniform mat4 viewMatrix, projectionMatrix; uniform vec2 uEkran; uniform float uGrub; in vec2 position; in vec3 aP; in vec3 aQ; in vec2 aG; out vec3 vW; out float vS; out float vT;
void main(){ vec4 a = projectionMatrix * viewMatrix * vec4(aP, 1.), b = projectionMatrix * viewMatrix * vec4(aQ, 1.); float n = .5; if (a.w < n && b.w > n) a = mix(b, a, (b.w - n) / (b.w - a.w)); else if (b.w < n && a.w > n) b = mix(a, b, (a.w - n) / (a.w - b.w)); vec2 sa = a.xy / a.w * uEkran, sb = b.xy / b.w * uEkran, t = sb - sa; float l = length(t); t = l > 1e-4 ? t / l : vec2(1., 0.); vec4 e = position.y < .5 ? a : b; vW = mix(aP, aQ, position.y); float g = aG.x * uGrub; e.xy += vec2(-t.y, t.x) * position.x * g / uEkran * e.w; e.z -= e.w * .00002; vS = position.x; vT = mix(aG.y, aG.y + distance(aP, aQ), position.y); if (a.w < n && b.w < n) e = vec4(2., 2., 2., 1.); gl_Position = e; }`;
const F_WST = WSP + MGLA + `uniform vec4 uBarwa; uniform float uFalaL; in vec3 vW; in float vS; in float vT; out vec4 o; void main(){ float d = distance(uOko, vW), e = 1. - smoothstep(.35, 1., abs(vS)), i = pow(.5 + .5 * sin(vT * .006 - uCzas * 1.5), 10.); float a = uBarwa.a * e * exp(-pow(d / (uMgla * 1.15), 2.)) * step(distance(vec2(vW.x, -vW.z), uSrodek), uFalaL); if (a < .01) discard; o = vec4(uBarwa.rgb + vec3(.30,.26,.14) * i, a); }`;
const V_OF = WSP + `uniform mat4 modelMatrix, viewMatrix, projectionMatrix; in vec4 position; in vec4 aA; out vec3 vW; out vec3 vL; out float vH; void main(){ vec4 w = modelMatrix * vec4(position.xyz, 1.); vW = w.xyz; vL = mat3(modelMatrix) * position.xyz; vH = aA.x; gl_Position = projectionMatrix * viewMatrix * w; }`;
const F_OF = WSP + `in vec3 vW; in vec3 vL; in float vH; out vec4 o; uniform float uWybrana;
/* budynek z ofertą: złoty, żeby było go widać wśród naturalnych beżów, z ciepłym światłem w oknach; wybrany lekko oddycha */
void main(){ vec3 n = normalize(cross(dFdx(vW), dFdy(vW))); if (dot(n, uOko - vW) < 0.) n = -n; vec3 tt = normalize(vec3(-n.z, 0., n.x) + 1e-4); float dach = step(.6, n.y), u = dot(vL.xz, tt.xz) / 2.7, v = vW.y / 3.1; vec2 f = fract(vec2(u, v)); float fx = max(fwidth(u), fwidth(v)), okno = (1. - dach) * smoothstep(.27, .27 + fx, f.x) * smoothstep(.73 + fx, .73, f.x) * smoothstep(.20, .20 + fx, f.y) * smoothstep(.80 + fx, .80, f.y) * smoothstep(.6, .2, fx), t = .5 + .5 * sin(uCzas * 1.5);
  vec3 c = mix(vec3(.50,.385,.235), uOf, clamp(.18 + .80 * max(0., dot(n, uSl)) + .62 * dach, 0., 1.)) * (1. + uWybrana * (.05 + .05 * t)); c = mix(c, mix(vec3(.98,.70,.34), vec3(1.,.86,.58), fract(sin(dot(floor(vec2(u, v)), vec2(12.9, 78.2))) * 437.5)), okno * .94); c = mix(c, vec3(.86,.66,.34), (1. - dach) * smoothstep(.955, .965, vH)); c = min(c, vec3(1.)); if (uLam > 0.) c = mix(c * vec3(.80,.70,.56), c, okno * .9); o = vec4(c, 1.); }`;
const V_SL = WSP + `uniform mat4 modelMatrix, viewMatrix, projectionMatrix; in vec3 position; in vec2 uv; out vec2 vU; void main(){ vU = uv; vec4 w = modelMatrix * vec4(0., position.y, 0., 1.); vec3 pr = normalize(vec3(viewMatrix[0][0], 0., viewMatrix[2][0])); w.xyz += pr * position.x; gl_Position = projectionMatrix * viewMatrix * w; }`;
const F_SL = WSP + `in vec2 vU; out vec4 o; uniform float uWybrana; void main(){ float x = 1. - abs(vU.x * 2. - 1.); float a = pow(x, 3.) * pow(1. - vU.y, 1.6) * (.62 + .30 * uWybrana); o = vec4(vec3(1., .80, .46) * a, a); }`;
const V_LIN = WSP + `uniform mat4 modelMatrix, viewMatrix, projectionMatrix; in vec3 position; out vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; w.y += distance(uOko, w.xyz) * .004; gl_Position = projectionMatrix * viewMatrix * w; }`;
const F_LIN = WSP + `in vec3 vW; out vec4 o; uniform vec4 uKolor; void main(){ float d = distance(uOko, vW); float a = uKolor.a * exp(-pow(d / (uMgla * 1.5), 2.)); o = vec4(uKolor.rgb, a); }`;

const V_KUR = WSP + `uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform float uWysK; in vec4 position; out vec3 vW; out float vT; void main(){ vec4 w = modelMatrix * vec4(position.xyz, 1.); w.y += position.w * uWysK; vW = w.xyz; vT = position.w; gl_Position = projectionMatrix * viewMatrix * w; }`;
const F_KUR = WSP + `in vec3 vW; in float vT; out vec4 o; uniform float uMoc; uniform vec3 uKol; void main(){ float d = distance(uOko, vW); float a = (pow(1. - vT, 2.0) * .62 + (1. - smoothstep(0., .035, vT)) * .8) * uMoc * exp(-pow(d / (uMgla * 1.6), 2.)); o = vec4(uKol * a, a); }`;

/* niebo: przy horyzoncie ciepła łuna miasta, wyżej granat */
const V_NIEBO = `in vec2 position; out vec2 vP; void main(){ vP = position; gl_Position = vec4(position, 1., 1.); }`;
const F_NIEBO = `precision highp float; uniform mat4 uOdwr; uniform vec3 uOko, uTlo, uSl, uSk, uNi; uniform vec3 uC[14]; uniform float uLam; in vec2 vP; out vec4 o;
float los(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){ vec4 a = uOdwr * vec4(vP, 1., 1.); vec3 v = normalize(a.xyz / a.w - uOko); float e = v.y, z = max(0., dot(normalize(v.xz + 1e-5), normalize(uSl.xz))); vec3 c = mix(uTlo, uC[13], smoothstep(0., .42, e));
  if (uLam > 0.) { c = mix(vec3(.060,.072,.105), vec3(.018,.026,.055), smoothstep(.02, .55, e)) + (vec3(.66,.34,.12) * exp(-max(e, 0.) * 13.) + vec3(.17,.125,.10) * exp(-max(e, 0.) * 4.5)) * (.30 + .70 * z * z * z) * max(uLam, .55); c += step(.9975, los(floor(vP * vec2(420., 300.)))) * smoothstep(.10, .35, e) * .35; c = mix(c, uTlo, smoothstep(.012, -.02, e)); }
  o = vec4(c + (los(gl_FragCoord.xy) - .5) / 255., 1.); }`;

/* ---------- obraz końcowy ---------- poświata w pięciu rozmiarach, odbicia miasta w wodzie (kanał alfa = nie woda), winieta i drobny szum przeciw pasom */
const V_P = `in vec2 position; out vec2 u; void main(){ u = position * .5 + .5; gl_Position = vec4(position, 0., 1.); }`;
const F_DOL = `precision mediump float; uniform sampler2D uT; uniform vec2 uR; uniform float uProg; in vec2 u; out vec4 o; vec3 b(vec2 p){ vec3 c = texture(uT, p).rgb; if (uProg <= 0.) return c; float l = max(c.r, max(c.g, c.b)), k = smoothstep(uProg, uProg + .42, l); return c * k; } void main(){ vec2 h = uR; o = vec4((b(u) * 4. + b(u - h) + b(u + h) + b(u + vec2(h.x, -h.y)) + b(u - vec2(h.x, -h.y))) / 8., 1.); }`;
const F_GORA = `precision mediump float; uniform sampler2D uT, uD; uniform vec2 uR; uniform float uProg; in vec2 u; out vec4 o; void main(){ vec2 h = uR; vec3 c = texture(uT, u + vec2(-h.x * 2., 0.)).rgb + texture(uT, u + vec2(h.x * 2., 0.)).rgb + texture(uT, u + vec2(0., h.y * 2.)).rgb + texture(uT, u - vec2(0., h.y * 2.)).rgb; c += 2. * (texture(uT, u + h).rgb + texture(uT, u - h).rgb + texture(uT, u + vec2(h.x, -h.y)).rgb + texture(uT, u - vec2(h.x, -h.y)).rgb); o = vec4(c / 12. * uProg + texture(uD, u).rgb, 1.); }`;
const F_KON = `precision highp float; uniform sampler2D uT, uD; uniform vec2 uR; uniform vec4 uFx; uniform float uCzas; in vec2 u; out vec4 o;
float los(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){ vec4 s = texture(uT, u); vec3 c = s.rgb; float w = 1. - s.a;
  if (w > .02 && uFx.y > 0.) { /* w górę kadru do brzegu, potem tyle samo nad brzeg: to, co stoi na brzegu, odbija się tuż pod nim */
    float a = 0., b = 0.; for (int i = 1; i <= 26; i++) { float f = float(i); b = (f * 1.6 + f * f * .42) * uR.y * uFx.z; if (texture(uT, u + vec2(0., b)).a > .5) break; a = b; } float brz = step(.5, texture(uT, u + vec2(0., b)).a);
    if (brz > .5) { for (int i = 0; i < 4; i++) { float m = (a + b) * .5; if (texture(uT, u + vec2(0., m)).a > .5) b = m; else a = m; }
      float y = u.y / uR.y / uFx.z, x = u.x / uR.x / uFx.z, fa = sin(y * .23 + x * .018 + uCzas * 1.3) + .6 * sin(y * .41 - x * .031 - uCzas * 1.9) + .4 * sin(x * .11 + y * .09 + uCzas * .8); vec3 r = vec3(0.); float sw = 0.;
      for (int i = 0; i < 9; i++) { float q = float(i) / 8., g = 1. - q * .7; vec2 p = u + vec2(fa * (.5 + 2.4 * q) * uR.x * uFx.z, b + b * mix(.45, 2.6, q) + uR.y * 2. * uFx.z); vec4 t = texture(uT, p); g *= step(.5, t.a) * step(p.y, .995); r += (texture(uD, p).rgb * 1.15 + t.rgb * t.rgb * .7 + t.rgb * .16) * g; sw += g; }
      r /= max(sw, 1.); float ja = (.86 + .14 * fa) * exp(-b * 1.9) * smoothstep(1., .82, u.y + b * 2.); c += r * ja * w * uFx.y; } }
  vec3 g = texture(uD, u).rgb; c = 1. - (1. - min(c, 1.)) * (1. - min(g * uFx.x, .95)); vec2 v = u - .5; c *= 1. - uFx.w * smoothstep(.25, .95, dot(v, v) * 2.); o = vec4(c + (los(gl_FragCoord.xy + fract(uCzas)) - .5) / 200., 1.); }`;

/* ---------- silnik ---------- */
export class Mapa {
  constructor(pole, opcje) {
    this.pole = pole; this.o = Object.assign({ dane: "", teksty: {}, ruch: true, styl: "wieczor" }, opcje); const Y = this.Y = STYLE[this.o.styl] || STYLE.wieczor, V3 = a => new Vector3(...a);
    const sl = new Vector3(Math.sin(Y.az * RAD) * Math.cos(Y.el * RAD), Math.sin(Y.el * RAD), -Math.cos(Y.az * RAD) * Math.cos(Y.el * RAD));
    this.tel = matchMedia("(pointer:coarse)").matches; this.maly = Math.min(innerWidth, innerHeight) < 700;
    this.plotno = document.createElement("canvas"); this.plotno.className = "m3-plotno"; this.plotno.setAttribute("aria-hidden", "true"); pole.prepend(this.plotno);
    this.etyk = document.createElement("div"); this.etyk.className = "m3-etykiety"; pole.appendChild(this.etyk);
    const r = this.r = new WebGLRenderer({ canvas: this.plotno, antialias: false, powerPreference: "high-performance", alpha: false });
    r.info.autoReset = true; r.sortObjects = true;
    this.dpr = this.dprMax = Math.min(devicePixelRatio || 1, this.maly ? 2.25 : 1.75);
    this.sc = new Scene(); this.kam = new PerspectiveCamera(38, 1, 5, 90000);
    const tlo = new Color(0x0a0a0b); r.setClearColor(tlo, 1); r.outputColorSpace = "srgb-linear"; // kolory w shaderach podane wprost
    const pusta = new DataTexture(new Uint8Array(4), 1, 1); pusta.needsUpdate = true; this.pusta = pusta;
    this.u = {
      uOko: { value: new Vector3() }, uTlo: { value: new Vector3(tlo.r, tlo.g, tlo.b).set(...Y.tlo) }, uZiem: { value: pusta }, uKZ: { value: new Vector4(0, 0, 0, 0) }, uC: { value: Y.C.map(V3) }, uG: { value: new Vector4(...Y.G) }, uKa: { value: new Vector4(0, 0, 1e5, 2e5) }, uKm: { value: Y.K[2] }, uU: { value: new Vector2(...Y.U) }, uPr: { value: new Vector2(...(Y.P || [1, 0])) }, uMgla: { value: 20000 }, uOdl: { value: 5000 }, uCzas: { value: 0 }, uPx: { value: .001 },
      uWar: { value: new Vector4() }, uFala: { value: new Vector4() }, uSrodek: { value: new Vector2() }, uSwiatla: { value: pusta }, uObszar: { value: new Vector4(0, 0, 1, 1) },
      uM0: { value: pusta }, uM1: { value: pusta }, uM2: { value: pusta }, uM3: { value: pusta }, uK: { value: [0, 1, 2, 3].map(() => new Vector4(0, 0, 0, 0)) }, uRz: { value: new Vector4(64, 64, 64, 64) }, uRosnie: { value: 1 }, uOkna: { value: 1 }, uKreska: { value: 1 },
      uZaj: { value: new Vector4(0, 0, 1, 1) }, uPokr: { value: pusta }, uOgolny: { value: 0 }, uSl: { value: sl }, uSk: { value: new Vector3() }, uNi: { value: new Vector3() }, uLam: { value: 1 }, uWl: { value: 1e6 }, uPrzyg: { value: 0 }, uSnop: { value: new Vector4(0, 0, 100, 0) }, uOf: { value: V3(Y.of) }, uPuste: { value: Array.from({ length: 8 }, () => new Vector3(0, 0, -1)) }, uCien: { value: null }, uGora: { value: pusta }, uLampy: { value: pusta }, uPkt: { value: 1 }, uMC: { value: new Matrix4() }, uMG: { value: new Matrix4() }, uProb: { value: [0, 0] }, uTex: { value: new Vector4(1 / 2048, 1 / 2048, 2, 90) }, uBarwa: { value: new Vector4() }, uFalaL: { value: 1e6 }, uEkran: { value: new Vector2(1, 1) }, uWybrana: { value: 0 }, uKolor: { value: new Vector4(1, 1, 1, 1) },
    };
    const mat = (v, f, o = {}) => { const { u, ...z } = o; return new RawShaderMaterial({ glslVersion: GLSL3, vertexShader: v, fragmentShader: f, uniforms: Object.assign({}, this.u, u || {}), ...z }); };
    this.m = {
      teren: mat(V_TEREN, F_TEREN), bud: mat(V_BUD, F_BUD, { side: DoubleSide }), kr: mat(V_KR, F_KR, MIES),
      ul: mat(V_UL, F_UL, { ...MIES, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
      woda: mat(V_PL, F_WODA, { ...MWODA, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), lat: mat(V_LA, F_LA, MBLASK),
      drz: mat(V_DRZ, F_DRZ), wst: mat(V_WST, F_WST, { ...MIES, side: DoubleSide, u: { uGrub: { value: 1 } } }),
      ogolny: mat(V_TEREN, F_TEREN, { u: { uOgolny: { value: 1 } } }), of: mat(V_OF, F_OF, { side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
      slup: mat(V_SL, F_SL, { ...MBLASK, side: DoubleSide }), gran: mat(V_LIN, F_LIN, MIES), rzeki: mat(V_LIN, F_LIN, MIES),
      niebo: mat(V_NIEBO, F_NIEBO, { depthTest: false, depthWrite: false, u: { uOdwr: { value: new Matrix4() } } }),
      kurtyna: mat(V_KUR, F_KUR, { ...MBLASK, side: DoubleSide, u: { uWysK: { value: 100 }, uMoc: { value: 0 }, uKol: { value: new Vector3(1, .78, .42) } } }),
    };
    this.kafle = new Map(); this.kolejka = []; this.wDrodze = 0; this.cele = { powodz: 0, zabytki: 0, lotnisko: 0, grunt: 0, linie: 0 }; this.pola = {}; this.lin = 0; this.kurW = []; this.nazwyW = []; this.znak = null;
    this.v = { x: 150, y: -350, d: 2600, a: -28, p: 34 }; this.c = { ...this.v }; this.lot = null; this.oferty = []; this.miejsca = []; this.brudne = true; this.czas = 0; this.ost = 0; this.widoczna = true; this.dziala = true; this.auto = this.o.ruch; this.srFps = 16;
    this.poziom = 0; this.switOd = null; this.maxKafli = this.maly ? 42 : this.tel ? 56 : 96; this.nZadan = this.maly ? 3 : 5;
    this.gotowa = this.start();
  }
  async start() {
    const b = this.o.dane, f = await Promise.all([fetch(b + "indeks.json").then(r => r.json()), this.gz(b + "teren.bin")]);
    this.idx = new Map(f[0].kafle.map(k => [k[0] + "_" + k[1], k])); this.idxP = {}; for (const w of POLA) this.idxP[w] = new Set((f[0].pola[w] || []).map(k => k[0] + "_" + k[1]));
    this.idxD = new Set((f[0].drzewa || []).map(k => k[0] + "_" + k[1])); this.terenOgolny(f[1], f[0]);
    const n = Math.max(1, Math.min(this.maly ? 2 : 3, (navigator.hardwareConcurrency || 4) - 1)); this.prac = [];
    for (let i = 0; i < n; i++) { const w = new Worker(this.o.pracownik); w.onmessage = e => this.przyszlo(e.data); w.wolny = 0; this.prac.push(w); }
    this.sterowanie(); new ResizeObserver(() => this.rozmiar()).observe(this.pole); this.rozmiar();
    new IntersectionObserver(e => { this.widoczna = e[e.length - 1].isIntersecting; if (this.widoczna) this.obudz(); }, { rootMargin: "80px" }).observe(this.pole);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) this.obudz(); });
    const im = new Image(); im.onload = () => { const t = new Texture(im); t.generateMipmaps = true; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.needsUpdate = true; this.u.uSwiatla.value = t; this.brudne = true; this.obudz(); }; im.src = b + "swiatla.webp";
    const iz = new Image(); iz.onload = () => { const t = new Texture(iz); t.generateMipmaps = true; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.anisotropy = 8; t.needsUpdate = true; this.zOg = t; this.brudne = true; this.obudz(); }; iz.src = b + "ziemia.webp";
    this.obudz(); return this;
  }
  async gz(u) { const r = await fetch(u); if (!r.ok) throw new Error(u); let b = await r.arrayBuffer(); const h = new Uint8Array(b); if (h[0] === 0x1f && h[1] === 0x8b) b = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer(); return b; }
  terenOgolny(b, idx) {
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
    // które kafle są już wczytane: R = jest (teren ogólny ustępuje), G = jak bardzo już widać dokładne miasto
    const Z = this.zaj = { x: -25, y: -35, w: 64, h: 64 }; Z.d = new Uint8Array(Z.w * Z.h * 2); Z.t = new DataTexture(Z.d, Z.w, Z.h, RGFormat, UnsignedByteType); Z.t.magFilter = Z.t.minFilter = LinearFilter; Z.t.needsUpdate = true; this.u.uPokr.value = Z.t; this.u.uZaj.value.set(Z.x, Z.y, Z.w, Z.h);
    const nb = new BufferGeometry(); nb.boundingSphere = new Sphere(new Vector3(), 1e6); nb.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 3, -1, -1, 3]), 2)); const ni = this.niebo = new Mesh(nb, this.m.niebo); ni.frustumCulled = false; ni.renderOrder = -20; ni.onBeforeRender = () => { this.m.niebo.uniforms.uOdwr.value.multiplyMatrices(this.kam.matrixWorld, this.kam.projectionMatrixInverse); this.m.niebo.uniformsNeedUpdate = true; }; this.sc.add(ni);
    const msh = new Mesh(G, this.m.ogolny); msh.frustumCulled = false; msh.renderOrder = -10; msh.onBeforeRender = () => this.ustawPola(this.m.ogolny, null); this.sc.add(msh);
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
    for (const [d, id, i, j] of R) { let k = this.kafle.get(id); if (k) { k.dal = d; if (k.lekki && k.stan === 2 && !k.wymiana && d < 4000 && this.wDrodze < this.nZadan) { k.wymiana = true; this.zlec(id, k, false); } continue; } if (this.wDrodze >= this.nZadan) break; this.kafle.set(id, k = { i, j, stan: 1, dal: d }); this.zlec(id, k, d > 4700); }
    for (const w of POLA) { if (!this.cele[w]) continue; this.ogolnePole(w); for (const [d, id] of R) { const k = this.kafle.get(id); if (!k || k.stan !== 2 || k.p[w] !== undefined) continue; if (!this.idxP[w].has(id)) { k.p[w] = null; this.brudne = true; continue; } if (this.wDrodze >= this.nZadan) break; k.p[w] = 0; this.wDrodze++; this.pracownik().postMessage({ pole: w, id, w: 257, h: 257, url: this.o.dane + w + "_" + id + ".bin" }); } }
  }
  pracownik() { let w = this.prac[0]; for (const p of this.prac) if (p.wolny < w.wolny) w = p; w.wolny++; return w; }
  zlec(id, k, lekki) { this.wDrodze++; const pkt = this.oferty.filter(o => !o.obrys && Math.floor(o.x / S) === k.i && Math.floor(o.y / S) === k.j).map(o => [o.id, (o.x - (k.i + .5) * S) * 10, (o.y - (k.j + .5) * S) * 10]); this.pracownik().postMessage({ id, lekki: lekki && !pkt.length, url: this.o.dane + id + ".bin", drz: this.idxD && this.idxD.has(id) ? this.o.dane + "d_" + id + ".bin" : null, szcz: this.o.dane + "x_" + id + ".bin", punkty: pkt.length ? pkt : null }); }
  przyszlo(w) {
    this.wDrodze--; for (const p of this.prac) if (p.wolny) { p.wolny--; break; }
    if (w.pole && !w.id) { if (!w.blad) { this.pola[w.pole] = this.teksturaPola(w.A, w.w, w.h); this.brudne = true; } return this.obudz(); }
    const k = this.kafle.get(w.id); if (!k) return this.obudz();
    if (w.pole) { if (!w.blad) { k.p[w.pole] = this.teksturaPola(w.A, 257, 257); this.brudne = true; } return this.obudz(); }
    if (w.blad) { this.kafle.delete(w.id); this.idx.delete(w.id); return this.obudz(); }
    const stary = k.g && { g: k.g, geo: k.geo }; if (stary) this.zdejmijOferty(k); k.lekki = w.lekki; k.md = k.ml2 = k.mj = k.ml = k.mb = k.mk = null;
    const g = k.g = new Group(); g.position.set((k.i + .5) * S, 0, -(k.j + .5) * S); g.scale.setScalar(.1); g.updateMatrixWorld(true); g.matrixAutoUpdate = false; k.siatka = w.siatka; k.czas = stary ? -1e3 : this.czas; k.p = k.p || {}; k.po = stary ? k.po : 0; k.start = w.B.start; k.startK = w.B.startK; k.nb = w.B.start.length - 1; k.geo = [];
    const kula = new Sphere(new Vector3(0, (w.T.mn + w.B.maxY) / 2 || 0, 0), Math.hypot(14300, Math.max(400, (w.B.maxY - w.T.mn) / 2 || 400)));
    const geo = (atr, I) => { const q = new BufferGeometry(), ix = new BufferAttribute(I, 1); for (const n in atr) { atr[n].onUpload(zwolnij); q.setAttribute(n, atr[n]); } ix.onUpload(zwolnij); q.setIndex(ix); q.boundingSphere = kula; k.geo.push(q); return q; };
    const przed = (m, mt) => { m.onBeforeRender = () => { this.ustawPola(mt, k); mt.uniforms.uRosnie.value = this.o.ruch ? gladko(ogr((this.czas - k.czas) / 1.1, 0, 1)) : 1; }; m.matrixAutoUpdate = false; g.add(m); m.updateMatrixWorld(true); return m; };
    przed(new Mesh(geo({ position: new BufferAttribute(w.T.P, 4), normal: new BufferAttribute(w.T.No, 4, true) }, w.T.I), this.m.teren), this.m.teren);
    if (!k.zi) this.ziemiaKafla(k);
    if (w.W.I.length) przed(new Mesh(geo({ position: new BufferAttribute(w.W.P, 4) }, w.W.I), this.m.woda), this.m.woda).renderOrder = 2;
    if (w.U.I.length) przed(new Mesh(geo({ position: new BufferAttribute(w.U.P, 4), aA: new BufferAttribute(w.U.A, 4, true), aS: new BufferAttribute(w.U.Q, 1) }, w.U.I), this.m.ul), this.m.ul).renderOrder = 3;
    if (w.B.I.length) { const P = new BufferAttribute(w.B.P, 4), A = new BufferAttribute(w.B.A, 4, true), C = new BufferAttribute(w.B.C, 4, true); k.mb = przed(new Mesh(geo({ position: P, aA: A, aB: C }, w.B.I), this.m.bud), this.m.bud); if (w.B.J.length) k.mj = przed(new Mesh(geo({ position: P, aA: A, aB: C }, w.B.J), this.m.bud), this.m.bud); k.mk = przed(new LineSegments(geo({ position: P, aA: A }, w.B.K), this.m.kr), this.m.kr); k.mk.renderOrder = 4;
      for (const id in w.B.trafienia) this.budynekOferty(id, w.B.trafienia[id], P, A, w.B.I.subarray(w.B.start[w.B.trafienia[id].b], w.B.start[w.B.trafienia[id].b + 1]), k); }
    if (w.D && w.D.length) { const aD = new InstancedBufferAttribute(w.D, 4); k.nd = w.D.length / 4; const dr = D => { const q = new InstancedBufferGeometry(); q.setAttribute("position", D.p); q.setIndex(D.i); q.setAttribute("aD", aD); q.instanceCount = k.nd; q.boundingSphere = kula; k.geo.push(q); return przed(new Mesh(q, this.m.drz), this.m.drz); }; k.md = dr(DRZEWO); k.ml2 = dr(DRZEWKO); aD.onUpload(zwolnij); }
    if (w.U.L.length) { const q = new BufferGeometry(); q.setAttribute("aL", new BufferAttribute(w.U.L, 4)); q.setDrawRange(0, k.nl = w.U.L.length / 4); q.boundingSphere = kula; k.geo.push(q); k.ml = new Points(q, this.m.lat); k.ml.renderOrder = 7; k.ml.matrixAutoUpdate = false; g.add(k.ml); k.ml.updateMatrixWorld(true); }
    k.stan = 2; this.ostKafel = this.czas; this.sc.add(g); if (stary) { this.sc.remove(stary.g); stary.geo.forEach(q => q.dispose()); k.wymiana = false; } else { this.zajete(k, 255, this.o.ruch ? 0 : 255); k.po = this.o.ruch ? 0 : 1; } this.brudne = this.swBrudne = true; this.obudz();
  }
  zajete(k, r, g) { const n = ((k.j - this.zaj.y) * this.zaj.w + k.i - this.zaj.x) * 2; this.zaj.d[n] = r; this.zaj.d[n + 1] = g; this.zaj.t.needsUpdate = true; }

  /* pola odległości warstw: dokładne w kaflach, zgrubne (co 50 m) dla całego obszaru */
  teksturaPola(A, w, h) { const t = new DataTexture(A, w, h, RGBAFormat); t.minFilter = t.magFilter = LinearFilter; t.wrapS = t.wrapT = ClampToEdgeWrapping; t.needsUpdate = true; return t; }
  ogolnePole(w) { if (this.pola[w] !== undefined) return; this.pola[w] = null; this.wDrodze++; this.pracownik().postMessage({ pole: w, w: 2000, h: 1960, url: this.o.dane + w + ".bin" }); }
  /* trzy panele obrazu (roślinność, jasność, ciepło barwy) w jedną teksturę; wiersze od południa, jak współrzędne mapy */
  ziemiaKafla(k) {
    const im = new Image(); im.onload = () => { const n = im.naturalHeight, c = this.pzc || (this.pzc = Object.assign(document.createElement("canvas"), { width: n * 3, height: n }).getContext("2d", { willReadFrequently: true })); c.drawImage(im, 0, 0); const d = c.getImageData(0, 0, n * 3, n).data, A = new Uint8Array(n * n * 4);
      for (let y = 0; y < n; y++) for (let x = 0, a = (n - 1 - y) * n * 4, b = y * n * 12; x < n; x++, a += 4, b += 4) { A[a] = d[b]; A[a + 1] = d[b + n * 4]; A[a + 2] = d[b + n * 8]; A[a + 3] = 255; }
      const t = this.teksturaPola(A, n, n); t.generateMipmaps = true; t.minFilter = LinearMipmapLinearFilter; t.anisotropy = 4; k.zi = t; if (k.stan !== 2) t.dispose(); this.brudne = true; this.obudz(); }; im.src = this.o.dane + "z_" + k.i + "_" + k.j + ".webp";
  }
  ustawPola(mt, k) {
    { const u = mt.uniforms, O = this.u.uObszar.value; if (k && k.zi) { u.uZiem.value = k.zi; u.uKZ.value.set(1 / 202 - k.i * 200 / 202, 1 / 202 - k.j * 200 / 202, 1 / 2020, 1 / 2020); } else if (this.zOg) { u.uZiem.value = this.zOg; u.uKZ.value.set(-O.x / O.z, -O.y / O.w, 1 / O.z, 1 / O.w); } }
    const u = mt.uniforms, O = this.u.uObszar.value, W = this.u.uWar.value, m = 256 / 257 / S;
    for (let n = 0; n < 4; n++) { if (W.getComponent(n) <= .003) continue; const w = POLA[n], t = k && k.p[w], og = this.pola[w]; const f = u.uK.value[n];
      if (t) { u["uM" + n].value = t; f.set(.5 / 257 - k.i * S * m, .5 / 257 - k.j * S * m, m, m); u.uRz.value.setComponent(n, 64); }
      else if (og && !(k && t === null)) { u["uM" + n].value = og; f.set(-O.x / O.z, -O.y / O.w, 1 / O.z, 1 / O.w); u.uRz.value.setComponent(n, 256); }
      else { u["uM" + n].value = this.pusta; f.set(0, 0, 0, 0); u.uRz.value.setComponent(n, 64); } }
    mt.uniformsNeedUpdate = true;
  }
  async dekoduj(u) { const d = new Uint8Array(await this.gz(u)), n = 257, c = d.length / (n * n), W = []; for (let q = 0; q < c; q++) { const o = d.subarray(q * n * n, (q + 1) * n * n); for (let y = 1; y < n; y++) for (let x = 0; x < n; x++) o[y * n + x] += o[(y - 1) * n + x]; for (let y = 0; y < n; y++) for (let x = 1; x < n; x++) o[y * n + x] += o[y * n + x - 1]; W.push(o); } return W; }
  /* co mapy urzędowe mówią o punkcie: odległości od granic stref w metrach, w środku dodatnie (-64 = dalej niż 60 m) */
  async sprawdz(x, y) {
    const i = Math.floor(x / S), j = Math.floor(y / S), id = i + "_" + j, u = (x / S - i) * 256, v = (y / S - j) * 256, a = Math.min(255, Math.floor(u)), b = Math.min(255, Math.floor(v)), p = u - a, q = v - b, w = {}; this.pam = this.pam || new Map();
    await Promise.all(POLA.map(async n => { if (!this.idxP[n].has(id)) return; const kl = n + "_" + id; if (!this.pam.has(kl)) this.pam.set(kl, this.dekoduj(this.o.dane + kl + ".bin")); const K = await this.pam.get(kl).catch(() => { this.pam.delete(kl); return null; }); if (K) w[n] = K.map(t => { const g = (r, c) => t[r * 257 + c]; return ((g(b, a) * (1 - p) + g(b, a + 1) * p) * (1 - q) + (g(b + 1, a) * (1 - p) + g(b + 1, a + 1) * p) * q - 128) / 127 * 64; }); }));
    const L = await this.daneLinii().catch(() => []); let naj = 1e9, kv = 0; for (const [k, P] of L) for (let n = 2; n < P.length; n += 2) { const x0 = P[n - 2], y0 = P[n - 1], dx = P[n] - x0, dy = P[n + 1] - y0, t = ogr(((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy || 1), 0, 1), d = Math.hypot(x0 + dx * t - x, y0 + dy * t - y); if (d < naj) { naj = d; kv = k; } }
    return { obszar: this.idx.has(id), pola: w, linia: naj, kv };
  }
  daneLinii() { return this.linieP || (this.linieP = fetch(this.o.dane + "linie.json").then(r => r.json()).catch(e => { this.linieP = null; throw e; })); }

  /* linie wysokiego napięcia: słupy i przewody w kawałkach 8 x 8 km, z daleka sama kreska */
  async linieBuduj() {
    if (this.kLin) return; this.kLin = new Map(); const L = await this.daneLinii().catch(() => { this.kLin = null; return []; }), B = 8000;
    const dod = (o, a, b, g, t) => { o.P.push(...a); o.Q.push(...b); o.G.push(g, t); };
    for (const [kv, P] of L) { const wy = kv >= 400 ? 48 : kv >= 220 ? 38 : 26, ra = kv >= 400 ? 11 : kv >= 220 ? 8.5 : 4.6, n = P.length / 2; let dl = 0;
      const pk = i => [P[i * 2], P[i * 2 + 1], this.wys(P[i * 2], P[i * 2 + 1])], kier = i => { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), x = P[b * 2] - P[a * 2], y = P[b * 2 + 1] - P[a * 2 + 1], l = Math.hypot(x, y) || 1; return [-y / l, x / l]; };
      for (let i = 0; i < n; i++) { const A = pk(i), ka = kier(i), id = Math.floor(A[0] / B) + "_" + Math.floor(A[1] / B); let o = this.kLin.get(id); if (!o) this.kLin.set(id, o = { b: { P: [], Q: [], G: [] }, d: { P: [], Q: [], G: [] }, x: (Math.floor(A[0] / B) + .5) * B, y: (Math.floor(A[1] / B) + .5) * B });
        const w = (x, y, h) => [A[0] + ka[0] * x + ka[1] * y, A[2] + h, -(A[1] + ka[1] * x - ka[0] * y)], r = 2.3 + wy * .035; // słup: cztery nogi, trzon i ramiona
        for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) dod(o.b, w(sx * r, sy * r, 0), w(0, 0, wy * .98), 1.15, 0); for (const f of [.25, .5]) { const q = r * (1 - f); dod(o.b, w(-q, -q, wy * f), w(q, q, wy * f), .8, 0); dod(o.b, w(-q, q, wy * f), w(q, -q, wy * f), .8, 0); }
        for (const [f, e] of [[.72, 1], [.86, .78]]) { dod(o.b, w(-ra * e, 0, wy * f), w(ra * e, 0, wy * f), 1.1, 0); dod(o.b, w(-ra * e, 0, wy * f), w(0, 0, wy * (f + .08)), .7, 0); dod(o.b, w(ra * e, 0, wy * f), w(0, 0, wy * (f + .08)), .7, 0); }
        if (i < n - 1) { const C = pk(i + 1), kc = kier(i + 1), D = Math.hypot(C[0] - A[0], C[1] - A[1]), zw = Math.min(wy * .26, D * D / 9000 + .4); dod(o.d, [A[0], A[2] + wy * .8, -A[1]], [C[0], C[2] + wy * .8, -C[1]], 1, dl);
          for (const [x, h] of [[-ra, .70], [ra, .70], [-ra * .78, .84], [ra * .78, .84], [0, .98]]) { let pop = null; for (let q = 0; q <= 6; q++) { const t = q / 6, nx = mieszaj(ka[0], kc[0], t) * x, ny = mieszaj(ka[1], kc[1], t) * x, pt = [mieszaj(A[0], C[0], t) + nx, mieszaj(A[2], C[2], t) + wy * h - 4 * zw * t * (1 - t), -(mieszaj(A[1], C[1], t) + ny)]; if (pop) dod(o.b, pop, pt, x ? .85 : .55, dl + D * (t - 1 / 6)); pop = pt; } } dl += D; } } }
    const kw = new BufferAttribute(new Float32Array([-1, 0, 1, 0, 1, 1, -1, 1]), 2), ix = new BufferAttribute(new Uint16Array([0, 1, 2, 0, 2, 3]), 1);
    for (const o of this.kLin.values()) for (const t of ["b", "d"]) { const g = new InstancedBufferGeometry(), q = o[t]; g.setAttribute("position", kw); g.setIndex(ix); g.setAttribute("aP", new InstancedBufferAttribute(new Float32Array(q.P), 3)); g.setAttribute("aQ", new InstancedBufferAttribute(new Float32Array(q.Q), 3)); g.setAttribute("aG", new InstancedBufferAttribute(new Float32Array(q.G), 2)); g.instanceCount = q.G.length / 2; g.boundingSphere = new Sphere(new Vector3(o.x, 250, -o.y), B * .75 + 800); const m = new Mesh(g, this.m.wst); m.renderOrder = 7; m.visible = false; m.onBeforeRender = () => { this.m.wst.uniforms.uGrub.value = t === "b" ? .78 : 1.45; this.m.wst.uniformsNeedUpdate = true; }; o[t] = m; this.sc.add(m); }
    this.brudne = true; this.obudz();
  }
  /* świetlne ściany na granicach lotniska i kopalni oraz nazwy warstw */
  async dodatki() {
    if (this.dod) return; this.dod = 1; const b = this.o.dane, [Z, N] = await Promise.all(["strefy.json", "nazwy.json"].map(f => fetch(b + f).then(r => r.json()))).catch(() => { this.dod = 0; return [null, null]; }); if (!Z) return;
    const KOL = { lotnisko: new Vector3(.98, .50, .40), grunt: new Vector3(.70, .92, .95) }; const d = (w, l) => { const m = this.kurtyna(l, KOL[w]); m.userData = { w }; m.visible = false; this.kurW.push(m); this.sc.add(m); }; for (const l of Z.lotnisko[0]) d("lotnisko", l); for (const l of Z.kopalnia) d("grunt", l);
    for (const w in N) for (const [n, x, y] of N[w]) { const el = document.createElement("span"); el.className = "m3-nazwa rw rw-" + w; el.textContent = n[0] === "@" ? this.o.teksty[n.slice(1)] || "" : n; this.etyk.appendChild(el); this.nazwyW.push({ w, x, y, r: n[0] === "@" ? 9 : 8, el, a: 0 }); } this.brudne = true; this.obudz();
  }
  zdejmijOferty(k) { for (const o of this.oferty) if (o.kafel === k) { if (o.bryla) { this.sc.remove(o.bryla); o.bryla.geometry.dispose(); o.bryla = null; } o.kafel = null; } }
  usun(id, k) { if (k.zi) k.zi.dispose(); k.stan = 0; this.kafle.delete(id); if (k.g) { this.sc.remove(k.g); k.geo.forEach(g => g.dispose()); } for (const w in k.p || {}) k.p[w] && k.p[w].dispose(); this.zdejmijOferty(k); this.zajete(k, 0, 0); this.brudne = this.swBrudne = true; }

  /* oferty */
  ustawOferty(L) {
    for (const p of this.u.uPuste.value) p.z = -1; for (const o of this.oferty) { o.el.remove(); o.slup && this.sc.remove(o.slup); o.bryla && this.sc.remove(o.bryla); }
    this.oferty = L.map(q => { const o = { ...q, id: String(q.id) }; o.el = document.createElement("button"); o.el.type = "button"; o.el.className = "m3-oferta"; o.el.setAttribute("aria-label", q.opis || q.etykieta); const s = document.createElement("span"); s.textContent = q.etykieta; o.el.appendChild(s); o.el.addEventListener("click", e => { e.stopPropagation(); if (this.ciag) return; this.wybierz(o.id); }); this.etyk.appendChild(o.el);
      const g = new BufferGeometry(), h = 1, b = 1; g.setAttribute("position", new BufferAttribute(new Float32Array([-b, 0, 0, b, 0, 0, b, h, 0, -b, h, 0]), 3)); g.setAttribute("uv", new BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.boundingSphere = new Sphere(new Vector3(), 1e5); const m = o.slup = new Mesh(g, this.m.slup); m.frustumCulled = false; m.renderOrder = 8; m.onBeforeRender = () => { this.m.slup.uniforms.uWybrana.value = o.id === this.wybrana ? 1 : 0; this.m.slup.uniformsNeedUpdate = true; }; this.sc.add(m); o.szczyt = 12; if (o.obrys) this.wlasnaBryla(o); return o; });
    { if (this.lOf) { this.sc.remove(this.lOf); this.lOf.geometry.dispose(); } const q = new BufferGeometry(), L = new Float32Array(this.oferty.length * 4); this.oferty.forEach((o, i) => L.set([o.x, 0, -o.y, 3.4], i * 4)); q.setAttribute("aL", new BufferAttribute(L, 4)); q.setDrawRange(0, this.oferty.length); q.boundingSphere = new Sphere(new Vector3(), 1e6); this.lOf = new Points(q, this.m.lat); this.lOf.visible = false; this.lOf.frustumCulled = false; this.sc.add(this.lOf); }
    this.pokazOferty = true; for (const [id, k] of this.kafle) if (this.oferty.some(o => !o.obrys && Math.floor(o.x / S) === k.i && Math.floor(o.y / S) === k.j)) this.usun(id, k); this.brudne = true; this.obudz();
  }
  budynekOferty(id, t, P, A, I, k) { const o = this.oferty.find(q => q.id === id); if (!o) return; const g = new BufferGeometry(); g.setAttribute("position", P); g.setAttribute("aA", A); g.setIndex(new BufferAttribute(I, 1)); g.boundingSphere = new Sphere(new Vector3(), 1e6); const m = new Mesh(g, this.m.of); m.position.copy(k.g.position); m.scale.setScalar(.1); this.dodajBryle(o, m); o.kafel = k; o.szczyt = t.h / 10; o.grunt = t.g / 10; }
  dodajBryle(o, m) { m.frustumCulled = false; m.renderOrder = 5; m.onBeforeRender = () => { this.m.of.uniforms.uWybrana.value = o.id === this.wybrana ? 1 : 0; this.m.of.uniformsNeedUpdate = true; }; o.bryla = m; this.sc.add(m); this.swBrudne = true; }
  wlasnaBryla(o) { // budynek, którego nie ma jeszcze na mapie: obrys z programu (metry względem punktu oferty) i wysokość
    const h = o.wysokosc || 9, n = o.obrys.length, P = [], A = [], I = []; o.obrys.forEach(([x, y]) => { P.push(x, 0, -y, 0, x, h, -y, 0); A.push(0, 0, 0, 0, 255, 0, 0, 0); }); for (let i = 0; i < n; i++) { const j = (i + 1) % n; I.push(i * 2, j * 2, i * 2 + 1, j * 2, j * 2 + 1, i * 2 + 1); } for (let i = 1; i < n - 1; i++) I.push(1, i * 2 + 1, (i + 1) * 2 + 1);
    const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(P), 4)); g.setAttribute("aA", new BufferAttribute(new Uint8Array(A), 4, true)); g.setIndex(I); g.boundingSphere = new Sphere(new Vector3(), 1e6); const m = new Mesh(g, this.m.of); m.position.set(o.x, this.wys(o.x, o.y), -o.y); this.dodajBryle(o, m); o.szczyt = h; o.wlasna = true; const q = this.u.uPuste.value.find(p => p.z < 0); if (q) q.set(o.x, -o.y, Math.max(...o.obrys.map(([x, y]) => Math.hypot(x, y))) + 9);
  }
  /* widok, w którym mieszczą się wszystkie punkty P = [[x, y], …] razem ze swoimi cenami; `waski`: miejsce na przyciski z prawej */
  obejmij(P, a, p, waski) {
    const k = new PerspectiveCamera(this.kam.fov, this.w / this.h, 1, 1e5), V = new Vector3(), A = a * RAD, B = p * RAD, tg = Math.tan(this.kam.fov * RAD / 2), sx = waski ? -.05 : 0, sy = -Math.min(.14, 58 / this.h), py = waski ? .62 : ogr(1 - 160 / this.h, .45, .72); let x = P.reduce((s, q) => s + q[0], 0) / P.length, y = P.reduce((s, q) => s + q[1], 0) / P.length, d = Math.max(1100, ...P.map(q => Math.hypot(q[0] - x, q[1] - y) * 5));
    for (let i = 0; i < 60; i++) {
      const h = this.wys(x, y), r = Math.cos(B) * d; k.position.set(x - Math.sin(A) * r, h + Math.sin(B) * d, -(y - Math.cos(A) * r)); k.lookAt(x, h, -y); k.updateMatrixWorld(true); let a0 = 9, a1 = -9, b0 = 9, b1 = -9;
      for (const q of P) { V.set(q[0], this.wys(q[0], q[1]) + 25, -q[1]).project(k); a0 = Math.min(a0, V.x); a1 = Math.max(a1, V.x); b0 = Math.min(b0, V.y); b1 = Math.max(b1, V.y); }
      const u = ((a0 + a1) / 2 - sx) * d * tg * this.w / this.h, w = ((b0 + b1) / 2 - sy) * d * tg / Math.sin(B); x += (u * Math.cos(A) + w * Math.sin(A)) * .8; y += (-u * Math.sin(A) + w * Math.cos(A)) * .8;
      const e = Math.max((a1 - a0) / 2 / (waski ? .61 : .78), (b1 - b0) / 2 / py, 1e-3), d0 = d; d = ogr(d * ogr(e ** .7, .8, 1.25), 1100, 42000); if (Math.abs(d / d0 - 1) < .01 && Math.abs(u) + Math.abs(w) < d * .01) break;
    }
    return { x, y, d: Math.min(d, 42000), a, p };
  }
  podswietl(id) { for (const q of this.oferty) q.el.classList.toggle("nad", q.id === id); }
  wybierz(id, lec = true) { this.wybrana = id; const o = this.oferty.find(q => q.id === id); for (const q of this.oferty) q.el.classList.toggle("wyb", q === o); if (o && lec) { const w = Object.values(this.cele).some(Boolean); this.lec({ x: o.x, y: o.y, d: w ? 950 : 430, p: w ? 48 : 34 }); } this.o.naWybor && this.o.naWybor(o || null); this.brudne = true; this.obudz(); }

  /* znacznik sprawdzanego punktu */
  ustawZnak(x, y) { if (this.znak) { this.znak.el.remove(); this.znak = null; } this.brudne = true; this.obudz(); if (x == null) return; const el = document.createElement("span"); el.className = "m3-znak"; this.etyk.appendChild(el); this.znak = { x, y, el }; }

  /* nazwy miejsc */
  ustawMiejsca(L) { this.miejsca = L.map(([nazwa, x, y, r]) => { const el = document.createElement("span"); el.className = "m3-nazwa r" + r; el.textContent = nazwa; this.etyk.appendChild(el); return { nazwa, x, y, r, el, a: 0 }; }); this.brudne = true; }
  ustawKadr(przes, strefy, dol = 0) { this.przes = przes; this.przesY = dol; this.strefy = strefy; this.brudne = true; this.obudz(); }
  warstwa(id, tak) { const byla = this.cele[id]; this.cele[id] = tak ? 1 : 0; if (tak && !byla) { this.u.uSrodek.value.set(this.v.x, this.v.y); this.dodatki(); const n = POLA.indexOf(id); if (n >= 0) this.u.uFala.value.setComponent(n, this.o.ruch ? 0 : 1e6); else { this.u.uFalaL.value = this.o.ruch ? 0 : 1e6; this.linieBuduj(); } } this.brudne = true; this.obudz(); }

  /* granica dzielnicy albo gminy: złota kurtyna światła. L = [x, y, x, y, …] w metrach, null = zgaś */
  granica(L) { if (this.kur) { this.sc.remove(this.kur); this.kur.geometry.dispose(); this.kur = null; } this.brudne = true; this.obudz(); if (!L) return; this.kur = this.kurtyna(L); this.kurOd = this.czas; this.sc.add(this.kur); }
  kurtyna(L, kol) {
    const P = [], I = [], n = L.length / 2; let k = 0;
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, x = L[i * 2], y = L[i * 2 + 1], dx = L[j * 2] - x, dy = L[j * 2 + 1] - y, m = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 160)); for (let s = 0; s < m; s++) { const a = x + dx * s / m, b = y + dy * s / m, h = this.wys(a, b) + 1; P.push(a, h, -b, 0, a, h, -b, 1); k++; } }
    for (let i = 0; i < k; i++) { const j = (i + 1) % k; I.push(i * 2, j * 2, i * 2 + 1, j * 2, j * 2 + 1, i * 2 + 1); }
    const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(P), 4)); g.setIndex(new BufferAttribute(new Uint32Array(I), 1)); g.boundingSphere = new Sphere(new Vector3(), 1e6);
    const m = new Mesh(g, this.m.kurtyna), zl = new Vector3(1, .78, .42); m.frustumCulled = false; m.renderOrder = 7; m.moc = m.wysK = 0; m.onBeforeRender = () => { const u = this.m.kurtyna.uniforms; u.uKol.value.copy(kol || zl); u.uMoc.value = m.moc; u.uWysK.value = m.wysK; this.m.kurtyna.uniformsNeedUpdate = true; }; return m;
  }

  /* kamera */
  lec(c, czas) { const z = { ...this.v }, k = { ...this.v, ...c }; k.a = z.a + ((((k.a - z.a) % 360) + 540) % 360) - 180; this.auto = false; this.v = k; if (!this.o.ruch) { this.c = { ...k }; this.lot = null; } else { const l = Math.hypot(k.x - z.x, k.y - z.y); this.lot = { z: { ...this.c }, k, t: 0, T: czas || ogr(1.3 + Math.log2(1 + l / 900) * .55 + Math.abs(Math.log2(k.d / this.c.d)) * .22, 1.3, 4.6), garb: Math.max(0, Math.log2((l * .62 + 1) / Math.max(this.c.d, k.d))) }; } this.obudz(); }
  przerwij() { this.reczne = true; if (this.lot) { this.v = { ...this.c }; this.lot = null; } this.auto = false; this.rozped = null; }
  ogranicz() { const v = this.v; v.d = ogr(v.d, BLISKO, DALEKO); v.p = ogr(v.p, v.d > 9000 ? mieszaj(18, 48, ogr((v.d - 9000) / 30000, 0, 1)) : 20, 89); v.x = ogr(v.x, -30000, 47000); v.y = ogr(v.y, -49000, 28000); }
  przesun(dx, dy) { const v = this.v, m = v.d * this.pxNaM, a = v.a * RAD, k = 1 / Math.max(.32, Math.sin(v.p * RAD)), u = -dx * m, w = dy * m * k; v.x += u * Math.cos(a) + w * Math.sin(a); v.y += -u * Math.sin(a) + w * Math.cos(a); }
  /* punkt na ziemi pod palcem albo kursorem */
  promien(px, py) { const r = this.ramka || (this.ramka = this.plotno.getBoundingClientRect()), k = this.kam, v = new Vector3((px - r.left) / r.width * 2 - 1, 1 - (py - r.top) / r.height * 2, .5).unproject(k).sub(k.position).normalize(); if (v.y > -.03) return null; let h = this.wysD(this.c.x, this.c.y), t = (h - k.position.y) / v.y; if (!(t > 0 && t < this.c.d * 7)) return null; const x = k.position.x + v.x * t, y = -(k.position.z + v.z * t); return [x, y, v, k.position]; }
  /* dokładny punkt na powierzchni terenu (stuknięcie) */
  punktZiemi(px, py) { this.ramka = null; const g = this.promien(px, py); if (!g) return null; const [, , v, o] = g; let t = (this.wysD(g[0], g[1]) - o.y) / v.y; for (let i = 0; i < 4; i++) t = (this.wysD(o.x + v.x * t, -(o.z + v.z * t)) - o.y) / v.y; return t > 0 ? [o.x + v.x * t, -(o.z + v.z * t)] : null; }
  zoom(f, px, py) { const p = px == null ? null : this.promien(px, py), v = this.v, d = ogr(v.d * f, BLISKO, DALEKO), g = d / v.d; if (p) { v.x = p[0] + (v.x - p[0]) * g; v.y = p[1] + (v.y - p[1]) * g; } v.d = d; }
  /* przyciski + i -: do zaznaczonego miejsca albo wybranej oferty, bez zaznaczenia na wprost */
  przybliz(f) { this.przerwij(); const v = this.v, q = this.znak || this.oferty.find(o => o.id === this.wybrana), d = ogr(v.d * f, BLISKO, DALEKO), g = d / v.d; if (q && Math.hypot(q.x - v.x, q.y - v.y) < v.d * .9) { v.x = q.x + (v.x - q.x) * g; v.y = q.y + (v.y - q.y) * g; } v.d = d; this.ogranicz(); this.obudz(); }
  /* z jakiej odległości widać najbliższą strefę tej warstwy, gdy środek kadru zostaje na miejscu; 0 = nic w promieniu 16 km */
  async blisko(id) {
    const v = this.v, W = .36, r0 = v.d * W; if (id === "linie") { const l = (await this.sprawdz(v.x, v.y)).linia; return l < r0 ? v.d : l < 16000 ? l * 1.15 / W : 0; }
    let naj = 1e9; const K = []; for (const t of this.idxP[id]) { const [i, j] = t.split("_").map(Number), dx = Math.max(i * S - v.x, 0, v.x - (i + 1) * S), dy = Math.max(j * S - v.y, 0, v.y - (j + 1) * S), d = Math.hypot(dx, dy); if (d < 16000) K.push([d, i, j, t]); } K.sort((a, b) => a[0] - b[0]);
    for (const [d, i, j, t] of K) { if (d > naj || naj < r0) break; const T = await this.dekoduj(this.o.dane + id + "_" + t + ".bin").catch(() => null); if (!T) continue; for (const q of T) for (let b = 0; b < 257; b += 2) for (let a = 0; a < 257; a += 2) if (q[b * 257 + a] > 128) naj = Math.min(naj, Math.hypot(i * S + a * 7.8125 - v.x, j * S + b * 7.8125 - v.y)); }
    return naj < r0 ? v.d : naj < 16000 ? naj * 1.2 / W : 0;
  }
  zGory() { return this.v.p > 74; }

  /* Sterowanie. Palec: przesuwa; dwa palce: przybliżają, obracają, a prowadzone razem w górę lub w dół pochylają; dwa stuknięcia przybliżają to miejsce
     (przytrzymane drugie i ruch w pionie: lupa jedną ręką). Myszka: przeciąganie, kółko, prawy przycisk obraca. Stuknięcie: co jest w tym miejscu.
     Gdy strona właśnie się przewija, palec i kółko przewijają ją dalej, żeby nikt nie utknął na mapie. */
  sterowanie() {
    const el = this.pole, cel = this.plotno, P = this.pal = new Map(); this.pelny = false; this.tStrony = -1e9; this.mysz = 0; let scr = 0, mx = 0, my = 0;
    el.style.touchAction = "none";
    addEventListener("scroll", () => { this.ramka = null; if (this.pelny || P.size) return; this.tStrony = performance.now(); this.mysz = 0; el.style.touchAction = "pan-y"; clearTimeout(scr); scr = setTimeout(() => { el.style.touchAction = "none"; }, 260); }, { passive: true });
    const nasze = e => e.target === cel || e.target.closest && e.target.closest(".m3-oferta");
    el.addEventListener("pointerdown", e => {
      if (!nasze(e) || e.button === 1) return; const of = e.target !== cel; this.ramka = null; this.mysz = 1e3; if (!P.size) { this.ciag = false; this.wielo = false; }
      const s = this.stuk, t = e.timeStamp, p = { x: e.clientX, y: e.clientY, px: e.clientX, py: e.clientY, x0: e.clientX, y0: e.clientY, t, of, ruch: 0, mysz: e.pointerType === "mouse", obr: e.button === 2 || e.ctrlKey || e.shiftKey || e.metaKey, strona: e.pointerType !== "mouse" && !P.size && el.style.touchAction === "pan-y" };
      p.lupa = !P.size && !of && !p.obr && s && t - s.t < 320 && Math.hypot(p.x - s.x, p.y - s.y) < 36; if (p.lupa) { clearTimeout(s.c); this.stuk = null; }
      P.set(e.pointerId, p); if (!of) try { cel.setPointerCapture(e.pointerId); } catch (x) {} if (P.size > 1) { this.wielo = this.ciag = true; for (const q of P.values()) q.strona = false; } this.dwa = null; this.przerwij(); el.classList.add("m3-trzyma"); this.obudz();
    });
    el.addEventListener("pointermove", e => {
      if (e.pointerType === "mouse" && !P.size) { const r = Math.hypot(e.clientX - mx, e.clientY - my); mx = e.clientX; my = e.clientY; if (performance.now() - this.tStrony > 180 && r < 400) this.mysz += r; return; }
      const p = P.get(e.pointerId); if (!p) return; p.x = e.clientX; p.y = e.clientY; p.ruch = Math.max(p.ruch, Math.hypot(p.x - p.x0, p.y - p.y0)); if (p.ruch > (p.mysz ? 4 : 8) && !this.ciag && !p.strona) { this.ciag = true; if (p.of) try { cel.setPointerCapture(e.pointerId); } catch (x) {} this.o.naCiag && this.o.naCiag(); } this.obudz();
    });
    const kon = e => {
      const p = P.get(e.pointerId); if (!p) return; P.delete(e.pointerId); this.dwa = null; for (const q of P.values()) { q.px = q.x; q.py = q.y; q.zlap = true; }
      if (P.size) return; el.classList.remove("m3-trzyma"); const t = e.timeStamp; if (e.type === "pointercancel") { this.pred = null; return; }
      if (!this.ciag && !p.of && t - p.t < 450 && p.ruch < 9) { if (p.lupa) { this.zoom(.48, p.x, p.y); this.ogranicz(); } else if (!p.obr) { const s = this.stuk = { t, x: p.x, y: p.y }; s.c = setTimeout(() => { if (this.stuk === s) { this.stuk = null; const g = this.punktZiemi(p.x, p.y); if (g && this.o.naPunkt) this.o.naPunkt(g[0], g[1]); } }, 300); } }
      else if (this.pred && performance.now() - this.pred.t < 80 && !this.wielo && this.o.ruch && Math.hypot(this.pred.x, this.pred.y) > this.c.d * .12) this.rozped = { x: this.pred.x, y: this.pred.y };
      this.pred = null; this.obudz();
    };
    el.addEventListener("pointerup", kon); el.addEventListener("pointercancel", kon); el.addEventListener("contextmenu", e => { if (nasze(e)) e.preventDefault(); });
    for (const n of ["gesturestart", "gesturechange"]) el.addEventListener(n, e => e.preventDefault());
    cel.addEventListener("dragstart", e => e.preventDefault());
    el.addEventListener("wheel", e => {
      if (!nasze(e)) return; const t = performance.now(), szczypta = e.ctrlKey || e.metaKey; this.ramka = null;
      if (!this.pelny && !szczypta) { if (this.mysz < 10) return; if (e.deltaY > 0 && this.v.d > DALEKO * .99) { if (t - (this.tKolka || 0) > 320) return; e.preventDefault(); this.tKolka = t; return; } }
      e.preventDefault(); this.tKolka = t; this.przerwij(); this.zoom(Math.exp(ogr(e.deltaY * (e.deltaMode ? 24 : 1), -240, 240) * (e.ctrlKey && Math.abs(e.deltaY) < 30 ? .012 : .0017)), e.clientX, e.clientY); this.ogranicz(); this.obudz();
    }, { passive: false });
    el.addEventListener("keydown", e => { if (e.target !== el) return; const k = { ArrowLeft: [70, 0], ArrowRight: [-70, 0], ArrowUp: [0, 70], ArrowDown: [0, -70] }[e.key]; this.przerwij(); if (k) { if (e.shiftKey) { this.v.a += k[0] * .2; this.v.p += k[1] * .1; } else this.przesun(...k); } else if (e.key === "+" || e.key === "=") this.zoom(.72); else if (e.key === "-") this.zoom(1.38); else return; e.preventDefault(); this.ogranicz(); this.obudz(); });
  }
  /* jeden krok gestu na klatkę: to, co było pod palcem, zostaje pod palcem */
  gest(dt) {
    const Q = [...this.pal.values()], v = this.v; if (!Q.length) return false; const kat = a => { a /= RAD; return ((a + 540) % 360) - 180; };
    if (Q.length === 1) {
      const p = Q[0]; if (p.strona || !this.ciag && !p.zlap) return false; if (!p.zlap) { p.zlap = true; p.px = p.x0; p.py = p.y0; }
      const dx = p.x - p.px, dy = p.y - p.py; if (!dx && !dy) return false;
      if (p.obr) { v.a += dx * .28; v.p += dy * .22; } else if (p.lupa) this.zoom(Math.exp(-dy * .0075), p.x0, p.y0);
      else { const x = v.x, y = v.y, a = this.promien(p.px, p.py), b = this.promien(p.x, p.y), m = this.c.d * this.pxNaM * Math.hypot(dx, dy) * 7; if (a && b && Math.hypot(a[0] - b[0], a[1] - b[1]) < m) { v.x += a[0] - b[0]; v.y += a[1] - b[1]; } else this.przesun(dx, dy); const k = 1 - Math.exp(-dt * 26), o = this.pred || { x: 0, y: 0 }; this.pred = { x: mieszaj(o.x, (v.x - x) / dt, k), y: mieszaj(o.y, (v.y - y) / dt, k), t: performance.now() }; }
      p.px = p.x; p.py = p.y;
    } else {
      const [A, B] = Q, n = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2, l: Math.max(24, Math.hypot(A.x - B.x, A.y - B.y)), k: Math.atan2(B.y - A.y, B.x - A.x) };
      if (!this.dwa) { this.dwa = { ...n, s: n, y1: A.y, y2: B.y }; return false; } const o = this.dwa, s = o.s;
      if (!o.tryb) { const d1 = A.y - o.y1, d2 = B.y - o.y2; if (Math.abs(Math.log(n.l / s.l)) > .07 || Math.abs(kat(n.k - s.k)) > 8) o.tryb = "zoom"; else if (Math.min(Math.abs(d1), Math.abs(d2)) > 9 && d1 * d2 > 0 && Math.abs(Math.sin(s.k)) < .82 && Math.abs(n.x - s.x) < Math.abs(n.y - s.y)) o.tryb = "pochyl"; else if (Math.hypot(n.x - s.x, n.y - s.y) > 18) o.tryb = "zoom"; else return false; Object.assign(o, n); return true; }
      if (o.tryb === "pochyl") v.p += (n.y - o.y) * .24;
      else {
        const g = this.promien(o.x, o.y), b = this.promien(n.x, n.y), m = this.c.d * this.pxNaM * 7 * (Math.hypot(n.x - o.x, n.y - o.y) + 1); if (g && b && Math.hypot(g[0] - b[0], g[1] - b[1]) < m) { v.x += g[0] - b[0]; v.y += g[1] - b[1]; } else this.przesun(n.x - o.x, n.y - o.y);
        const d = ogr(v.d * o.l / n.l, BLISKO, DALEKO), f = d / v.d; if (g) { v.x = g[0] + (v.x - g[0]) * f; v.y = g[1] + (v.y - g[1]) * f; } v.d = d;
        if (!o.obr && Math.abs(kat(n.k - s.k)) > 8) { o.obr = true; o.k = n.k; } if (o.obr) { const q = -kat(n.k - o.k), r = q * RAD; v.a += q; if (g) { const x = v.x - g[0], y = v.y - g[1]; v.x = g[0] + x * Math.cos(r) + y * Math.sin(r); v.y = g[1] - x * Math.sin(r) + y * Math.cos(r); } o.k = n.k; }
      }
      o.x = n.x; o.y = n.y; o.l = n.l; if (!o.obr) o.k = n.k;
    }
    this.ogranicz(); this.c = { ...v }; return true;
  }
  ustawPelny(t) { this.pelny = t; this.pole.style.touchAction = "none"; this.ramka = null; this.rozmiar(); }
  rozmiar() { const w = this.pole.clientWidth, h = this.pole.clientHeight; if (!w || !h) return; this.w = w; this.h = h; this.ramka = null; this.u.uEkran.value.set(w / 2, h / 2); this.r.setPixelRatio(this.ostry ? this.dprMax : this.dpr); this.r.setSize(w, h, false); this.kam.aspect = w / h; this.kam.fov = w / h < .8 ? 50 : 38; this.kam.updateProjectionMatrix(); this.pxNaM = 2 * Math.tan(this.kam.fov * RAD / 2) / h; this.u.uPx.value = 2 * Math.tan(this.kam.fov * RAD / 2) / (h * this.dpr) * 1.0 * this.dpr; if (this.siatka && this.widoczna) this.rysuj(); this.brudne = true; this.obudz(); }

  /* pętla */
  obudz() { if (!this.raf && this.dziala) this.raf = requestAnimationFrame(t => this.klatka(t)); }
  klatka(t) {
    this.raf = 0; if (!this.widoczna || document.hidden || !this.siatka) { this.ost = 0; return; } const dt = this.ost ? Math.min(.1, (t - this.ost) / 1000) : .016; this.ost = t; this.czas += dt; const c = this.c, v = this.v; let ruch = false;
    if (this.gest(dt)) ruch = true;
    else if (this.lot) { const l = this.lot; l.t = Math.min(1, l.t + dt / l.T); const e = l.t < .5 ? 4 * l.t ** 3 : 1 - (-2 * l.t + 2) ** 3 / 2, m = Math.sin(Math.PI * e) * l.garb; c.d = Math.exp(mieszaj(Math.log(l.z.d), Math.log(l.k.d), e) + m * Math.LN2 * .85); c.x = mieszaj(l.z.x, l.k.x, e); c.y = mieszaj(l.z.y, l.k.y, e); c.a = mieszaj(l.z.a, l.k.a, e); c.p = mieszaj(l.z.p, l.k.p, e) + Math.sin(Math.PI * e) * Math.min(14, l.garb * 6); if (l.t >= 1) { this.lot = null; this.v = { ...l.k }; } ruch = true; }
    else { if (this.auto) { v.a += dt * 1.5; ruch = true; } if (this.rozped) { const r = this.rozped, g = Math.exp(-dt * 3.4); v.x += r.x * dt; v.y += r.y * dt; r.x *= g; r.y *= g; this.ogranicz(); c.x = v.x; c.y = v.y; ruch = true; if (Math.hypot(r.x, r.y) < c.d * .012) this.rozped = null; } const k = 1 - Math.exp(-dt * 9); for (const q of ["x", "y", "a", "p"]) { const r = v[q] - c[q]; if (Math.abs(r) > (q === "x" || q === "y" ? c.d * .0002 : .01)) { c[q] += r * k; ruch = true; } else c[q] = v[q]; } const ld = Math.log(v.d / c.d); if (Math.abs(ld) > .0005) { c.d *= Math.exp(ld * k); ruch = true; } else c.d = v.d; }
    const zaj = this.zaplanujCo = (this.zaplanujCo || 0) + dt; if (zaj > .16) { this.zaplanujCo = 0; this.zaplanuj(); }
    const W = this.u.uWar.value, F = this.u.uFala.value; for (let n = 0; n < 4; n++) { const t = this.cele[POLA[n]], w = W.getComponent(n), r = t - w; if (Math.abs(r) > .004) { W.setComponent(n, w + r * (1 - Math.exp(-dt * 6))); ruch = true; } else W.setComponent(n, t); const f = F.getComponent(n); if (t && f < 9e4) { F.setComponent(n, f + dt * Math.max(c.d * .9, f * 2.3)); ruch = true; } }
    { const r = this.cele.linie - this.lin; if (Math.abs(r) > .004) { this.lin += r * (1 - Math.exp(-dt * 6)); ruch = true; } else this.lin = this.cele.linie; if (this.cele.linie && this.u.uFalaL.value < 9e4) { this.u.uFalaL.value += dt * Math.max(c.d * .9, this.u.uFalaL.value * 2.3); ruch = true; } }
    let rosnie = !!this.kur && this.czas - this.kurOd < 1.8; for (const k of this.kafle.values()) if (k.czas !== undefined) { if (this.czas - k.czas < 1.2) rosnie = true; if (k.po < 1) { k.po = Math.min(1, k.po + dt / .9); this.zajete(k, 255, Math.round(gladko(k.po) * 255)); rosnie = true; } }
    if (this.swiatla(dt)) ruch = true;
    if (ruch) { this.bezRuchu = 0; this.wyostrz(false); } else if ((this.bezRuchu = (this.bezRuchu || 0) + dt) > .22) this.wyostrz(true); const czekaOstrosc = !ruch && !this.ostry;
    const woda = this.o.ruch && !(this.ostry && this.dpr < this.dprMax - .01) && (c.d < 9000 || this.cele.powodz || this.cele.linie); const rys = ruch || rosnie || this.brudne || woda || this.wybrana;
    if (rys) { if (ruch || rosnie || this.brudne || (this.co = (this.co || 0) + dt) > .04) { this.co = 0; this.brudne = false; this.rysuj(); if (ruch) this.jakosc(dt); } }
    if (ruch || rosnie || woda || czekaOstrosc || this.wybrana || this.wDrodze || this.brudne) this.obudz(); else if (!this.czeka) { this.czeka = setTimeout(() => { this.czeka = 0; this.zaplanuj(); if (this.wDrodze) this.obudz(); }, 200); }
  }
  /* Płynność i ostrość. W ruchu, gdy klatki trwają za długo: najpierw mniej próbek światła, potem mniejsza rozdzielczość i mniej kafli, na końcu bez cieni.
     Jeżeli krok nic nie przyspieszył (telefon sam trzyma 30 klatek), wraca pełna jakość. Podczas wczytywania nie mierzymy. W spoczynku obraz jest zawsze w pełnej rozdzielczości (wyostrz()). */
  jakosc(dt) {
    this.srFps = this.srFps * .95 + dt * 1000 * .05; if (this.wDrodze || this.czas - (this.ostKafel || 0) < 1.2) { if (this.srFps < 48) { this.srFps = Math.min(this.srFps, 20); return; } } if (this.czas - (this.zmJ || 0) < 2 || this.sufit) return;
    const P = this.probaJ; if (P) { this.probaJ = null; if (this.srFps > P.sr * .88) { this.poziom = P.poziom; this.dpr = P.dpr; this.maxKafli = P.maxKafli; this.sufit = true; this.rozmiar(); return; } }
    if (this.srFps < 27) return; this.zmJ = this.czas; this.probaJ = { sr: this.srFps, poziom: this.poziom, dpr: this.dpr, maxKafli: this.maxKafli }; const min = this.maly ? 1.2 : .9;
    if (this.poziom < 2) this.poziom = 2; else if (this.dpr > min) { this.dpr = Math.max(min, this.dpr * .75); this.maxKafli = Math.max(20, Math.round(this.maxKafli * .8)); this.rozmiar(); } else if (this.poziom < 3) this.poziom = 3; else this.probaJ = null;
  }
  wyostrz(t) { if (this.ostry === t) return; this.ostry = t; if (this.dpr < this.dprMax - .01) { this.r.setPixelRatio(t ? this.dprMax : this.dpr); this.r.setSize(this.w, this.h, false); this.u.uPx.value = 2 * Math.tan(this.kam.fov * RAD / 2) / this.h; this.brudne = true; } }
  ustawKamere() {
    const c = this.c, k = this.kam, p = c.p * RAD, a = c.a * RAD, h = this.wysD(c.x, c.y), r = Math.cos(p) * c.d; let ox = c.x - Math.sin(a) * r, oy = c.y - Math.cos(a) * r, oz = h + Math.sin(p) * c.d; oz = Math.max(oz, this.wysD(ox, oy) + 45);
    k.position.set(ox, oz, -oy); k.up.set(0, 1, 0); k.lookAt(c.x, h + Math.min(40, c.d * .02), -c.y); { const cx = this.o.ruch ? mieszaj(this.przX || 0, this.przes || 0, .09) : this.przes || 0; if (Math.abs(cx - (this.przX || 0)) > .3) this.brudne = true; this.przX = Math.abs(cx - (this.przes || 0)) < .5 ? this.przes || 0 : cx; const cy = this.o.ruch ? mieszaj(this.przY || 0, this.przesY || 0, .09) : this.przesY || 0; if (Math.abs(cy - (this.przY || 0)) > .3) this.brudne = true; this.przY = Math.abs(cy - (this.przesY || 0)) < .5 ? this.przesY || 0 : cy; if (this.przX || this.przY) k.setViewOffset(this.w, this.h, -this.przX, this.przY, this.w, this.h); else if (k.view && k.view.enabled) k.clearViewOffset(); } k.near = Math.max(4, c.d * .03); k.far = Math.max(16000, c.d * 9); k.updateProjectionMatrix(); k.updateMatrixWorld(true);
    const u = this.u; u.uOko.value.copy(k.position); u.uOdl.value = c.d; u.uMgla.value = c.d < 9000 ? 5200 + c.d * 2.0 : 23200 + (c.d - 9000) * 3.4; u.uCzas.value = this.czas; { const K = this.Y.K, z = Math.max(c.d, 700); u.uKa.value.set(c.x, c.y, z * K[0], z * K[1]); } u.uOkna.value = ogr(1.35 - c.d / 2600, 0, 1); u.uKreska.value = c.d < 900 ? 1 : ogr(1.12 - (c.d - 900) / 4200, 0, 1) * .82;
  }
  rysuj() {
    this.ustawKamere(); const c = this.c, oko = this.kam.position;
    for (const k of this.kafle.values()) { const d = Math.hypot((k.i + .5) * S - oko.x, (k.j + .5) * S + oko.z); if (k.md) { const b = d < (this.maly ? 1250 : 1900), w = c.d < 3600 && d < 3900; k.md.visible = w && b; k.ml2.visible = w && !b; if (w) k.md.geometry.instanceCount = k.ml2.geometry.instanceCount = Math.ceil(k.nd * (d > 2400 ? .55 : this.maly && d > 1500 ? .75 : 1)); } if (!k.mb) continue; const u = d < 3400 ? 1 : d < 5200 ? .62 : d < 8000 ? .34 : .18, n = Math.max(1, Math.floor(k.nb * u)); k.mb.geometry.setDrawRange(0, k.start[n]); k.mb.visible = c.d < 26000; if (k.mj) k.mj.visible = d < 3000 && c.d < 2600; k.mk.visible = this.u.uWar.value.y > .01 && d < c.d * 1.5 + 2200 && c.d < 7000; if (k.ml) k.ml.visible = this.Y.lam > 0 && c.d < 16000; if (k.mk.visible) k.mk.geometry.setDrawRange(0, k.startK[n]); }
    if (this.kur) { const q = this.o.ruch ? ogr((this.czas - this.kurOd) / 1.6, 0, 1) : 1; this.kur.moc = gladko(q); this.kur.wysK = ogr(c.d * .055, 40, 900) * gladko(q); }
    for (const m of this.kurW) { const w = this.u.uWar.value.getComponent(POLA.indexOf(m.userData.w)); m.visible = w > .01; m.moc = w * .55; m.wysK = ogr(c.d * .022, 10, 320) * gladko(ogr(w, 0, 1)); }
    if (this.kLin) for (const o of this.kLin.values()) { const r = Math.hypot(o.x - oko.x, o.y + oko.z), bl = c.d < 7000 && r < 9500; if (o.b.visible !== undefined) { o.b.visible = this.lin > .01 && bl; o.d.visible = this.lin > .01 && !bl; } }
    this.m.wst.uniforms.uBarwa.value.set(.66, .86, 1, .95 * this.lin);
    this.lRz.visible = c.d > 9000; this.lGran.visible = c.d > 4500; this.m.gran.uniforms.uKolor.value.w = ogr((c.d - 4500) / 9000, 0, .6);
    for (const o of this.oferty) { const h = o.wlasna ? this.wys(o.x, o.y) : (o.grunt != null && o.kafel ? o.grunt : this.wysD(o.x, o.y)); o.z = h; if (o.wlasna) o.bryla.position.y = this.wysD(o.x, o.y); const s = o.slup; s.visible = this.pokazOferty; if (o.bryla) o.bryla.visible = this.pokazOferty; const sk = Math.hypot(o.x - oko.x, h - oko.y, -o.y - oko.z); s.position.set(o.x, h, -o.y); o.baza = o.szczyt + Math.max(26, sk * .075); s.scale.set(Math.max(2.2, sk * .0042), o.baza * (o.dl || 1), 1); s.updateMatrixWorld(); }
    this.cienie(); this.obraz(); this.napisy(); this.o.naRuch && this.o.naRuch(c);
  }
  /* kadr w pamięci z wygładzonymi krawędziami, potem poświata i odbicia, na końcu ekran */
  obraz() {
    const r = this.r, B = r.getDrawingBufferSize(new Vector2()), W = B.x, H = B.y, u = this.u; if (!this.rt) {
      const cel = (n = 0) => new WebGLRenderTarget(4, 4, { samples: n, depthBuffer: n > 0, minFilter: LinearFilter, magFilter: LinearFilter, generateMipmaps: false }); this.rt = cel(4); this.bl = [0, 1, 2, 3, 4].map(() => [cel(), cel()]);
      const m = f => new RawShaderMaterial({ glslVersion: GLSL3, vertexShader: V_P, fragmentShader: f, depthTest: false, depthWrite: false, uniforms: { uT: { value: null }, uD: { value: null }, uR: { value: new Vector2() }, uProg: { value: 0 }, uFx: { value: new Vector4() }, uCzas: u.uCzas } }); this.pm = { dol: m(F_DOL), gora: m(F_GORA), kon: m(F_KON) };
      const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 3, -1, -1, 3]), 2)); g.boundingSphere = new Sphere(new Vector3(), 1e9); this.ps = new Scene(); this.pe = new Mesh(g, this.pm.kon); this.pe.frustumCulled = false; this.ps.add(this.pe); this.pk = new OrthographicCamera();
    }
    if (this.rt.width !== W || this.rt.height !== H) { this.rt.setSize(W, H); this.bl.forEach((b, i) => b.forEach(t => t.setSize(Math.max(2, W >> i + 1), Math.max(2, H >> i + 1)))); }
    u.uPkt.value = H / (2 * Math.tan(this.kam.fov * RAD / 2)); r.setRenderTarget(this.rt); r.render(this.sc, this.kam);
    const M = this.pm, rys = (m, cel, t, d, x, y, p) => { const q = m.uniforms; q.uT.value = t; q.uD.value = d; q.uR.value.set(x, y); q.uProg.value = p; this.pe.material = m; r.setRenderTarget(cel); r.render(this.ps, this.pk); }, F = this.Y.F || [.3, 0, .25];
    let zr = this.rt; this.bl.forEach((b, i) => { rys(M.dol, b[0], zr.texture, null, 1 / zr.width, 1 / zr.height, i ? 0 : .46); zr = b[0]; }); for (let i = 3; i >= 0; i--) { const n = i === 3 ? this.bl[4][0] : this.bl[i + 1][1]; rys(M.gora, this.bl[i][1], n.texture, this.bl[i][0].texture, .5 / n.width, .5 / n.height, .92); }
    M.kon.uniforms.uFx.value.set(F[0] * (1 - .6 * u.uPrzyg.value), F[1] * (1 - u.uPrzyg.value) * ogr(1.3 - this.c.d / 3800, .12, 1), H / 900, F[2]); rys(M.kon, null, this.rt.texture, this.bl[0][1].texture, 1 / W, 1 / H, 0);
  }
  /* Mapy światła: widok od słońca (cienie) i z góry (wysokości). Leżą w świecie, więc liczą się od nowa tylko wtedy, gdy kamera
     wyjedzie poza ich zasięg, mocno zmieni odległość albo dojdą nowe budynki, a nie w każdej klatce. */
  cienie() {
    const c = this.c, u = this.u, P = [[8, 12], [6, 8], [4, 5], [0, 0]][this.poziom]; if (this.maly && !this.poziom) P[1] = 9; const noc = this.Y.lam > 0; if (noc) P[0] = 0; u.uProb.value = P;
    const R0 = ogr(c.d * 1.12 + 260, 460, 9000), fx = c.x + Math.sin(c.a * RAD) * c.d * .28, fy = c.y + Math.cos(c.a * RAD) * c.d * .28, s = this.sw, dobre = s && Math.hypot(fx - s.x, fy - s.y) < s.R * .2 && R0 <= s.R * .84 && R0 > s.R * .46;
    if (dobre && !this.swBrudne) return; if (dobre && this.czas - s.t < .22) { this.brudne = true; return; }
    if (!this.ct) { const r0 = this.r;
      const cel = (N, por) => { const d = new DepthTexture(N, N, UnsignedShortType); d.format = DepthFormat; d.minFilter = d.magFilter = por ? LinearFilter : NearestFilter; if (por) d.compareFunction = LessEqualCompare; return new WebGLRenderTarget(N, N, { format: RedFormat, depthTexture: d, minFilter: NearestFilter, magFilter: NearestFilter }); };
      this.Nc = this.maly || this.tel ? 2048 : 4096; this.ct = cel(noc ? 16 : this.Nc, true); r0.setRenderTarget(this.ct); r0.clear(); r0.setRenderTarget(null); this.gt = cel(2048, false); this.kc = new OrthographicCamera(); this.kg = new OrthographicCamera(); this.Nl = this.maly ? 1536 : 2048; this.lt = new WebGLRenderTarget(this.Nl, this.Nl, { format: RedFormat, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter }); this.mL = new RawShaderMaterial({ glslVersion: GLSL3, vertexShader: V_LM, fragmentShader: F_LM, uniforms: { uPlama: { value: 1 } }, transparent: true, depthTest: false, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneFactor });
      const m = v => new RawShaderMaterial({ glslVersion: GLSL3, side: DoubleSide, vertexShader: "precision highp float; uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform vec3 uPuste[8]; " + v, fragmentShader: "precision mediump float; out vec4 o; void main(){ o = vec4(1.); }", uniforms: { uPuste: u.uPuste } });
      this.mB = m("in vec4 position; void main(){ gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position.xyz, 1.); }");
      this.mD = m("in vec3 position; in vec4 aD; void main(){ float s = mod(aD.w, 256.); vec4 b = modelMatrix * vec4(aD.xyz, 1.); for (int i = 0; i < 8; i++) s *= step(uPuste[i].z, distance(b.xz, uPuste[i].xy)); gl_Position = projectionMatrix * viewMatrix * vec4(b.xyz + position * s * .1, 1.); }");
    }
    const R = R0 * 1.25, D = R * 1.3 + 1500, h = this.wysD(fx, fy), v = new Vector3(), ust = (k, d, m, gora) => { k.left = k.bottom = -R; k.right = k.top = R; k.near = 10; k.far = D * 2; k.position.set(fx + d.x * D, h + d.y * D, -fy + d.z * D); k.up.copy(gora); k.lookAt(fx, h, -fy); k.updateProjectionMatrix(); k.updateMatrixWorld(true); m.multiplyMatrices(k.projectionMatrix, k.matrixWorldInverse); };
    ust(this.kc, u.uSl.value, u.uMC.value, v.set(0, 1, 0)); ust(this.kg, new Vector3(0, 1, 0), u.uMG.value, v.set(0, 0, -1)); u.uTex.value.set(1 / this.Nc, 1 / 2048, .8 + R * 2 / this.Nc * 2.2, D * 2 / 100);
    const wid = [], B = new Set(), T = new Set(), r = this.r; for (const k of this.kafle.values()) { k.mb && k.mb.visible && B.add(k.mb); if (!noc) for (const q of [k.md, k.ml2]) q && q.visible && T.add(q); } if (this.pokazOferty) for (const o of this.oferty) o.bryla && B.add(o.bryla);
    this.sc.traverse(o => { if (o.isMesh || o.isLineSegments || o.isPoints) wid.push([o, o.visible]); }); r.autoClear = false;
    if (P[1]) for (const [t, k] of noc ? [[this.gt, this.kg]] : [[this.ct, this.kc], [this.gt, this.kg]]) { r.setRenderTarget(t); r.clear(); for (const [G, m] of [[B, this.mB], [T, this.mD]]) { if (!G.size) continue; for (const [o] of wid) o.visible = G.has(o); this.sc.overrideMaterial = m; r.render(this.sc, k); } }
    if (this.Y.lam > 0) { const G = new Set(); for (const k of this.kafle.values()) k.ml && G.add(k.ml); if (this.pokazOferty && this.lOf) G.add(this.lOf); const kol = r.getClearColor(new Color()), al = r.getClearAlpha(); r.setClearColor(0, 0); r.setRenderTarget(this.lt); r.clear(); for (const [o] of wid) o.visible = G.has(o); this.mL.uniforms.uPlama.value = this.Nl / (2 * R); this.sc.overrideMaterial = this.mL; r.render(this.sc, this.kg); r.setClearColor(kol, al); u.uLampy.value = this.lt.texture; }
    this.sc.overrideMaterial = null; r.setRenderTarget(null); r.autoClear = true; for (const [o, w] of wid) o.visible = w; u.uCien.value = this.ct.depthTexture; u.uGora.value = this.gt.depthTexture; this.sw = { x: fx, y: fy, R, t: this.czas }; this.swBrudne = false; this.brudne = true;
  }
  /* inny wygląd bez ponownego wczytywania mapy */
  ustawStyl(n) { const Y = STYLE[n]; if (!Y) return; this.Y = Y; const u = this.u; Y.C.forEach((c, i) => u.uC.value[i].set(...c)); u.uG.value.set(...Y.G); u.uKm.value = Y.K[2]; u.uU.value.set(...Y.U); u.uPr.value.set(...(Y.P || [1, 0])); u.uOf.value.set(...Y.of);
    u.uSl.value.set(Math.sin(Y.az * RAD) * Math.cos(Y.el * RAD), Math.sin(Y.el * RAD), -Math.cos(Y.az * RAD) * Math.cos(Y.el * RAD)); this.swBrudne = this.brudne = true; this.obudz(); }
  /* wschód złotej godziny: miasto budzi się z nocy. Bez ruchu (prefers-reduced-motion) od razu pełne światło */
  zaswiec() { if (this.switOd == null) this.switOd = this.o.ruch ? this.czas : -1e3; this.brudne = true; this.obudz(); }
  swiatla(dt) {
    const u = this.u, noc = this.Y.lam > 0, q = this.switOd == null ? 0 : ogr((this.czas - this.switOd) / (noc ? 5.2 : 3.4), 0, 1), e = gladko(noc ? Math.min(1, q * 2.4) : q); const Y = this.Y, T = Y.tlo; u.uSk.value.set(...Y.sk).multiplyScalar(noc ? 1 : .05 + .95 * e); u.uNi.value.set(...Y.ni).multiplyScalar(noc ? 1 : .5 + .5 * e); u.uLam.value = noc ? Math.max(.02, Y.lam * e) : 0; u.uWl.value = noc && q < 1 ? 250 + 15000 * q ** 2.3 : 1e6; u.uTlo.value.set(mieszaj(.039, T[0], e), mieszaj(.039, T[1], e), mieszaj(.043, T[2], e));
    const c = this.c, w = Object.values(this.cele).some(Boolean), o = this.wybrana && this.pokazOferty && this.oferty.find(x => x.id === this.wybrana), k = this.o.ruch ? 1 - Math.exp(-dt * 4) : 1, S4 = u.uSnop.value, cp = w ? .9 : 0, cs = o && !w ? (this.Y.lam > 0 ? .44 : .62) * (1 - gladko(ogr((c.d - 900) / 1500, 0, 1))) : 0; let zm = q > 0 && q < 1;
    if (o) { S4.x = o.x; S4.y = o.y; S4.z = 90; } for (const [a, b, f] of [[u.uPrzyg.value, cp, x => { u.uPrzyg.value = x; }], [S4.w, cs, x => { S4.w = x; }]]) if (Math.abs(b - a) > .004) { f(a + (b - a) * k); zm = true; } else f(b); return zm;
  }
  napisy() {
    const c = this.c, w = this.w, h = this.h, V = new Vector3(), zaj = this.strefy ? this.strefy.slice() : []; const rz = (x, y, z) => { V.set(x, z, -y).project(this.kam); return V.z < 1 && Math.abs(V.x) < 1.05 && Math.abs(V.y) < 1.05 ? [(V.x + 1) / 2 * w, (1 - V.y) / 2 * h] : null; };
    /* ceny: bliższa stoi niżej, a gdy dwie na siebie wchodzą, dalsza dostaje dłuższy promień i staje nad nią */
    const ceny = this.oferty.map(o => [o, this.pokazOferty && o.baza && rz(o.x, o.y, o.z + o.baza * .86)]).sort((a, b) => (b[1] ? b[1][1] : 0) - (a[1] ? a[1][1] : 0)), pola = [], gr = [];
    /* z daleka sąsiednie oferty łączą się w jedną plakietkę „5 ofert”; dotknięcie przybliża do nich */
    if (c.d > 6500) for (const q of ceny) { if (!q[1]) continue; const g = gr.find(g => g.some(r => Math.abs(r[1][0] - q[1][0]) < 84 && Math.abs(r[1][1] - q[1][1]) < 52)); if (g) g.push(q); else gr.push([q]); }
    { const G = gr.filter(g => g.length > 1), E = this.grupy || (this.grupy = []); while (E.length < G.length) { const e = document.createElement("button"), sp = document.createElement("span"), x = { e, sp, n: 0, L: [] }; e.type = "button"; e.className = "m3-oferta m3-grupa"; e.appendChild(sp); e.addEventListener("click", v => { v.stopPropagation(); if (!this.ciag) this.lec(this.obejmij(x.L.map(o => [o.x, o.y]), this.c.a, this.w < 700 ? 42 : 34, this.w < 700)); }); this.etyk.appendChild(e); E.push(x); }
      E.forEach((x, n) => { const g = G[n]; x.e.style.display = g ? "" : "none"; if (!g) return; x.L = g.map(q => q[0]); if (x.n !== g.length) { const k = x.n = g.length, T = this.o.teksty || {}; x.sp.textContent = k + " " + (T["grupa_" + (k % 10 > 1 && k % 10 < 5 && (k % 100 < 12 || k % 100 > 14) ? 2 : 5)] || ""); x.sz = 0; }
        const sz = x.sz || (x.sz = x.e.offsetWidth), px = g.reduce((a, q) => a + q[1][0], 0) / g.length, py = Math.max(...g.map(q => q[1][1])); x.e.style.transform = `translate(-50%,-100%) translate(${px.toFixed(1)}px,${py.toFixed(1)}px)`; x.e.style.zIndex = Math.round(py) + 10; pola.push([px - sz / 2 - 6, py - 40, px + sz / 2 + 6, py]); zaj.push([px - sz / 2 - 6, py - 44, px + sz / 2 + 6, py + 4]); for (const q of g) q[1] = null; }); }
    for (const [o, p] of ceny) {
      let dl = 1; const kry = p && (p[1] < 42 || p[1] > h + 4) || p && this.strefy && this.strefy.some(b => p[0] > b[0] - 30 && p[0] < b[2] + 30 && p[1] > b[1] && p[1] < b[3] + 40); o.el.style.display = p && !kry ? "" : "none";
      if (p && !kry) { const sz = o.sz || (o.sz = o.el.offsetWidth), y0 = p[1]; for (let k = 0; k < 6; k++) { const b = pola.find(b => p[0] - sz / 2 < b[2] && p[0] + sz / 2 > b[0] && p[1] - 44 < b[3] && p[1] > b[1]); if (!b) break; p[1] = b[1] - 1; }
        if (p[1] < y0) { const q = rz(o.x, o.y, o.z); if (q) dl = Math.min(4, 1 + (y0 - p[1]) / Math.max(8, q[1] - y0) * .9); }
        pola.push([p[0] - sz / 2 - 6, p[1] - 40, p[0] + sz / 2 + 6, p[1]]); o.el.style.transform = `translate(-50%,-100%) translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px)`; o.el.style.zIndex = Math.round(y0) + 10; zaj.push([p[0] - sz / 2 - 6, p[1] - 44, p[0] + sz / 2 + 6, y0 + 4]); }
      if (Math.abs((o.dl || 1) - dl) > .02) { o.dl = dl; this.brudne = true; }
    }
    const kol = a => zaj.some(b => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]);
    if (this.znak) { const q = this.znak, pz = rz(q.x, q.y, this.wysD(q.x, q.y)); q.el.style.display = pz ? "" : "none"; if (pz) { q.el.style.transform = `translate(${pz[0].toFixed(1)}px,${pz[1].toFixed(1)}px)`; zaj.push([pz[0] - 18, pz[1] - 40, pz[0] + 18, pz[1] + 6]); } }
    for (const m of this.nazwyW.concat(this.miejsca)) { // r: 0 miasto, 1 miasteczko, 2 dzielnica, 3 gmina, 4 punkt
      let t = m.w ? this.cele[m.w] && c.d > 700 && c.d < 30000 : m.r === 0 ? c.d > 15000 : m.r === 1 ? c.d > 2200 : m.r === 2 ? c.d > 1500 && c.d < 15500 : m.r === 3 ? c.d > 2200 && c.d < (this.maly ? 26000 : 46000) : c.d < 6500; let p = null;
      if (t) { p = rz(m.x, m.y, this.wys(m.x, m.y) + (m.r === 4 ? 70 : 30)); if (p) { const dl = Math.hypot(m.x - this.kam.position.x, m.y + this.kam.position.z); if (dl > this.u.uMgla.value * 1.15) p = null; } }
      if (p) { const sz = m.sz || (m.sz = m.el.offsetWidth), wy = m.r < 2 ? 22 : 17, b = [p[0] - sz / 2 - 8, p[1] - wy, p[0] + sz / 2 + 8, p[1] + 6]; if (b[0] < 0 || b[2] > w || b[1] < 0 || b[3] > h || kol(b)) p = null; else zaj.push(b); }
      if (p) m.el.style.transform = `translate(-50%,-100%) translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px)`; const a = p ? 1 : 0; if (a !== m.a) { m.a = a; m.el.classList.toggle("wid", !!a); }
    }
  }
}
