import * as THREE from 'three';
import {
  createLogWoodTexture,
  createSantaBrocadeTexture,
  createSnowTextures,
} from '../utils/textures';

export interface GarlandBulbGroup {
  mesh: THREE.InstancedMesh;
  baseColor: THREE.Color;
  phaseOffset: number;
}

export interface DioramaResult {
  group: THREE.Group;
  chimneyTip: THREE.Vector3;
  santaGroup: THREE.Group;
  staffCrystal: THREE.Mesh;
  staffLight: THREE.PointLight;
  cabinLight: THREE.PointLight;
  lanternLight: THREE.PointLight;
  treeStar: THREE.Mesh;
  garlandMaterials: { mat: THREE.MeshStandardMaterial; phase: number; baseIntensity: number }[];
  getTerrainHeight: (x: number, z: number) => number;
  update: (elapsed: number) => void;
}

const GLOBE_FLOOR_Y = -1.16;
const GLOBE_FLOOR_R = 2.24;

export function getTerrainHeight(x: number, z: number): number {
  const r = Math.hypot(x, z);
  const edgeDrop = Math.pow(Math.min(1, r / GLOBE_FLOOR_R), 3.2) * 0.08;
  // Gentle rolling winter drifts: higher behind cabin/tree, flatter in center clearing
  const drift =
    Math.sin(x * 1.45 + 0.5) * Math.cos(z * 1.3 - 0.3) * 0.055 +
    Math.max(0, -z * 0.08) * (1 - Math.min(1, r / 2.2));
  return GLOBE_FLOOR_Y + drift - edgeDrop;
}

export function createDiorama(parent: THREE.Group): DioramaResult {
  const group = new THREE.Group();
  parent.add(group);

  const snowTex = createSnowTextures();
  const snowMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#dbe7fb'),
    normalMap: snowTex.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: snowTex.roughnessMap,
    roughness: 0.82,
    metalness: 0.03,
    envMapIntensity: 0.65,
  });

  const goldMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#f0c25c'),
    roughness: 0.22,
    metalness: 0.9,
    envMapIntensity: 1.5,
  });

  // 1. Sculpted Snow Terrain + Curved Underside Cap inside the brass collar
  buildSnowTerrain(group, snowMat);

  // 2. Winding Cobblestone Path + Rustic Split-Rail Fence
  buildPathAndFence(group, snowMat);

  // 3. Cozy Wooden Log Cabin (Изба)
  const cabinRes = buildLogCabin(group, snowMat, goldMat);

  // 4. Snow-covered Fir Trees with Twinkling Garlands & Star Topper
  const treesRes = buildFirTrees(group, snowMat, goldMat);

  // 5. Detailed 3D Ded Moroz with Magical Staff & Velvet Gift Sack
  const santaRes = buildDedMoroz(group, goldMat);

  // 6. Wrapped Gift Boxes, Vintage Lantern, and Cute Snowman
  buildGiftsAndDecor(group, snowMat, goldMat);
  const lanternLight = buildSnowLantern(group, snowMat);
  buildSnowman(group, snowMat, goldMat);

  const update = (elapsed: number) => {
    // Gentle fairy light twinkling across trees
    for (const gm of treesRes.garlandMaterials) {
      const wave = 0.55 + 0.45 * Math.sin(elapsed * 2.6 + gm.phase);
      const shimmer = 0.85 + 0.15 * Math.sin(elapsed * 6.3 + gm.phase * 2.1);
      gm.mat.emissiveIntensity = gm.baseIntensity * wave * shimmer;
    }

    // Subtle alive breathing & crystal shimmer on Ded Moroz
    santaRes.santaGroup.position.y =
      getTerrainHeight(-0.08, 0.68) + Math.sin(elapsed * 1.4) * 0.006;
    santaRes.santaGroup.rotation.z = Math.sin(elapsed * 0.9) * 0.012;
    const staffPulse = 1.6 + 0.55 * Math.sin(elapsed * 3.1);
    (santaRes.staffCrystal.material as THREE.MeshStandardMaterial).emissiveIntensity = staffPulse;
    santaRes.staffLight.intensity = 1.8 + 0.45 * Math.sin(elapsed * 3.1);

    // Warm fireplace flicker inside cabin & lantern flame
    const hearth =
      1.0 + Math.sin(elapsed * 7.2) * 0.06 + Math.sin(elapsed * 13.7) * 0.04;
    cabinRes.cabinLight.intensity = 4.6 * hearth;
    lanternLight.intensity = 2.4 * (0.95 + 0.05 * Math.sin(elapsed * 5.8 + 1.2));

    // Gentle tree star sparkle
    (treesRes.treeStar.material as THREE.MeshStandardMaterial).emissiveIntensity =
      1.65 + 0.35 * Math.sin(elapsed * 2.4);
  };

  return {
    group,
    chimneyTip: cabinRes.chimneyTip,
    santaGroup: santaRes.santaGroup,
    staffCrystal: santaRes.staffCrystal,
    staffLight: santaRes.staffLight,
    cabinLight: cabinRes.cabinLight,
    lanternLight,
    treeStar: treesRes.treeStar,
    garlandMaterials: treesRes.garlandMaterials,
    getTerrainHeight,
    update,
  };
}

