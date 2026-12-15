#!/usr/bin/env node
/**
 * Сборка 3D-модели университета для сайта.
 *
 * Из файлов в корне репозитория (university_building.obj/.mtl + albedo/metallic/roughness.jpg)
 * создаётся компактный GLB со сжатием Draco:
 *   public/assets/model/university.glb   — модель для GLTFLoader
 *   public/assets/draco/*                — декодер Draco для three.js
 *
 * Что делает скрипт:
 *   1. Парсит OBJ (позиции + UV, треугольники), строит плоские нормали
 *      и дедуплицирует вершины по ключу «позиция/UV/нормаль».
 *   2. Уменьшает текстуры до 2048², собирает металлик+шероховатость
 *      в одну metallicRoughness-текстуру (G=roughness, B=metallic).
 *   3. Собирает GLB вручную (без внешних конвертеров).
 *   4. Сжимает геометрию Draco через gltf-pipeline.
 *   5. Копирует декодер Draco из пакета three.
 *
 * Запуск: npm run model
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import sharp from "sharp";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");

const SRC = {
  obj: path.join(root, "university_building.obj"),
  albedo: path.join(root, "albedo.jpg"),
  metallic: path.join(root, "metallic.jpg"),
  roughness: path.join(root, "roughness.jpg"),
};
const OUT_GLB = path.join(root, "public/assets/model/university.glb");
const DRACO_DIR = path.join(root, "public/assets/draco");
const DRACO_SRC = path.join(root, "node_modules/three/examples/jsm/libs/draco/gltf");
const GLTF_PIPELINE_BIN = path.join(root, "node_modules/gltf-pipeline/bin/gltf-pipeline.js");
const TEX_SIZE = 2048;

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "atlas-model-"));

/* ------------------------------------------------------------------ *
 * 1. OBJ → уникальные вершины с плоскими нормалями
 * ------------------------------------------------------------------ */
