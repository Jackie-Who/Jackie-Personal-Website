import { useEffect, useRef } from 'react';
import type { Of } from './types';

/**
 * A tunnel of lights: lilac hoops, long
 * strings of capsule lights with the night sky between them, and glowing walls
 * flecked with gold. Always walking forward, towards a gate under the sea.
 * Everything is drawn in metres: x across, y up, z ahead.
 */
export default function Tunnel({ slide, active, still }: { slide: Of<'tunnel'>; active: boolean; still: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!active || !canvas.current) return;
    return walk(canvas.current, still);
  }, [active, still]);
  return (
    <div className="rw-tunnel">
      <canvas ref={canvas} aria-hidden="true" />
      <div className="rw-pad">
        <p className="rw-ask">{slide.heading}</p>
        <h2>{slide.title}</h2>
      </div>
    </div>
  );
}

export const tunnelImages = () => [`/rewind/tunnel/still-${window.matchMedia('(min-aspect-ratio: 4/5)').matches ? 'wide' : 'tall'}.webp`];

const HALF = 2; // half the width
const SIDE = 1.45; // where the straight sides end and the arch begins
const RISE = 2.0;
const WALL = 1.75; // height of the lit panels
const BAY = 2.2; // from hoop to hoop
const BAYS = 6;
const LONG = BAY * BAYS;

const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 3.7) * 43758.5453;
  return s - Math.floor(s);
};
/** A point on the arch: t runs 0..1 from the left foot over the top to the right foot. */
const arch = (t: number, inset = 0): [number, number] => {
  const curve = (Math.PI * (HALF + RISE)) / 2;
  const all = curve + SIDE * 2;
  const d = t * all;
  if (d < SIDE) return [-HALF + inset, d];
  if (d > SIDE + curve) return [HALF - inset, all - d];
  const a = ((d - SIDE) / curve) * Math.PI;
  return [-Math.cos(a) * (HALF - inset), SIDE + Math.sin(a) * (RISE - inset)];
};
const rgb = (hex: string): number[] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const pick = (list: [string, number][], r: number) => {
  let sum = 0;
  for (const [c, share] of list) if (r < (sum += share)) return rgb(c);
  return rgb(list[0][0]);
};
const NET: [string, number][] = [['#c9d8ff', 0.4], ['#5c86ff', 0.27], ['#8a7dff', 0.17], ['#c07bff', 0.09], ['#ff86cf', 0.07]];
const PANEL: [string, number][] = [['#ffcf7d', 0.42], ['#dfe2ff', 0.2], ['#7f97ff', 0.2], ['#ff8fd2', 0.18]];

/** Which slice of the arch the strings hang from: only what shows above the walls. */
const FROM = 0.205;
const STRINGS = 37;

const HEAD = `precision highp float;
uniform vec4 uCam; // x half width, y half height in metres at 1 m ahead, z how far down the vanishing point is, w eye height
uniform float uT, uWalk, uPx;
uniform vec3 uTint;
const float LONG=${LONG.toFixed(2)};
vec4 place(vec3 p){ return vec4(p.x/uCam.x, (p.y-uCam.w)/uCam.y+uCam.z*p.z, p.z*1.0026-.26, p.z); }
float ahead(float z){ return mod(z-uWalk,LONG); }
float hs(float n){ return fract(sin(n*91.7+1.3)*43758.5453); }
// Things come into being at the far end and pass the eye without popping.
float seen(float z){ return smoothstep(.35,1.1,z)*smoothstep(LONG,LONG-1.6,z); }
`;
/* np: noise that closes on itself after one length of tunnel (a runs 0..1), so no join ever walks past. */
const NOISE = `float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float np(float a,float N,float y){vec2 p=vec2(a*N,y),i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);float j=mod(i.x+1.,N);i.x=mod(i.x,N);return mix(mix(h2(i),h2(vec2(j,i.y)),f.x),mix(h2(i+vec2(0,1)),h2(vec2(j,i.y+1.)),f.x),f.y);}
`;

