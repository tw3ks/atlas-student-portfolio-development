import { readFileSync, writeFileSync } from "node:fs";
import { PNG } from "pngjs";

function nearWhite(r, g, b, t, s) {
  const mn = Math.min(r, g, b);
  const mx = Math.max(r, g, b);
  return mn > t && mx - mn < s;
}

function process(path, label) {
  const buf = readFileSync(path);
  let png;
  try {
    png = PNG.sync.read(buf);
  } catch (e) {
    console.log(label, "NOT a PNG, skipping:", String(e).slice(0, 120));
    return;
  }
  const { width: w, height: h, data } = png;
  const px = (x, y) => {
    const i = (y * w + x) * 4;
    return [data[i], data[i + 1], data[i + 2]];
  };
  // sample corners + edge means to adapt threshold
  const corners = [px(2, 2), px(w - 3, 2), px(2, h - 3), px(w - 3, h - 3)];
  const cornerMin = Math.min(...corners.map(([r, g, b]) => Math.min(r, g, b)));
  const cornerSat = Math.max(...corners.map(([r, g, b]) => Math.max(r, g, b) - Math.min(r, g, b)));
  console.log(label, `${w}x${h}`, "corners:", JSON.stringify(corners), "cornerMin:", cornerMin, "cornerSat:", cornerSat);
  if (cornerMin < 150) {
    console.log(label, "background is not white, skipping cutout");
    return;
  }
  const T = Math.max(205, cornerMin - 22);
  const S = 34;
  const strictT = Math.max(225, cornerMin - 10);

  const isBg = (r, g, b) => nearWhite(r, g, b, T, S);
  const isBgStrict = (r, g, b) => nearWhite(r, g, b, strictT, 22);

  // flood fill from borders
  const visited = new Uint8Array(w * h);
  const bg = new Uint8Array(w * h);
  const stack = [];
  const push = (x, y, strict) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const idx = y * w + x;
    if (visited[idx]) return;
    visited[idx] = 1;
    const i = idx * 4;
    const ok = strict ? isBgStrict(data[i], data[i + 1], data[i + 2]) : isBg(data[i], data[i + 1], data[i + 2]);
    if (ok) {
      bg[idx] = 1;
      stack.push(idx);
    }
  };
  for (let x = 0; x < w; x++) {
    push(x, 0, false);
    push(x, 1, false);
    push(x, h - 1, true); // bottom edge stricter to protect marble base
    push(x, h - 2, true);
  }
  for (let y = 0; y < h; y++) {
    push(0, y, false);
    push(1, y, false);
    push(w - 1, y, false);
    push(w - 2, y, false);
  }
  const dirs = [1, -1, w, -w];
  while (stack.length) {
    const idx = stack.pop();
    for (const d of dirs) {
      const n = idx + d;
      if (n < 0 || n >= w * h) continue;
      // prevent wrap
      if (d === 1 && n % w === 0) continue;
      if (d === -1 && idx % w === 0) continue;
      if (visited[n]) continue;
      visited[n] = 1;
      const i = n * 4;
      if (isBg(data[i], data[i + 1], data[i + 2])) {
        bg[n] = 1;
        stack.push(n);
      }
    }
  }

  // apply alpha + 1px feather on boundary
  let removed = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      const i = idx * 4;
      if (bg[idx]) {
        data[i + 3] = 0;
        removed++;
      } else {
        // feather: if adjacent to bg and loosely white, soften
        let adj = false;
        if (x > 0 && bg[idx - 1]) adj = true;
        else if (x < w - 1 && bg[idx + 1]) adj = true;
        else if (y > 0 && bg[idx - w]) adj = true;
        else if (y < h - 1 && bg[idx + w]) adj = true;
        if (adj && nearWhite(data[i], data[i + 1], data[i + 2], T - 14, 48)) {
          data[i + 3] = 120;
        }
      }
    }
  }
  writeFileSync(path, PNG.sync.write(png, { colorType: 6 }));
  console.log(label, `done. bg pixels removed: ${removed} / ${w * h} (${(100 * removed / (w * h)).toFixed(1)}%)`);
}

process("public/assets/trophy.png", "trophy");
process("public/assets/university.png", "university");