function buildSnowTerrain(group: THREE.Group, snowMat: THREE.MeshStandardMaterial) {
  // Top displaced snow disc
  const geo = new THREE.CircleGeometry(GLOBE_FLOOR_R, 72);
  geo.rotateX(-Math.PI / 2);

  // Add concentric subdivisions by using Plane/Cylinder-like radial grid?
  // CircleGeometry only has 1 ring! Let's use CylinderGeometry top-style or radial grid for smooth drifts.
  geo.dispose();

  const radialSegs = 64;
  const ringSegs = 22;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let rIdx = 0; rIdx <= ringSegs; rIdx++) {
    const t = rIdx / ringSegs;
    const rad = t * GLOBE_FLOOR_R;
    for (let aIdx = 0; aIdx <= radialSegs; aIdx++) {
      const a = (aIdx / radialSegs) * Math.PI * 2;
      const x = Math.cos(a) * rad;
      const z = Math.sin(a) * rad;
      const y = getTerrainHeight(x, z);
      positions.push(x, y, z);
      uvs.push(x / (GLOBE_FLOOR_R * 2) + 0.5, z / (GLOBE_FLOOR_R * 2) + 0.5);
    }
  }

  const stride = radialSegs + 1;
  for (let rIdx = 0; rIdx < ringSegs; rIdx++) {
    for (let aIdx = 0; aIdx < radialSegs; aIdx++) {
      const i0 = rIdx * stride + aIdx;
      const i1 = i0 + 1;
      const i2 = i0 + stride;
      const i3 = i2 + 1;
      indices.push(i0, i1, i2);
      indices.push(i1, i3, i2);
    }
  }

  const snowFloorGeo = new THREE.BufferGeometry();
  snowFloorGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  snowFloorGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  snowFloorGeo.setIndex(indices);
  snowFloorGeo.computeVertexNormals();

  const floorMesh = new THREE.Mesh(snowFloorGeo, snowMat);
  floorMesh.receiveShadow = true;
  group.add(floorMesh);

  // Curved snowy underside bowl hugging the inner glass down into the brass collar
  // Ordered bottom-to-top so LatheGeometry normals face outward
  const bowlPoints: THREE.Vector2[] = [];
  const R_INNER = 2.51;
  const steps = 16;
  const yTop = GLOBE_FLOOR_Y - 0.08;
  const yBot = -2.04;
  bowlPoints.push(new THREE.Vector2(0, yBot));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const y = THREE.MathUtils.lerp(yBot, yTop, t);
    const r = Math.sqrt(Math.max(0.1, R_INNER * R_INNER - y * y));
    bowlPoints.push(new THREE.Vector2(r, y));
  }

  const bowlGeo = new THREE.LatheGeometry(bowlPoints, 64);
  bowlGeo.computeVertexNormals();
  const bowlMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#dbe7fa'),
    roughness: 0.85,
    metalness: 0.02,
  });
  const bowlMesh = new THREE.Mesh(bowlGeo, bowlMat);
  bowlMesh.receiveShadow = true;
  group.add(bowlMesh);
}

function buildPathAndFence(group: THREE.Group, snowMat: THREE.MeshStandardMaterial) {
  const stoneMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#6b7485'),
    roughness: 0.88,
    metalness: 0.05,
  });

  // Curved cobblestone path from cabin porch toward front clearing
  const pathPoints = [
    [-0.56, 0.08],
    [-0.4, 0.28],
    [-0.2, 0.48],
    [0.05, 0.72],
    [0.24, 0.96],
    [0.36, 1.18],
  ];

  for (let i = 0; i < pathPoints.length; i++) {
    const [px, pz] = pathPoints[i];
    const py = getTerrainHeight(px, pz);
    const stone = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.13, 0.032, 9),
      stoneMat
    );
    stone.scale.set(1.15, 1, 0.82);
    stone.rotation.y = i * 0.65;
    stone.position.set(px, py + 0.008, pz);
    stone.receiveShadow = true;
    group.add(stone);
  }

  // Rustic wooden split-rail fence along back-left curve
  const woodPostMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#5a3921'),
    roughness: 0.9,
  });
  const fenceCoords: [number, number][] = [
    [-1.48, 0.75],
    [-1.18, 1.05],
    [-0.82, 1.3],
    [-0.42, 1.48],
  ];
  const postGeo = new THREE.CylinderGeometry(0.025, 0.03, 0.28, 8);
  const snowCapGeo = new THREE.SphereGeometry(0.034, 8, 6);

  for (let i = 0; i < fenceCoords.length; i++) {
    const [fx, fz] = fenceCoords[i];
    const fy = getTerrainHeight(fx, fz);
    const post = new THREE.Mesh(postGeo, woodPostMat);
    post.position.set(fx, fy + 0.12, fz);
    post.castShadow = true;
    group.add(post);

    const cap = new THREE.Mesh(snowCapGeo, snowMat);
    cap.scale.set(1, 0.55, 1);
    cap.position.set(fx, fy + 0.265, fz);
    group.add(cap);

    if (i < fenceCoords.length - 1) {
      const [nx, nz] = fenceCoords[i + 1];
      const ny = getTerrainHeight(nx, nz);
      const p1 = new THREE.Vector3(fx, fy + 0.18, fz);
      const p2 = new THREE.Vector3(nx, ny + 0.18, nz);
      for (const offsetY of [-0.07, 0.03]) {
        const start = p1.clone().add(new THREE.Vector3(0, offsetY, 0));
        const end = p2.clone().add(new THREE.Vector3(0, offsetY, 0));
        const dist = start.distanceTo(end);
        const rail = new THREE.Mesh(
          new THREE.CylinderGeometry(0.015, 0.015, dist, 6),
          woodPostMat
        );
        rail.position.copy(start).lerp(end, 0.5);
        rail.quaternion.setFromUnitVectors(
          new THREE.Vector3(0, 1, 0),
          end.clone().sub(start).normalize()
        );
        rail.castShadow = true;
        group.add(rail);
      }
    }
  }
}