/* One light. kind: 0 on a string, 1 on a wall, 2 far away and standing still. */
const LIGHT_V = `${HEAD}
attribute vec3 aP; attribute vec4 aS; attribute vec3 aC; // aS: seed, kind, size, string
uniform float uMirror; varying vec3 vC; varying vec2 vTurn; varying float vCore;
void main(){
  vec3 p=aP; float on=1.; float still=step(1.5,aS.y);
  if(still<.5){ p.z=ahead(aP.z); on=seen(p.z); }
  // Each one changes its mind now and then.
  float beat=uT*(.5+aS.x*1.5)+aS.x*40.; float a=hs(floor(beat)+aS.x*77.), b=hs(floor(beat)+1.+aS.x*77.);
  float lit=mix(a,b,smoothstep(.0,.35,fract(beat))); lit=.52+1.0*lit*lit;
  vec3 c=mix(aC,aC*uTint*1.35,still>.5?0.:.45);
  // A pulse of light down the fibre, towards the way out.
  if(aS.y<.5){ float lane=hs(aS.w*3.1+floor(uT/3.4)*7.); float at=fract(uT/3.4)*(LONG+7.)-2.; float q=step(.80,lane)*exp(-pow((p.z-at)/.75,2.)); lit+=q*2.6; c=mix(c,vec3(.86,.93,1.),q*.8); }
  if(still>.5) lit=.75+.35*lit;
  if(uMirror>.5){ p.y=-p.y; if(still>.5&&abs(p.x)>2.7) on=0.; }
  gl_Position=place(p);
  float want=aS.z*uPx/max(p.z,.2); float size=max(want,2.6); 
  gl_PointSize=min(size,220.); on*=min(1.,want*want/(size*size)*1.25);
  if(uMirror>.5){ gl_PointSize=min(size*(aS.y<.5?3.:2.),220.); on*=aS.y<.5?.055:.12; }
  float turn=aS.x*6.283+.6; vTurn=vec2(cos(turn),sin(turn)); vC=c*lit*on; vCore=smoothstep(3.,14.,size)*(1.-uMirror);
}`;
const LIGHT_F = `precision highp float; varying vec3 vC; varying vec2 vTurn; varying float vCore;
void main(){ vec2 q=(gl_PointCoord-.5)*2.; float r=dot(q,q); if(r>1.) discard; vec2 e=vec2(q.x*vTurn.x+q.y*vTurn.y,q.y*vTurn.x-q.x*vTurn.y);
  e.x-=clamp(e.x,-.13,.13); float cap=smoothstep(.115,.05,length(e)); float halo=exp(-r*7.5)*.62+exp(-r*26.)*.5; halo*=1.-r;
  float dot0=exp(-r*5.); vec3 near=vC*halo+mix(vC,vec3(dot(vC,vec3(.4))),.0)*0.+(vC*.55+vec3(.62)*max(max(vC.r,vC.g),vC.b))*cap;
  gl_FragColor=vec4(mix(vC*dot0*1.25,near,vCore),1.); }`;

/* Hoops, bars and wires. aP.z is metres along the tunnel. */
const FRAME_V = `${HEAD} attribute vec3 aP; attribute vec2 aE; varying vec2 vE; varying vec3 vP; varying float vA;
void main(){ vec3 p=aP; p.z=ahead(aP.z)+aE.y; vA=seen(p.z); vE=aE; vP=vec3(p.xy,aP.z); gl_Position=place(p); }`;
const FRAME_F = `${HEAD}${NOISE} varying vec2 vE; varying vec3 vP; varying float vA; uniform float uWire;
void main(){ if(vA<.02) discard; float s=.5+.5*n2(vP.xy*9.+vP.z*3.); vec3 c=mix(vec3(.52,.36,.80),vec3(.95,.80,1.),1.-abs(vE.x)*.9); c*=(.55+.6*s)*mix(vec3(1.),uTint*1.25,.6);
  if(uWire>.5) { gl_FragColor=vec4(c*.34*vA,1.); return; } gl_FragColor=vec4(c*vA,vA); }`;

