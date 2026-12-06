import * as THREE from "three";

export type ShapeMode = "sphere" | "portrait" | "heart" | "name";

export interface ParticleGeometryData {
  positions: Float32Array;
  colors: Float32Array;
  sizes: Float32Array;
  alphas: Float32Array;
}

function randomRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function clamp01(value: number): number {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

export function buildSphereData(count: number): ParticleGeometryData {
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const alphas = new Float32Array(count);

  const coreCount = Math.floor(count * 0.76);
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  const corePalette = [
    new THREE.Color("#fff5ff"),
    new THREE.Color("#ffd1f4"),
    new THREE.Color("#ff8fe4"),
    new THREE.Color("#c084fc"),
    new THREE.Color("#ffdba8"),
  ];

  for (let i = 0; i < coreCount; i++) {
    const y = 1 - (i / Math.max(1, coreCount - 1)) * 2;
    const radial = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = goldenAngle * i;
    const shellJitter = i % 5 === 0 ? randomRange(-4.5, 2.5) : randomRange(-0.85, 0.85);
    const radius = 25 + shellJitter;

    positions[i * 3] = Math.cos(theta) * radial * radius;
    positions[i * 3 + 1] = y * radius + 2;
    positions[i * 3 + 2] = Math.sin(theta) * radial * radius;

    const c = corePalette[i % corePalette.length];
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
    sizes[i] = i % 9 === 0 ? randomRange(1.8, 2.9) : randomRange(0.9, 1.85);
    alphas[i] = i % 5 === 0 ? randomRange(0.5, 0.85) : randomRange(0.75, 1.0);
  }

  // Tilted luminous orbital stardust ring
  const tilt = 0.42;
  const cosTilt = Math.cos(tilt);
  const sinTilt = Math.sin(tilt);
  for (let i = coreCount; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const ringRadius = randomRange(32, 46);
    const rx = Math.cos(angle) * ringRadius;
    const ry = randomRange(-1.1, 1.1);
    const rz = Math.sin(angle) * ringRadius;

    positions[i * 3] = rx;
    positions[i * 3 + 1] = ry * cosTilt - rz * sinTilt + 2;
    positions[i * 3 + 2] = ry * sinTilt + rz * cosTilt;

    const c = i % 3 === 0 ? corePalette[4] : corePalette[i % 4];
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
    sizes[i] = randomRange(0.8, 2.0);
    alphas[i] = randomRange(0.35, 0.85);
  }

  return { positions, colors, sizes, alphas };
}

export function buildHeartData(count: number): ParticleGeometryData {
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const alphas = new Float32Array(count);

  const rimCount = Math.floor(count * 0.34);
  const cHot = new THREE.Color("#ff5db1");
  const cPearl = new THREE.Color("#fff0fa");
  const cGold = new THREE.Color("#ffd89c");
  const cViolet = new THREE.Color("#c678ff");

  for (let i = 0; i < count; i++) {
    const isRim = i < rimCount;
    const t = Math.random() * Math.PI * 2;
    const fill = isRim ? randomRange(0.95, 1.03) : Math.pow(Math.random(), 0.58);
    const hx = 16 * Math.pow(Math.sin(t), 3);
    const hy =
      13 * Math.cos(t) -
      5 * Math.cos(2 * t) -
      2 * Math.cos(3 * t) -
      Math.cos(4 * t);

    const depthMax = isRim ? 1.8 : Math.max(1.2, (1 - fill * 0.6) * 8.5);
    positions[i * 3] = hx * fill * 2.25;
    positions[i * 3 + 1] = hy * fill * 2.25 + 4;
    positions[i * 3 + 2] = randomRange(-depthMax, depthMax);

    const c = isRim
      ? cPearl.clone().lerp(cHot, Math.random() * 0.65)
      : Math.random() > 0.82
        ? cGold
        : cHot.clone().lerp(cViolet, Math.random() * 0.55);

    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
    sizes[i] = isRim ? randomRange(1.4, 2.3) : randomRange(0.9, 1.9);
    alphas[i] = isRim ? randomRange(0.8, 1.0) : randomRange(0.45, 0.9);
  }

  return { positions, colors, sizes, alphas };
}

export function buildTextData(label: string, count: number): ParticleGeometryData {
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const alphas = new Float32Array(count);

  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 320;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return buildSphereData(count);

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  let fontSize = 205;
  ctx.font = `italic 600 ${fontSize}px "Playfair Display", Georgia, serif`;
  const maxWidth = canvas.width * 0.84;
  const measured = ctx.measureText(label).width;
  if (measured > maxWidth) {
    fontSize = Math.floor(fontSize * (maxWidth / measured));
    ctx.font = `italic 600 ${fontSize}px "Playfair Display", Georgia, serif`;
  }
  ctx.fillText(label, canvas.width / 2, canvas.height / 2);

  const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  const textCoords: number[] = [];
  for (let y = 0; y < canvas.height; y += 2) {
    for (let x = 0; x < canvas.width; x += 2) {
      if (data[(y * canvas.width + x) * 4 + 3] > 95) {
        textCoords.push(y * canvas.width + x);
      }
    }
  }

  if (textCoords.length === 0) return buildSphereData(count);

  const coreCount = Math.floor(count * 0.88);
  const cWhite = new THREE.Color("#fff8ff");
  const cPink = new THREE.Color("#ff8ce3");
  const cGold = new THREE.Color("#ffe0a6");

  // Deterministic stride across all sampled text glyphs for uniform legibility
  const stride = textCoords.length / coreCount;
  for (let i = 0; i < coreCount; i++) {
    const idx = Math.floor((i * stride) % textCoords.length);
    const p = textCoords[idx];
    const x = p % canvas.width;
    const y = Math.floor(p / canvas.width);

    positions[i * 3] = (x - canvas.width / 2) * 0.095 + randomRange(-0.12, 0.12);
    positions[i * 3 + 1] = (canvas.height / 2 - y) * 0.095 + 3 + randomRange(-0.12, 0.12);
    positions[i * 3 + 2] = randomRange(-1.4, 1.4);

    const mix = (x / canvas.width) * 0.6 + Math.random() * 0.4;
    const c = i % 11 === 0 ? cGold : cWhite.clone().lerp(cPink, mix * 0.72);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
    sizes[i] = randomRange(1.25, 2.15);
    alphas[i] = randomRange(0.8, 1.0);
  }

  // Soft stardust aura around the name
  for (let i = coreCount; i < count; i++) {
    const p = textCoords[Math.floor(Math.random() * textCoords.length)];
    const x = p % canvas.width;
    const y = Math.floor(p / canvas.width);
    positions[i * 3] = (x - canvas.width / 2) * 0.095 + randomRange(-6.5, 6.5);
    positions[i * 3 + 1] = (canvas.height / 2 - y) * 0.095 + 3 + randomRange(-5.5, 5.5);
    positions[i * 3 + 2] = randomRange(-6, 4);

    const c = i % 2 === 0 ? cPink : cGold;
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
    sizes[i] = randomRange(0.9, 2.1);
    alphas[i] = randomRange(0.22, 0.6);
  }

  return { positions, colors, sizes, alphas };
}

/**
 * Estimates the neutral wall color from top corners and flood-fills inward
 * from the outer border so flat background walls are suppressed while hair,
 * face, mehendi hand, jhumka, and embroidered dress remain sharp and intact.
 */
function computeForegroundMask(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  edges: Float32Array
): Float32Array {
  const total = width * height;
  const mask = new Float32Array(total);
  mask.fill(1);

  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let wallSampleCount = 0;

  for (let y = 0; y < 14; y++) {
    for (let x = 0; x < width; x++) {
      if (x > 18 && x < width - 19) continue;
      const idx = (y * width + x) * 4;
      sumR += pixels[idx];
      sumG += pixels[idx + 1];
      sumB += pixels[idx + 2];
      wallSampleCount++;
    }
  }

  const wallR = sumR / Math.max(1, wallSampleCount);
  const wallG = sumG / Math.max(1, wallSampleCount);
  const wallB = sumB / Math.max(1, wallSampleCount);
  const wallSat = Math.max(wallR, wallG, wallB) - Math.min(wallR, wallG, wallB);

  // If corners don't look like a uniform neutral backdrop, keep the whole frame
  if (wallSat > 32) return mask;

  const isWallCandidate = (pos: number): boolean => {
    const idx = pos * 4;
    const r = pixels[idx];
    const g = pixels[idx + 1];
    const b = pixels[idx + 2];
    const a = pixels[idx + 3];
    if (a < 15) return true;

    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const sat = maxC - minC;
    const lum = (r + g + b) / 3;

    // Never mask warm skin, vibrant dress colors, or dark hair
    if (r - b > 20 || sat > 28 || lum < 85) return false;

    const dr = r - wallR;
    const dg = g - wallG;
    const db = b - wallB;
    const dist = Math.sqrt(dr * dr + dg * dg + db * db);
    return dist < 54 && edges[pos] < 44;
  };

  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const enqueue = (pos: number) => {
    if (visited[pos] || !isWallCandidate(pos)) return;
    visited[pos] = 1;
    queue[tail++] = pos;
  };

  for (let x = 0; x < width; x++) enqueue(x);
  for (let y = 0; y < Math.floor(height * 0.65); y++) {
    enqueue(y * width);
    enqueue(y * width + (width - 1));
  }

  while (head < tail) {
    const pos = queue[head++];
    mask[pos] = 0;
    const x = pos % width;
    const y = (pos - x) / width;

    if (x > 0) enqueue(pos - 1);
    if (x < width - 1) enqueue(pos + 1);
    if (y > 0) enqueue(pos - width);
    if (y < height - 1) enqueue(pos + width);
  }

  // Safety guard if flood-fill ate too much (e.g., if portrait image is swapped)
  if (tail > total * 0.62) {
    mask.fill(1);
    return mask;
  }

  // Soft 1-pixel anti-aliased edge feather around the foreground boundary
  const feathered = mask.slice();
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const pos = y * width + x;
      if (mask[pos] === 0) continue;
      const zeroNeighbors =
        (mask[pos - 1] === 0 ? 1 : 0) +
        (mask[pos + 1] === 0 ? 1 : 0) +
        (mask[pos - width] === 0 ? 1 : 0) +
        (mask[pos + width] === 0 ? 1 : 0);
      if (zeroNeighbors > 0) {
        feathered[pos] = Math.max(0.25, 1 - zeroNeighbors * 0.22);
      }
    }
  }

  return feathered;
}