function buildLogCabin(
  group: THREE.Group,
  snowMat: THREE.MeshStandardMaterial,
  goldMat: THREE.MeshStandardMaterial
): { chimneyTip: THREE.Vector3; cabinLight: THREE.PointLight } {
  const cabin = new THREE.Group();
  const cx = -0.82;
  const cz = -0.45;
  const cy = getTerrainHeight(cx, cz);
  cabin.position.set(cx, cy - 0.02, cz);
  cabin.rotation.y = 0.44;
  group.add(cabin);

  const logTex = createLogWoodTexture();
  const logMat = new THREE.MeshStandardMaterial({
    map: logTex,
    roughness: 0.86,
    metalness: 0.04,
  });

  const darkTimberMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#3b2212'),
    roughness: 0.88,
  });

  const stoneMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#6a707a'),
    roughness: 0.92,
  });

  const warmWindowMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#ffcf70'),
    emissive: new THREE.Color('#ff9d2e'),
    emissiveIntensity: 2.4,
    roughness: 0.2,
  });

  const icicleMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#dff4ff'),
    roughness: 0.08,
    metalness: 0.05,
    transmission: 0.65,
    transparent: true,
    opacity: 0.88,
  });

  // Stone foundation
  const foundMesh = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.14, 0.86), stoneMat);
  foundMesh.position.y = 0.06;
  foundMesh.castShadow = true;
  foundMesh.receiveShadow = true;
  cabin.add(foundMesh);

  // Stacked notched timber logs (6 courses high)
  const w = 0.86;
  const d = 0.76;
  const logR = 0.046;
  const courses = 6;

  for (let i = 0; i < courses; i++) {
    const ly = 0.14 + i * (logR * 1.72);
    // Front & back logs (along X, overhanging corners)
    const fbGeo = new THREE.CylinderGeometry(logR, logR, w + 0.16, 12);
    fbGeo.rotateZ(Math.PI / 2);
    for (const sz of [-d / 2, d / 2]) {
      const m = new THREE.Mesh(fbGeo, logMat);
      m.position.set(0, ly, sz);
      m.castShadow = true;
      m.receiveShadow = true;
      cabin.add(m);
    }

    // Left & right logs (along Z, staggered half-log height)
    const lrGeo = new THREE.CylinderGeometry(logR, logR, d + 0.16, 12);
    lrGeo.rotateX(Math.PI / 2);
    for (const sx of [-w / 2, w / 2]) {
      const m = new THREE.Mesh(lrGeo, logMat);
      m.position.set(sx, ly + logR * 0.82, 0);
      m.castShadow = true;
      m.receiveShadow = true;
      cabin.add(m);
    }
  }

  // Timber gable triangles (front + back)
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-w / 2, 0);
  gableShape.lineTo(w / 2, 0);
  gableShape.lineTo(0, 0.42);
  gableShape.closePath();

  const gableGeo = new THREE.ExtrudeGeometry(gableShape, {
    depth: d,
    bevelEnabled: false,
  });
  gableGeo.translate(0, 0, -d / 2);
  const gableMesh = new THREE.Mesh(gableGeo, logMat);
  gableMesh.position.y = 0.62;
  gableMesh.castShadow = true;
  cabin.add(gableMesh);

  // Steep Pitched Roof Slopes + Thick Snow Blankets
  const slopeLen = 0.68;
  const slopeAngle = 0.72;
  const roofY = 0.83;

  for (const side of [-1, 1]) {
    const roofGroup = new THREE.Group();
    roofGroup.position.set(side * 0.23, roofY, 0);
    roofGroup.rotation.z = -side * slopeAngle;

    const plank = new THREE.Mesh(
      new THREE.BoxGeometry(slopeLen, 0.055, d + 0.26),
      darkTimberMat
    );
    plank.castShadow = true;
    roofGroup.add(plank);

    // Sculpted thick snow blanket on roof
    const snowSlab = new THREE.Mesh(
      new THREE.BoxGeometry(slopeLen + 0.04, 0.085, d + 0.29),
      snowMat
    );
    snowSlab.position.y = 0.058;
    snowSlab.castShadow = true;
    snowSlab.receiveShadow = true;
    roofGroup.add(snowSlab);

    // Icicles hanging along the eave edge
    const eaveX = side * 0.29;
    for (let k = -3; k <= 3; k++) {
      const iz = k * 0.13 + (k % 2 === 0 ? 0.02 : -0.02);
      const len = 0.07 + Math.abs(Math.sin(k * 2.1)) * 0.07;
      const icicle = new THREE.Mesh(
        new THREE.ConeGeometry(0.014, len, 6),
        icicleMat
      );
      icicle.rotation.x = Math.PI;
      icicle.position.set(eaveX, -0.05 - len / 2, iz);
      roofGroup.add(icicle);
    }

    cabin.add(roofGroup);
  }

  // Snow ridge cap along roof peak
  const ridgeCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.068, d + 0.3, 12),
    snowMat
  );
  ridgeCap.rotation.x = Math.PI / 2;
  ridgeCap.position.set(0, 1.075, 0);
  cabin.add(ridgeCap);

  // Stone Chimney on left roof slope
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.44, 0.16), stoneMat);
  chimney.position.set(-0.22, 1.06, -0.16);
  chimney.castShadow = true;
  cabin.add(chimney);

  const chimneyRim = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.045, 0.2), snowMat);
  chimneyRim.position.set(-0.22, 1.285, -0.16);
  cabin.add(chimneyRim);

  // Front wooden door & porch
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.38, 0.04), darkTimberMat);
  door.position.set(-0.15, 0.31, d / 2 + 0.03);
  cabin.add(door);

  const doorHandle = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.005, 8, 16), goldMat);
  doorHandle.position.set(-0.08, 0.3, d / 2 + 0.056);
  cabin.add(doorHandle);

  // Porch steps & snow-dusted awning posts
  const porchDeck = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.06, 0.22), darkTimberMat);
  porchDeck.position.set(-0.15, 0.08, d / 2 + 0.14);
  cabin.add(porchDeck);

  // Glowing multi-pane windows (Front, Right Side, Attic Gable)
  const addWindow = (
    wx: number,
    wy: number,
    wz: number,
    ry: number,
    ww: number,
    wh: number
  ) => {
    const wg = new THREE.Group();
    wg.position.set(wx, wy, wz);
    wg.rotation.y = ry;

    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(ww + 0.045, wh + 0.045, 0.045),
      darkTimberMat
    );
    wg.add(frame);

    const glass = new THREE.Mesh(new THREE.BoxGeometry(ww, wh, 0.05), warmWindowMat);
    wg.add(glass);

    // Cross mullions
    const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.016, wh, 0.056), darkTimberMat);
    const hBar = new THREE.Mesh(new THREE.BoxGeometry(ww, 0.016, 0.056), darkTimberMat);
    wg.add(vBar, hBar);

    // Snow sill
    const sill = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.07, 0.025, 0.07), snowMat);
    sill.position.set(0, -wh / 2 - 0.02, 0.02);
    wg.add(sill);

    cabin.add(wg);
  };

  // Front window beside door
  addWindow(0.18, 0.41, d / 2 + 0.03, 0, 0.2, 0.2);
  // Right-side window facing clearing & Ded Moroz
  addWindow(w / 2 + 0.03, 0.41, 0.02, Math.PI / 2, 0.22, 0.2);
  // Left-side window
  addWindow(-w / 2 - 0.03, 0.41, 0.02, -Math.PI / 2, 0.2, 0.18);
  // Attic gable circular/square window
  addWindow(0, 0.81, d / 2 + 0.01, 0, 0.13, 0.13);

  // Warm hearth PointLight spilling golden light from cabin windows onto the snow
  const cabinLight = new THREE.PointLight('#ff9f38', 4.6, 3.6, 1.6);
  cabinLight.position.set(0.32, 0.45, 0.42);
  cabin.add(cabinLight);

  // Compute world position of chimney tip for smoke particles
  cabin.updateMatrixWorld(true);
  const chimneyTip = new THREE.Vector3(-0.22, 1.32, -0.16).applyMatrix4(cabin.matrixWorld);

  return { chimneyTip, cabinLight };
}