function parseObj(file) {
  console.log("→ парсим OBJ…");
  const text = fs.readFileSync(file, "utf8");
  const lines = text.split("\n");

  const pos = []; // «сырые» позиции, по 3 числа (уже с дедупликацией по содержимому)
  const uv = []; // «сырые» UV, по 2 числа (с дедупликацией)
  const posRemap = []; // старый индекс позиции → новый (по содержимому)
  const uvRemap = []; // старый индекс UV → новый
  const faces = []; // тройки [ [vi,ti]*3 ] (новые индексы, 0-based)
  const posSeen = new Map(); // "x|y|z" → индекс
  const uvSeen = new Map(); // "u|v" → индекс

  let badFaces = 0;
  let rawPos = 0;
  let rawUv = 0;
  for (const line of lines) {
    const c0 = line.charCodeAt(0);
    const c1 = line.charCodeAt(1);
    if (c0 === 118 /* v */ && c1 === 32 /* space */) {
      const p = line.split(" ");
      const key = `${p[1]}|${p[2]}|${p[3]}`;
      let idx = posSeen.get(key);
      if (idx === undefined) {
        idx = pos.length / 3;
        posSeen.set(key, idx);
        pos.push(+p[1], +p[2], +p[3]);
      }
      posRemap.push(idx);
      rawPos++;
    } else if (c0 === 118 && c1 === 116 /* t */) {
      const p = line.split(" ");
      const key = `${p[1]}|${p[2]}`;
      let idx = uvSeen.get(key);
      if (idx === undefined) {
        idx = uv.length / 2;
        uvSeen.set(key, idx);
        uv.push(+p[1], +p[2]);
      }
      uvRemap.push(idx);
      rawUv++;
    } else if (c0 === 102 /* f */ && c1 === 32) {
      const corners = [];
      for (const token of line.slice(2).split(/\s+/)) {
        if (!token) continue;
        const parts = token.split("/");
        let vi = +parts[0];
        let ti = parts[1] ? +parts[1] : 0;
        if (vi < 0) vi = rawPos + vi + 1; // относительные индексы
        if (ti < 0) ti = rawUv + ti + 1;
        const nvi = posRemap[vi - 1];
        const nti = ti > 0 ? uvRemap[ti - 1] : -1;
        corners.push(nvi, nti);
      }
      const n = corners.length / 2;
      if (n < 3) continue;
      if (n === 3) {
        faces.push(corners);
      } else {
        // треугольный веер для полигонов
        for (let k = 1; k < n - 1; k++) {
          faces.push([corners[0], corners[1], corners[k * 2], corners[k * 2 + 1], corners[(k + 1) * 2], corners[(k + 1) * 2 + 1]]);
        }
        badFaces++;
      }
    }
  }
  lines.length = 0;
  posSeen.clear();
  uvSeen.clear();

  console.log(`   позиций: ${rawPos} (уникальных: ${pos.length / 3}), UV: ${rawUv} (уникальных: ${uv.length / 2}), треугольников: ${faces.length}` +
    (badFaces ? ` (полигонов развёрнуто в веер: ${badFaces})` : ""));

  /* --- нормали граней + union-find «гладкие группы» ---
   * Соседние грани объединяются в регион, если угол между их нормалями < 40°.
   * Острые рёбра (угол больше) остаются разделёнными — освещение не «плывёт».
   * Нормаль вершины — площадно-взвешенное среднее нормалей её региона.
   */
  const nFaces = faces.length;
  const fNx = new Float64Array(nFaces);
  const fNy = new Float64Array(nFaces);
  const fNz = new Float64Array(nFaces);
  const fArea = new Float64Array(nFaces);
  const valid = new Uint8Array(nFaces);

  let degenerate = 0;
  for (let fi = 0; fi < nFaces; fi++) {
    const f = faces[fi];
    const i0 = f[0] * 3, i1 = f[2] * 3, i2 = f[4] * 3;
    const p0x = pos[i0], p0y = pos[i0 + 1], p0z = pos[i0 + 2];
    const e1x = pos[i1] - p0x, e1y = pos[i1 + 1] - p0y, e1z = pos[i1 + 2] - p0z;
    const e2x = pos[i2] - p0x, e2y = pos[i2 + 1] - p0y, e2z = pos[i2 + 2] - p0z;
    let nx = e1y * e2z - e1z * e2y;
    let ny = e1z * e2x - e1x * e2z;
    let nz = e1x * e2y - e1y * e2x;
    const len = Math.hypot(nx, ny, nz);
    if (len < 1e-12) { degenerate++; continue; }
    valid[fi] = 1;
    fNx[fi] = nx / len;
    fNy[fi] = ny / len;
    fNz[fi] = nz / len;
    fArea[fi] = len * 0.5;
  }

  // union-find
  const parent = new Int32Array(nFaces);
  for (let i = 0; i < nFaces; i++) parent[i] = i;
  function find(x) {
    let r = x;
    while (parent[r] !== r) r = parent[r];
    while (parent[x] !== r) {
      const next = parent[x];
      parent[x] = r;
      x = next;
    }
    return r;
  }
  function union(a, b) {
    const ra = find(a), rb = find(b);
    if (ra !== rb) parent[rb] = ra;
  }

  const nUv = uv.length / 2;
  const COS_LIMIT = Math.cos((40 * Math.PI) / 180);
  const edgeSeen = new Map(); // "idA|idB" → первая грань
  let mergedPairs = 0;
  for (let fi = 0; fi < nFaces; fi++) {
    if (!valid[fi]) continue;
    const f = faces[fi];
    for (let e = 0; e < 3; e++) {
      const a = f[e * 2] * nUv + f[e * 2 + 1];
      const b = f[((e + 1) % 3) * 2] * nUv + f[((e + 1) % 3) * 2 + 1];
      const key = a < b ? `${a}|${b}` : `${b}|${a}`;
      const prev = edgeSeen.get(key);
      if (prev === undefined) {
        edgeSeen.set(key, fi);
      } else {
        const dot = fNx[fi] * fNx[prev] + fNy[fi] * fNy[prev] + fNz[fi] * fNz[prev];
        if (dot >= COS_LIMIT && find(fi) !== find(prev)) {
          union(fi, prev);
          mergedPairs++;
        }
      }
    }
  }
  edgeSeen.clear();

  /* --- выходные вершины: (угол объекта, регион) --- */
  const vMap = new Map(); // "corner|region" → выходной индекс
  const outPos = [];
  const outUv = [];
  const outAcc = []; // накопленная нормаль (площадно-взвешенная)
  const outIdx = [];
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];

  let regions = 0;
  const regionSeen = new Set();
  for (let fi = 0; fi < nFaces; fi++) {
    if (!valid[fi]) continue;
    const root = find(fi);
    if (!regionSeen.has(root)) { regionSeen.add(root); regions++; }
    const f = faces[fi];
    const anx = fNx[fi] * fArea[fi], any = fNy[fi] * fArea[fi], anz = fNz[fi] * fArea[fi];
    for (let c = 0; c < 3; c++) {
      const vi = f[c * 2], ti = f[c * 2 + 1];
      const corner = vi * nUv + (ti >= 0 ? ti : 0);
      const key = `${corner}|${root}`;
      let oi = vMap.get(key);
      if (oi === undefined) {
        oi = outPos.length / 3;
        vMap.set(key, oi);
        const px = pos[vi * 3], py = pos[vi * 3 + 1], pz = pos[vi * 3 + 2];
        outPos.push(px, py, pz);
        outAcc.push(0, 0, 0);
        if (ti >= 0) outUv.push(uv[ti * 2], uv[ti * 2 + 1]);
        else outUv.push(0, 0);
        if (px < min[0]) min[0] = px;
        if (py < min[1]) min[1] = py;
        if (pz < min[2]) min[2] = pz;
        if (px > max[0]) max[0] = px;
        if (py > max[1]) max[1] = py;
        if (pz > max[2]) max[2] = pz;
      }
      outAcc[oi * 3] += anx;
      outAcc[oi * 3 + 1] += any;
      outAcc[oi * 3 + 2] += anz;
      outIdx.push(oi);
    }
  }

  // нормализация накопленных нормалей → Float32 для GLB
  const outNrm = new Float32Array(outAcc.length);
  for (let i = 0; i < outAcc.length; i += 3) {
    const l = Math.hypot(outAcc[i], outAcc[i + 1], outAcc[i + 2]) || 1;
    outNrm[i] = outAcc[i] / l;
    outNrm[i + 1] = outAcc[i + 1] / l;
    outNrm[i + 2] = outAcc[i + 2] / l;
  }

  const stats = {
    rawVerts: pos.length / 3,
    uniqueVerts: outPos.length / 3,
    normals: outPos.length / 3,
    regions,
    mergedPairs,
    triangles: outIdx.length / 3,
    degenerate,
    min,
    max,
  };
  return {
    pos: Float32Array.from(outPos),
    nrm: outNrm,
    uvs: Float32Array.from(outUv),
    idx: Uint32Array.from(outIdx),
    min,
    max,
    stats,
  };
}

