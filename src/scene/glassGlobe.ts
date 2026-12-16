import * as THREE from 'three';

export const GLOBE_OUTER_RADIUS = 2.65;
export const GLOBE_INNER_RADIUS = 2.52;

export interface GlassGlobeResult {
  glassMesh: THREE.Mesh;
  fresnelShell: THREE.Mesh;
  hitProxy: THREE.Mesh;
  update: (elapsed: number) => void;
}

/**
 * Builds the realistic optical glass dome (with physical refraction, clearcoat,
 * envMap reflections, and a delicate Fresnel specular rim overlay).
 */
export function createGlassGlobe(parent: THREE.Group): GlassGlobeResult {
  // Cut the bottom of the sphere cleanly where it seats into the brass collar (y = -2.02)
  const phiLength = Math.acos(-2.02 / GLOBE_OUTER_RADIUS);

  const glassGeo = new THREE.SphereGeometry(
    GLOBE_OUTER_RADIUS,
    72,
    56,
    0,
    Math.PI * 2,
    0,
    phiLength
  );

  // Physical glass shell for genuine IOR refraction of the diorama & collar
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#f4f9ff'),
    transmission: 0.96,
    opacity: 1,
    transparent: false,
    roughness: 0.035,
    metalness: 0.0,
    ior: 1.5,
    thickness: 0.48,
    attenuationColor: new THREE.Color('#dcecff'),
    attenuationDistance: 12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    specularIntensity: 1.0,
    specularColor: new THREE.Color('#ffffff'),
    envMapIntensity: 1.85,
    depthWrite: false, // Allows internal transparent snowflakes to depth-test against diorama, not glass shell
  });

  const glassMesh = new THREE.Mesh(glassGeo, glassMat);
  glassMesh.renderOrder = 1;
  parent.add(glassMesh);

  // Outer Fresnel & Studio Reflection Shell rendered AFTER snow particles so
  // the curved glass glints visibly sit in front of the swirling snowflakes.
  const fresnelGeo = new THREE.SphereGeometry(
    GLOBE_OUTER_RADIUS + 0.004,
    64,
    48,
    0,
    Math.PI * 2,
    0,
    phiLength
  );

  const fresnelMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uRimCool: { value: new THREE.Color('#8bc4ff') },
      uRimWarm: { value: new THREE.Color('#ffd384') },
    },
    vertexShader: `
      varying vec3 vNormalWorld;
      varying vec3 vViewDir;
      varying vec3 vWorldPos;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vNormalWorld = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uRimCool;
      uniform vec3 uRimWarm;
      varying vec3 vNormalWorld;
      varying vec3 vViewDir;
      varying vec3 vWorldPos;

      void main() {
        vec3 N = normalize(vNormalWorld);
        vec3 V = normalize(vViewDir);
        float ndotv = clamp(dot(N, V), 0.0, 1.0);

        // Crisp double-edge glass rim fresnel
        float fresnel = pow(1.0 - ndotv, 3.8);
        float sharpRim = pow(1.0 - ndotv, 7.5);

        // Warm-to-cool dual studio tint along rim
        float warmSide = smoothstep(-0.6, 0.8, vWorldPos.x * 0.45 - vWorldPos.y * 0.35);
        vec3 rimColor = mix(uRimCool, uRimWarm, warmSide * 0.65);

        // Sweeping curved studio softbox highlight (upper left & upper right)
        vec3 R = reflect(-V, N);
        vec3 light1 = normalize(vec3(-0.48, 0.65, 0.58));
        vec3 light2 = normalize(vec3(0.62, 0.48, 0.62));
        float spec1 = pow(max(dot(R, light1), 0.0), 48.0) * 0.55;
        float spec2 = pow(max(dot(R, light2), 0.0), 36.0) * 0.35;

        // Subtle curved arc reflection near top-left glass dome
        float arcMask = smoothstep(0.45, 0.92, dot(N, normalize(vec3(-0.42, 0.72, 0.55))));
        float arcHighlight = pow(arcMask, 6.0) * 0.12;

        vec3 col = rimColor * (fresnel * 0.28 + sharpRim * 0.48)
                 + vec3(0.92, 0.96, 1.0) * spec1
                 + vec3(1.0, 0.86, 0.62) * spec2
                 + vec3(0.95, 0.98, 1.0) * arcHighlight;

        float alpha = clamp(fresnel * 0.45 + spec1 + spec2 + arcHighlight, 0.0, 0.85);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const fresnelShell = new THREE.Mesh(fresnelGeo, fresnelMat);
  fresnelShell.renderOrder = 10;
  parent.add(fresnelShell);

  // Invisible hit proxy sphere for reliable click/tap raycasting
  const hitProxy = new THREE.Mesh(
    new THREE.SphereGeometry(GLOBE_OUTER_RADIUS, 24, 18),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  parent.add(hitProxy);

  const update = (elapsed: number) => {
    fresnelMat.uniforms.uTime.value = elapsed;
  };

  return { glassMesh, fresnelShell, hitProxy, update };
}