function buildFirTrees(
  group: THREE.Group,
  snowMat: THREE.MeshStandardMaterial,
  goldMat: THREE.MeshStandardMaterial
): {
  treeStar: THREE.Mesh;
  garlandMaterials: { mat: THREE.MeshStandardMaterial; phase: number; baseIntensity: number }[];
} {
  const trunkMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#4a2d1a'),
    roughness: 0.92,
  });

  const pineMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#133d28'),
    roughness: 0.85,
    metalness: 0.04,
  });

  const wireMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#1b3324'),
    roughness: 0.7,
  });

  const bulbPalette = [
    new THREE.Color('#ffd369'), // warm gold
    new THREE.Color('#ff5e5b'), // ruby red
    new THREE.Color('#ffab40'), // amber
    new THREE.Color('#7ce8ff'), // ice cyan
  ];

  const garlandMaterials = bulbPalette.map((col, idx) => ({
    mat: new THREE.MeshStandardMaterial({
      color: col,
      emissive: col,
      emissiveIntensity: 2.0,
      roughness: 0.15,
    }),
    phase: idx * 1.55,
    baseIntensity: 2.2,
  }));

  let treeStar!: THREE.Mesh;

  const createTree = (
    tx: number,
    tz: number,
    height: number,
    baseRadius: number,
    tiers: number,
    hasStar: boolean,
    bulbDensity: number
  ) => {
    const ty = getTerrainHeight(tx, tz);
    const tree = new THREE.Group();
    tree.position.set(tx, ty - 0.02, tz);
    group.add(tree);

    // Trunk
    const trunkH = height * 0.28;
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(baseRadius * 0.12, baseRadius * 0.18, trunkH, 10),
      trunkMat
    );
    trunk.position.y = trunkH / 2;
    trunk.castShadow = true;
    tree.add(trunk);

    // Multi-tiered sculpted fluted evergreen cones + snow blankets
    for (let i = 0; i < tiers; i++) {
      const t = i / (tiers - 1);
      const tierR = THREE.MathUtils.lerp(baseRadius, baseRadius * 0.26, t);
      const tierH = height * (0.32 - t * 0.11);
      const tierY = trunkH * 0.7 + t * (height - trunkH * 0.7 - tierH * 0.45);

      // Fluted pine branch skirt
      const coneGeo = new THREE.ConeGeometry(tierR, tierH, 18, 3);
      const pos = coneGeo.attributes.position;
      for (let v = 0; v < pos.count; v++) {
        const vx = pos.getX(v);
        const vy = pos.getY(v);
        const vz = pos.getZ(v);
        const ang = Math.atan2(vz, vx);
        const rad = Math.hypot(vx, vz);
        if (rad > 0.01) {
          const flute = 1 + 0.16 * Math.sin(ang * 7 + i * 1.3);
          const droop = -0.04 * (rad / tierR);
          pos.setXYZ(v, vx * flute, vy + droop, vz * flute);
        }
      }
      coneGeo.computeVertexNormals();

      const cone = new THREE.Mesh(coneGeo, pineMat);
      cone.position.y = tierY;
      cone.rotation.y = i * 0.48;
      cone.castShadow = true;
      cone.receiveShadow = true;
      tree.add(cone);

      // Snow cap clinging to upper branches of each tier
      const snowConeGeo = new THREE.ConeGeometry(tierR * 0.92, tierH * 0.72, 18, 2);
      const spos = snowConeGeo.attributes.position;
      for (let v = 0; v < spos.count; v++) {
        const vx = spos.getX(v);
        const vy = spos.getY(v);
        const vz = spos.getZ(v);
        const ang = Math.atan2(vz, vx);
        const rad = Math.hypot(vx, vz);
        if (rad > 0.01) {
          const flute = 1 + 0.14 * Math.sin(ang * 7 + i * 1.3);
          spos.setXYZ(v, vx * flute, vy, vz * flute);
        }
      }
      snowConeGeo.computeVertexNormals();

      const snowCap = new THREE.Mesh(snowConeGeo, snowMat);
      snowCap.position.y = tierY + tierH * 0.18;
      snowCap.rotation.y = i * 0.48;
      snowCap.receiveShadow = true;
      tree.add(snowCap);
    }

    // Spiraling garland wire & glowing fairy light bulbs
    const curvePts: THREE.Vector3[] = [];
    const turns = 3.2;
    const steps = 64;
    for (let s = 0; s <= steps; s++) {
      const f = s / steps;
      const angle = f * Math.PI * 2 * turns;
      const y = THREE.MathUtils.lerp(height * 0.18, height * 0.88, f);
      const r = THREE.MathUtils.lerp(baseRadius * 0.94, baseRadius * 0.19, f) + 0.018;
      // Slight festive garland sag between branch rests
      const sag = -0.025 * Math.abs(Math.sin(angle * 2.5));
      curvePts.push(new THREE.Vector3(Math.cos(angle) * r, y + sag, Math.sin(angle) * r));
    }
    const garlandCurve = new THREE.CatmullRomCurve3(curvePts);
    const wireGeo = new THREE.TubeGeometry(garlandCurve, 64, 0.008, 6, false);
    const wireMesh = new THREE.Mesh(wireGeo, wireMat);
    tree.add(wireMesh);

    const bulbGeo = new THREE.SphereGeometry(0.024, 10, 8);
    for (let b = 0; b < bulbDensity; b++) {
      const u = (b + 0.5) / bulbDensity;
      const pt = garlandCurve.getPointAt(u);
      const gm = garlandMaterials[b % garlandMaterials.length];
      const bulb = new THREE.Mesh(bulbGeo, gm.mat);
      bulb.position.copy(pt);
      tree.add(bulb);
    }

    // Glowing 5-pointed star topper on hero tree
    if (hasStar) {
      const starShape = new THREE.Shape();
      const outerR = 0.11;
      const innerR = 0.045;
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        const r = i % 2 === 0 ? outerR : innerR;
        const sx = Math.cos(a) * r;
        const sy = Math.sin(a) * r;
        if (i === 0) starShape.moveTo(sx, sy);
        else starShape.lineTo(sx, sy);
      }
      starShape.closePath();

      const starGeo = new THREE.ExtrudeGeometry(starShape, {
        depth: 0.026,
        bevelEnabled: true,
        bevelThickness: 0.012,
        bevelSize: 0.008,
        bevelSegments: 2,
      });
      starGeo.center();

      const starMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color('#ffe28a'),
        emissive: new THREE.Color('#ffb833'),
        emissiveIntensity: 1.8,
        roughness: 0.15,
        metalness: 0.75,
      });
      treeStar = new THREE.Mesh(starGeo, starMat);
      treeStar.position.y = height + 0.05;
      tree.add(treeStar);

      // Keep goldMat reference alive for tree ornaments
      const baubleGeo = new THREE.SphereGeometry(0.032, 10, 8);
      for (let k = 0; k < 12; k++) {
        const f = 0.15 + (k / 12) * 0.65;
        const a = k * 2.1;
        const r = THREE.MathUtils.lerp(baseRadius * 0.88, baseRadius * 0.25, f);
        const y = THREE.MathUtils.lerp(height * 0.2, height * 0.84, f);
        const bauble = new THREE.Mesh(baubleGeo, goldMat);
        bauble.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
        tree.add(bauble);
      }
    }
  };

  // Hero Tree (Back-Right)
  createTree(0.88, -0.44, 1.98, 0.62, 6, true, 32);
  // Secondary Left Tree
  createTree(-1.38, 0.24, 1.24, 0.42, 5, false, 16);
  // Right Edge Tree
  createTree(1.36, 0.34, 1.12, 0.38, 4, false, 14);
  // Deep Back Center Pine
  createTree(-0.08, -1.24, 1.38, 0.44, 5, false, 18);

  return { treeStar, garlandMaterials };
}