/* ------------------------------------------------------------------ *
 * 2. Текстуры: ресайз + сборка metallicRoughness
 * ------------------------------------------------------------------ */
async function buildTextures() {
  console.log("→ готовим текстуры…");
  const albedo = await sharp(SRC.albedo)
    .resize(TEX_SIZE, TEX_SIZE, { fit: "fill", kernel: "lanczos3" })
    .jpeg({ quality: 82 })
    .toBuffer();

  const m = await sharp(SRC.metallic)
    .resize(TEX_SIZE, TEX_SIZE, { fit: "fill", kernel: "lanczos3" })
    .greyscale()
    .raw()
    .toBuffer();
  const r = await sharp(SRC.roughness)
    .resize(TEX_SIZE, TEX_SIZE, { fit: "fill", kernel: "lanczos3" })
    .greyscale()
    .raw()
    .toBuffer();

  // metallicRoughness по спецификации glTF: G = roughness, B = metallic (R не используется)
  const rgb = Buffer.allocUnsafe(TEX_SIZE * TEX_SIZE * 3);
  for (let i = 0; i < TEX_SIZE * TEX_SIZE; i++) {
    rgb[i * 3] = m[i];
    rgb[i * 3 + 1] = r[i];
    rgb[i * 3 + 2] = m[i];
  }
  const metallicRoughness = await sharp(rgb, {
    raw: { width: TEX_SIZE, height: TEX_SIZE, channels: 3 },
  })
    .jpeg({ quality: 85, chromaSubsampling: "4:4:4" })
    .toBuffer();

  console.log(`   albedo: ${(albedo.length / 1e6).toFixed(2)} МБ, metallicRoughness: ${(metallicRoughness.length / 1e6).toFixed(2)} МБ`);
  return { albedo, metallicRoughness };
}

