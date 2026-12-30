// SPDX-License-Identifier: MIT
// 蛙鸣 · 07 号泵站。场景、模型和音效均在浏览器中生成。
const T = THREE,
  $ = (id) => document.getElementById(id),
  pi = Math.PI,
  { sin, cos, sqrt, hypot, abs, floor, min, max } = Math,
  clamp = (n, a, b) => max(a, min(b, n)),
  V = (...v) => new T.Vector3(...v);
let seed = 417,
  rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
const ctx = (id) => $(id).getContext("2d"),
  title = ctx("logo");
title.fillStyle = "#ebece0";
title.font = '1000 427px "Microsoft YaHei",sans-serif';
title.textBaseline = "middle";
title.strokeStyle = "#ebece0";
title.lineWidth = 12;
title.setTransform(1, 0, -0.065, 1, 26, 0);
title.strokeText("蛙鸣", 0, 224);
title.fillText("蛙鸣", 0, 224);
title.globalCompositeOperation = "destination-out";
for (let i = 0; i < 15000; i++) {
  title.globalAlpha = rand();
  title.fillRect(rand() * 920, rand() * 440, rand() ** 5 * 7 + 0.4, rand() * 3);
}
for (let i = 0; i < 150; i++) {
  title.globalAlpha = rand();
  title.fillRect(rand() * 920, rand() * 440, rand() * 87, rand() * 2);
}
const noise = ctx("grain"),
  pix = noise.createImageData(640, 400);
for (let i = 0; i < pix.data.length; i += 4) {
  let u = rand() * 255;
  pix.data.set([u, u, u, 255], i);
}
noise.putImageData(pix, 0, 0);
const R = new T.WebGLRenderer({
    canvas: $("view"),
    antialias: !matchMedia("(pointer: coarse)").matches,
    alpha: false,
    powerPreference: "high-performance",
  }),
  scene = new T.Scene(),
  cam = new T.PerspectiveCamera(70, 1, 0.045, 73);
scene.background = new T.Color(0x0b1c20);
scene.fog = new T.FogExp2(0x0b1c20, 0.055);
const group = (parent, x = 0, y = 0, z = 0) => {
    let o = new T.Group();
    parent.add(o);
    o.position.set(x, y, z);
    return o;
  },
  world = group(scene),
  hall = group(scene),
  add = (parent, g, m, x, y, z, a = 1, b = 1, c = 1) => {
    let o = new T.Mesh(g, m);
    o.position.set(x, y, z);
    o.scale.set(a, b, c);
    parent.add(o);
    return o;
  },
  solid = (c) => new T.MeshBasicMaterial({ color: c }),
  phong = (c, s = 25, spec = 0x37332a) =>
    new T.MeshPhongMaterial({ color: c, shininess: s, specular: spec });
