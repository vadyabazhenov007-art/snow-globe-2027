import * as THREE from 'three';
import { createStudioEnvMap } from '../utils/textures';

export interface SceneEnvironment {
  envMap: THREE.Texture;
  keyLight: THREE.DirectionalLight;
  rimLight: THREE.DirectionalLight;
  warmFillLight: THREE.PointLight;
  backdropMesh: THREE.Mesh;
}

/**
 * Sets up the cinematic deep-midnight blue environment, HDRI reflections,
 * soft shadows, and multi-point fairytale lighting.
 */
export function setupEnvironment(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer
): SceneEnvironment {
  scene.background = new THREE.Color('#040916');
  scene.fog = new THREE.FogExp2('#050c1d', 0.032);

  const envMap = createStudioEnvMap(renderer);
  scene.environment = envMap;

  // Ambient sky/ground hemisphere fill
  const hemiLight = new THREE.HemisphereLight('#78a4ff', '#2b1b12', 0.52);
  scene.add(hemiLight);

  // Moonlight key light (upper front-left) casting soft shadows inside & onto base
  const keyLight = new THREE.DirectionalLight('#d8e8ff', 1.45);
  keyLight.position.set(-4.5, 6.8, 5.2);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 20;
  keyLight.shadow.camera.left = -4.2;
  keyLight.shadow.camera.right = 4.2;
  keyLight.shadow.camera.top = 4.2;
  keyLight.shadow.camera.bottom = -4.5;
  keyLight.shadow.bias = -0.0006;
  keyLight.shadow.normalBias = 0.02;
  scene.add(keyLight);

  // Cool silver-blue back rim light to sculpt glass silhouette & snow edges
  const rimLight = new THREE.DirectionalLight('#8abfff', 1.2);
  rimLight.position.set(3.2, 4.4, -5.8);
  scene.add(rimLight);

  // Warm golden front-right fill so brass plaque and Santa's crimson coat glow warmly
  const warmFillLight = new THREE.PointLight('#ffbf69', 5.2, 16, 1.45);
  warmFillLight.position.set(3.8, 0.6, 4.8);
  scene.add(warmFillLight);

  // Subtle low golden spotlight illuminating the brass plaque & wood moldings
  const plaqueLight = new THREE.SpotLight('#ffd68a', 9.5, 11, Math.PI / 4, 0.72, 1.3);
  plaqueLight.position.set(0, -1.6, 5.8);
  plaqueLight.target.position.set(0, -2.95, 1.8);
  scene.add(plaqueLight);
  scene.add(plaqueLight.target);

  // Atmospheric radial twilight dome / backdrop gradient behind the globe
  const backdropGeo = new THREE.SphereGeometry(32, 32, 24);
  const backdropMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTopColor: { value: new THREE.Color('#030712') },
      uMidColor: { value: new THREE.Color('#0b1b3a') },
      uGlowColor: { value: new THREE.Color('#28201e') },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uGlowColor;
      varying vec3 vWorldPos;
      void main() {
        vec3 dir = normalize(vWorldPos);
        float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 col = mix(uMidColor, uTopColor, smoothstep(0.35, 0.92, h));
        float horizonGlow = exp(-abs(dir.y + 0.1) * 5.2);
        col += uGlowColor * horizonGlow * 0.45;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const backdropMesh = new THREE.Mesh(backdropGeo, backdropMat);
  scene.add(backdropMesh);

  return {
    envMap,
    keyLight,
    rimLight,
    warmFillLight,
    backdropMesh,
  };
}
