import * as THREE from 'three';

/**
 * Deterministic fast hash for procedural texture generation (zero external network fetches).
 */
function hash2(x, y) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function configureTexture(tex, maxAniso, repeatX = 1, repeatY = 1, isSRGB = false) {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAniso;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.colorSpace = isSRGB ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

/**
 * High-resolution seamless asphalt micro-detail textures (albedo, normal map, roughness map).
 */
export function createAsphaltDetailTextures(maxAniso = 8) {
  const size = 512;
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext('2d');

  const bumpData = new Float32Array(size * size);
  const aImg = aCtx.createImageData(size, size);
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');
  const rImg = rCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      const pIdx = idx * 4;

      const grainFine = hash2(x, y);
      const grainMed = hash2(Math.floor(x / 3), Math.floor(y / 3));
      const grainCoarse = hash2(Math.floor(x / 16), Math.floor(y / 16));
      const aggregate = grainFine * 0.45 + grainMed * 0.4 + grainCoarse * 0.15;

      // Dark mineral asphalt tone with subtle aggregate flecks
      const base = 24 + Math.floor(aggregate * 26);
      const sparkle = grainFine > 0.965 ? 24 : 0;
      aImg.data[pIdx] = Math.min(255, base + sparkle);
      aImg.data[pIdx + 1] = Math.min(255, base + 1 + sparkle);
      aImg.data[pIdx + 2] = Math.min(255, base + 4 + sparkle);
      aImg.data[pIdx + 3] = 255;

      bumpData[idx] = aggregate;

      const roughVal = 175 + Math.floor((1.0 - grainMed) * 65);
      rImg.data[pIdx] = roughVal;
      rImg.data[pIdx + 1] = roughVal;
      rImg.data[pIdx + 2] = roughVal;
      rImg.data[pIdx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  // Add subtle tar-sealed hairline road cracks
  aCtx.strokeStyle = 'rgba(10, 12, 16, 0.55)';
  aCtx.lineWidth = 1.3;
  for (let c = 0; c < 4; c++) {
    aCtx.beginPath();
    let cx = hash2(c, 11) * size;
    let cy = hash2(c, 29) * size;
    aCtx.moveTo(cx, cy);
    for (let s = 0; s < 14; s++) {
      cx += (hash2(c * 19 + s, 3) - 0.35) * 28;
      cy += (hash2(c * 23 + s, 7) - 0.5) * 22;
      aCtx.lineTo(cx, cy);
    }
    aCtx.stroke();
  }

  // Convert heightfield into a crisp tangent-space normal map
  const normalCanvas = document.createElement('canvas');
  normalCanvas.width = size;
  normalCanvas.height = size;
  const nCtx = normalCanvas.getContext('2d');
  const nImg = nCtx.createImageData(size, size);
  const strength = 2.6;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const ym = (y - 1 + size) % size;
      const yp = (y + 1) % size;

      const dx = (bumpData[y * size + xp] - bumpData[y * size + xm]) * strength;
      const dy = (bumpData[yp * size + x] - bumpData[ym * size + x]) * strength;
      const nx = -dx;
      const ny = -dy;
      const nz = 1.0;
      const len = Math.sqrt(nx * nx + ny * ny + nz * nz);

      const pIdx = (y * size + x) * 4;
      nImg.data[pIdx] = Math.floor(((nx / len) * 0.5 + 0.5) * 255);
      nImg.data[pIdx + 1] = Math.floor(((ny / len) * 0.5 + 0.5) * 255);
      nImg.data[pIdx + 2] = Math.floor(((nz / len) * 0.5 + 0.5) * 255);
      nImg.data[pIdx + 3] = 255;
    }
  }
  nCtx.putImageData(nImg, 0, 0);

  return {
    map: configureTexture(new THREE.CanvasTexture(albedoCanvas), maxAniso, 32, 32, true),
    normalMap: configureTexture(new THREE.CanvasTexture(normalCanvas), maxAniso, 32, 32, false),
    roughnessMap: configureTexture(new THREE.CanvasTexture(roughCanvas), maxAniso, 32, 32, false),
  };
}