function paint(w, h, draw) {
  let c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  let t = new T.CanvasTexture(c);
  return t;
}
const glowMap = paint(128, 128, (c) => {
  let g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (let [i, a] of [
    [0, 1],
    [0.16, 0.52],
    [0.5, 0.14],
    [1, 0],
  ])
    g.addColorStop(i, "rgba(255,255,255," + a + ")");
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
});
function glow(parent, x, y, z, w, h, color, opacity) {
  let s = new T.Sprite(
    new T.SpriteMaterial({
      map: glowMap,
      color,
      opacity,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  parent.add(s);
  s.position.set(x, y, z);
  s.scale.set(w, h, 1);
  return s;
}
const cube = new T.BoxGeometry(),
  pipe = new T.CylinderGeometry(1, 1, 1, 12),
  plane = new T.PlaneGeometry(),
  sphere = new T.SphereGeometry(1, 32, 22);
const grime = paint(512, 512, (c, w, h) => {
  let im = c.createImageData(w, h),
    d = im.data;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let i = (y * w + x) * 4;
      d[i] = rand() * 255;
      d[i + 1] = rand() * 255;
      d[i + 2] = rand() * 255;
      d[i + 3] = 255;
    }
  c.putImageData(im, 0, 0);
  for (let i = 0; i < 900; i++) {
    c.fillStyle = "rgba(8,6,3," + rand() * 0.22 + ")";
    c.fillRect(rand() * w, rand() * h, rand() * 5, rand() * 110);
  }
});
grime.wrapS = grime.wrapT = T.RepeatWrapping;
grime.anisotropy = 4;
const torch = { value: 1 },
  clock = { value: 0 },
  screen = { value: new T.Vector2() },
  dir = { value: V() },
  intro = { value: 1 };
const shader = new T.ShaderMaterial({
  uniforms: { tex: { value: grime }, torch, clock, dir, intro },
  vertexColors: true,
  vertexShader: `
varying vec3 P,N,C;
void main(){vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);P=w.xyz;N=normalize(mat3(modelMatrix*instanceMatrix)*normal);C=instanceColor;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader: `
varying vec3 P,N,C;
uniform sampler2D tex;
uniform vec3 dir;
uniform float torch,clock,intro;
void main(){
 vec3 v=cameraPosition-P;float d=length(v);v/=d;
 vec2 uv=abs(N.y)>.6?P.xz:vec2(abs(N.x)>.6?P.z:P.x,P.y);
 vec3 a=texture2D(tex,uv*.43).rgb,b=texture2D(tex,uv*.047).rgb;
 float m=texture2D(tex,uv*.009).x;
 float dirt=.55+.48*a.x+.34*b.g+.38*m;
 vec3 col=C;bool ground=P.y<.01;bool wall=C.r>.98&&C.g<.01;
 if(wall||ground){
 float k=ground?1.4:.7;
 vec2 f=fract(uv/k+.001);vec2 ed=min(f,1.-f);
 float seam=min(ed.x,ed.y);
 float seams=mix(.24,1.,smoothstep(.002,.014,seam+(.5-a.g)*.008));
 if(ground){
 col=vec3(.32,.375,.38);
 float h=abs(mod(P.x+2.8,5.6)-2.8);
 if(intro>.5)h=abs(P.x);
 if(abs(h-1.73)<.045&&b.x>.26)col=vec3(.91,.63,.15);
 if(abs(h-2.12)<.15)col=vec3(.09+.13*step(.52,fract(uv.y*11.)));
 }else{
 col=P.y<1.45?vec3(.18,.34,.36):vec3(.59,.61,.56);
 if(P.y>1.39&&P.y<1.53)col=vec3(.71,.46,.10);
 if(P.y>1.55&&P.y<1.59)col=vec3(.12);
 dirt*=.34+.66*smoothstep(.0,.55,P.y);
 dirt*=.48+.52*smoothstep(0.,.72,4.2-P.y);
 float stain=texture2D(tex,uv*vec2(.065,.004)).r;
 if(stain<.31&&m<.55)col*=vec3(.54,.4,.32);
 }
 col*=seams*(.79+.36*texture2D(tex,(floor(uv/k)+.5)/512.).r);
 }
 if(C.b>.98&&C.r<.01)col=mix(vec3(.09),vec3(1.,.69,.08),step(.52,fract((uv.x+uv.y)*2.2)));
 vec2 delta=mod(P.xz+vec2(2.8),vec2(11.2))-5.6;
 if(intro>.5)delta=vec2(P.x,mod(P.z+5.,8.)-4.);
 vec3 l=vec3(-delta.x,3.81-P.y,-delta.y);
 float dist=length(l);l/=dist;
 float flick=.96+.04*sin(clock*23.)-.36*step(.984,sin(clock*3.1))*step(.5,sin(clock*52.));
 float lit=(.24+.86*max(dot(N,l),0.))*flick/(1.+.18*dist*dist);
 vec3 lt=vec3(.53,1.04,1.1)*lit*1.46+vec3(.115,.16,.19)*(.78+.22*N.y);
 float beam=dot(-v,dir);
 float spot=(smoothstep(.825,.965,beam)*.62+.46*smoothstep(.949,.998,beam)+.24*smoothstep(.92,.941,beam))*(.3+.7*max(dot(N,v),0.))/(1.+d*d*.035);
 lt+=torch*vec3(1.06,.97,.77)*spot;
 if(intro>.5){
 vec3 rl=vec3(2.62,2.46,-3.)-P;
 lt+=vec3(1.9,.145,.036)/(1.+dot(rl,rl)*.62);
 lt+=vec3(.22,.23,.19)/(1.+d*.15);
 }
 vec3 rgb=col*lt*dirt;
 if(ground){
 float wet=smoothstep(.21,.57,m*.56+b.x*.44);
 float shine=exp(-abs(delta.x+.45*(b.r-.5))*1.7)*(.06+.36*wet)*smoothstep(0.,4.,d);
 rgb+=vec3(.45,.92,1.)*shine*(.23+a.y);
 if(intro>.5)rgb+=vec3(.62,.025,.005)*exp(-abs(P.x-2.+b.y*.24)*2.)*wet;
 }
 float haze=1.-exp(-d*d*(intro>.5?.006:.0027));
 rgb=mix(rgb,vec3(.042,.108,.125),haze);
 if(intro>.5)rgb+=vec3(.1,.21,.22)*exp(-abs(P.x)*.72)*haze;
 gl_FragColor=vec4(rgb,1.);
}`,
});
let batches = [[], []],
  obj = new T.Object3D();
function box(x, y, z, w, h, d, color, r = 0, cy = 0) {
  obj.position.set(x, y, z);
  obj.scale.set(w, h, d);
  obj.rotation.set(cy === 1 ? r : 0, 0, cy === 2 ? r : 0);
  obj.updateMatrix();
  batches[cy ? 1 : 0].push([obj.matrix.clone(), new T.Color(color).convertLinearToSRGB()]);
}
function finish(parent) {
  batches.forEach((ls, j) => {
    let mesh = new T.InstancedMesh(j ? pipe : cube, shader, ls.length);
    ls.forEach(([m, c], i) => {
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, c);
    });
    parent.add(mesh);
  });
  batches = [[], []];
}
const steel = 0x39474a,
  iron = 0x20282a,
  rust = 0xa3381b,
  hazard = 0x0000ff,
  wall = 0xff0000;
function label(parent, text, x, y, z, w, h, bg = "#102124", fg = "#e6eedc", angle = 0) {
  let t = paint(512, 128, (c) => {
    c.fillStyle = bg;
    c.fillRect(0, 0, 512, 128);
    c.strokeStyle = fg;
    c.lineWidth = 4;
    c.strokeRect(7, 7, 498, 114);
    c.fillStyle = fg;
    c.font = "bold 74px Microsoft YaHei,sans-serif";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(text, 256, 63, 477);
  });
  t.colorSpace = T.SRGBColorSpace;
  let o = add(parent, plane, new T.MeshBasicMaterial({ map: t }), x, y, z, w, h, 1);
  o.rotation.y = angle;
  return o;
}
const bulbs = solid(0xc1fff7);
function lamp(parent, x, z) {
  box(x, 4.02, z, 2.64, 0.21, 0.41, iron);
  add(parent, cube, bulbs, x, 3.89, z, 2.33, 0.06, 0.23);
  glow(parent, x, 3.81, z, 5.6, 1.9, 0x8efff4, 0.53);
}
function conduit(x, y, z, len, r, c) {
  box(x, y, z, r, len, r, c, pi / 2, 1);
  for (let t = -len / 2 + 0.4; t < len / 2; t += 3.5)
    box(x, y, z + t, r * 1.24, 0.13, r * 1.24, iron, pi / 2, 1);
}
function pillar(x, z) {
  box(x, 2.1, z, 0.49, 4.2, 0.5, steel);
  box(x, 0.58, z, 0.53, 1.15, 0.54, hazard);
  box(x, 0.18, z, 0.59, 0.36, 0.6, iron);
  box(x, 3.92, z, 0.75, 0.56, 0.74, iron);
}
box(0, -0.11, -10, 7, 0.22, 42, steel);
box(0, 4.32, -10, 7, 0.24, 42, steel);
for (let s of [-1, 1]) {
  box(s * 3.5, 2.1, -10, 0.5, 4.2, 42, wall);
  for (let j = 0; j < 4; j++)
    conduit(
      s * (2.9 - j * 0.37),
      3.63 + (j % 2) * 0.23,
      -10,
      42,
      j === 0 ? 0.21 : 0.123,
      j % 2 ? steel : rust,
    );
  for (let j = 0; j < 3; j++) conduit(s * 3.06, 0.45 + j * 0.36, -10, 42, 0.138, j === 1 ? rust : steel);
  for (let z = 5; z >= -27; z -= 4) {
    pillar(s * 2.91, z);
    box(0, 3.96, z, 6, 0.47, 0.32, steel);
  }
}
for (let z = 1; z >= -25; z -= 8) if (z !== -7) lamp(hall, 0, z - 2);
box(2.81, 2.44, -3, 0.7, 0.22, 0.44, iron);
add(hall, cube, solid(0xff431e), 2.64, 2.62, -3, 0.21, 0.27, 0.21);
glow(hall, 2.48, 2.65, -2.82, 3.5, 3.5, 0xff3012, 0.9);
label(hall, "B1  /  07", 3.22, 2.19, -1, 2.25, 0.7, "#c49a30", "#111c20", -pi / 2);
finish(hall);

// 地图分为 4 × 4 个区域。cells 的 0、1、2 分别代表通路、墙和储罐。
const W = 33,
  H = 29,
  S = 2.8,
  id = (x, z) => z * W + x,
  cells = new Uint8Array(W * H),
  pt = (i) => ({ x: (i % W) * S, z: floor(i / W) * S }),
  index = (p) => id(Math.round(p.x / S), Math.round(p.z / S)),
  dist = (a, b) => hypot(a.x - b.x, a.z - b.z);
const zones = [
  "沉淀池",
  "冷却室",
  "北泵房",
  "储水区",
  "旧仓库",
  "管道间",
  "检修区",
  "配电室",
  "滤水间",
  "排污区",
  "机组间",
  "压水舱",
  "物资库",
  "南泵房",
  "南门大厅",
  "值班室",
];
const zone = (p) => clamp(floor(p.z / S / 7), 0, 3) * 4 + clamp(floor(p.x / S / 8), 0, 3);
for (let z = 0; z < H; z++)
  for (let x = 0; x < W; x++) {
    let a = x % 8,
      b = z % 7;
    if (
      !x ||
      !z ||
      x === W - 1 ||
      z === H - 1 ||
      (!a && b !== 2 && b !== 5) ||
      (!b && a !== 2 && a !== 6)
    )
      cells[id(x, z)] = 1;
  }
for (let j = 0; j < 4; j++)
  for (let i = 0; i < 4; i++) {
    let x = i * 8,
      z = j * 7,
      k = j * 4 + i;
    let pattern = [
      "33 43 53 54",
      "32 33 34 55 54",
      "23 33 53 63",
      "32 52 34 54",
      "33 43 44 45",
      "23 43 44 64",
      "32 33 54 55",
      "24 34 44 54",
    ][[0, 2, 4, 6, 5, 1, 7, 3, 4, 6, 2, 1, 3, 0, 5, 7][k]];
    if (k === 14) pattern = "23 25 63 65";
    for (let pair of pattern.split(" ")) cells[id(x + +pair[0], z + +pair[1])] = k % 3 === 0 ? 2 : 1;
    label(
      world,
      String(k + 1).padStart(2, "0") + "  " + zones[k],
      (x + 4) * S,
      2.28,
      (z + 0.505) * S,
      3.65,
      0.9,
      ["#7b4721", "#17505c", "#552924", "#274938"][j],
    );
  }
const exit = pt(id(20, 27)),
  start = pt(id(20, 26)),
  walk = [];
lamp(world, 20 * S, 24 * S);
lamp(world, 20 * S, 21.75 * S);
box(16 * S, -0.12, 14 * S, W * S, 0.24, H * S, steel);
box(16 * S, 4.35, 14 * S, W * S, 0.3, H * S, steel);
for (let j = 0; j < H; j++)
  for (let i = 0; i < W; i++) {
    let x = i * S,
      z = j * S,
      k = cells[id(i, j)];
    if (k === 1) {
      box(x, 2.1, z, S, 4.2, S, wall);
      if ((i + j) % 3 === 0) {
        box(x, 3.76, z, S + 0.06, 0.14, S + 0.06, steel);
        box(x, 0.15, z, S + 0.08, 0.29, S + 0.08, iron);
      }
      if (j !== 28 && !cells[id(i, j + 1)] && i % 4 === 0 && j % 7 !== 0) {
        box(x, 1.57, z + 1.45, 1.09, 1.65, 0.16, steel);
        for (let v = 0; v < 6; v++) box(x, 1.98 + v * 0.059, z + 1.54, 0.71, 0.028, 0.04, iron);
        box(x, 1.2, z + 1.55, 0.88, 0.21, 0.07, hazard);
      }
    } else if (k === 2) {
      box(x, 2, z, 1.32, 4, 1.32, steel, 0, 1);
      for (let h of [0.21, 1, 2.92, 3.8]) box(x, h, z, 1.38, 0.18, 1.38, h === 1 ? hazard : iron, 0, 1);
    } else {
      walk.push(id(i, j));
      if (i % 4 === 1 && j % 4 === 1 && !(i === 21 && j === 25)) lamp(world, x, z);
      if (i % 8 === 0 || j % 7 === 0) {
        let a = i % 8 === 0;
        box(x, 3.72, z, a ? 0.52 : S, 0.96, a ? S : 0.52, iron);
        box(x, 3.29, z, a ? 0.55 : S, 0.21, a ? S : 0.55, hazard);
        for (let s of [-1, 1]) pillar(x + (a ? 0 : 1.36 * s), z + (a ? 1.36 * s : 0));
      }
    }
  }
for (let i = 1; i < 32; i += 4) {
  for (let a = 0; a < 3; a++)
    conduit(
      i * S - 1.23 + a * 0.34,
      3.77 - (a % 2) * 0.24,
      14 * S,
      28 * S,
      0.12,
      a === 0 ? rust : steel,
    );
}
for (let j = 0; j < 4; j++)
  for (let i = 0; i < 4; i++) {
    let x = (i * 8 + 4) * S,
      z = (j * 7 + 6.42) * S;
    if (i !== 2 || j !== 3) {
      box(x, 1.25, z, 2.5, 2.5, 0.4, steel);
      box(x, 1.25, z - 0.24, 2.2, 2.25, 0.11, iron);
      for (let n = 0; n < 10; n++) box(x, 0.39 + n * 0.19, z - 0.33, 2, 0.09, 0.14, steel);
      box(x, 2.72, z, 2.45, 0.14, 0.4, hazard);
    }
  }
const gateZ = exit.z + S / 2;
box(exit.x, 1.55, gateZ - 0.07, 3.4, 3.1, 0.22, iron);
for (let i = 0; i < 13; i++) box(exit.x, 0.13 + i * 0.215, gateZ - 0.2, 3.15, 0.174, 0.11, steel);
for (let s of [-1, 1]) box(exit.x + s * 1.67, 1.55, gateZ - 0.2, 0.23, 3.1, 0.25, hazard);
label(world, "南门  EXIT", exit.x, 3.38, gateZ - 0.3, 3.45, 0.73, "#006342", "#ebfff1", pi);
const doorLight = solid(0xff330e);
add(world, cube, doorLight, exit.x, 2.97, gateZ - 0.29, 2.84, 0.089, 0.1);
finish(world);
const items = [];
for (let [i, j] of [
  [20, 23],
  [2, 25],
  [30, 16],
  [12, 13],
  [2, 2],
  [28, 5],
]) {
  let p = pt(id(i, j)),
    g = group(world, p.x, 1, p.z),
    yellow = solid(0xffd642);
  add(g, pipe, yellow, 0, 0, 0, 0.145, 0.49, 0.145);
  for (let s of [-1, 1]) {
    add(g, pipe, phong(0x98958a), 0, s * 0.29, 0, 0.18, 0.12, 0.18);
    add(g, pipe, solid(0xfff0a2), 0, s * 0.215, 0, 0.158, 0.033, 0.158);
  }
  add(g, cube, solid(0x241b0a), 0, 0, 0, 0.315, 0.085, 0.315);
  glow(g, 0, 0, 0, 2.55, 2.55, 0xffaa13, 0.65);
  let mark = add(g, new T.OctahedronGeometry(0.093), solid(0xffec81), 0, 0.74, 0);
  mark.scale.y = 1.48;
  items.push({ ...p, g });
}
function free(x, z, r = 0.32) {
  let u = Math.round(x / S),
    v = Math.round(z / S);
  for (let j = v - 1; j <= v + 1; j++)
    for (let i = u - 1; i <= u + 1; i++)
      if (cells[id(i, j)] && abs(x - i * S) < S * 0.5 + r && abs(z - j * S) < S * 0.5 + r) return false;
  return true;
}
function clear(a, b, r = 0.02) {
  let n = Math.ceil(dist(a, b) / 0.29);
  for (let i = 1; i < n; i++)
    if (!free(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n, r)) return false;
  return true;
}

// 广度优先搜索四邻格，沿 prev 逆向还原路径，返回世界坐标。
function route(a, b) {
  let from = index(a),
    to = index(b),
    prev = new Int16Array(cells.length).fill(-1),
    q = [from];
  prev[from] = from;
  for (let j = 0; j < q.length && prev[to] < 0; j++) {
    let k = q[j];
    for (let i of [k + 1, k - 1, k + W, k - W])
      if (!cells[i] && prev[i] === -1) {
        prev[i] = k;
        q.push(i);
      }
  }
  if (prev[to] === -1) return [];
  let path = [];
  for (let i = to; i !== from; i = prev[i]) path.unshift(pt(i));
  return path;
}

// 奶蛙
const frog = group(scene),
  body = group(frog),
  limbs = [],
  eyes = [];
const matte = new T.MeshPhongMaterial({
  vertexColors: true,
  specular: 0x0c0b07,
  shininess: 12,
  side: T.DoubleSide,
});
const gold = 0xffbf33,
  cream = 0xffda95,
  brown = 0x754920;
const mix = (a, b, t) => new T.Color(a).lerp(new T.Color(b), clamp(t, 0, 1));
function ball(p, m, x, y, z, w, h = w, d = w) {
  return add(p, sphere, m, x, y, z, w, h, d);
}
function grid(parent, n, k, fn) {
  let pos = [],
    colors = [],
    ix = [];
  for (let i = 0; i <= n; i++)
    for (let j = 0; j <= k; j++) {
      let [p, c] = fn(i / n, j / k);
      pos.push(p.x, p.y, p.z);
      colors.push(c.r, c.g, c.b);
      let a = i * (k + 1) + j;
      if (i && j) ix.push(a - k - 2, a - k - 1, a, a - k - 2, a, a - 1);
    }
  let g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  let normal = g.attributes.normal;
  for (let i = 0; i <= n; i++) {
    let a = i * (k + 1),
      b = a + k,
      v = V().fromBufferAttribute(normal, a).add(V().fromBufferAttribute(normal, b)).normalize();
    normal.setXYZ(a, v.x, v.y, v.z);
    normal.setXYZ(b, v.x, v.y, v.z);
  }
  return add(parent, g, matte, 0, 0, 0);
}
function form(parent, profile, paint, face = false) {
  let line = new T.CatmullRomCurve3(profile.map(([y, x, z]) => V(x, y, z))),
    depth = new T.CatmullRomCurve3(profile.map(([y, x, z, d]) => V(d || x, y, z)));
  return grid(parent, face ? 144 : 48, face ? 128 : 48, (t, j) => {
    let r = line.getPoint(t),
      a = j * pi * 2 - pi,
      front = cos(a);
    let p = V(r.x * sin(a), r.y, r.z + depth.getPoint(t).x * front);
    if (face) p.z += 0.066 * Math.exp(-((p.y - 2.686) ** 2 / 0.0046 + p.x ** 2 / 0.021)) * max(0, front);
    return [p, paint(p, a)];
  });
}
form(
  body,
  [
    [0.806, 0.001, -0.005],
    [0.825, 0.243, -0.012],
    [0.91, 0.46, -0.018],
    [1.09, 0.62, -0.004],
    [1.32, 0.698, 0, 0.727],
    [1.55, 0.689, 0.006, 0.714],
    [1.8, 0.618, 0.005, 0.631],
    [2.05, 0.52, 0.003, 0.493],
    [2.24, 0.427, 0.006, 0.38],
    [2.45, 0.348, 0.032, 0.301],
    [2.58, 0.32, 0.088, 0.282],
    [2.69, 0.314, 0.13, 0.303],
    [2.81, 0.29, 0.142, 0.279],
    [2.923, 0.214, 0.141, 0.204],
    [2.985, 0.104, 0.134, 0.105],
    [3, 0.001, 0.133],
  ],
  (p, a) => {
    let q = (a / 1.048) ** 2 + ((p.y - 1.636) / 0.468) ** 2;
    let c = mix(gold, cream, (1.04 - q) * 12);
    let underArm = Math.exp(-((abs(a) - 0.93) ** 2 / 0.042 + (p.y - 1.56) ** 2 / 0.066));
    return c.multiplyScalar((0.78 + 0.22 * clamp((p.y - 0.88) / 0.97, 0, 1)) * (1 - 0.39 * underArm));
  },
  true,
);
function tube(parent, points, radii, col, steps = 32) {
  let curve = new T.CatmullRomCurve3(points.map((a) => V(...a))),
    frames = curve.computeFrenetFrames(steps, false);
  return grid(parent, steps, 24, (t, u) => {
    let a = 2 * pi * u,
      i = Math.round(t * steps),
      k = t * (radii.length - 1),
      h = min(floor(k), radii.length - 2),
      r = radii[h] + (radii[h + 1] - radii[h]) * (k - h);
    let p = curve
      .getPointAt(t)
      .addScaledVector(frames.normals[i], cos(a) * r)
      .addScaledVector(frames.binormals[i], -sin(a) * r);
    return [p, col(t)];
  });
}
const hand = phong(brown, 18, 0x0a0904),
  eye = phong(0x95d877, 25, 0x161a0b),
  pupil = phong(0x080706, 38, 0x111111),
  lip = phong(0x462815, 15, 0x080808);
tube(
  body,
  [
    [-0.119, 2.681, 0.426],
    [-0.067, 2.682, 0.481],
    [0, 2.682, 0.501],
    [0.067, 2.682, 0.481],
    [0.119, 2.681, 0.426],
  ],
  [0.002, 0.007, 0.008, 0.007, 0.002],
  () => new T.Color(0x59321b),
);
for (let s of [-1, 1]) {
  let e = group(body, s * 0.158, 2.822, 0.363);
  e.rotation.y = s * 0.53;
  ball(e, eye, 0, 0, 0, 0.087, 0.08, 0.074);
  ball(e, pupil, s * 0.027, -0.006, 0.052, 0.046, 0.045, 0.036);
  eyes.push(e);
  let leg = group(frog, s * 0.337, 1.064, 0);
  limbs.push({ leg, s });
  form(
    leg,
    [
      [-0.94, 0.051, -0.011],
      [-0.883, 0.061, -0.006],
      [-0.784, 0.094, 0.007],
      [-0.57, 0.164, 0.034],
      [-0.354, 0.21, 0.033],
      [-0.165, 0.229, 0.015],
      [0.016, 0.204, 0],
      [0.15, 0.072, 0],
    ],
    (p) => mix(0x693413, 0xf4aa2d, (p.y + 0.956) * 3.09),
  );
  let foot = group(leg, 0, -0.987, 0.098);
  foot.rotation.y = s * 0.18;
  form(
    foot,
    [
      [-0.075, 0.001, 0.095, 0.001],
      [-0.072, 0.117, 0.092, 0.24],
      [-0.05, 0.149, 0.097, 0.306],
      [-0.005, 0.155, 0.096, 0.31],
      [0.044, 0.128, 0.061, 0.243],
      [0.083, 0.089, -0.055, 0.127],
      [0.094, 0.051, -0.103, 0.071],
    ],
    (p) => mix(0x513114, 0xb97823, 1 - p.z * 2.64),
  );
  for (let j = -1; j <= 1; j++)
    ball(
      foot,
      phong(0x61411e, 14, 0x080704),
      j * 0.091,
      -0.017,
      0.333 - abs(j) * 0.031,
      0.062,
      0.057,
      0.108,
    );
  tube(
    body,
    [
      [s * 0.333, 2.068, 0.01],
      [s * 0.461, 1.95, 0.089],
      [s * 0.56, 1.759, 0.196],
      [s * 0.571, 1.647, 0.323],
      [s * 0.501, 1.578, 0.485],
      [s * 0.37, 1.55, 0.631],
      [s * 0.245, 1.535, 0.698],
    ],
    [0.113, 0.163, 0.168, 0.15, 0.148, 0.13, 0.11, 0.089, 0.065],
    (t) => mix(gold, brown, (t - 0.78) * 5),
  );
  ball(body, hand, s * 0.243, 1.531, 0.69, 0.082, 0.108, 0.059);
  for (let j = 0; j < 3; j++) {
    let y = 1.464 + j * 0.06,
      x = 0.143 - 0.014 * j;
    tube(
      body,
      [
        [s * 0.257, y + 0.014, 0.704],
        [s * 0.185, y, 0.733],
        [s * x, y - 0.006, 0.738],
        [s * (x - 0.031), y, 0.735],
      ],
      [0.038, 0.036, 0.034, 0.03, 0.001],
      () => new T.Color(brown),
      16,
    );
  }
  tube(
    body,
    [
      [s * 0.268, 1.579, 0.687],
      [s * 0.229, 1.635, 0.687],
      [s * 0.173, 1.657, 0.7],
      [s * 0.141, 1.638, 0.705],
    ],
    [0.047, 0.041, 0.037, 0.031, 0.001],
    () => new T.Color(brown),
    16,
  );
}
let shadow = add(
  frog,
  plane,
  new T.MeshBasicMaterial({
    map: glowMap,
    transparent: true,
    depthWrite: false,
    color: 0x000000,
    opacity: 1,
  }),
  0,
  0.023,
  0,
  3.3,
  2.35,
  1,
);
shadow.rotation.x = -pi / 2;
const hemi = new T.HemisphereLight(0xfff9ec, 0xf1bb87, 1.42);
scene.add(hemi);
function light(c, x, y, z, p) {
  let l = new T.DirectionalLight(c, p);
  scene.add(l);
  l.position.set(x, y, z);
  return l;
}
const key = light(0xfff8e3, 3, 5, 3, 2.42),
  rim = light(0x93eef9, -2, 3, -4, 1.63),
  red = light(0xffb76c, 5, 1, -2, 0.94);
function pose(t, moving, angry) {
  let w = t * (angry ? 10.5 : 6.5),
    stride = moving ? sin(w) : 0;
  body.position.y = moving ? 0.047 * stride * stride : 0.007 * sin(t * 2.3);
  body.rotation.z = moving ? 0.044 * stride : 0.009 * sin(t * 1.36);
  body.rotation.y = moving ? 0.092 * stride : 0.029 * sin(t * 0.85);
  for (let e of eyes) e.scale.y = 1 - 0.94 * Math.pow(max(0, sin(t * 1.51)), 300);
  for (let { s, leg } of limbs) {
    leg.rotation.x = -s * stride * (angry ? 0.53 : 0.35);
    leg.position.y = 1.064 + (moving ? 0.075 * max(0, s * cos(w)) : 0);
  }
}

let mode = "menu",
  level = 1,
  stateBefore = "menu",
  muted = false,
  pad = false,
  btn = [],
  keys = {},
  usingPad = false,
  elapsed = 0,
  stamp = 0,
  how = 0,
  stamina = 1,
  exhausted = false,
  flash = true,
  quiet = false,
  player,
  npc,
  target,
  memory = 0,
  hunting = false,
  alertTime = 0,
  goal = 0,
  path = [],
  repath = 0,
  step = 0,
  pulse = 0,
  call = 0,
  yaw = 0,
  pitch = 0,
  bob = 0,
  got = 0,
  lives = 0,
  hint = 0,
  near = null,
  grace = 0,
  drag = false;
const names = ["简单", "普通", "噩梦"],
  counts = [3, 2, 1];

// 手机竖屏时将舞台顺时针旋转 90°。移动和视角分别跟踪不同的触点。
let rotated = false,
  sw = innerWidth,
  sh = innerHeight;
let mobile = matchMedia("(pointer: coarse)").matches,
  stickId = null,
  lookId = null,
  mx = 0,
  mz = 0,
  lx = 0,
  ly = 0,
  fast = false,
  low = false;
document.body.classList.toggle("mobile", mobile);
const stick = $("stick"),
  view = $("view");
function clearStick() {
  stickId = null;
  mx = mz = 0;
  $("thumb").style.transform = "none";
}
function resetTouch() {
  clearStick();
  lookId = null;
  low = fast = false;
  indicators();
}
function indicators() {
  for (let [id, value] of [
    ["lightBtn", flash],
    ["runBtn", fast],
    ["lowBtn", low],
  ]) {
    $(id).classList.toggle("on", value);
    $(id).setAttribute("aria-pressed", String(value));
  }
}
window.addEventListener(
  "pointerdown",
  (e) => {
    if (e.pointerType === "touch" || e.pointerType === "pen") {
      usingPad = false;
      if (!mobile) {
        mobile = true;
        document.body.classList.add("mobile");
        size();
      }
    } else if (
      e.pointerType === "mouse" &&
      mobile &&
      stickId === null &&
      lookId === null &&
      !$("touchUI").contains(e.target)
    ) {
      mobile = false;
      document.body.classList.remove("mobile");
      resetTouch();
      size();
    }
  },
  true,
);
function steer(e) {
  if (stickId !== e.pointerId) return;
  const r = stick.getBoundingClientRect(),
    u = e.clientX - r.left - r.width / 2,
    v = e.clientY - r.top - r.height / 2,
    x = rotated ? v : u,
    y = rotated ? -u : v,
    n = hypot(x, y),
    limit = r.width * 0.33;
  let f = clamp((n - 4) / (limit - 4), 0, 1) / max(n, 1);
  mx = x * f;
  mz = -y * f;
  $("thumb").style.transform = "translate(" + mx * limit + "px," + -mz * limit + "px)";
}
stick.onpointerdown = (e) => {
  if (stickId !== null) return;
  e.preventDefault();
  stickId = e.pointerId;
  stick.setPointerCapture(stickId);
  steer(e);
};
stick.onpointermove = steer;
stick.onlostpointercapture =
  stick.onpointercancel =
  stick.onpointerup =
    (e) => {
      if (stickId === e.pointerId) clearStick();
    };
view.onpointerdown = (e) => {
  if (e.pointerType === "mouse" || mode !== "play" || lookId !== null) return;
  e.preventDefault();
  lookId = e.pointerId;
  lx = e.clientX;
  ly = e.clientY;
  view.setPointerCapture(lookId);
};
view.onpointermove = (e) => {
  if (e.pointerId !== lookId || mode !== "play") return;
  let speed = 2.85 / clamp(min(innerWidth, innerHeight), 320, 600);
  const dx = e.clientX - lx,
    dy = e.clientY - ly;
  yaw -= (rotated ? dy : dx) * speed;
  pitch = clamp(pitch - (rotated ? -dx : dy) * speed * 0.72, -1.42, 1.42);
  lx = e.clientX;
  ly = e.clientY;
};
view.onpointerup =
  view.onpointercancel =
  view.onlostpointercapture =
    (e) => {
      if (lookId === e.pointerId) lookId = null;
    };
for (const [id, code] of Object.entries({
  useBtn: "KeyE",
  lightBtn: "KeyF",
  pauseBtn: "KeyP",
  mapBtn: "KeyM",
  runBtn: "run",
  lowBtn: "low",
})) {
  const press = () => {
    if (mode !== "play") return;
    if (code === "run") {
      fast = !fast;
      low = false;
    } else if (code === "low") {
      low = !low;
      fast = false;
    } else command(code);
    indicators();
  };
  if (code === "KeyP" || code === "KeyM") $(id).onclick = press;
  else {
    $(id).onpointerdown = (e) => {
      e.preventDefault();
      $(id).setPointerCapture(e.pointerId);
      press();
    };
    $(id).onclick = (e) => {
      if (!e.detail) press();
    };
  }
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden && mode === "play") switchTo("pause");
});
function size() {
  rotated = mobile && innerHeight > innerWidth;
  sw = rotated ? innerHeight : innerWidth;
  sh = rotated ? innerWidth : innerHeight;
  const stage = $("stage");
  stage.classList.toggle("rotated", rotated);
  stage.style.width = sw + "px";
  stage.style.height = sh + "px";
  let a = sw / sh;
  R.setPixelRatio(
    min(devicePixelRatio, mobile ? 1.6 : 1.35, 1580 / sw, mobile ? sqrt(970000 / (sw * sh)) : 2),
  );
  R.setSize(sw, sh, false);
  cam.clearViewOffset();
  cam.aspect = a;
  cam.fov =
    mode === "menu" || (mode === "help" && stateBefore === "menu")
      ? a <= 1
        ? 57
        : 32
      : a <= 1
        ? 92
        : 73;
  cam.updateProjectionMatrix();
}
window.onresize = () => {
  clearStick();
  lookId = null;
  size();
};
let audio, bus, air;
function activate() {
  try {
    if (!audio) {
      audio = new AudioContext();
      bus = audio.createGain();
      bus.connect(audio.destination);
      let f = audio.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.value = 178;
      air = audio.createGain();
      air.gain.value = 0.18;
      let n = audio.createBuffer(1, audio.sampleRate * 3, audio.sampleRate),
        v = n.getChannelData(0);
      for (let i = 0; i < v.length; i++) v[i] = Math.random() * 2 - 1;
      let src = audio.createBufferSource();
      src.buffer = n;
      src.loop = true;
      src.connect(f).connect(air).connect(bus);
      src.start();
    }
    audio.resume();
    bus.gain.value = muted ? 0 : 0.53;
  } catch {}
}
function tone(a, b, d, v, type = "sine", delay = 0) {
  if (!audio || muted || v <= 0) return;
  let t = audio.currentTime + delay,
    o = audio.createOscillator(),
    g = audio.createGain();
  o.type = type;
  o.frequency.setValueAtTime(a, t);
  o.frequency.exponentialRampToValueAtTime(b, t + d);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(v, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g).connect(bus);
  o.start(t);
  o.stop(t + d + 0.01);
}
function croak(v) {
  for (let i = 0; i < 7; i++) tone(112 - i * 6, 41, 0.135, v, "sawtooth", i * 0.057);
}
function click() {
  tone(610, 190, 0.1, 0.13, "triangle");
}
function say(s, d = 3) {
  $("notice").textContent = s;
  hint = d;
}
function levelSet(n) {
  level = (n + 3) % 3;
  [...$("levels").children].forEach((e, i) => e.classList.toggle("active", i === level));
  $("mission").innerHTML =
    "收集 6 枚保险丝，恢复南门供电。<br>" +
    [
      "3 次机会，地图会显示蛙的位置。",
      "2 次机会。它看得见你，也听得见脚步。",
      "仅 1 次机会。它跑得更快，听得更远。",
    ][level];
  click();
}
[...$("levels").children].forEach((e, i) => (e.onclick = () => levelSet(i)));
$("sound").onclick = () => {
  muted = !muted;
  activate();
  $("waves").setAttribute("d", muted ? "M16 9l6 6m0-6-6 6" : "M16 8q4 4 0 8M19 5q7 7 0 14");
  click();
};

function format(t) {
  return String(floor(t / 60)).padStart(2, "0") + ":" + String(floor(t % 60)).padStart(2, "0");
}
function switchTo(m) {
  mode = m;
  resetTouch();
  keys = {};
  drag = false;
  quiet = false;
  how = 0;
  let menu = m === "menu" || (m === "help" && stateBefore === "menu");
  hall.visible = menu;
  world.visible = !menu;
  intro.value = +menu;
  $("menu").hidden = m !== "menu";
  $("hud").hidden = m !== "play";
  $("panel").hidden = !["pause", "help", "win", "lose"].includes(m);
  $("chart").hidden = m !== "map";
  $("alarm").style.opacity = 0;
  if (m !== "play" && m !== "map" && m !== "scare" && document.pointerLockElement)
    document.exitPointerLock();
  if (m === "map") drawMap();
  if (m === "play" && !usingPad && !document.pointerLockElement) drag = false;
  let help = m === "help";
  $("more").hidden = m !== "pause";
  $("home").hidden = help;
  $("heading").textContent =
    { pause: "已暂停", win: "逃出生天", lose: "蛙声渐近", help: "操作说明" }[m] || "";
  $("go").textContent = (help ? "返回" : m === "pause" ? "继续游戏" : "重新开始") + "　→";
  $("info").innerHTML = help
    ? '<p class="phone">左摇杆移动，滑动画面转向。点按冲刺或潜行可切换，再点一次取消。靠近目标后点互动。右上角依次为手电、地图、暂停。</p><table><tr><th>操作</th><th>键鼠</th><th>手柄</th></tr>' +
      [
        "移动|W A S D|左摇杆",
        "视角|鼠标 / 方向键|右摇杆",
        "拾取 / 开门|E|A / ×",
        "冲刺（按住）|Shift|RT / R2",
        "潜行（按住）|C|LT / L2",
        "手电|F|X / □",
        "地图|M|Y / △",
        "暂停|Esc / P|Start",
      ]
        .map((a) => "<tr><td>" + a.split("|").join("</td><td>") + "</td></tr>")
        .join("") +
      "</table><p>贴近发光的保险丝拾取。关灯潜行能降低暴露风险。<br>用墙体挡住视线，转弯后放慢脚步。</p>"
    : "<p>" +
      ({
        win: "南门已开启。你逃出了 07 号泵站。",
        lose: "你被它抓住了。试着关掉手电，绕过水箱。",
        pause: "收集 6 枚保险丝后，返回南门开门。",
      }[m] || "") +
      "</p><p>" +
      names[level] +
      "　·　" +
      format(elapsed) +
      "　·　保险丝 " +
      got +
      " / 6</p>";
  size();
}
function lock() {
  try {
    if (!document.pointerLockElement)
      $("view")
        .requestPointerLock()
        ?.catch(() => {});
  } catch {}
}
function resume(mouse) {
  switchTo("play");
  if (mouse && !mobile) lock();
  activate();
}
function resetPositions() {
  player = { ...start };
  npc = pt(id(6, 5));
  target = pt(id(14, 11));
  path = [];
  memory = alertTime = repath = bob = pitch = yaw = pulse = step = 0;
  call = 2;
  stamina = 1;
  exhausted = hunting = false;
  flash = true;
  near = null;
  grace = 5;
}
function begin(mouse = false) {
  got = elapsed = 0;
  lives = counts[level];
  resetPositions();
  items.forEach((p) => (p.g.visible = true));
  doorLight.color.setHex(0xff330e);
  resume(mouse);
  click();
  say(
    mobile
      ? "左摇杆移动 · 滑动转向 · 点地图找保险丝"
      : "找到 6 枚保险丝　·　" + (pad ? "Y" : "M") + " 查看地图　·　南门在你身后",
    5,
  );
}
async function landscape() {
  if (!mobile) return;
  try {
    if (!document.fullscreenElement && document.fullscreenEnabled)
      await document.documentElement.requestFullscreen({ navigationUI: "hide" });
    await screen.orientation?.lock?.("landscape");
  } catch {}
  size();
}
$("start").onclick = () => {
  begin(true);
  landscape();
};
function go(mouse = false) {
  if (mode === "pause") resume(mouse);
  else if (mode === "help") switchTo(stateBefore);
  else if (mode === "menu" || mode === "lose" || mode === "win") begin(mouse);
  else if (mode === "map") resume(mouse);
}
function help() {
  stateBefore = mode;
  switchTo("help");
}
$("more").onclick = $("help").onclick = help;
$("go").onclick = () => {
  go(true);
  if (mode === "play") landscape();
};
$("home").onclick = () => switchTo("menu");
$("chart").onclick = () => go(true);
function drawMap() {
  let c = ctx("map"),
    s = 26;
  c.fillStyle = "#091316";
  c.fillRect(0, 0, 920, 780);
  c.save();
  c.translate(44, 26);
  c.fillStyle = "#26383b";
  c.fillRect(-13, -13, W * s, H * s);
  for (let k = 0; k < cells.length; k++) {
    let x = (k % W) * s,
      z = floor(k / W) * s;
    if (cells[k]) {
      c.fillStyle = "#080f11";
      c.fillRect(x - 13, z - 13, 26, 26);
    }
  }
  c.textAlign = "center";
  c.font = "16px Microsoft YaHei";
  c.fillStyle = "#b6cacb";
  zones.forEach((name, k) => c.fillText(name, (4 + (k % 4) * 8) * s, (1.26 + floor(k / 4) * 7) * s));
  c.fillStyle = "#60ffcc";
  c.fillRect((exit.x / S) * s - 24, (exit.z / S) * s + 3, 48, 10);
  for (let o of items)
    if (o.g.visible) {
      c.save();
      c.translate((o.x / S) * s, (o.z / S) * s);
      c.rotate(pi / 4);
      c.fillStyle = "#ffdc57";
      c.fillRect(-7, -7, 14, 14);
      c.restore();
    }
  if (level === 0) {
    c.fillStyle = "#fc5446";
    c.beginPath();
    c.arc((npc.x / S) * s, (npc.z / S) * s, 8, 0, 7);
    c.fill();
  }
  c.translate((player.x / S) * s, (player.z / S) * s);
  c.rotate(-yaw);
  c.fillStyle = "#fff";
  c.beginPath();
  c.moveTo(0, -15);
  c.lineTo(-10, 10);
  c.lineTo(0, 5);
  c.lineTo(10, 10);
  c.closePath();
  c.fill();
  c.restore();
}
function use() {
  if (!near) {
    say("靠近发光的保险丝或南门再互动", 1.5);
    return;
  }
  if (near === exit) {
    if (got === 6) {
      tone(170, 530, 1, 0.23);
      switchTo("win");
    } else say("南门断电　·　还缺 " + (6 - got) + " 枚保险丝");
    return;
  }
  near.g.visible = false;
  near = null;
  got++;
  tone(800, 1350, 0.27, 0.22, "triangle");
  tone(370, 620, 0.27, 0.22, "sine", 0.08);
  if (got === 6) {
    doorLight.color.setHex(0x37ff9a);
    say("南门已通电！返回南门，互动逃离。", 6);
  } else say("已拾取保险丝　" + got + " / 6", 2);
  if (!hunting) {
    target = { ...player };
    repath = 0;
    alertTime = 10;
  }
}
function command(code, mouse = false) {
  if (mode === "menu") {
    if (["KeyA", "ArrowLeft"].includes(code)) levelSet(level - 1);
    if (["KeyD", "ArrowRight"].includes(code)) levelSet(level + 1);
    if (code === "KeyH") help();
  }
  if (mode === "play") {
    if (code === "KeyE") use();
    else if (code === "KeyF") {
      flash = !flash;
      indicators();
      click();
    } else if (code === "KeyM") switchTo("map");
    else if (code === "Escape" || code === "KeyP") switchTo("pause");
  } else if (mode === "map" && ["KeyM", "Escape", "KeyP"].includes(code)) resume(mouse);
  else if (code === "Escape") {
    if (mode === "help" || mode === "pause") go(mouse);
    else if (mode !== "scare") switchTo("menu");
  } else if (code === "Enter" || code === "Space" || code === "KeyP") go(mouse);
}
window.onkeydown = (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === "Tab") return;
  e.preventDefault();
  if (!e.repeat) {
    usingPad = false;
    command(e.code, true);
  }
  keys[e.code] = true;
};
window.onkeyup = (e) => (keys[e.code] = false);
$("view").onmousedown = () => {
  if (mode === "play" && !mobile) {
    activate();
    lock();
    drag = true;
  }
};
window.onmouseup = () => (drag = false);
window.onmousemove = (e) => {
  if (mode === "play" && (document.pointerLockElement || drag)) {
    yaw -= e.movementX * 0.0024;
    pitch = clamp(pitch - e.movementY * 0.0024, -1.42, 1.42);
  }
};
document.onpointerlockchange = () => {
  if (!document.pointerLockElement && mode === "play" && !usingPad) switchTo("pause");
};
window.onblur = () => {
  keys = {};
  if (mode === "play") switchTo("pause");
};
let ax = [0, 0, 0, 0],
  lastPad = false;

// 按标准手柄布局轮询，用按键从松开到按下的变化触发一次性动作。
function poll() {
  let g;
  try {
    g = Array.from(navigator.getGamepads?.() || []).find(Boolean);
  } catch {}
  pad = !!g;
  if (pad !== lastPad) {
    $("padtext").textContent = pad ? "手柄已连接" : "按键连接手柄";
    $("short").textContent = pad ? "← → 难度　 A 开始　 Y 说明" : "";
    if (!pad && usingPad && mode === "play") switchTo("pause");
    lastPad = pad;
  }
  if (!g) {
    btn = [];
    ax.fill(0);
    return;
  }
  let b = g.buttons.map((x) => x.pressed || x.value > 0.38);
  ax = [0, 1, 2, 3].map((i) => {
    let v = g.axes[i] || 0;
    return (Math.sign(v) * max(0, abs(v) - 0.16)) / 0.84;
  });
  b[18] = ax[0] < -0.65;
  b[19] = ax[0] > 0.65;
  if (b.some(Boolean) || ax.some((v) => v !== 0)) usingPad = true;
  let hit = (i) => b[i] && !btn[i];
  if (hit(9)) command("KeyP");
  else if (hit(1)) {
    if (mode === "pause") switchTo("menu");
    else command("Escape");
  } else if (hit(0)) command(mode === "play" ? "KeyE" : "Enter");
  else if (hit(3)) {
    if (mode === "menu" || mode === "pause") help();
    else command("KeyM");
  } else if (hit(2)) command("KeyF");
  else if (hit(14) || hit(18)) command("ArrowLeft");
  else if (hit(15) || hit(19)) command("ArrowRight");
  btn = b;
}
function move(o, x, z, r) {
  if (free(o.x + x, o.z, r)) o.x += x;
  if (free(o.x, o.z + z, r)) o.z += z;
}

// 看见玩家时追踪，听见脚步时调查声源。失去目标后恢复巡逻。
function chase(dt, running, moving) {
  let d = dist(npc, player),
    visible = d < [13, 19, 25][level] * (flash ? 1 : quiet ? 0.32 : 0.56) && clear(npc, player);
  let heard = (running && d < [12, 19, 28][level]) || (moving && !quiet && d < [3, 5, 7][level]);
  grace -= dt;
  memory -= dt;
  alertTime -= dt;
  if (grace <= 0 && visible) {
    if (!hunting) {
      croak(0.2);
      repath = 0;
    }
    memory = [1.9, 3.3, 5][level];
    target = { ...player };
  } else if (grace <= 0 && heard) {
    target = { ...player };
    alertTime = 5;
  }
  hunting = memory > 0;
  if (!hunting && dist(npc, target) < 0.51) {
    let options = items.filter((o) => o.g.visible && dist(o, npc) > 6);
    target =
      options.length && rand() < 0.38
        ? { ...options[floor(rand() * options.length)] }
        : pt(walk[floor(rand() * walk.length)]);
    repath = 0;
    alertTime = 0;
  }
  repath -= dt;
  if (repath <= 0) {
    path = route(npc, target);
    repath = 0.34;
  }
  let next = target;
  if (!clear(npc, target, 0.52)) {
    while (path.length && dist(npc, path[0]) < 0.22) path.shift();
    next = path[0] || pt(index(npc));
    if (!clear(npc, next, 0.52)) next = pt(index(npc));
  }
  let speed =
    (hunting ? [2.85, 3.95, 4.92] : alertTime > 0 ? [2.4, 3.05, 3.65] : [1.48, 1.95, 2.38])[level] +
    got * 0.05;
  let delta = dist(npc, next),
    k = min(1, (speed * dt) / max(delta, 0.00001));
  let dx = next.x - npc.x,
    dz = next.z - npc.z;
  move(npc, dx * k, dz * k, 0.48);
  if (delta > 0.02) {
    let angle = Math.atan2(dx, dz) - frog.rotation.y;
    frog.rotation.y += Math.atan2(sin(angle), cos(angle)) * min(1, dt * 9);
  }
  frog.position.set(npc.x, 0, npc.z);
  pose(elapsed, delta > 0.1, hunting);
  let danger = clamp(1 - d / 14, 0, 1);
  $("alarm").style.opacity = hunting ? 0.22 + danger * 0.47 + 0.07 * sin(elapsed * 11) : danger * 0.18;
  pulse -= dt;
  call -= dt;
  if (d < 14 && pulse <= 0) {
    tone(89, 37, 0.22, danger * 0.62);
    tone(73, 36, 0.16, danger * 0.37, "sine", 0.15);
    pulse = 0.43 + d * 0.05;
  }
  if (call <= 0) {
    if (d < 24) croak(0.14 * (1 - d / 25));
    call = hunting ? 1.75 : 4.2;
  }
  if (d < 1.34 && grace <= 0 && clear(player, npc)) {
    lives--;
    switchTo("scare");
    croak(0.16);
    tone(145, 34, 0.68, 0.23, "triangle");
  }
}

// 统一键鼠、双摇杆和触屏输入。dt 的单位为秒。
function play(dt) {
  elapsed += dt;
  hint -= dt;
  if (hint < 0) $("notice").textContent = "";
  let key = (k) => (keys[k] ? 1 : 0),
    dx = key("KeyD") - key("KeyA") + ax[0] + mx,
    dz = key("KeyW") - key("KeyS") - ax[1] + mz;
  yaw -= (key("ArrowRight") - key("ArrowLeft") + ax[2] * 1.36) * dt * 2.04;
  pitch = clamp(pitch - (key("ArrowDown") - key("ArrowUp") + ax[3] * 1.13) * dt * 1.69, -1.42, 1.42);
  let amp = hypot(dx, dz),
    moving = amp > 0.01;
  quiet = !!(keys.KeyC || btn[6] || low);
  let sprint =
    moving && !quiet && !exhausted && (keys.ShiftLeft || keys.ShiftRight || btn[7] || btn[10] || fast);
  stamina = clamp(stamina + dt * (sprint ? -0.16 : 0.112), 0, 1);
  if (!stamina) exhausted = true;
  if (stamina > 0.33) exhausted = false;
  let vel = ((quiet ? 1.73 : sprint ? 5.85 : 3.28) * dt) / max(1, amp);
  move(player, (dx * cos(yaw) - dz * sin(yaw)) * vel, (-dz * cos(yaw) - dx * sin(yaw)) * vel, 0.35);
  if (moving) {
    bob += vel * amp * 3.5;
    step -= vel * amp;
    if (step <= 0) {
      tone(quiet ? 78 : 111, 33, 0.159, quiet ? 0.06 : sprint ? 0.36 : 0.19, "triangle");
      step = sprint ? 1.68 : 1.43;
    }
  }
  cam.position.set(
    player.x,
    (quiet ? 1.19 : 1.62) + (moving ? sin(bob) * 0.038 : sin(elapsed * 1.7) * 0.009),
    player.z,
  );
  cam.rotation.set(pitch, yaw, 0, "YXZ");
  torch.value = +flash;
  near = dist(player, exit) < 1.92 ? exit : null;
  for (let p of items)
    if (p.g.visible) {
      p.g.rotation.y = elapsed * 1.7;
      p.g.position.y = 0.99 + sin(elapsed * 2.5) * 0.056;
      if (dist(player, p) < 2.1 && clear(player, p)) near = p;
    }
  $("count").textContent = "保险丝  " + got + " / 6";
  $("zone").textContent = zones[zone(player)] + "　" + format(elapsed);
  $("bar").style.width = stamina * 100 + "%";
  $("bar").style.background = exhausted ? "#ff6e50" : "";
  $("action").textContent = near
    ? (mobile ? "点互动 · " : pad ? "[ A ] " : "[ E ] ") + (near === exit ? "开启南门" : "拾取保险丝")
    : "";
  $("status").textContent =
    (hunting ? "正在追逐" : quiet ? "潜行" : sprint ? "冲刺" : exhausted ? "恢复中" : "体力") +
    "　·　剩余 " +
    lives +
    " 次机会";
  $("keys").textContent = pad
    ? "A 互动　RT 冲刺　LT 潜行　X 手电　Y 地图　Start 暂停"
    : "E 互动　Shift 冲刺　C 潜行　F 手电　M 地图　P 暂停";
  chase(dt, sprint, moving);
}

function frame(t) {
  let dt = min(0.075, (t - stamp) / 1000);
  stamp = t;
  poll();
  how += dt;
  clock.value = t * 0.001;
  if (mode === "menu" || (mode === "help" && stateBefore === "menu")) {
    let time = t * 0.001;
    cam.position.set(0.06 * sin(time * 0.35), 1.86, 6.94 + 0.04 * sin(time * 0.65));
    cam.rotation.set(-0.048, 0, 0);
    cam.setViewOffset(sw, sh, -sw * (sw <= sh ? 0.191 : 0.213), sw <= sh ? sh * 0.182 : 0, sw, sh);
    frog.position.set(0, 0, 0);
    frog.rotation.y = -0.855;
    pose(time, false, false);
    torch.value = 0;
  } else if (mode === "play") play(dt);
  else if (mode === "scare") {
    cam.position.set(npc.x, 2.59, npc.z + 2.1 - 0.78 * min(1, how * 3));
    cam.rotation.set(0.026, 0, 0);
    frog.rotation.y = -0.21;
    pose(t * 0.001, false, false);
    torch.value = 1;
    $("alarm").style.opacity = 0.88;
    world.visible = false;
    if (how > 1.08) {
      if (lives) {
        resetPositions();
        switchTo("play");
        say("你在南门醒来。保险丝还在，剩余 " + lives + " 次机会。", 4);
      } else switchTo("lose");
    }
  }
  cam.getWorldDirection(dir.value);
  R.render(scene, cam);
  requestAnimationFrame(frame);
}
levelSet(1);
switchTo("menu");
$("boot").hidden = true;
requestAnimationFrame(frame);
