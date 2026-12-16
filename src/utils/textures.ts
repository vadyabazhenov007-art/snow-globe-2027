import * as THREE from 'three';

/**
 * Generates an HDR-like equirectangular environment map for realistic
 * glass reflections, refractions, and metallic gold highlights.
 */
export function createStudioEnvMap(renderer: THREE.WebGLRenderer): THREE.Texture {
  const width = 512;
  const height = 256;
  const data = new Float32Array(width * height * 4);

  for (let y = 0; y < height; y++) {
    const v = y / (height - 1); // 0 = bottom, 1 = top (DataTexture flips or equirectangular)
    const phi = (1 - v) * Math.PI; // 0 = zenith, PI = nadir
    const sinPhi = Math.sin(phi);
    const cosPhi = Math.cos(phi);

    for (let x = 0; x < width; x++) {
      const u = x / (width - 1);
      const theta = u * Math.PI * 2; // 0..2PI
      const dx = sinPhi * Math.cos(theta);
      const dy = cosPhi;
      const dz = sinPhi * Math.sin(theta);

      // Base deep midnight-navy sky gradient
      let r = 0.03 + 0.05 * Math.max(0, dy);
      let g = 0.06 + 0.09 * Math.max(0, dy);
      let b = 0.16 + 0.22 * Math.max(0, dy);

      // Subtle warm horizon bounce
      const horizon = Math.exp(-Math.abs(dy) * 4.5);
      r += 0.14 * horizon;
      g += 0.09 * horizon;
      b += 0.08 * horizon;

      // Key cool moonlight softbox (upper front-left) - smooth wide studio arc
      const keyDot = Math.max(0, dx * -0.58 + dy * 0.64 + dz * 0.50);
      const keyBox = Math.pow(keyDot, 12) * 2.1 + Math.pow(keyDot, 48) * 3.8;
      r += keyBox * 0.85;
      g += keyBox * 0.94;
      b += keyBox * 1.18;

      // Warm golden studio accent (upper front-right)
      const warmDot = Math.max(0, dx * 0.66 + dy * 0.48 + dz * 0.58);
      const warmBox = Math.pow(warmDot, 14) * 1.9 + Math.pow(warmDot, 52) * 3.4;
      r += warmBox * 1.3;
      g += warmBox * 0.92;
      b += warmBox * 0.44;

      // Crisp curved studio strip light (back-top rim)
      const rimDot = Math.max(0, dx * 0.04 + dy * 0.74 + dz * -0.67);
      const rimStrip = Math.pow(rimDot, 24) * 3.2;
      r += rimStrip * 0.75;
      g += rimStrip * 0.9;
      b += rimStrip * 1.3;

      // Secondary warm hearth reflection lower-right
      const hearthDot = Math.max(0, dx * 0.5 + dy * -0.15 + dz * 0.85);
      const hearthGlow = Math.pow(hearthDot, 12) * 2.4;
      r += hearthGlow * 1.4;
      g += hearthGlow * 0.75;
      b += hearthGlow * 0.25;

      // Tiny bright star pinpoints in upper hemisphere for crisp glass sparkles
      if (dy > 0.15) {
        const hash = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
        const frac = hash - Math.floor(hash);
        if (frac > 0.9965) {
          r += 9.0;
          g += 8.6;
          b += 7.5;
        }
      }

      const idx = (y * width + x) * 4;
      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
      data[idx + 3] = 1.0;
    }
  }

  const equirect = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.FloatType);
  equirect.mapping = THREE.EquirectangularReflectionMapping;
  equirect.magFilter = THREE.LinearFilter;
  equirect.minFilter = THREE.LinearFilter;
  equirect.needsUpdate = true;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envRT = pmrem.fromEquirectangular(equirect);
  equirect.dispose();
  pmrem.dispose();

  return envRT.texture;
}

export interface PlaqueTextures {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

/**
 * Generates high-resolution brushed gold plaque textures with embossed
 * Russian greeting "С Новым 2027 годом!" and ornate New Year filigree.
 */
export function createGoldPlaqueTextures(): PlaqueTextures {
  const width = 2048;
  const height = 512;

  // Color map
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = width;
  colorCanvas.height = height;
  const ctx = colorCanvas.getContext('2d')!;

  // Rich brushed gold gradient
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, '#9c6e24');
  bgGrad.addColorStop(0.2, '#e2b857');
  bgGrad.addColorStop(0.48, '#f8dc8c');
  bgGrad.addColorStop(0.72, '#d5a13f');
  bgGrad.addColorStop(1, '#8c5f1c');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle horizontal brushed metal streaks
  for (let i = 0; i < 650; i++) {
    const y = Math.random() * height;
    const alpha = 0.03 + Math.random() * 0.05;
    ctx.fillStyle = i % 2 === 0 ? `rgba(255, 248, 210, ${alpha})` : `rgba(80, 48, 10, ${alpha})`;
    ctx.fillRect(0, y, width, 1 + Math.random() * 2);
  }