function computeSobelEdges(
  pixels: Uint8ClampedArray,
  width: number,
  height: number
): Float32Array {
  const lum = new Float32Array(width * height);
  for (let i = 0; i < width * height; i++) {
    const idx = i * 4;
    lum[i] = 0.299 * pixels[idx] + 0.587 * pixels[idx + 1] + 0.114 * pixels[idx + 2];
  }

  const edges = new Float32Array(width * height);
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      const gx =
        -lum[i - width - 1] +
        lum[i - width + 1] -
        2 * lum[i - 1] +
        2 * lum[i + 1] -
        lum[i + width - 1] +
        lum[i + width + 1];
      const gy =
        -lum[i - width - 1] -
        2 * lum[i - width] -
        lum[i - width + 1] +
        lum[i + width - 1] +
        2 * lum[i + width] +
        lum[i + width + 1];
      edges[i] = Math.min(255, Math.sqrt(gx * gx + gy * gy) * 0.35);
    }
  }

  return edges;
}

export function buildPortraitData(
  image: HTMLImageElement,
  count: number
): ParticleGeometryData {
  const isTallPortrait = image.height > image.width * 1.45;
  const width = isTallPortrait ? 200 : 216;
  const height = isTallPortrait ? 310 : 288;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return buildSphereData(count);

  if (isTallPortrait) {
    // Frame tall 9:19 full-body photos cleanly on head, face, outfit, & waist details
    const sw = image.width * 0.76;
    const sh = Math.min(image.height, sw * (height / width));
    const sx = (image.width - sw) * 0.52;
    const sy = Math.max(0, Math.min(image.height - sh, image.height * 0.21));
    ctx.drawImage(image, sx, sy, sw, sh, 0, 0, width, height);
  } else {
    const scale = Math.max(width / image.width, height / image.height);
    const drawW = image.width * scale;
    const drawH = image.height * scale;
    ctx.drawImage(image, (width - drawW) / 2, (height - drawH) / 2, drawW, drawH);
  }

  const pixels = ctx.getImageData(0, 0, width, height).data;
  const edges = computeSobelEdges(pixels, width, height);
  const mask = computeForegroundMask(pixels, width, height, edges);

  // Apply gentle cosmic elliptical vignette & suppress dark outer textured walls on tall portraits
  if (isTallPortrait) {
    const cx = width * 0.5;
    const cy = height * 0.52;
    const rx = width * 0.44;
    const ry = height * 0.5;

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const pos = y * width + x;
        if (mask[pos] <= 0) continue;

        const nx = (x - cx) / rx;
        const ny = (y - cy) / ry;
        const ellip = Math.sqrt(nx * nx + ny * ny);
        if (ellip > 1.04) {
          mask[pos] = 0;
          continue;
        }
        if (ellip > 0.74) {
          const t = (ellip - 0.74) / 0.3;
          mask[pos] *= Math.max(0, 1 - t * t * (3 - 2 * t));
        }

        // Fade outer textured rust/jali walls in upper corners while preserving hair, skin & bright attire
        const idx = pos * 4;
        const r = pixels[idx];
        const g = pixels[idx + 1];
        const b = pixels[idx + 2];
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        const inUpperOuter =
          y < height * 0.48 && (x < width * 0.26 || x > width * 0.72 || y < height * 0.08);
        const isWarmRustWall = r > g * 1.35 && b < 68 && lum < 115 && r - b < 95;
        if (inUpperOuter && isWarmRustWall) {
          mask[pos] *= 0.18;
        }
      }
    }
  }

  const fgPixels: number[] = [];
  const featurePixels: number[] = [];
  const boundaryPixels: number[] = [];

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const pos = y * width + x;
      const m = mask[pos];
      if (m <= 0.1) continue;

      fgPixels.push(pos);
      const inFaceBox = isTallPortrait
        ? x > width * 0.3 && x < width * 0.7 && y > height * 0.11 && y < height * 0.42
        : x > width * 0.22 && x < width * 0.74 && y > height * 0.18 && y < height * 0.62;
      if (edges[pos] > 20 || (inFaceBox && edges[pos] > 8)) {
        featurePixels.push(pos);
      }
      if (m < 0.92) {
        boundaryPixels.push(pos);
      }
    }
  }

  if (fgPixels.length === 0) return buildSphereData(count);

  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const alphas = new Float32Array(count);

  const haloCount = Math.floor(count * 0.06);
  const accentCount = featurePixels.length > 0 ? Math.floor(count * 0.18) : 0;
  const gridCount = count - haloCount - accentCount;

  const worldScale = isTallPortrait ? 0.25 : 0.265;
  const yOffset = isTallPortrait ? 4.5 : 5.5;

  const writePixelParticle = (
    particleIndex: number,
    pos: number,
    jitter: number,
    sizeBase: number,
    alphaBase: number,
    zExtra: number
  ) => {
    const x = pos % width;
    const y = (pos - x) / width;
    const idx = pos * 4;

    // Gentle S-curve contrast and vibrancy boost for vivid pixel-portrait clarity
    let r = pixels[idx] / 255;
    let g = pixels[idx + 1] / 255;
    let b = pixels[idx + 2] / 255;
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;

    const avg = (r + g + b) / 3;
    r = clamp01(avg + (r - avg) * 1.15);
    g = clamp01(avg + (g - avg) * 1.15);
    b = clamp01(avg + (b - avg) * 1.15);

    const contrast = 1.16;
    r = clamp01((r - 0.5) * contrast + 0.52);
    g = clamp01((g - 0.5) * contrast + 0.5);
    b = clamp01((b - 0.5) * contrast + 0.52);

    // Subtle cosmic plum sheen on ultra-dark hair so silhouette separates from dark sky
    if (lum < 0.22) {
      r = Math.max(r, 0.09);
      g = Math.max(g, 0.075);
      b = Math.max(b, 0.145);
    }

    positions[particleIndex * 3] = (x - width / 2) * worldScale + randomRange(-jitter, jitter);
    positions[particleIndex * 3 + 1] =
      (height / 2 - y) * worldScale + yOffset + randomRange(-jitter, jitter);
    positions[particleIndex * 3 + 2] = (lum - 0.45) * 3.4 + zExtra;

    colors[particleIndex * 3] = r;
    colors[particleIndex * 3 + 1] = g;
    colors[particleIndex * 3 + 2] = b;
    sizes[particleIndex] = sizeBase;
    alphas[particleIndex] = alphaBase * mask[pos];
  };

  // Layer 1: Stratified full-coverage grid across all foreground pixels
  const fgStride = fgPixels.length / Math.max(1, gridCount);
  for (let i = 0; i < gridCount; i++) {
    const fgIdx = Math.floor((i * fgStride) % fgPixels.length);
    const pos = fgPixels[fgIdx];
    const idx = pos * 4;
    const lum = (pixels[idx] + pixels[idx + 1] + pixels[idx + 2]) / (3 * 255);
    const edgeBoost = edges[pos] > 24 ? -0.22 : 0;
    writePixelParticle(
      i,
      pos,
      0.06,
      clamp01(0.55 + lum * 0.25) * 2.25 + edgeBoost,
      0.95,
      randomRange(-0.25, 0.25)
    );
  }

  // Layer 2: Crisp facial features, eyes, smile, jhumka, and outfit embroidery
  for (let i = 0; i < accentCount; i++) {
    const pos = featurePixels[(i * 7 + Math.floor(Math.random() * 3)) % featurePixels.length];
    writePixelParticle(
      gridCount + i,
      pos,
      0.035,
      1.35,
      0.98,
      randomRange(0.2, 0.65)
    );
  }

  // Layer 3: Soft glowing cosmic rim stardust framing Vishva's silhouette
  const haloSource = boundaryPixels.length > 0 ? boundaryPixels : fgPixels;
  const haloPink = new THREE.Color("#f5a6f0");
  const haloGold = new THREE.Color("#ffdca8");
  for (let i = 0; i < haloCount; i++) {
    const pIdx = gridCount + accentCount + i;
    const pos = haloSource[Math.floor(Math.random() * haloSource.length)];
    const x = pos % width;
    const y = (pos - x) / width;

    positions[pIdx * 3] = (x - width / 2) * worldScale + randomRange(-4.5, 4.5);
    positions[pIdx * 3 + 1] =
      (height / 2 - y) * worldScale + yOffset + randomRange(-4.5, 4.5);
    positions[pIdx * 3 + 2] = randomRange(-5.5, 2.5);

    const c = i % 3 === 0 ? haloGold : haloPink;
    colors[pIdx * 3] = c.r;
    colors[pIdx * 3 + 1] = c.g;
    colors[pIdx * 3 + 2] = c.b;
    sizes[pIdx] = randomRange(1.0, 2.2);
    alphas[pIdx] = randomRange(0.25, 0.65);
  }

  return { positions, colors, sizes, alphas };
}