/* The walls: cloth behind a net of lights, washed lilac. */
const WALL_V = `${HEAD} attribute vec3 aP; varying vec3 vP; void main(){ vP=aP; gl_Position=place(aP); }`;
const WALL_F = `${HEAD}${NOISE} varying vec3 vP;
void main(){ float a=fract((vP.z+uWalk)/LONG), y=vP.y, side=vP.x>0.?31.:0.;
  float folds=np(a,72.,y*.7+side), blot=np(a,23.,y*1.9+side)*.6+np(a,51.,y*4.1+side+7.)*.4, fine=np(a,210.,y*13.+side)*.5+np(a,467.,y*31.+side)*.5;
  vec3 c=mix(vec3(.42,.27,.76),vec3(.86,.60,1.),blot*.6+folds*.4); c=mix(c,vec3(1.,.66,.90),smoothstep(.45,.85,np(a,14.,y*1.1+side+9.))*.6);
  c*=.90+.15*fine; c*=.74+.38*folds; c*=mix(vec3(1.),uTint*1.25,.6);
  float rail=min(abs(vP.y-.62),abs(vP.y-1.22)); c=mix(vec3(.80,.60,1.)*mix(vec3(1.),uTint*1.25,.6),c,smoothstep(.007,.017,rail)*.75+.25); c=mix(vec3(.93,.74,1.)*mix(vec3(1.),uTint*1.25,.5),c,smoothstep(.012,.03,abs(vP.y-${WALL.toFixed(2)})));
  c*=mix(.55,1.,smoothstep(0.,.5,vP.y)); float far=vP.z/LONG; c*=.70+.30*far; gl_FragColor=vec4(c,1.); }`;

/* The night, the glow at the way out, and the damp path. */
const BACK_V = 'attribute vec2 aP; varying vec2 v; void main(){ v=aP; gl_Position=vec4(aP,0.,1.); }';
const BACK_F = `${HEAD}${NOISE} varying vec2 v;
void main(){ vec2 m=vec2(v.x*uCam.x,(v.y-uCam.z)*uCam.y); // metres at 1 m ahead
  vec3 c=mix(vec3(.030,.040,.090),vec3(.085,.055,.20),exp(-dot(m,m)*2.6)); float mist=n2(m*vec2(5.,9.)+vec2(uT*.05,-uT*.03))*.6+n2(m*13.-uT*.04)*.4;
  c+=uTint*vec3(.30,.26,.62)*exp(-dot(m*vec2(1.,1.5),m*vec2(1.,1.5))*26.)*(.35+.75*mist);
  if(m.y<0.){ float z=uCam.w/-m.y; float x=m.x*z; float a=fract((z+uWalk)/LONG);
    float path=smoothstep(1.5,1.15,abs(x)+.12*(np(a,17.,2.)-.5)); float grit=np(a,119.,x*17.)*.65+np(a,541.,x*41.)*.35;
    float edge=exp(-(${HALF.toFixed(1)}-min(abs(x),${HALF.toFixed(1)}))*1.35); vec3 f=mix(vec3(.10,.065,.17),vec3(.20,.125,.34),path)*(.84+.26*grit);
    f+=vec3(.52,.28,.74)*edge*.55*(.7+.5*grit); float wet=smoothstep(.50,.72,np(a,9.,x*1.5+4.)); f=mix(f,f*.55+vec3(.34,.22,.62)*.35,wet*path);
    f+=vec3(.42,.36,.95)*exp(-x*x*1.6)*smoothstep(3.,14.,z)*.42; f*=mix(vec3(1.),uTint*1.3,.55); f*=smoothstep(.5,2.6,z)*.45+.55;
    c=mix(f,c,smoothstep(26.,60.,z)); }
  gl_FragColor=vec4(c+(h2(gl_FragCoord.xy)-.5)/200.,1.); }`;