/**
 * Ultra-sharp 4K / 2K Grand Prix track layout texture (lines, kerbs, racing rubber, grid, skidpad).
 * Rendered on a transparent/clean infield background so terrain grass shows seamlessly outside track!
 */
export function createTrackLayoutTextures(maxAniso = 8, highRes = true) {
  const size = highRes ? 4096 : 2048;
  const scale = size / 2048;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d');
  ctx.scale(scale, scale);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = 1024;
  roughCanvas.height = 1024;
  const rCtx = roughCanvas.getContext('2d');
  rCtx.scale(0.5, 0.5);

  // Infield turf base inside the circuit bounding square
  ctx.fillStyle = '#0c1c13';
  ctx.fillRect(0, 0, 2048, 2048);

  // Subtle mowed grass stripes in the infield
  ctx.fillStyle = 'rgba(255, 255, 255, 0.025)';
  for (let i = 0; i < 2048; i += 64) {
    ctx.fillRect(i, 0, 32, 2048);
  }

  // Default rough ground
  rCtx.fillStyle = '#e8e8e8';
  rCtx.fillRect(0, 0, 2048, 2048);

  const drawCircuitPath = (c) => {
    c.beginPath();
    if (typeof c.roundRect === 'function') {
      c.roundRect(140, 140, 1768, 1768, 280);
    } else {
      c.rect(140, 140, 1768, 1768);
    }
  };

  // Asphalt gravel runoff shoulder
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  drawCircuitPath(ctx);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 178;
  ctx.stroke();

  // Main high-grip asphalt surface
  drawCircuitPath(ctx);
  ctx.strokeStyle = '#191f28';
  ctx.lineWidth = 152;
  ctx.stroke();

  // Lower roughness on paved track + skidpad + pit straight
  rCtx.lineCap = 'round';
  rCtx.lineJoin = 'round';
  drawCircuitPath(rCtx);
  rCtx.strokeStyle = '#858585';
  rCtx.lineWidth = 152;
  rCtx.stroke();

  // Dark rubbered-in racing groove
  drawCircuitPath(ctx);
  ctx.strokeStyle = 'rgba(8, 10, 14, 0.55)';
  ctx.lineWidth = 68;
  ctx.stroke();

  // Outer & Inner Red/White FIA-style painted rumble kerbs
  ctx.setLineDash([28, 28]);
  drawCircuitPath(ctx);
  ctx.strokeStyle = '#e11d48';
  ctx.lineWidth = 158;
  ctx.stroke();

  ctx.setLineDash([28, 28]);
  ctx.lineDashOffset = 28;
  drawCircuitPath(ctx);
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 158;
  ctx.stroke();
  ctx.lineDashOffset = 0;

  // Re-paint inner asphalt over kerbs so kerbs frame the track edges cleanly
  ctx.setLineDash([]);
  drawCircuitPath(ctx);
  ctx.strokeStyle = '#191f28';
  ctx.lineWidth = 140;
  ctx.stroke();

  // Re-apply subtle racing groove over inner asphalt
  drawCircuitPath(ctx);
  ctx.strokeStyle = 'rgba(7, 9, 13, 0.5)';
  ctx.lineWidth = 62;
  ctx.stroke();

  // Crisp white edge lines
  drawCircuitPath(ctx);
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.88)';
  ctx.lineWidth = 136;
  ctx.stroke();

  drawCircuitPath(ctx);
  ctx.strokeStyle = '#191f28';
  ctx.lineWidth = 128;
  ctx.stroke();

  // Center dashed lane divider
  ctx.setLineDash([36, 32]);
  drawCircuitPath(ctx);
  ctx.strokeStyle = 'rgba(241, 245, 249, 0.72)';
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.setLineDash([]);

  // Central Testing Plaza & Access Roadways (connects spawn at (0,0), speed trap, ramp, slalom, pavilion)
  ctx.fillStyle = '#1b222c';
  ctx.fillRect(620, 420, 808, 1220);
  rCtx.fillStyle = '#858585';
  rCtx.fillRect(620, 420, 808, 1220);

  // Subtle plaza border kerbs
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 8;
  ctx.strokeRect(620, 420, 808, 1220);

  // Speed Trap Runway Lane (x around center 1024, z from -115 to +40)
  ctx.fillStyle = 'rgba(245, 158, 11, 0.08)';
  ctx.fillRect(965, 520, 118, 700);
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.75)';
  ctx.lineWidth = 4;
  ctx.setLineDash([20, 18]);
  ctx.strokeRect(965, 520, 118, 700);
  ctx.setLineDash([]);

  // Inner Drift Skidpad Circle
  ctx.beginPath();
  ctx.arc(1024, 1024, 245, 0, Math.PI * 2);
  ctx.strokeStyle = '#0284c7';
  ctx.lineWidth = 86;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(1024, 1024, 245, 0, Math.PI * 2);
  ctx.strokeStyle = '#1c2430';
  ctx.lineWidth = 76;
  ctx.stroke();

  // Organic layered drift tire marks on skidpad
  for (let i = 0; i < 18; i++) {
    ctx.strokeStyle = `rgba(5, 7, 10, ${0.15 + hash2(i, 9) * 0.28})`;
    ctx.lineWidth = 4 + hash2(i, 4) * 6;
    ctx.beginPath();
    const r = 216 + hash2(i, 15) * 58;
    const startA = hash2(i, 21) * Math.PI * 2;
    ctx.arc(1024 + (hash2(i, 2) - 0.5) * 10, 1024 + (hash2(i, 3) - 0.5) * 10, r, startA, startA + 2.4 + hash2(i, 8) * 2.5);
    ctx.stroke();
  }

  // Start / Finish Checkered Strip & Starting Grid Boxes
  ctx.fillStyle = '#f8fafc';
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 12; col++) {
      if ((row + col) % 2 === 0) {
        ctx.fillRect(964 + col * 10, 1824 + row * 10, 10, 10);
      }
    }
  }
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
  ctx.lineWidth = 3;
  for (let g = 0; g < 4; g++) {
    const gx = 980 + (g % 2) * 52;
    const gz = 1740 - Math.floor(g / 2) * 44;
    ctx.strokeRect(gx, gz, 26, 18);
  }

  // Painted directional arrows on straightaways
  const drawArrow = (x, y, rot) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.fillStyle = 'rgba(248, 250, 252, 0.55)';
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(14, 4);
    ctx.lineTo(5, 4);
    ctx.lineTo(5, 24);
    ctx.lineTo(-5, 24);
    ctx.lineTo(-5, 4);
    ctx.lineTo(-14, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };
  drawArrow(1024, 1560, 0);
  drawArrow(1024, 1880, Math.PI / 2);
  drawArrow(1908, 1024, 0);
  drawArrow(1024, 140, -Math.PI / 2);
  drawArrow(140, 1024, Math.PI);

  const map = configureTexture(new THREE.CanvasTexture(colorCanvas), maxAniso, 1, 1, true);
  map.wrapS = THREE.ClampToEdgeWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;

  const roughnessMap = configureTexture(new THREE.CanvasTexture(roughCanvas), maxAniso, 1, 1, false);
  roughnessMap.wrapS = THREE.ClampToEdgeWrapping;
  roughnessMap.wrapT = THREE.ClampToEdgeWrapping;

  return { map, roughnessMap };
}