function buildDedMoroz(
  group: THREE.Group,
  goldMat: THREE.MeshStandardMaterial
): {
  santaGroup: THREE.Group;
  staffCrystal: THREE.Mesh;
  staffLight: THREE.PointLight;
} {
  const sx = -0.08;
  const sz = 0.68;
  const sy = getTerrainHeight(sx, sz);

  const santaGroup = new THREE.Group();
  santaGroup.position.set(sx, sy, sz);
  santaGroup.rotation.y = 0.2;
  group.add(santaGroup);

  const brocadeTex = createSantaBrocadeTexture();
  const coatMat = new THREE.MeshStandardMaterial({
    map: brocadeTex,
    roughness: 0.58,
    metalness: 0.08,
  });

  const furMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#fbfcff'),
    roughness: 0.92,
    metalness: 0.02,
  });

  const beardMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#f7faff'),
    roughness: 0.85,
  });

  const skinMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#f5c6a8'),
    roughness: 0.62,
  });

  const blushMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#e87c76'),
    roughness: 0.7,
  });

  const bootMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#2c1c1a'),
    roughness: 0.88,
  });

  const staffWoodMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#7a431d'),
    roughness: 0.42,
    metalness: 0.15,
  });

  // 1. Valenki Boots
  for (const bx of [-0.095, 0.095]) {
    const boot = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.055, 0.07, 8, 12),
      bootMat
    );
    boot.rotation.x = Math.PI / 2;
    boot.position.set(bx, 0.045, 0.04);
    boot.castShadow = true;
    santaGroup.add(boot);
  }

  // 2. Sculpted Flowing Velvet Fur Coat (LatheGeometry)
  const coatProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.08),
    new THREE.Vector2(0.28, 0.08),
    new THREE.Vector2(0.27, 0.18),
    new THREE.Vector2(0.23, 0.36),
    new THREE.Vector2(0.195, 0.54), // waist
    new THREE.Vector2(0.215, 0.68), // chest
    new THREE.Vector2(0.17, 0.80), // shoulders
    new THREE.Vector2(0.10, 0.84), // neck
    new THREE.Vector2(0.0, 0.84),
  ];
  const coatGeo = new THREE.LatheGeometry(coatProfile, 36);
  const coatMesh = new THREE.Mesh(coatGeo, coatMat);
  coatMesh.castShadow = true;
  coatMesh.receiveShadow = true;
  santaGroup.add(coatMesh);

  // Plush white fur trim along bottom hem, vertical center placket, and collar
  const hemFur = new THREE.Mesh(new THREE.TorusGeometry(0.278, 0.036, 12, 40), furMat);
  hemFur.rotation.x = Math.PI / 2;
  hemFur.position.y = 0.088;
  hemFur.castShadow = true;
  santaGroup.add(hemFur);

  const placketFur = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.68, 8, 12), furMat);
  placketFur.position.set(0, 0.44, 0.21);
  placketFur.rotation.x = -0.11;
  santaGroup.add(placketFur);

  const collarFur = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.038, 12, 28), furMat);
  collarFur.rotation.x = Math.PI / 2;
  collarFur.position.set(0, 0.83, 0.01);
  santaGroup.add(collarFur);

  // Ornate Golden Sash Belt + Buckle
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.203, 0.026, 10, 36), goldMat);
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 0.54;
  santaGroup.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.065, 0.025), goldMat);
  buckle.position.set(0, 0.54, 0.215);
  santaGroup.add(buckle);

  // 3. Expressive Sculpted Head, Rosy Cheeks, Eyes, Nose, Layered Beard & Boyar Hat
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.96, 0.015);
  santaGroup.add(headGroup);

  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.115, 24, 20), skinMat);
  headMesh.scale.set(1, 1.06, 0.96);
  headMesh.castShadow = true;
  headGroup.add(headMesh);

  // Rosy cheeks & warm nose
  for (const cx of [-0.052, 0.052]) {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 10), blushMat);
    cheek.scale.set(1.1, 0.75, 0.6);
    cheek.position.set(cx, -0.018, 0.095);
    headGroup.add(cheek);
  }

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.023, 12, 10), blushMat);
  nose.position.set(0, -0.004, 0.116);
  headGroup.add(nose);

  // Twinkling dark eyes with catchlights + bushy white eyebrows
  const eyeMat = new THREE.MeshStandardMaterial({ color: '#1a1a24', roughness: 0.15 });
  const catchMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  for (const ex of [-0.04, 0.04]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.013, 10, 8), eyeMat);
    eye.position.set(ex, 0.022, 0.102);
    headGroup.add(eye);

    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.004, 6, 6), catchMat);
    glint.position.set(ex + 0.004, 0.026, 0.113);
    headGroup.add(glint);

    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.032, 6, 8), beardMat);
    brow.rotation.z = Math.PI / 2 + (ex < 0 ? 0.18 : -0.18);
    brow.position.set(ex, 0.048, 0.1);
    headGroup.add(brow);
  }

  // Sculpted Mustache (2 curved locks)
  for (const dir of [-1, 1]) {
    const stacheCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.028, 0.112),
      new THREE.Vector3(dir * 0.045, -0.036, 0.116),
      new THREE.Vector3(dir * 0.088, -0.056, 0.095),
    ]);
    const stache = new THREE.Mesh(
      new THREE.TubeGeometry(stacheCurve, 12, 0.019, 8, false),
      beardMat
    );
    headGroup.add(stache);
  }

  // Layered Flowing 3D White Beard (sculpted fluffy rounded curls fanning softly over chest)
  const beardCore = new THREE.Mesh(new THREE.SphereGeometry(0.115, 18, 14), beardMat);
  beardCore.scale.set(1.05, 1.45, 0.72);
  beardCore.position.set(0, -0.11, 0.092);
  beardCore.rotation.x = -0.16;
  beardCore.castShadow = true;
  headGroup.add(beardCore);

  const beardPuffs = [
    { x: 0, y: -0.22, z: 0.115, r: 0.068, sy: 1.55 },
    { x: -0.055, y: -0.16, z: 0.098, r: 0.052, sy: 1.35 },
    { x: 0.055, y: -0.16, z: 0.098, r: 0.052, sy: 1.35 },
    { x: -0.085, y: -0.11, z: 0.072, r: 0.042, sy: 1.15 },
    { x: 0.085, y: -0.11, z: 0.072, r: 0.042, sy: 1.15 },
    { x: 0, y: -0.31, z: 0.125, r: 0.044, sy: 1.4 },
  ];
  for (const bp of beardPuffs) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(bp.r, 14, 12), beardMat);
    puff.scale.set(1.0, bp.sy, 0.78);
    puff.position.set(bp.x, bp.y, bp.z);
    puff.rotation.x = -0.18;
    puff.castShadow = true;
    headGroup.add(puff);
  }

  // Boyar Crimson Velvet Hat with Thick Fur Brim & Gold Crest
  const hatCrown = new THREE.Mesh(
    new THREE.ConeGeometry(0.118, 0.22, 24),
    coatMat
  );
  hatCrown.position.set(0, 0.145, -0.01);
  hatCrown.rotation.x = -0.12;
  hatCrown.castShadow = true;
  headGroup.add(hatCrown);

  const hatBrim = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.036, 12, 28), furMat);
  hatBrim.rotation.x = Math.PI / 2 - 0.1;
  hatBrim.position.set(0, 0.072, -0.004);
  headGroup.add(hatBrim);

  const hatPom = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 10), furMat);
  hatPom.position.set(0, 0.25, -0.035);
  headGroup.add(hatPom);

  // 4. Right Arm holding Tall Carved Magical Staff (Посох)
  const rightArmCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.17, 0.74, 0.0),
    new THREE.Vector3(0.27, 0.61, 0.08),
    new THREE.Vector3(0.27, 0.56, 0.19),
  ]);
  const rightSleeve = new THREE.Mesh(
    new THREE.TubeGeometry(rightArmCurve, 14, 0.052, 10, false),
    coatMat
  );
  rightSleeve.castShadow = true;
  santaGroup.add(rightSleeve);

  const rightCuff = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.02, 10, 18), furMat);
  rightCuff.position.set(0.27, 0.56, 0.19);
  rightCuff.rotation.x = Math.PI / 2;
  santaGroup.add(rightCuff);

  const rightMitten = new THREE.Mesh(new THREE.SphereGeometry(0.044, 12, 10), coatMat);
  rightMitten.position.set(0.27, 0.56, 0.22);
  santaGroup.add(rightMitten);

  // Magical Staff (Посох)
  const staffGroup = new THREE.Group();
  staffGroup.position.set(0.28, 0.0, 0.22);
  staffGroup.rotation.z = -0.06;
  santaGroup.add(staffGroup);

  const staffShaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.014, 1.18, 12),
    staffWoodMat
  );
  staffShaft.position.y = 0.59;
  staffShaft.castShadow = true;
  staffGroup.add(staffShaft);

  // Gold spiral bands on staff
  for (const gy of [0.22, 0.56, 0.92, 1.15]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.006, 8, 16), goldMat);
    band.rotation.x = Math.PI / 2;
    band.position.y = gy;
    staffGroup.add(band);
  }

  // Ornate gold cradle & glowing faceted ice-crystal finial
  const cradle = new THREE.Mesh(new THREE.OctahedronGeometry(0.036, 0), goldMat);
  cradle.position.y = 1.18;
  staffGroup.add(cradle);

  const crystalMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#d8f4ff'),
    emissive: new THREE.Color('#ffd97d'),
    emissiveIntensity: 1.8,
    roughness: 0.1,
    metalness: 0.2,
  });
  const staffCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.068, 0), crystalMat);
  staffCrystal.scale.set(0.85, 1.35, 0.85);
  staffCrystal.position.y = 1.27;
  staffGroup.add(staffCrystal);

  const staffLight = new THREE.PointLight('#ffd27d', 1.8, 1.8, 1.6);
  staffLight.position.y = 1.27;
  staffGroup.add(staffLight);

  // 5. Left Arm gripping Bulging Crimson Velvet Gift Sack (Мешок подарков)
  const leftArmCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.17, 0.74, 0.0),
    new THREE.Vector3(-0.27, 0.62, 0.04),
    new THREE.Vector3(-0.31, 0.49, 0.06),
  ]);
  const leftSleeve = new THREE.Mesh(
    new THREE.TubeGeometry(leftArmCurve, 14, 0.052, 10, false),
    coatMat
  );
  leftSleeve.castShadow = true;
  santaGroup.add(leftSleeve);

  const leftCuff = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.02, 10, 18), furMat);
  leftCuff.position.set(-0.31, 0.49, 0.06);
  leftCuff.rotation.x = Math.PI / 2;
  santaGroup.add(leftCuff);

  const leftMitten = new THREE.Mesh(new THREE.SphereGeometry(0.044, 12, 10), coatMat);
  leftMitten.position.set(-0.31, 0.48, 0.06);
  santaGroup.add(leftMitten);

  // Sculpted Gift Sack beside Ded Moroz
  const sackGroup = new THREE.Group();
  sackGroup.position.set(-0.34, 0.02, -0.02);
  sackGroup.rotation.z = -0.14;
  santaGroup.add(sackGroup);

  const sackProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.18, 0.02),
    new THREE.Vector2(0.24, 0.14),
    new THREE.Vector2(0.22, 0.28),
    new THREE.Vector2(0.13, 0.39),
    new THREE.Vector2(0.08, 0.45), // tied neck
    new THREE.Vector2(0.13, 0.52), // flared open ruffle
  ];
  const sackGeo = new THREE.LatheGeometry(sackProfile, 24);
  // Subtle organic creases in the velvet sack
  const sp = sackGeo.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    const vx = sp.getX(i);
    const vy = sp.getY(i);
    const vz = sp.getZ(i);
    const ang = Math.atan2(vz, vx);
    const crease = 1 + 0.07 * Math.sin(ang * 5 + vy * 8);
    sp.setXYZ(i, vx * crease, vy, vz * crease);
  }
  sackGeo.computeVertexNormals();

  const sackMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#8e0d1d'),
    roughness: 0.72,
  });
  const sackMesh = new THREE.Mesh(sackGeo, sackMat);
  sackMesh.castShadow = true;
  sackMesh.receiveShadow = true;
  sackGroup.add(sackMesh);

  // Gold cord tied around sack neck
  const sackCord = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.014, 8, 20), goldMat);
  sackCord.rotation.x = Math.PI / 2;
  sackCord.position.y = 0.445;
  sackGroup.add(sackCord);

  // Mini wrapped gift boxes & candy cane peeking out top of sack
  const peekGift1 = new THREE.Mesh(
    new THREE.BoxGeometry(0.09, 0.09, 0.09),
    new THREE.MeshStandardMaterial({ color: '#1b6e42', roughness: 0.35 })
  );
  peekGift1.position.set(-0.03, 0.5, 0.02);
  peekGift1.rotation.set(0.25, 0.4, 0.2);
  sackGroup.add(peekGift1);

  const peekGift2 = new THREE.Mesh(
    new THREE.BoxGeometry(0.075, 0.08, 0.075),
    goldMat
  );
  peekGift2.position.set(0.04, 0.51, -0.02);
  peekGift2.rotation.set(-0.2, 0.7, -0.15);
  sackGroup.add(peekGift2);

  return { santaGroup, staffCrystal, staffLight };
}