function build() {
  const lights: number[] = [];
  const light = (x: number, y: number, z: number, seed: number, kind: number, size: number, lane: number, c: number[]) => lights.push(x, y, z, seed, kind, size, lane, ...c);
  const sag = (z: number) => {
    const u = (((z % BAY) + BAY) % BAY) / BAY;
    return 0.11 * 4 * u * (1 - u);
  };
  const lane = (s: number) => arch(FROM + ((s + 0.5) / STRINGS) * (1 - 2 * FROM), 0.02);
  let n = 0;
  for (let s = 0; s < STRINGS; s += 1) {
    const [x, y] = lane(s);
    const count = 84;
    for (let i = 0; i < count; i += 1) {
      n += 1;
      const z = ((i + hash(n) * 0.7) / count) * LONG;
      // Red ones keep together, in loose streaks along a string.
      const red = Math.sin(s * 1.9 + z * 0.55) + Math.sin(s * 0.7 - z * 0.9 + 2) > 1.42 && hash(n + 0.3) < 0.62;
      light(x + (hash(n + 0.1) - 0.5) * 0.05, y - sag(z) - 0.02 - hash(n + 0.2) * 0.03, z, hash(n + 0.4), 0, 0.125, s, red ? rgb('#ff3650') : pick(NET, hash(n + 0.5)));
    }
  }
  for (const side of [-1, 1])
    for (let i = 0; i < 2300; i += 1) {
      n += 1;
      light(side * (HALF - 0.05), 0.04 + (WALL - 0.08) * hash(n + 0.6), LONG * hash(n + 0.7), hash(n + 0.8), 1, 0.085, 0, pick(PANEL, hash(n + 0.9)));
    }

  // What waits outside. Drawn as light along lines, the way the real displays are.
  const trail = (pts: number[][], z: number, gap: number, size: number, c: string) => {
    for (let i = 1; i < pts.length; i += 1) {
      const [ax, ay] = pts[i - 1];
      const [bx, by] = pts[i];
      const k = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / gap));
      for (let j = 0; j < k; j += 1) {
        n += 1;
        light(ax + ((bx - ax) * j) / k, ay + ((by - ay) * j) / k, z, hash(n), 2, size, 0, rgb(c));
      }
    }
  };
  const ring = (cx: number, cy: number, rx: number, ry: number, a0: number, a1: number) => Array.from({ length: 19 }, (_, i) => [cx + Math.cos(a0 + ((a1 - a0) * i) / 18) * rx, cy + Math.sin(a0 + ((a1 - a0) * i) / 18) * ry]);
  const gate = LONG + 5;
  for (const x of [-1.75, -1.0, 1.0, 1.75]) {
    for (const d of [-0.13, 0, 0.13]) trail([[x + d, 0.42], [x + d, 2.75]], gate, 0.13, 0.26, d ? '#4f8dff' : '#9fe6ff');
    trail([[x - 0.25, 2.82], [x + 0.25, 2.82]], gate, 0.1, 0.27, '#ffd68a');
  }
  for (const [y, w] of [[0.05, 2.5], [0.2, 2.3], [0.35, 2.1]]) trail([[-w, y], [w, y]], gate, 0.14, 0.25, '#7a6bff');
  trail([[-2.2, 2.95], [2.2, 2.95], [0, 3.95], [-2.2, 2.95]], gate, 0.12, 0.29, '#c08bff');
  trail([[-1.6, 3.08], [1.6, 3.08], [0, 3.72], [-1.6, 3.08]], gate, 0.13, 0.25, '#5fd8ff');
  trail([[0, 3.95], [0, 5.0]], gate, 0.1, 0.27, '#ffd68a');
  trail([[-0.3, 4.95], [-0.28, 4.5], [0, 4.36], [0.28, 4.5], [0.3, 4.95]], gate, 0.1, 0.27, '#ffd68a');
  trail(ring(0, 1.75, 0.62, 1.0, 0, Math.PI), gate, 0.1, 0.27, '#ff8fd6');
  trail([[-0.62, 0.45], [-0.62, 1.75]], gate, 0.12, 0.26, '#ff8fd6');
  trail([[0.62, 0.45], [0.62, 1.75]], gate, 0.12, 0.26, '#ff8fd6');
  // Jellyfish over the wall, and the big tree with its star.
  const jelly = (x: number, y: number, z: number, r: number, bell: string, arms: string) => {
    trail(ring(x, y, r, r * 0.95, 0, Math.PI), z, 0.2, 0.42, bell);
    trail(ring(x, y, r * 0.62, r * 0.6, 0, Math.PI), z, 0.24, 0.34, bell);
    trail([[x - r, y], [x + r, y]], z, 0.22, 0.38, bell);
    for (let a = -2; a <= 2; a += 1) trail(Array.from({ length: 9 }, (_, i) => [x + a * r * 0.36 + Math.sin(i * 0.9 + a) * 0.2, y - i * r * 0.27]), z, 0.24, 0.32, arms);
  };
  jelly(-6.8, 7.4, 25, 1.7, '#ff7fd0', '#6ff0ea');
  jelly(-12.5, 9.2, 30, 2.1, '#8d8bff', '#ff9ddb');
  jelly(16, 10, 34, 2, '#6ff0ea', '#ff7fd0');
  for (let i = 0; i < 330; i += 1) {
    const u = Math.sqrt(hash(i + 900.2));
    const y = 9.6 * (1 - u) + 1.2;
    light(8.6 + (hash(i + 900.6) * 2 - 1) * u * 2.7, y, 28, hash(i + 0.55), 2, 0.4, 0, Math.sin(y * 2.3 + (hash(i + 900.6) - 0.5) * 3) > 0.72 ? rgb('#ff4258') : pick([['#ffd382', 0.7], ['#9df0c4', 0.3]], hash(i + 900.9)));
  }
  trail([[8.6, 11.9], [8.25, 10.85], [9.15, 11.5], [8.05, 11.5], [8.95, 10.85], [8.6, 11.9]], 28, 0.16, 0.5, '#fff0b8');

  const frame: number[] = [];
  const quad = (a: number[], b: number[], c: number[], d: number[]) => frame.push(...a, ...b, ...c, ...b, ...d, ...c);
  const FAT = 0.055;
  for (let h = 0; h < BAYS; h += 1)
    for (let i = 0; i < 56; i += 1) {
      const [p, q] = [i / 56, (i + 1) / 56].map((t) => [arch(t, 0), arch(t, FAT)]);
      const z = h * BAY;
      quad([...p[0], z, -1, 0], [...q[0], z, -1, 0], [...p[1], z, 1, 0], [...q[1], z, 1, 0]);
    }
  for (const t of [0.28, 0.39, 0.5, 0.61, 0.72]) {
    const [a, b] = [arch(t - 0.0032, 0.03), arch(t + 0.0032, 0.03)];
    // A bar spans one bay, so it can wrap round to the far end in one piece.
    for (let h = 0; h < BAYS; h += 1) quad([...a, h * BAY, -1, 0], [...b, h * BAY, 1, 0], [...a, h * BAY, -1, BAY], [...b, h * BAY, 1, BAY]);
  }
  const wires: number[] = [];
  for (let s = 0; s < STRINGS; s += 1) {
    const [x, y] = lane(s);
    for (let h = 0; h < BAYS; h += 1)
      for (let i = 0; i < 6; i += 1) for (const k of [i, i + 1]) wires.push(x, y - sag((k / 6) * BAY), h * BAY, 0, (k / 6) * BAY);
  }
  const wall: number[] = [];
  for (const side of [-1, 1])
    for (let i = 0; i < 24; i += 1) {
      const [z0, z1] = [i, i + 1].map((k) => 0.16 + (LONG - 0.6) * (k / 24) ** 1.8);
      const x = side * HALF;
      wall.push(x, 0, z0, x, WALL, z0, x, 0, z1, x, WALL, z0, x, WALL, z1, x, 0, z1);
    }
  return { lights: new Float32Array(lights), frame: new Float32Array(frame), wires: new Float32Array(wires), wall: new Float32Array(wall) };
}

