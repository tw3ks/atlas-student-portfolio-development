// Быстрый софтверный рендер GLB в PNG — визуальная проверка модели без браузера.
// Полезно, чтобы выбрать ракурс камеры или проверить нормали после сборки модели.
//
// Запуск: node scripts/preview-model.mjs public/assets/model/university.glb /tmp/preview.png
import fs from "node:fs";
import { PNG } from "pngjs";

const [, , glbPath, outPath = "/tmp/model-preview.png"] = process.argv;
const forceFlat = process.argv.includes("--flat"); // затенение по нормалям граней вместо вершинных
const buf = fs.readFileSync(glbPath);

// --- разбор GLB (встроенные ресурсы, без Draco) ---
const jsonLen = buf.readUInt32LE(12);
const json = JSON.parse(buf.subarray(20, 20 + jsonLen).toString("utf8"));
const binOffset = 20 + jsonLen + 8;

function accessor(i) {
  const a = json.accessors[i];
  const bv = json.bufferViews[a.bufferView];
  const off = binOffset + (bv.byteOffset || 0) + (a.byteOffset || 0);
  const total = a.count * { SCALAR: 1, VEC2: 2, VEC3: 3 }[a.type];
  if (a.componentType === 5126) return new Float32Array(buf.buffer, buf.byteOffset + off, total);
  if (a.componentType === 5125) return new Uint32Array(buf.buffer, buf.byteOffset + off, total);
  if (a.componentType === 5123) return new Uint16Array(buf.buffer, buf.byteOffset + off, total);
  throw new Error("unsupported componentType " + a.componentType);
}

const prim = json.meshes[0].primitives[0];
const pos = accessor(prim.attributes.POSITION);
const nrm = !forceFlat && prim.attributes.NORMAL !== undefined ? accessor(prim.attributes.NORMAL) : null;
const idx = accessor(prim.indices);
console.log(`verts ${pos.length / 3}, tris ${idx.length / 3}, normals ${nrm ? "yes" : "no"}`);

// --- растреризатор ---
const MW = 560, MH = 420, COLS = 2, ROWS = 2;
const W = MW * COLS, H = MH * ROWS;
const png = new PNG({ width: W, height: H });
for (let i = 0; i < W * H; i++) {
  png.data[i * 4] = 250;
  png.data[i * 4 + 1] = 248;
  png.data[i * 4 + 2] = 240;
  png.data[i * 4 + 3] = 255;
}

const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
for (let i = 0; i < pos.length; i += 3) {
  for (let k = 0; k < 3; k++) {
    if (pos[i + k] < min[k]) min[k] = pos[i + k];
    if (pos[i + k] > max[k]) max[k] = pos[i + k];
  }
}
const size = [max[0] - min[0], max[1] - min[1], max[2] - min[2]];
const center = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2];
console.log("bbox", size.map((v) => v.toFixed(2)).join(" x "));