function buildGiftsAndDecor(
  group: THREE.Group,
  snowMat: THREE.MeshStandardMaterial,
  goldMat: THREE.MeshStandardMaterial
) {
  const createGiftBox = (
    x: number,
    z: number,
    w: number,
    h: number,
    d: number,
    boxColor: string,
    ribbonColor: string,
    rotY: number
  ) => {
    const y = getTerrainHeight(x, z);
    const gift = new THREE.Group();
    gift.position.set(x, y + h / 2 - 0.01, z);
    gift.rotation.y = rotY;
    group.add(gift);

    const bMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(boxColor),
      roughness: 0.34,
      metalness: 0.12,
    });
    const rMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(ribbonColor),
      roughness: 0.22,
      metalness: 0.65,
    });

    const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bMat);
    box.castShadow = true;
    box.receiveShadow = true;
    gift.add(box);

    // Lid slightly wider
    const lid = new THREE.Mesh(new THREE.BoxGeometry(w + 0.016, h * 0.22, d + 0.016), bMat);
    lid.position.y = h * 0.42;
    lid.castShadow = true;
    gift.add(lid);

    // Crisscross ribbons
    const rib1 = new THREE.Mesh(new THREE.BoxGeometry(w + 0.022, h + 0.014, w * 0.16), rMat);
    const rib2 = new THREE.Mesh(new THREE.BoxGeometry(d * 0.16, h + 0.014, d + 0.022), rMat);
    gift.add(rib1, rib2);

    // Double-loop bow on top
    const bowY = h * 0.55;
    for (const ang of [0.4, -0.4, Math.PI + 0.4, Math.PI - 0.4]) {
      const loop = new THREE.Mesh(
        new THREE.TorusGeometry(Math.min(w, d) * 0.16, 0.009, 8, 14),
        rMat
      );
      loop.position.set(Math.cos(ang) * 0.02, bowY + 0.01, Math.sin(ang) * 0.02);
      loop.rotation.y = -ang;
      loop.rotation.x = 0.45;
      gift.add(loop);
    }
  };

  // Gift cluster under the Hero Tree & near Ded Moroz
  createGiftBox(0.56, -0.22, 0.18, 0.15, 0.18, '#b81d2c', '#f5cb5c', 0.35);
  createGiftBox(0.76, -0.05, 0.15, 0.19, 0.15, '#196643', '#f5cb5c', -0.42);
  createGiftBox(1.06, -0.14, 0.17, 0.13, 0.16, '#1c448e', '#e8eef8', 0.8);
  createGiftBox(0.42, 0.02, 0.13, 0.11, 0.13, '#7b2266', '#f5cb5c', 0.15);
  createGiftBox(-0.34, 0.88, 0.14, 0.12, 0.14, '#c42231', '#f5cb5c', -0.25);
  createGiftBox(0.18, 0.52, 0.12, 0.14, 0.12, '#1f6f4a', '#e8eef8', 0.55);

  // Decorative snow-dusted boulders near cabin & path
  const rockMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#5a6270'),
    roughness: 0.92,
  });
  const rocks: [number, number, number][] = [
    [-1.25, -0.78, 0.13],
    [-1.12, -0.88, 0.09],
    [1.15, 0.82, 0.11],
  ];
  for (const [rx, rz, rr] of rocks) {
    const ry = getTerrainHeight(rx, rz);
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(rr, 1), rockMat);
    rock.scale.set(1.2, 0.75, 1.0);
    rock.position.set(rx, ry + rr * 0.35, rz);
    rock.castShadow = true;
    group.add(rock);

    const cap = new THREE.Mesh(new THREE.SphereGeometry(rr * 0.88, 10, 8), snowMat);
    cap.scale.set(1.1, 0.45, 0.95);
    cap.position.set(rx, ry + rr * 0.65, rz);
    group.add(cap);
  }

  // Tiny "2027" golden signpost near the path fork
  const sx = -0.58;
  const sz = 0.65;
  const sy = getTerrainHeight(sx, sz);
  const postMat = new THREE.MeshStandardMaterial({ color: '#4d2e18', roughness: 0.88 });
  const signPost = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.36, 8), postMat);
  signPost.position.set(sx, sy + 0.17, sz);
  group.add(signPost);

  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.09, 0.02), goldMat);
  signBoard.position.set(sx, sy + 0.31, sz);
  signBoard.rotation.y = 0.38;
  group.add(signBoard);
}

