import * as THREE from 'three';
import { createGlowSpriteTexture, createSnowflakeSpriteTexture } from '../utils/textures';
import { GLOBE_INNER_RADIUS } from './glassGlobe';

export interface SnowAndMagicSystem {
  triggerShake: (strength?: number) => void;
  update: (dt: number, elapsed: number) => void;
}

/**
 * Manages:
 * 1. 1,600 volumetric physics-driven snowflakes inside the dome (gravity, air drag,
 *    turbulent wind, spherical boundary containment, ground settling, and shake vortex!).
 * 2. 220 glowing golden & ice-cyan magic stardust particles swirling inside the globe.
 * 3. Rising cozy smoke wisps from the cabin chimney.
 * 4. 160 dreamy atmospheric bokeh orbs & stars in the midnight blue background.
 */
export function createSnowAndMagic(
  globeGroup: THREE.Group,
  scene: THREE.Scene,
  chimneyTip: THREE.Vector3,
  getTerrainHeight: (x: number, z: number) => number,
  isMobile: boolean
): SnowAndMagicSystem {
  const snowTex = createSnowflakeSpriteTexture();
  const glowTex = createGlowSpriteTexture();

  // --- 1. INSIDE-GLOBE VOLUMETRIC SNOW ---
  const snowCount = isMobile ? 1100 : 1650;
  const maxR = GLOBE_INNER_RADIUS - 0.08; // 2.44
  const floorCutoff = -1.24;

  const sPos = new Float32Array(snowCount * 3);
  const sVel = new Float32Array(snowCount * 3);
  const sSize = new Float32Array(snowCount);
  const sAlpha = new Float32Array(snowCount);
  const sPhase = new Float32Array(snowCount);
  const sRestTimer = new Float32Array(snowCount);

  const spawnFlakeTop = (i: number, randomY: boolean) => {
    // Random point inside upper spherical dome
    let x = 0;
    let y = 0;
    let z = 0;
    for (let tries = 0; tries < 10; tries++) {
      x = (Math.random() * 2 - 1) * maxR;
      z = (Math.random() * 2 - 1) * maxR;
      y = randomY
        ? THREE.MathUtils.lerp(-1.05, maxR * 0.92, Math.random())
        : THREE.MathUtils.lerp(1.25, maxR * 0.94, Math.random());
      if (x * x + y * y + z * z < maxR * maxR * 0.92) break;
    }
    const i3 = i * 3;
    sPos[i3] = x;
    sPos[i3 + 1] = y;
    sPos[i3 + 2] = z;
    sVel[i3] = (Math.random() - 0.5) * 0.08;
    sVel[i3 + 1] = -0.18 - Math.random() * 0.22;
    sVel[i3 + 2] = (Math.random() - 0.5) * 0.08;
    sRestTimer[i] = 0;
  };

  for (let i = 0; i < snowCount; i++) {
    spawnFlakeTop(i, true);
    sSize[i] = 0.042 + Math.random() * 0.068;
    sAlpha[i] = 0.6 + Math.random() * 0.38;
    sPhase[i] = Math.random() * Math.PI * 2;
  }

  const snowGeo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(sPos, 3);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  snowGeo.setAttribute('position', posAttr);
  snowGeo.setAttribute('aSize', new THREE.BufferAttribute(sSize, 1));
  snowGeo.setAttribute('aAlpha', new THREE.BufferAttribute(sAlpha, 1));
  snowGeo.setAttribute('aPhase', new THREE.BufferAttribute(sPhase, 1));

  const snowMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uMap: { value: snowTex },
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
    },
    vertexShader: `
      attribute float aSize;
      attribute float aAlpha;
      attribute float aPhase;
      uniform float uTime;
      uniform float uPixelRatio;
      varying float vAlpha;
      varying float vRot;
      void main() {
        vAlpha = aAlpha;
        vRot = aPhase + uTime * 1.4;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * uPixelRatio * (340.0 / max(1.0, -mvPosition.z));
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      varying float vAlpha;
      varying float vRot;
      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        float c = cos(vRot);
        float s = sin(vRot);
        vec2 ruv = vec2(uv.x * c - uv.y * s, uv.x * s + uv.y * c) + 0.5;
        vec4 tex = texture2D(uMap, ruv);
        if (tex.a < 0.03) discard;
        gl_FragColor = vec4(tex.rgb, tex.a * vAlpha);
      }
    `,
  });

  const snowPoints = new THREE.Points(snowGeo, snowMat);
  snowPoints.renderOrder = 3;
  globeGroup.add(snowPoints);

  // --- 2. MAGIC GOLDEN STARDUST INSIDE GLOBE ---
  const magicCount = isMobile ? 160 : 240;
  const mPos = new Float32Array(magicCount * 3);
  const mColor = new Float32Array(magicCount * 3);
  const mSize = new Float32Array(magicCount);
  const mSeed = new Float32Array(magicCount);

  const goldPalette = [
    new THREE.Color('#ffe082'),
    new THREE.Color('#ffbd59'),
    new THREE.Color('#a6ecff'),
    new THREE.Color('#fff4d2'),
  ];

  for (let i = 0; i < magicCount; i++) {
    const r = 0.4 + Math.random() * 1.85;
    const theta = Math.random() * Math.PI * 2;
    const y = THREE.MathUtils.lerp(-0.95, 1.95, Math.random());
    mPos[i * 3] = Math.cos(theta) * r;
    mPos[i * 3 + 1] = y;
    mPos[i * 3 + 2] = Math.sin(theta) * r;

    const col = goldPalette[i % goldPalette.length];
    mColor[i * 3] = col.r;
    mColor[i * 3 + 1] = col.g;
    mColor[i * 3 + 2] = col.b;

    mSize[i] = 0.055 + Math.random() * 0.095;
    mSeed[i] = Math.random() * Math.PI * 2;
  }

  const magicGeo = new THREE.BufferGeometry();
  const mPosAttr = new THREE.BufferAttribute(mPos, 3);
  mPosAttr.setUsage(THREE.DynamicDrawUsage);
  magicGeo.setAttribute('position', mPosAttr);
  magicGeo.setAttribute('aColor', new THREE.BufferAttribute(mColor, 3));
  magicGeo.setAttribute('aSize', new THREE.BufferAttribute(mSize, 1));
  magicGeo.setAttribute('aSeed', new THREE.BufferAttribute(mSeed, 1));

  const magicMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uMap: { value: glowTex },
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
      uBoost: { value: 1.0 },
    },
    vertexShader: `
      attribute vec3 aColor;
      attribute float aSize;
      attribute float aSeed;
      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uBoost;
      varying vec3 vColor;
      varying float vTwinkle;
      void main() {
        vColor = aColor;
        vTwinkle = (0.45 + 0.55 * sin(uTime * 3.2 + aSeed * 5.0)) * uBoost;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * uPixelRatio * (340.0 / max(1.0, -mvPosition.z));
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      varying vec3 vColor;
      varying float vTwinkle;
      void main() {
        vec4 tex = texture2D(uMap, gl_PointCoord);
        if (tex.a < 0.02) discard;
        gl_FragColor = vec4(vColor * 1.45, tex.a * clamp(vTwinkle, 0.0, 1.0));
      }
    `,
  });

  const magicPoints = new THREE.Points(magicGeo, magicMat);
  magicPoints.renderOrder = 4;
  globeGroup.add(magicPoints);

  // --- 3. CABIN CHIMNEY SMOKE WISPS ---
  const smokeCount = 26;
  const smokePos = new Float32Array(smokeCount * 3);
  const smokeAge = new Float32Array(smokeCount);
  const smokeSize = new Float32Array(smokeCount);
  const smokeAlpha = new Float32Array(smokeCount);

  for (let i = 0; i < smokeCount; i++) {
    smokeAge[i] = (i / smokeCount) * 4.0;
    smokePos[i * 3] = chimneyTip.x;
    smokePos[i * 3 + 1] = chimneyTip.y;
    smokePos[i * 3 + 2] = chimneyTip.z;
    smokeSize[i] = 0.14;
    smokeAlpha[i] = 0.25;
  }

  const smokeGeo = new THREE.BufferGeometry();
  const smPosAttr = new THREE.BufferAttribute(smokePos, 3);
  smPosAttr.setUsage(THREE.DynamicDrawUsage);
  const smSizeAttr = new THREE.BufferAttribute(smokeSize, 1);
  smSizeAttr.setUsage(THREE.DynamicDrawUsage);
  const smAlphaAttr = new THREE.BufferAttribute(smokeAlpha, 1);
  smAlphaAttr.setUsage(THREE.DynamicDrawUsage);

  smokeGeo.setAttribute('position', smPosAttr);
  smokeGeo.setAttribute('aSize', smSizeAttr);
  smokeGeo.setAttribute('aAlpha', smAlphaAttr);

  const smokeMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uMap: { value: glowTex },
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
    },
    vertexShader: `
      attribute float aSize;
      attribute float aAlpha;
      uniform float uPixelRatio;
      varying float vAlpha;
      void main() {
        vAlpha = aAlpha;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * uPixelRatio * (340.0 / max(1.0, -mvPosition.z));
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      varying float vAlpha;
      void main() {
        vec4 tex = texture2D(uMap, gl_PointCoord);
        gl_FragColor = vec4(0.86, 0.90, 0.98, tex.a * vAlpha);
      }
    `,
  });

  const smokePoints = new THREE.Points(smokeGeo, smokeMat);
  smokePoints.renderOrder = 2;
  globeGroup.add(smokePoints);

  // --- 4. BACKGROUND MIDNIGHT STARS & GOLDEN BOKEH ORBS ---
  const bgCount = isMobile ? 110 : 180;
  const bgPos = new Float32Array(bgCount * 3);
  const bgColor = new Float32Array(bgCount * 3);
  const bgSize = new Float32Array(bgCount);
  const bgSeed = new Float32Array(bgCount);

  for (let i = 0; i < bgCount; i++) {
    const r = THREE.MathUtils.lerp(5.8, 17.5, Math.random());
    const theta = Math.random() * Math.PI * 2;
    const phi = THREE.MathUtils.lerp(0.25, Math.PI * 0.78, Math.random());
    bgPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    bgPos[i * 3 + 1] = r * Math.cos(phi) + 0.5;
    bgPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

    const isWarm = Math.random() > 0.42;
    const c = isWarm ? new THREE.Color('#ffd384') : new THREE.Color('#8ec5ff');
    bgColor[i * 3] = c.r;
    bgColor[i * 3 + 1] = c.g;
    bgColor[i * 3 + 2] = c.b;

    bgSize[i] = isWarm ? 0.16 + Math.random() * 0.34 : 0.08 + Math.random() * 0.16;
    bgSeed[i] = Math.random() * Math.PI * 2;
  }

  const bgGeo = new THREE.BufferGeometry();
  bgGeo.setAttribute('position', new THREE.BufferAttribute(bgPos, 3));
  bgGeo.setAttribute('aColor', new THREE.BufferAttribute(bgColor, 3));
  bgGeo.setAttribute('aSize', new THREE.BufferAttribute(bgSize, 1));
  bgGeo.setAttribute('aSeed', new THREE.BufferAttribute(bgSeed, 1));

  const bgMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uMap: { value: glowTex },
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
    },
    vertexShader: `
      attribute vec3 aColor;
      attribute float aSize;
      attribute float aSeed;
      uniform float uTime;
      uniform float uPixelRatio;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vColor = aColor;
        vAlpha = 0.24 + 0.32 * sin(uTime * 1.1 + aSeed * 3.0);
        vec3 p = position;
        p.y += sin(uTime * 0.45 + aSeed) * 0.22;
        p.x += cos(uTime * 0.32 + aSeed * 1.7) * 0.15;
        vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = aSize * uPixelRatio * (340.0 / max(1.0, -mvPosition.z));
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vec4 tex = texture2D(uMap, gl_PointCoord);
        if (tex.a < 0.01) discard;
        gl_FragColor = vec4(vColor, tex.a * clamp(vAlpha, 0.05, 0.65));
      }
    `,
  });

  const bgPoints = new THREE.Points(bgGeo, bgMat);
  scene.add(bgPoints);

  // --- SHAKE VORTEX STATE ---
  let shakeEnergy = 0;

  const triggerShake = (strength = 1.0) => {
    shakeEnergy = Math.min(1.6, shakeEnergy + strength);

    // Blast every snowflake into an energetic swirling 3D blizzard!
    for (let i = 0; i < snowCount; i++) {
      const i3 = i * 3;
      const x = sPos[i3];
      const z = sPos[i3 + 2];
      const rad = Math.max(0.08, Math.hypot(x, z));
      const tx = -z / rad;
      const tz = x / rad;

      const swirlSpeed = (2.8 + Math.random() * 2.6) * strength;
      sVel[i3] += tx * swirlSpeed + (Math.random() - 0.5) * 1.8 * strength;
      sVel[i3 + 1] += (1.8 + Math.random() * 2.8) * strength;
      sVel[i3 + 2] += tz * swirlSpeed + (Math.random() - 0.5) * 1.8 * strength;
      sRestTimer[i] = 0;
    }
  };

  const update = (dt: number, elapsed: number) => {
    const safeDt = Math.min(dt, 0.05);
    shakeEnergy = Math.max(0, shakeEnergy - safeDt * 0.22);

    snowMat.uniforms.uTime.value = elapsed;
    magicMat.uniforms.uTime.value = elapsed;
    magicMat.uniforms.uBoost.value = 1.0 + shakeEnergy * 0.7;
    bgMat.uniforms.uTime.value = elapsed;

    // 1. Update Snow Physics
    const drag = Math.exp(-safeDt * 1.45);
    const gravity = -0.34;

    for (let i = 0; i < snowCount; i++) {
      const i3 = i * 3;

      // If settled on the snow floor and calm, wait briefly then recycle
      if (sRestTimer[i] > 0) {
        sRestTimer[i] -= safeDt;
        if (sRestTimer[i] <= 0) {
          spawnFlakeTop(i, false);
        }
        continue;
      }

      let x = sPos[i3];
      let y = sPos[i3 + 1];
      let z = sPos[i3 + 2];
      let vx = sVel[i3];
      let vy = sVel[i3 + 1];
      let vz = sVel[i3 + 2];

      // Ambient gentle curl wind + residual vortex swirl when shaken
      const phase = sPhase[i];
      const windX = Math.sin(elapsed * 0.8 + y * 1.6 + phase) * 0.14;
      const windZ = Math.cos(elapsed * 0.72 + y * 1.4 + phase) * 0.14;

      vx = vx * drag + windX * safeDt;
      vy = (vy + gravity * safeDt) * drag;
      vz = vz * drag + windZ * safeDt;

      if (shakeEnergy > 0.03) {
        const rad = Math.max(0.08, Math.hypot(x, z));
        const swirl = shakeEnergy * 2.1 * safeDt;
        vx += (-z / rad) * swirl;
        vz += (x / rad) * swirl;
        vy += Math.sin(elapsed * 4.5 + phase) * shakeEnergy * 0.45 * safeDt;
      }

      x += vx * safeDt;
      y += vy * safeDt;
      z += vz * safeDt;

      // Keep snowflakes trapped inside the spherical inner glass wall
      const distSq = x * x + y * y + z * z;
      if (distSq > maxR * maxR) {
        const dist = Math.sqrt(distSq);
        const nx = x / dist;
        const ny = y / dist;
        const nz = z / dist;
        x = nx * (maxR - 0.01);
        y = ny * (maxR - 0.01);
        z = nz * (maxR - 0.01);

        // Reflect inward component softly so snow slides along curved glass
        const vDotN = vx * nx + vy * ny + vz * nz;
        if (vDotN > 0) {
          vx -= 1.35 * vDotN * nx;
          vy -= 1.35 * vDotN * ny;
          vz -= 1.35 * vDotN * nz;
        }
      }

      // Terrain collision / settling on snow mound
      const groundY = Math.max(floorCutoff, getTerrainHeight(x, z) + 0.025);
      if (y <= groundY && vy < 0) {
        if (shakeEnergy > 0.35) {
          // Bounce back up into the blizzard!
          y = groundY + 0.02;
          vy = Math.abs(vy) * 0.45 + 0.4;
        } else {
          y = groundY;
          vx = 0;
          vy = 0;
          vz = 0;
          sRestTimer[i] = 1.2 + Math.random() * 2.4;
        }
      }

      sPos[i3] = x;
      sPos[i3 + 1] = y;
      sPos[i3 + 2] = z;
      sVel[i3] = vx;
      sVel[i3 + 1] = vy;
      sVel[i3 + 2] = vz;
    }
    posAttr.needsUpdate = true;

    // 2. Orbit Magic Stardust inside globe
    for (let i = 0; i < magicCount; i++) {
      const i3 = i * 3;
      const seed = mSeed[i];
      const angularSpeed = (0.18 + shakeEnergy * 1.4) * safeDt * (i % 2 === 0 ? 1 : -0.7);
      const x = mPos[i3];
      const z = mPos[i3 + 2];
      const cosA = Math.cos(angularSpeed);
      const sinA = Math.sin(angularSpeed);
      let nx = x * cosA - z * sinA;
      let nz = x * sinA + z * cosA;
      let ny = mPos[i3 + 1] + Math.sin(elapsed * 1.2 + seed) * 0.14 * safeDt;
      if (ny > 2.05) ny = -0.95;
      if (ny < -1.0) ny = 1.95;

      // Clamp within sphere
      const r = Math.hypot(nx, ny, nz);
      if (r > maxR - 0.12) {
        const s = (maxR - 0.12) / r;
        nx *= s;
        ny *= s;
        nz *= s;
      }
      mPos[i3] = nx;
      mPos[i3 + 1] = ny;
      mPos[i3 + 2] = nz;
    }
    mPosAttr.needsUpdate = true;

    // 3. Update Cabin Chimney Smoke
    const maxSmokeLife = 4.0;
    for (let i = 0; i < smokeCount; i++) {
      smokeAge[i] += safeDt * (0.75 + shakeEnergy * 0.5);
      if (smokeAge[i] >= maxSmokeLife) {
        smokeAge[i] -= maxSmokeLife;
      }
      const t = smokeAge[i] / maxSmokeLife;
      const i3 = i * 3;
      smokePos[i3] = chimneyTip.x + Math.sin(elapsed * 1.5 + i) * 0.08 * t + t * 0.14;
      smokePos[i3 + 1] = chimneyTip.y + t * 0.95;
      smokePos[i3 + 2] = chimneyTip.z + Math.cos(elapsed * 1.3 + i) * 0.07 * t;
      smokeSize[i] = THREE.MathUtils.lerp(0.09, 0.28, t);
      smokeAlpha[i] = Math.sin(t * Math.PI) * 0.24;
    }
    smPosAttr.needsUpdate = true;
    smSizeAttr.needsUpdate = true;
    smAlphaAttr.needsUpdate = true;
  };

  return { triggerShake, update };
}