  // Dark recessed inner panel for high-contrast engraving
  const pad = 34;
  ctx.save();
  ctx.fillStyle = 'rgba(32, 16, 4, 0.52)';
  roundRect(ctx, pad, pad, width - pad * 2, height - pad * 2, 28);
  ctx.fill();
  ctx.restore();

  // Outer & inner ornate borders
  ctx.strokeStyle = '#fff0b8';
  ctx.lineWidth = 8;
  roundRect(ctx, pad, pad, width - pad * 2, height - pad * 2, 28);
  ctx.stroke();

  ctx.strokeStyle = '#6e4510';
  ctx.lineWidth = 4;
  roundRect(ctx, pad + 18, pad + 18, width - (pad + 18) * 2, height - (pad + 18) * 2, 20);
  ctx.stroke();

  // Corner decorative snowflakes / stars
  const corners = [
    [120, 120],
    [width - 120, 120],
    [120, height - 120],
    [width - 120, height - 120],
  ];
  for (const [cx, cy] of corners) {
    drawPlaqueStar(ctx, cx, cy, 26, '#fff2bd', '#7b4f12');
  }

  // Side filigree flourishes
  drawFlourish(ctx, 210, height / 2, 1);
  drawFlourish(ctx, width - 210, height / 2, -1);

  // Embossed Golden Typography
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const text = 'С Новым 2027 годом!';
  ctx.font = '700 132px "Cormorant Garamond", Georgia, "Times New Roman", serif';

  // Deep engraved outline & shadow for crisp legibility at overview distance
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(36, 16, 2, 0.85)';
  ctx.strokeText(text, width / 2, height / 2 + 2);
  ctx.fillStyle = 'rgba(28, 12, 2, 0.88)';
  ctx.fillText(text, width / 2 + 3, height / 2 + 6);

  // Bright gold highlight face
  const textGrad = ctx.createLinearGradient(0, height / 2 - 70, 0, height / 2 + 70);
  textGrad.addColorStop(0, '#fffce6');
  textGrad.addColorStop(0.45, '#fce08b');
  textGrad.addColorStop(0.85, '#dfab42');
  textGrad.addColorStop(1, '#fff2bc');
  ctx.fillStyle = textGrad;
  ctx.fillText(text, width / 2, height / 2 + 2);

  // Bump map for real raised lettering under 3D lights
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = width;
  bumpCanvas.height = height;
  const bctx = bumpCanvas.getContext('2d')!;
  bctx.fillStyle = '#606060';
  bctx.fillRect(0, 0, width, height);
  bctx.strokeStyle = '#d8d8d8';
  bctx.lineWidth = 10;
  roundRect(bctx, pad, pad, width - pad * 2, height - pad * 2, 28);
  bctx.stroke();
  bctx.fillStyle = '#ffffff';
  bctx.textAlign = 'center';
  bctx.textBaseline = 'middle';
  bctx.font = '700 124px "Cormorant Garamond", Georgia, "Times New Roman", serif';
  bctx.fillText(text, width / 2, height / 2 + 2);
  for (const [cx, cy] of corners) {
    drawPlaqueStar(bctx, cx, cy, 26, '#ffffff', '#888888');
  }

  // Roughness map (letters shinier than recessed border)
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = width;
  roughCanvas.height = height;
  const rctx = roughCanvas.getContext('2d')!;
  rctx.fillStyle = '#555555'; // fairly glossy gold
  rctx.fillRect(0, 0, width, height);
  rctx.fillStyle = '#888888';
  roundRect(rctx, pad + 20, pad + 20, width - (pad + 20) * 2, height - (pad + 20) * 2, 20);
  rctx.fill();
  rctx.fillStyle = '#242424'; // polished mirror-gold letters
  rctx.textAlign = 'center';
  rctx.textBaseline = 'middle';
  rctx.font = '700 124px "Cormorant Garamond", Georgia, "Times New Roman", serif';
  rctx.fillText(text, width / 2, height / 2 + 2);

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.anisotropy = 4;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.anisotropy = 4;

  return { map, bumpMap, roughnessMap };
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPlaqueStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  fill: string,
  stroke: string
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4;
    const r = i % 2 === 0 ? radius : radius * 0.34;
    const px = Math.cos(angle) * r;
    const py = Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

function drawFlourish(ctx: CanvasRenderingContext2D, x: number, y: number, dir: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  ctx.strokeStyle = '#fae094';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-45, 0);
  ctx.bezierCurveTo(-20, -28, 18, -28, 36, 0);
  ctx.bezierCurveTo(18, 28, -20, 28, -45, 0);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 7, 0, Math.PI * 2);
  ctx.fillStyle = '#fff5c8';
  ctx.fill();
  ctx.restore();
}

/**
 * Rich mahogany / walnut wood grain + bump texture for the turned pedestal.
 */