/**
 * Seamless puddle distribution mask (0 = dry asphalt, 1 = deep standing puddle).
 * Used both on wet asphalt roughness modulation AND planar puddle reflector alpha!
 */
export function createPuddleMaskTexture(maxAniso = 8) {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, size, size);

  // Paint organic overlapping puddle blobs across the track and plaza
  for (let i = 0; i < 68; i++) {
    const cx = hash2(i, 1.3) * size;
    const cy = hash2(i, 7.9) * size;
    const rx = 28 + hash2(i, 13.7) * 58;
    const ry = 22 + hash2(i, 19.1) * 48;
    const angle = hash2(i, 29.5) * Math.PI;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.scale(1, ry / rx);

    const grad = ctx.createRadialGradient(0, 0, rx * 0.12, 0, 0, rx);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
    grad.addColorStop(0.58, 'rgba(225, 225, 225, 0.72)');
    grad.addColorStop(0.84, 'rgba(110, 110, 110, 0.25)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0.0)');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tex = configureTexture(new THREE.CanvasTexture(canvas), maxAniso, 1, 1, false);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/**
 * Lush grass & soil ground texture + normal map for rolling terrain.
 */
export function createGrassTextures(maxAniso = 8) {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const bump = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      const n1 = hash2(x, y);
      const n2 = hash2(Math.floor(x / 6), Math.floor(y / 6));
      const n3 = hash2(Math.floor(x / 24), Math.floor(y / 24));
      const v = n1 * 0.35 + n2 * 0.4 + n3 * 0.25;
      bump[idx] = v;

      const p = idx * 4;
      img.data[p] = 18 + Math.floor(v * 28);
      img.data[p + 1] = 44 + Math.floor(v * 48);
      img.data[p + 2] = 22 + Math.floor(v * 20);
      img.data[p + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const nCanvas = document.createElement('canvas');
  nCanvas.width = size;
  nCanvas.height = size;
  const nCtx = nCanvas.getContext('2d');
  const nImg = nCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (bump[y * size + ((x + 1) % size)] - bump[y * size + ((x - 1 + size) % size)]) * 2.0;
      const dy = (bump[((y + 1) % size) * size + x] - bump[((y - 1 + size) % size) * size + x]) * 2.0;
      const len = Math.sqrt(dx * dx + dy * dy + 1.0);
      const p = (y * size + x) * 4;
      nImg.data[p] = Math.floor(((-dx / len) * 0.5 + 0.5) * 255);
      nImg.data[p + 1] = Math.floor(((-dy / len) * 0.5 + 0.5) * 255);
      nImg.data[p + 2] = Math.floor(((1.0 / len) * 0.5 + 0.5) * 255);
      nImg.data[p + 3] = 255;
    }
  }
  nCtx.putImageData(nImg, 0, 0);

  return {
    map: configureTexture(new THREE.CanvasTexture(canvas), maxAniso, 28, 28, true),
    normalMap: configureTexture(new THREE.CanvasTexture(nCanvas), maxAniso, 28, 28, false),
  };
}

