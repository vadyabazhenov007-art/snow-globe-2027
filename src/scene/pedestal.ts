import * as THREE from 'three';
import { createGoldPlaqueTextures, createWalnutTextures } from '../utils/textures';

export interface PedestalResult {
  group: THREE.Group;
  tabletop: THREE.Mesh;
}

/**
 * Builds the turned walnut-wood pedestal with brushed gold filigree rings,
 * a curved embossed gold plaque ("С Новым 2027 годом!"), and a soft-reflective tabletop.
 */
export function createPedestal(scene: THREE.Scene): PedestalResult {
  const group = new THREE.Group();

  const walnutTex = createWalnutTextures();
  const woodMat = new THREE.MeshStandardMaterial({
    map: walnutTex.map,
    bumpMap: walnutTex.bumpMap,
    bumpScale: 0.02,
    roughness: 0.36,
    metalness: 0.05,
    envMapIntensity: 0.9,
  });

  const goldMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#dfa843'),
    roughness: 0.3,
    metalness: 0.86,
    envMapIntensity: 1.15,
  });

  const darkBrassMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#9a6b25'),
    roughness: 0.34,
    metalness: 0.86,
    envMapIntensity: 1.3,
  });

  // 1. Turned Wooden Base Profile (ordered bottom-to-top so LatheGeometry normals face outward)
  const woodProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -3.65),
    new THREE.Vector2(2.56, -3.65),
    new THREE.Vector2(2.56, -3.57),
    new THREE.Vector2(2.48, -3.49),
    new THREE.Vector2(2.40, -3.38),
    new THREE.Vector2(2.26, -3.26), // lower plaque ledge
    new THREE.Vector2(2.20, -2.98), // plaque waist center
    new THREE.Vector2(2.14, -2.72), // upper plaque ledge
    new THREE.Vector2(2.04, -2.62),
    new THREE.Vector2(1.87, -2.51),
    new THREE.Vector2(1.94, -2.42),
    new THREE.Vector2(1.88, -2.31),
    new THREE.Vector2(1.78, -2.26),
    new THREE.Vector2(0.0, -2.26),
  ];

  const woodGeo = new THREE.LatheGeometry(woodProfile, 96);
  woodGeo.computeVertexNormals();
  const woodMesh = new THREE.Mesh(woodGeo, woodMat);
  woodMesh.castShadow = true;
  woodMesh.receiveShadow = true;
  group.add(woodMesh);

  // 2. Ornate Brass Neck Collar where the Glass Globe seats (ordered bottom-to-top for outward normals)
  const collarProfile: THREE.Vector2[] = [
    new THREE.Vector2(1.58, -2.28),
    new THREE.Vector2(1.80, -2.28),
    new THREE.Vector2(1.87, -2.24),
    new THREE.Vector2(1.85, -2.18),
    new THREE.Vector2(1.75, -2.12),
    new THREE.Vector2(1.80, -2.06),
    new THREE.Vector2(1.73, -2.01),
    new THREE.Vector2(1.56, -2.01),
  ];
  const collarGeo = new THREE.LatheGeometry(collarProfile, 96);
  const collarMesh = new THREE.Mesh(collarGeo, goldMat);
  collarMesh.castShadow = true;
  collarMesh.receiveShadow = true;
  group.add(collarMesh);

  // Beaded filigree pearls around the brass collar
  const beadGeo = new THREE.SphereGeometry(0.036, 12, 10);
  const beadCount = 56;
  const beadMesh = new THREE.InstancedMesh(beadGeo, goldMat, beadCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < beadCount; i++) {
    const a = (i / beadCount) * Math.PI * 2;
    dummy.position.set(Math.cos(a) * 1.815, -2.14, Math.sin(a) * 1.815);
    dummy.updateMatrix();
    beadMesh.setMatrixAt(i, dummy.matrix);
  }
  beadMesh.castShadow = true;
  group.add(beadMesh);

  // Additional fine gold trim rings along the wooden moldings
  const trimSpecs = [
    { r: 1.945, tube: 0.02, y: -2.42 },
    { r: 2.13, tube: 0.018, y: -2.69 },
    { r: 2.34, tube: 0.022, y: -3.33 },
    { r: 2.555, tube: 0.024, y: -3.57 },
  ];
  for (const spec of trimSpecs) {
    const ringGeo = new THREE.TorusGeometry(spec.r, spec.tube, 14, 96);
    ringGeo.rotateX(Math.PI / 2);
    const ring = new THREE.Mesh(ringGeo, goldMat);
    ring.position.y = spec.y;
    ring.castShadow = true;
    group.add(ring);
  }

  // 3. Curved Embossed Gold Plaque: «С Новым 2027 годом!»
  const plaqueTex = createGoldPlaqueTextures();
  const plaqueAngle = 1.06; // ~60.7 deg arc facing +Z
  const plaqueStart = -plaqueAngle / 2;
  const plaqueHeight = 0.5;
  const plaqueTopR = 2.155;
  const plaqueBottomR = 2.265;

  // Backing dark-brass bevel plate slightly wider than the engraved face
  const frameGeo = new THREE.CylinderGeometry(
    plaqueTopR - 0.004,
    plaqueBottomR - 0.004,
    plaqueHeight + 0.045,
    48,
    1,
    true,
    plaqueStart - 0.025,
    plaqueAngle + 0.05
  );
  const frameMesh = new THREE.Mesh(frameGeo, darkBrassMat);
  frameMesh.position.y = -2.99;
  group.add(frameMesh);

  // Main engraved plaque surface
  const plaqueGeo = new THREE.CylinderGeometry(
    plaqueTopR + 0.006,
    plaqueBottomR + 0.006,
    plaqueHeight,
    48,
    1,
    true,
    plaqueStart,
    plaqueAngle
  );
  const plaqueMat = new THREE.MeshStandardMaterial({
    map: plaqueTex.map,
    bumpMap: plaqueTex.bumpMap,
    bumpScale: 0.024,
    roughnessMap: plaqueTex.roughnessMap,
    roughness: 0.85,
    metalness: 0.88,
    envMapIntensity: 1.55,
  });
  const plaqueMesh = new THREE.Mesh(plaqueGeo, plaqueMat);
  plaqueMesh.position.y = -2.99;
  group.add(plaqueMesh);

  // 4 corner brass rivets on the plaque
  const rivetGeo = new THREE.SphereGeometry(0.024, 12, 10);
  const rivetAngles = [plaqueStart + 0.045, -plaqueStart - 0.045];
  const rivetHeights = [
    { y: -2.79, r: plaqueTopR + 0.02 },
    { y: -3.19, r: plaqueBottomR + 0.006 },
  ];
  for (const ang of rivetAngles) {
    for (const rh of rivetHeights) {
      const rivet = new THREE.Mesh(rivetGeo, goldMat);
      rivet.position.set(Math.sin(ang) * rh.r, rh.y, Math.cos(ang) * rh.r);
      group.add(rivet);
    }
  }

  scene.add(group);

  // 4. Dark reflective tabletop surface with radial midnight fade
  const tableGeo = new THREE.CircleGeometry(18, 64);
  tableGeo.rotateX(-Math.PI / 2);
  const tableMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#050b18'),
    roughness: 0.64,
    metalness: 0.08,
    envMapIntensity: 0.35,
    transparent: true,
  });
  tableMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec3 vTablePos;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vTablePos = position;`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec3 vTablePos;`
      )
      .replace(
        '#include <dithering_fragment>',
        `#include <dithering_fragment>
         float dist = length(vTablePos.xz);
         float fade = 1.0 - smoothstep(4.2, 15.5, dist);
         gl_FragColor.a *= fade;`
      );
  };

  const tabletop = new THREE.Mesh(tableGeo, tableMat);
  tabletop.position.y = -3.652;
  tabletop.receiveShadow = true;
  scene.add(tabletop);

  // Soft contact shadow ring right beneath the pedestal
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 256;
  shadowCanvas.height = 256;
  const sctx = shadowCanvas.getContext('2d')!;
  const sgrad = sctx.createRadialGradient(128, 128, 42, 128, 128, 126);
  sgrad.addColorStop(0, 'rgba(0, 0, 0, 0.85)');
  sgrad.addColorStop(0.55, 'rgba(0, 0, 0, 0.42)');
  sgrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  sctx.fillStyle = sgrad;
  sctx.fillRect(0, 0, 256, 256);

  const contactTex = new THREE.CanvasTexture(shadowCanvas);
  const contactGeo = new THREE.PlaneGeometry(7.2, 7.2);
  contactGeo.rotateX(-Math.PI / 2);
  const contactMat = new THREE.MeshBasicMaterial({
    map: contactTex,
    transparent: true,
    depthWrite: false,
  });
  const contactShadow = new THREE.Mesh(contactGeo, contactMat);
  contactShadow.position.y = -3.648;
  scene.add(contactShadow);

  return { group, tabletop };
}