/* ------------------------------------------------------------------ *
 * 3. Сборка GLB вручную
 * ------------------------------------------------------------------ */
function pad4(n) {
  return (n + 3) & ~3;
}

function buildGlb(mesh, textures) {
  console.log("→ собираем GLB…");
  const posBytes = Buffer.from(mesh.pos.buffer, mesh.pos.byteOffset, mesh.pos.byteLength);
  const nrmBytes = Buffer.from(mesh.nrm.buffer, mesh.nrm.byteOffset, mesh.nrm.byteLength);
  const uvBytes = Buffer.from(mesh.uvs.buffer, mesh.uvs.byteOffset, mesh.uvs.byteLength);
  const idxBytes = Buffer.from(mesh.idx.buffer, mesh.idx.byteOffset, mesh.idx.byteLength);

  const views = [
    { data: posBytes, target: 34962 }, // ARRAY_BUFFER
    { data: nrmBytes, target: 34962 },
    { data: uvBytes, target: 34962 },
    { data: idxBytes, target: 34963 }, // ELEMENT_ARRAY_BUFFER
    { data: textures.albedo },
    { data: textures.metallicRoughness },
  ];

  let offset = 0;
  const bufferViews = [];
  const chunks = [];
  for (const v of views) {
    offset = pad4(offset);
    bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: v.data.length, ...(v.target ? { target: v.target } : {}) });
    chunks.push({ offset, data: v.data });
    offset += v.data.length;
  }
  const byteLength = pad4(offset);
  const bin = Buffer.alloc(byteLength);
  for (const c of chunks) c.data.copy(bin, c.offset);

  const count = mesh.pos.length / 3;
  const json = {
    asset: { version: "2.0", generator: "atlas-build-model" },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ name: "university_building", mesh: 0 }],
    meshes: [
      {
        name: "university_building",
        primitives: [
          { attributes: { POSITION: 0, NORMAL: 1, TEXCOORD_0: 2 }, indices: 3, material: 0, mode: 4 },
        ],
      },
    ],
    materials: [
      {
        name: "PrincipledMaterial",
        pbrMetallicRoughness: {
          baseColorTexture: { index: 0 },
          metallicRoughnessTexture: { index: 1 },
          metallicFactor: 1,
          roughnessFactor: 1,
        },
        doubleSided: true,
      },
    ],
    textures: [{ sampler: 0, source: 0 }, { sampler: 0, source: 1 }],
    samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 }],
    images: [
      { bufferView: 4, mimeType: "image/jpeg", name: "albedo" },
      { bufferView: 5, mimeType: "image/jpeg", name: "metallicRoughness" },
    ],
    buffers: [{ byteLength }],
    bufferViews,
    accessors: [
      { bufferView: 0, componentType: 5126, count, type: "VEC3", min: mesh.min, max: mesh.max },
      { bufferView: 1, componentType: 5126, count, type: "VEC3" },
      { bufferView: 2, componentType: 5126, count, type: "VEC2" },
      { bufferView: 3, componentType: 5125, count: mesh.idx.length, type: "SCALAR" },
    ],
  };

  let jsonBuf = Buffer.from(JSON.stringify(json), "utf8");
  const jsonPad = pad4(jsonBuf.length) - jsonBuf.length;
  if (jsonPad) jsonBuf = Buffer.concat([jsonBuf, Buffer.alloc(jsonPad, 0x20)]); // выравнивание пробелами

  const total = 12 + 8 + jsonBuf.length + 8 + bin.length;
  const out = Buffer.alloc(total);
  out.writeUInt32LE(0x46546c67, 0); // 'glTF'
  out.writeUInt32LE(2, 4);
  out.writeUInt32LE(total, 8);
  out.writeUInt32LE(jsonBuf.length, 12);
  out.writeUInt32LE(0x4e4f534a, 16); // 'JSON'
  jsonBuf.copy(out, 20);
  const binHeader = 20 + jsonBuf.length;
  out.writeUInt32LE(bin.length, binHeader);
  out.writeUInt32LE(0x004e4942, binHeader + 4); // 'BIN\0'
  bin.copy(out, binHeader + 8);

  const rawGlb = path.join(tmp, "university-raw.glb");
  fs.writeFileSync(rawGlb, out);
  console.log(`   сырой GLB: ${(out.length / 1e6).toFixed(1)} МБ → ${path.relative(root, rawGlb)}`);
  return rawGlb;
}