/**
 * 2x2 Twill Carbon Fiber weave texture for splitters, wings, diffusers, and interior trim.
 */
export function createCarbonFiberTextures(maxAniso = 8) {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');

  const cell = 8;
  for (let y = 0; y < size; y += cell) {
    for (let x = 0; x < size; x += cell) {
      const diag = ((x / cell) + (y / cell)) % 4 < 2;
      ctx.fillStyle = diag ? '#1c1f24' : '#0d0f12';
      ctx.fillRect(x, y, cell, cell);
      bCtx.fillStyle = diag ? '#c8c8c8' : '#404040';
      bCtx.fillRect(x, y, cell, cell);
    }
  }

  return {
    map: configureTexture(new THREE.CanvasTexture(canvas), maxAniso, 14, 14, true),
    bumpMap: configureTexture(new THREE.CanvasTexture(bumpCanvas), maxAniso, 14, 14, false),
  };
}

/**
 * Cross-drilled and radially brushed performance brake rotor texture.
 */
export function createBrakeRotorTexture(maxAniso = 8) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  ctx.fillStyle = '#9aa3af';
  ctx.fillRect(0, 0, size, size);

  // Brushed concentric rings
  for (let r = 36; r < 124; r += 2) {
    ctx.strokeStyle = r % 4 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(30,36,44,0.2)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Dark inner bell hat
  ctx.fillStyle = '#1e242c';
  ctx.beginPath();
  ctx.arc(cx, cy, 42, 0, Math.PI * 2);
  ctx.fill();

  // Cross-drilled ventilation holes & slots
  ctx.fillStyle = '#090b0e';
  for (let a = 0; a < 12; a++) {
    const baseAngle = (a / 12) * Math.PI * 2;
    for (let h = 0; h < 3; h++) {
      const radius = 58 + h * 18;
      const angle = baseAngle + h * 0.08;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  return configureTexture(new THREE.CanvasTexture(canvas), maxAniso, 1, 1, true);
}

/**
 * Grooved performance tire tread bump & albedo texture.
 */
export function createTireTreadTexture(maxAniso = 8) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#909090';
  ctx.fillRect(0, 0, size, size);

  // Circumferential rain channels
  ctx.fillStyle = '#202020';
  ctx.fillRect(58, 0, 12, size);
  ctx.fillRect(122, 0, 12, size);
  ctx.fillRect(186, 0, 12, size);

  // V-shaped directional tread sipes
  ctx.strokeStyle = '#1e1e1e';
  ctx.lineWidth = 5;
  for (let y = -32; y < size + 32; y += 22) {
    ctx.beginPath();
    ctx.moveTo(10, y);
    ctx.lineTo(128, y + 26);
    ctx.lineTo(246, y);
    ctx.stroke();
  }

  return configureTexture(new THREE.CanvasTexture(canvas), maxAniso, 1, 5, false);
}

/**
 * Architectural glass curtain-wall facade with interior showroom warmth & reflections.
 */
export function createBuildingFacadeTexture(maxAniso = 8) {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#0b1526';
  ctx.fillRect(0, 0, w, h);

  // Glowing interior showroom bays
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 8; col++) {
      const lit = hash2(col, row) > 0.25;
      const gx = 10 + col * 62;
      const gy = 14 + row * 78;
      const grad = ctx.createLinearGradient(gx, gy, gx, gy + 64);
      if (lit) {
        grad.addColorStop(0, row === 2 ? 'rgba(56, 189, 248, 0.55)' : 'rgba(226, 232, 240, 0.42)');
        grad.addColorStop(1, 'rgba(15, 23, 42, 0.85)');
      } else {
        grad.addColorStop(0, 'rgba(15, 23, 42, 0.9)');
        grad.addColorStop(1, 'rgba(8, 13, 24, 0.95)');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(gx, gy, 54, 66);
    }
  }

  // Steel frame mullions
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 4;
  for (let col = 0; col <= 8; col++) {
    ctx.beginPath();
    ctx.moveTo(col * 64, 0);
    ctx.lineTo(col * 64, h);
    ctx.stroke();
  }
  for (let row = 0; row <= 3; row++) {
    ctx.beginPath();
    ctx.moveTo(0, row * 85);
    ctx.lineTo(w, row * 85);
    ctx.stroke();
  }

  return configureTexture(new THREE.CanvasTexture(canvas), maxAniso, 2, 1, true);
}

/**
 * Soft radial ground contact shadow texture for realistic under-car ambient occlusion.
 */
export function createContactShadowTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.translate(size / 2, size / 2);
  ctx.scale(0.68, 1.0);
  const grad = ctx.createRadialGradient(0, 0, 18, 0, 0, 118);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.88)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.62)');
  grad.addColorStop(0.85, 'rgba(0, 0, 0, 0.18)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, 120, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Subtle metallic micro-flake / lower-body road dust roughness map for car paint realism.
 */
export function createCarPaintMicroDetailTexture(maxAniso = 8) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const flake = hash2(x, y);
      // Very subtle clearcoat roughness variation (30..58 out of 255 -> 0.12..0.22)
      const val = 30 + Math.floor(flake * 26);
      img.data[idx] = val;
      img.data[idx + 1] = val;
      img.data[idx + 2] = val;
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  return configureTexture(new THREE.CanvasTexture(canvas), maxAniso, 6, 6, false);
}