function renderView(viewIdx, yawDeg, elevDeg) {
  const ox = (viewIdx % COLS) * MW, oy = Math.floor(viewIdx / COLS) * MH;
  const yaw = (yawDeg * Math.PI) / 180, elev = (elevDeg * Math.PI) / 180;
  const fov = (36 * Math.PI) / 180;
  const need = Math.max(size[0], (size[1] * MW) / MH, size[2]) * 1.15;
  const dist = need / (2 * Math.tan(fov / 2));
  const camX = center[0] + Math.sin(yaw) * Math.cos(elev) * dist;
  const camY = center[1] + Math.sin(elev) * dist;
  const camZ = center[2] + Math.cos(yaw) * Math.cos(elev) * dist;

  let fz = [center[0] - camX, center[1] - camY, center[2] - camZ];
  const fl = Math.hypot(...fz);
  fz = fz.map((v) => v / fl);
  const upW = [0, 1, 0];
  let rx = [fz[1] * upW[2] - fz[2] * upW[1], fz[2] * upW[0] - fz[0] * upW[2], fz[0] * upW[1] - fz[1] * upW[0]];
  const rl = Math.hypot(...rx) || 1;
  rx = rx.map((v) => v / rl);
  const uy = [rx[1] * fz[2] - rx[2] * fz[1], rx[2] * fz[0] - rx[0] * fz[2], rx[0] * fz[1] - rx[1] * fz[0]];
  const focal = MW / 2 / Math.tan(fov / 2);

  const zbuf = new Float32Array(MW * MH).fill(Infinity);
  const light = [0.45, 0.8, 0.35];
  const ll = Math.hypot(...light);
  const L = light.map((v) => v / ll);

  for (let t = 0; t < idx.length; t += 3) {
    const p = [];
    let ok = true;
    for (let c = 0; c < 3; c++) {
      const vi = idx[t + c] * 3;
      const dx = pos[vi] - camX, dy = pos[vi + 1] - camY, dz = pos[vi + 2] - camZ;
      const cx = dx * rx[0] + dy * rx[1] + dz * rx[2];
      const cy = dx * uy[0] + dy * uy[1] + dz * uy[2];
      const cz = dx * fz[0] + dy * fz[1] + dz * fz[2];
      if (cz < 0.05) { ok = false; break; }
      p.push([MW / 2 + (cx / cz) * focal, MH / 2 - (cy / cz) * focal, cz]);
    }
    if (!ok) continue;

    // нормаль: среднее вершинных (гладкая) или из координат (плоская)
    let fnx, fny, fnz;
    if (nrm) {
      const i0 = idx[t] * 3, i1 = idx[t + 1] * 3, i2 = idx[t + 2] * 3;
      fnx = (nrm[i0] + nrm[i1] + nrm[i2]) / 3;
      fny = (nrm[i0 + 1] + nrm[i1 + 1] + nrm[i2 + 1]) / 3;
      fnz = (nrm[i0 + 2] + nrm[i1 + 2] + nrm[i2 + 2]) / 3;
    } else {
      const ax = pos[idx[t + 1] * 3] - pos[idx[t] * 3];
      const ay = pos[idx[t + 1] * 3 + 1] - pos[idx[t] * 3 + 1];
      const az = pos[idx[t + 1] * 3 + 2] - pos[idx[t] * 3 + 2];
      const bx = pos[idx[t + 2] * 3] - pos[idx[t] * 3];
      const by = pos[idx[t + 2] * 3 + 1] - pos[idx[t] * 3 + 1];
      const bz = pos[idx[t + 2] * 3 + 2] - pos[idx[t] * 3 + 2];
      fnx = ay * bz - az * by;
      fny = az * bx - ax * bz;
      fnz = ax * by - ay * bx;
      const fl = Math.hypot(fnx, fny, fnz) || 1;
      fnx /= fl;
      fny /= fl;
      fnz /= fl;
    }
    let lam = fnx * L[0] + fny * L[1] + fnz * L[2];
    const toCam = fnx * (camX - center[0]) + fny * (camY - center[1]) + fnz * (camZ - center[2]);
    if (toCam < 0) lam = -lam;
    const sh = Math.max(0, lam) * 0.75 + 0.28;
    const cr = Math.min(255, Math.round(238 * sh));
    const cg = Math.min(255, Math.round(224 * sh));
    const cb = Math.min(255, Math.round(196 * sh));

    const x0 = Math.max(0, Math.floor(Math.min(p[0][0], p[1][0], p[2][0])));
    const x1 = Math.min(MW - 1, Math.ceil(Math.max(p[0][0], p[1][0], p[2][0])));
    const y0 = Math.max(0, Math.floor(Math.min(p[0][1], p[1][1], p[2][1])));
    const y1 = Math.min(MH - 1, Math.ceil(Math.max(p[0][1], p[1][1], p[2][1])));
    if (x1 < x0 || y1 < y0) continue;
    const d = (p[1][1] - p[2][1]) * (p[0][0] - p[2][0]) + (p[2][0] - p[1][0]) * (p[0][1] - p[2][1]);
    if (Math.abs(d) < 1e-9) continue;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const w0 = ((p[1][1] - p[2][1]) * (x + 0.5 - p[2][0]) + (p[2][0] - p[1][0]) * (y + 0.5 - p[2][1])) / d;
        const w1 = ((p[2][1] - p[0][1]) * (x + 0.5 - p[2][0]) + (p[0][0] - p[2][0]) * (y + 0.5 - p[2][1])) / d;
        const w2 = 1 - w0 - w1;
        if (w0 < 0 || w1 < 0 || w2 < 0) continue;
        const z = w0 * p[0][2] + w1 * p[1][2] + w2 * p[2][2];
        const zi = y * MW + x;
        if (z >= zbuf[zi]) continue;
        zbuf[zi] = z;
        const o = ((oy + y) * W + ox + x) * 4;
        png.data[o] = cr;
        png.data[o + 1] = cg;
        png.data[o + 2] = cb;
        png.data[o + 3] = 255;
      }
    }
  }
}

const views = [[0, 14], [90, 14], [180, 14], [270, 14]];
views.forEach(([yaw, elev], i) => {
  console.log(`view ${i}: yaw ${yaw}°`);
  renderView(i, yaw, elev);
});

png.pack().pipe(fs.createWriteStream(outPath)).on("finish", () => console.log("→", outPath));