export function createWalnutTextures(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d')!;

  // Base deep warm mahogany walnut
  ctx.fillStyle = '#4e2412';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x += 2) {
      const wave =
        Math.sin(y * 0.09 + Math.sin(x * 0.025) * 4.5) * 0.5 +
        Math.sin(y * 0.24 + x * 0.01) * 0.3 +
        Math.sin(y * 0.55) * 0.2;
      const t = (wave + 1) * 0.5;
      const r = Math.round(58 + t * 72);
      const g = Math.round(24 + t * 34);
      const b = Math.round(12 + t * 18);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(x, y, 2, 1);

      const bv = Math.round(100 + t * 60);
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(x, y, 2, 1);
    }
  }

  // Fine pore streaks
  ctx.fillStyle = 'rgba(18, 6, 2, 0.26)';
  for (let i = 0; i < 400; i++) {
    const px = Math.random() * size;
    const py = Math.random() * size;
    ctx.fillRect(px, py, 14 + Math.random() * 45, 1.2);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 2);

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 2);

  return { map, bumpMap };
}

/**
 * Embroidered royal crimson velvet brocade texture for Ded Moroz's fur coat.
 */
export function createSantaBrocadeTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#9c1122');
  grad.addColorStop(0.5, '#7e0b19');
  grad.addColorStop(1, '#5d0611');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle velvet weave noise
  for (let i = 0; i < 3500; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 120, 120, 0.05)' : 'rgba(30, 0, 5, 0.08)';
    ctx.fillRect(x, y, 2, 2);
  }

  // Delicate golden Slavic snowflake & scroll embroidery pattern
  ctx.strokeStyle = 'rgba(246, 206, 114, 0.38)';
  ctx.fillStyle = 'rgba(255, 224, 145, 0.32)';
  ctx.lineWidth = 2;

  const step = 128;
  for (let gy = step / 2; gy < size; gy += step) {
    for (let gx = step / 2; gx < size; gx += step) {
      drawMiniSnowflake(ctx, gx, gy, 22);
      drawMiniSnowflake(ctx, gx + step / 2, gy + step / 2, 12);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

function drawMiniSnowflake(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number
) {
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -r);
    ctx.moveTo(-r * 0.25, -r * 0.6);
    ctx.lineTo(0, -r * 0.78);
    ctx.lineTo(r * 0.25, -r * 0.6);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Timber log texture for the cozy cabin walls.
 */
export function createLogWoodTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#6f4528';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 220; i++) {
    const y = Math.random() * size;
    const tone = Math.random() > 0.5 ? 'rgba(42, 22, 10, 0.24)' : 'rgba(154, 104, 62, 0.16)';
    ctx.fillStyle = tone;
    ctx.fillRect(0, y, size, 1 + Math.random() * 3);
  }

  // Wood knots
  for (let k = 0; k < 5; k++) {
    const kx = Math.random() * size;
    const ky = Math.random() * size;
    ctx.strokeStyle = 'rgba(40, 20, 8, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(kx, ky, 14, 5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * High-frequency sparkling snow normal + glint roughness texture.
 */
export function createSnowTextures(): {
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 256;
  const nCanvas = document.createElement('canvas');
  nCanvas.width = size;
  nCanvas.height = size;
  const nctx = nCanvas.getContext('2d')!;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rctx = rCanvas.getContext('2d')!;

  nctx.fillStyle = 'rgb(128, 128, 255)';
  nctx.fillRect(0, 0, size, size);

  rctx.fillStyle = '#cfcfcf';
  rctx.fillRect(0, 0, size, size);

  // Soft snow drifts + micro ice crystal facets
  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const nx = Math.round(105 + Math.random() * 46);
    const ny = Math.round(105 + Math.random() * 46);
    nctx.fillStyle = `rgb(${nx}, ${ny}, 255)`;
    nctx.fillRect(x, y, 2, 2);

    if (Math.random() > 0.86) {
      // Crystal sparkle micro-facet
      rctx.fillStyle = '#252525';
      rctx.fillRect(x, y, 1.5, 1.5);
    }
  }

  const normalMap = new THREE.CanvasTexture(nCanvas);
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(5, 5);

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(5, 5);

  return { normalMap, roughnessMap };
}

/**
 * Soft glowing radial bokeh / star particle texture.
 */
export function createGlowSpriteTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.22, 'rgba(255, 246, 220, 0.85)');
  grad.addColorStop(0.55, 'rgba(255, 220, 150, 0.22)');
  grad.addColorStop(1, 'rgba(255, 200, 120, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Delicate 6-point crystal snowflake sprite texture for swirling snow inside the globe.
 */
export function createSnowflakeSpriteTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Soft icy core glow
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
  grad.addColorStop(0.35, 'rgba(235, 246, 255, 0.72)');
  grad.addColorStop(0.75, 'rgba(210, 232, 255, 0.16)');
  grad.addColorStop(1, 'rgba(200, 225, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Crisp delicate crystal arms in center
  ctx.save();
  ctx.translate(size / 2, size / 2);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.lineCap = 'round';
  ctx.lineWidth = 3;
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -34);
    ctx.moveTo(-9, -18);
    ctx.lineTo(0, -25);
    ctx.lineTo(9, -18);
    ctx.stroke();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