/* ------------------------------------------------------------------ *
 * 4. Draco-сжатие + 5. декодер
 * ------------------------------------------------------------------ */
function compress(rawGlb) {
  console.log("→ сжимаем Draco (уровень 10, точность повышена)…");
  const res = spawnSync(
    process.execPath,
    [
      GLTF_PIPELINE_BIN,
      "-i", rawGlb,
      "-o", OUT_GLB,
      "-d",
      "--draco.compressionLevel", "10",
      "--draco.quantizePositionBits", "12",
      "--draco.quantizeNormalBits", "10",
      "--draco.quantizeTexcoordBits", "14",
    ],
    { stdio: "inherit", cwd: root },
  );
  if (res.status !== 0) throw new Error(`gltf-pipeline завершился с кодом ${res.status}`);
}

function copyDracoDecoder() {
  fs.mkdirSync(DRACO_DIR, { recursive: true });
  for (const f of ["draco_decoder.wasm", "draco_wasm_wrapper.js", "draco_decoder.js"]) {
    fs.copyFileSync(path.join(DRACO_SRC, f), path.join(DRACO_DIR, f));
  }
  console.log(`   декодер Draco → ${path.relative(root, DRACO_DIR)}/`);
}

/* ------------------------------------------------------------------ */
async function main() {
  for (const f of Object.values(SRC)) {
    if (!fs.existsSync(f)) throw new Error(`не найден файл: ${f}`);
  }
  const mesh = parseObj(SRC.obj);
  const s = mesh.stats;
  console.log(`   уникальных вершин: ${s.uniqueVerts} (было ${s.rawVerts}), регионов: ${s.regions}, треугольников: ${s.triangles}` +
    (s.degenerate ? `, вырожденных пропущено: ${s.degenerate}` : ""));
  console.log(`   габариты: X ${(s.max[0] - s.min[0]).toFixed(2)}, Y ${(s.max[1] - s.min[1]).toFixed(2)}, Z ${(s.max[2] - s.min[2]).toFixed(2)}`);

  const textures = await buildTextures();
  const rawGlb = buildGlb(mesh, textures);
  fs.mkdirSync(path.dirname(OUT_GLB), { recursive: true });
  compress(rawGlb);
  copyDracoDecoder();

  const size = fs.statSync(OUT_GLB).size;
  console.log(`✓ Готово: ${path.relative(root, OUT_GLB)} — ${(size / 1e6).toFixed(2)} МБ`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