/** Starts the walk. Returns how to stop it. Without WebGL the still picture in the stylesheet stays. */
function walk(canvas: HTMLCanvasElement, still: boolean): () => void {
  const gl = canvas.getContext('webgl', { alpha: false, antialias: true, stencil: false, powerPreference: 'high-performance' });
  if (!gl) return () => {};
  const program = (v: string, f: string) => {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
    const seen = new Map<string, WebGLUniformLocation | null>();
    return { p, u: (n: string) => (seen.has(n) ? seen.get(n)! : (seen.set(n, gl.getUniformLocation(p, n)), seen.get(n)!)) };
  };
  const back = program(BACK_V, BACK_F);
  const wallP = program(WALL_V, WALL_F);
  const frameP = program(FRAME_V, FRAME_F);
  const lightP = program(LIGHT_V, LIGHT_F);
  if (!back || !wallP || !frameP || !lightP) return () => {};

  const data = build();
  const buffer = (a: Float32Array) => {
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW);
    return b;
  };
  const B = { back: buffer(new Float32Array([-1, -1, 3, -1, -1, 3])), lights: buffer(data.lights), frame: buffer(data.frame), wires: buffer(data.wires), wall: buffer(data.wall) };
  const use = (prog: NonNullable<typeof back>, buf: WebGLBuffer | null, layout: [string, number][]) => {
    gl.useProgram(prog.p);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    const stride = layout.reduce((a, [, k]) => a + k, 0) * 4;
    let at = 0;
    for (let i = 0; i < 4; i += 1) gl.disableVertexAttribArray(i);
    for (const [name, size] of layout) {
      const loc = gl.getAttribLocation(prog.p, name);
      if (loc >= 0) {
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride, at);
      }
      at += size * 4;
    }
  };

  let raf = 0;
  let over = false;
  const t0 = performance.now();
  const draw = (now: number) => {
    if (over) return;
    const cw = canvas.clientWidth;
    const ch = canvas.clientHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(cw * dpr);
    const h = Math.round(ch * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    gl.viewport(0, 0, w, h);
    const t = still ? 6 : (now - t0) / 1000 + 2;
    const f = Math.max(ch * 0.46, cw * 0.36); // how many pixels a metre is, one metre ahead
    const tint = [0, 1, 2].map((i) => [0.62, 0.72, 1.12][i] * (0.5 + 0.5 * Math.cos(t * 0.35)) + [1.06, 0.72, 1.0][i] * (0.5 - 0.5 * Math.cos(t * 0.35)));
    const common = (p: NonNullable<typeof back>) => {
      gl.uniform4f(p.u('uCam'), cw / 2 / f, ch / 2 / f, -0.17, 1.5 + (still ? 0 : Math.sin(t * 5.6) * 0.012));
      gl.uniform1f(p.u('uT'), t);
      gl.uniform1f(p.u('uWalk'), t * 0.95);
      gl.uniform1f(p.u('uPx'), f * dpr);
      gl.uniform3f(p.u('uTint'), tint[0], tint[1], tint[2]);
    };
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.depthMask(false);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    use(back, B.back, [['aP', 2]]);
    common(back);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    const LIGHTS: [string, number][] = [['aP', 3], ['aS', 4], ['aC', 3]];
    const count = data.lights.length / 10;
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    use(lightP, B.lights, LIGHTS);
    common(lightP);
    gl.uniform1f(lightP.u('uMirror'), 1);
    gl.drawArrays(gl.POINTS, 0, count);

    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    use(wallP, B.wall, [['aP', 3]]);
    common(wallP);
    gl.drawArrays(gl.TRIANGLES, 0, data.wall.length / 3);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    use(frameP, B.frame, [['aP', 3], ['aE', 2]]);
    common(frameP);
    gl.uniform1f(frameP.u('uWire'), 0);
    gl.drawArrays(gl.TRIANGLES, 0, data.frame.length / 5);

    gl.depthMask(false);
    gl.blendFunc(gl.ONE, gl.ONE);
    use(frameP, B.wires, [['aP', 3], ['aE', 2]]);
    gl.uniform1f(frameP.u('uWire'), 1);
    gl.drawArrays(gl.LINES, 0, data.wires.length / 5);
    use(lightP, B.lights, LIGHTS);
    gl.uniform1f(lightP.u('uMirror'), 0);
    gl.drawArrays(gl.POINTS, 0, count);

    canvas.dataset.on = '';
    if (!still) raf = requestAnimationFrame(draw);
  };
  const again = () => {
    if (still) requestAnimationFrame(draw);
  };
  const lost = (e: Event) => {
    e.preventDefault();
    over = true;
    delete canvas.dataset.on;
  };
  canvas.addEventListener('webglcontextlost', lost);
  window.addEventListener('resize', again);
  raf = requestAnimationFrame(draw);
  return () => {
    over = true;
    cancelAnimationFrame(raf);
    canvas.removeEventListener('webglcontextlost', lost);
    window.removeEventListener('resize', again);
    for (const b of Object.values(B)) gl.deleteBuffer(b);
    for (const p of [back, wallP, frameP, lightP]) gl.deleteProgram(p.p);
  };
}