function buildSnowLantern(
  group: THREE.Group,
  snowMat: THREE.MeshStandardMaterial
): THREE.PointLight {
  const lx = 0.48;
  const lz = 0.92;
  const ly = getTerrainHeight(lx, lz);

  const lantern = new THREE.Group();
  lantern.position.set(lx, ly, lz);
  group.add(lantern);

  const ironMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#1d222b'),
    roughness: 0.45,
    metalness: 0.78,
  });

  // Base & fluted post
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.08, 10), ironMat);
  base.position.y = 0.04;
  lantern.add(base);

  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.024, 0.62, 10), ironMat);
  post.position.y = 0.36;
  post.castShadow = true;
  lantern.add(post);

  // Hexagonal glowing lantern housing
  const flameMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#fff1b8'),
    emissive: new THREE.Color('#ffb347'),
    emissiveIntensity: 2.8,
    roughness: 0.1,
  });
  const glassBox = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.042, 0.12, 6), flameMat);
  glassBox.position.y = 0.72;
  lantern.add(glassBox);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.075, 6), ironMat);
  roof.position.y = 0.815;
  lantern.add(roof);

  const roofSnow = new THREE.Mesh(new THREE.ConeGeometry(0.072, 0.04, 6), snowMat);
  roofSnow.position.y = 0.838;
  lantern.add(roofSnow);

  const light = new THREE.PointLight('#ffbe66', 2.4, 2.4, 1.6);
  light.position.y = 0.72;
  lantern.add(light);

  return light;
}

function buildSnowman(
  group: THREE.Group,
  snowMat: THREE.MeshStandardMaterial,
  goldMat: THREE.MeshStandardMaterial
) {
  const mx = 0.92;
  const mz = 0.64;
  const my = getTerrainHeight(mx, mz);

  const sm = new THREE.Group();
  sm.position.set(mx, my, mz);
  sm.rotation.y = -0.55;
  group.add(sm);

  const body1 = new THREE.Mesh(new THREE.SphereGeometry(0.13, 18, 14), snowMat);
  body1.position.y = 0.11;
  body1.castShadow = true;
  sm.add(body1);

  const body2 = new THREE.Mesh(new THREE.SphereGeometry(0.095, 16, 12), snowMat);
  body2.position.y = 0.28;
  body2.castShadow = true;
  sm.add(body2);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 12), snowMat);
  head.position.y = 0.415;
  head.castShadow = true;
  sm.add(head);

  // Festive crimson scarf
  const scarfMat = new THREE.MeshStandardMaterial({ color: '#c41e30', roughness: 0.75 });
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.018, 8, 18), scarfMat);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 0.355;
  sm.add(scarf);

  const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.11, 0.016), scarfMat);
  scarfTail.position.set(0.04, 0.29, 0.06);
  scarfTail.rotation.z = 0.2;
  sm.add(scarfTail);

  // Carrot nose
  const carrot = new THREE.Mesh(
    new THREE.ConeGeometry(0.013, 0.06, 8),
    new THREE.MeshStandardMaterial({ color: '#f26a1b', roughness: 0.6 })
  );
  carrot.rotation.x = Math.PI / 2;
  carrot.position.set(0, 0.415, 0.088);
  sm.add(carrot);

  // Coal eyes
  const coalMat = new THREE.MeshStandardMaterial({ color: '#1b1d24', roughness: 0.5 });
  for (const ex of [-0.024, 0.024]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 8), coalMat);
    eye.position.set(ex, 0.435, 0.062);
    sm.add(eye);
  }

  // Miniature festive top hat
  const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.01, 16), coalMat);
  hatBrim.position.y = 0.478;
  sm.add(hatBrim);

  const hatTop = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.055, 0.08, 16), coalMat);
  hatTop.position.y = 0.52;
  sm.add(hatTop);

  const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.016, 16), goldMat);
  hatBand.position.y = 0.49;
  sm.add(hatBand);
}
