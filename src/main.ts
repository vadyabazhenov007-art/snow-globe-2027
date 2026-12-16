import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

import { setupEnvironment } from './scene/environment';
import { createPedestal } from './scene/pedestal';
import { createDiorama } from './scene/diorama';
import { createGlassGlobe } from './scene/glassGlobe';
import { createSnowAndMagic } from './scene/snowAndMagic';
import { HolidayAudio } from './audio/holidayAudio';

type CameraPresetKey = 'overview' | 'santa' | 'cabin' | 'tree';

interface CameraPreset {
  position: THREE.Vector3;
  target: THREE.Vector3;
}

const CAMERA_PRESETS_DESKTOP: Record<CameraPresetKey, CameraPreset> = {
  overview: {
    position: new THREE.Vector3(0.0, 0.25, 11.4),
    target: new THREE.Vector3(0.0, -1.08, 0.0),
  },
  santa: {
    position: new THREE.Vector3(0.18, -0.22, 3.85),
    target: new THREE.Vector3(-0.12, -0.58, 0.62),
  },
  cabin: {
    position: new THREE.Vector3(-1.45, 0.15, 3.95),
    target: new THREE.Vector3(-0.78, -0.52, -0.35),
  },
  tree: {
    position: new THREE.Vector3(2.25, 0.35, 3.85),
    target: new THREE.Vector3(0.85, -0.15, -0.4),
  },
};

const CAMERA_PRESETS_MOBILE: Record<CameraPresetKey, CameraPreset> = {
  overview: {
    position: new THREE.Vector3(0.0, 0.45, 15.6),
    target: new THREE.Vector3(0.0, -1.25, 0.0),
  },
  santa: {
    position: new THREE.Vector3(0.18, -0.18, 4.65),
    target: new THREE.Vector3(-0.12, -0.58, 0.62),
  },
  cabin: {
    position: new THREE.Vector3(-1.65, 0.2, 4.75),
    target: new THREE.Vector3(-0.78, -0.52, -0.35),
  },
  tree: {
    position: new THREE.Vector3(2.5, 0.4, 4.65),
    target: new THREE.Vector3(0.85, -0.15, -0.4),
  },
};

function bootstrap(): void {
  const container = document.getElementById('canvas-wrap');
  if (!container) return;

  const isMobile = window.innerWidth <= 768 || 'ontouchstart' in window;
  const presets = isMobile ? CAMERA_PRESETS_MOBILE : CAMERA_PRESETS_DESKTOP;

  // 1. Renderer
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobile ? 1.75 : 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  // 2. Scene & Camera
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(
    42,
    window.innerWidth / window.innerHeight,
    0.1,
    100
  );
  // Start slightly zoomed out for a cinematic intro glide
  camera.position.copy(presets.overview.position).multiplyScalar(1.22);

  // 3. OrbitControls (360-degree rotation + smooth zoom)
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.055;
  controls.enablePan = false;
  controls.rotateSpeed = 0.72;
  controls.zoomSpeed = 0.85;
  controls.minDistance = 3.2;
  controls.maxDistance = 18.0;
  controls.minPolarAngle = 0.28;
  controls.maxPolarAngle = Math.PI * 0.56;
  controls.target.copy(presets.overview.target);
  controls.update();

  // 4. Environment, Pedestal, Diorama, Glass Globe, Snow & Magic
  setupEnvironment(scene, renderer);
  createPedestal(scene);

  // Globe Assembly pivots softly around the brass collar neck when shaken
  const globePivot = new THREE.Group();
  globePivot.position.set(0, -2.14, 0);
  scene.add(globePivot);

  const globeGroup = new THREE.Group();
  globeGroup.position.set(0, 2.14, 0);
  globePivot.add(globeGroup);

  const diorama = createDiorama(globeGroup);
  const glassGlobe = createGlassGlobe(globeGroup);
  const snowMagic = createSnowAndMagic(
    globeGroup,
    scene,
    diorama.chimneyTip,
    diorama.getTerrainHeight,
    isMobile
  );

  // 5. Post-processing (Subtle Cinematic Bloom + OutputPass)
  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(Math.min(window.devicePixelRatio, isMobile ? 1.5 : 2));
  composer.setSize(window.innerWidth, window.innerHeight);

  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    0.26, // crisp fairytale glow only on true emissives
    0.45, // tight halo radius
    1.18  // high threshold so snow stays crisp and never milky
  );
  composer.addPass(bloomPass);

  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  // 6. Audio Controller
  const audio = new HolidayAudio();
  const musicBtn = document.getElementById('music-btn') as HTMLButtonElement | null;
  const musicLabel = document.getElementById('music-label');

  const syncMusicUI = (active: boolean) => {
    if (musicBtn) {
      musicBtn.setAttribute('aria-pressed', active ? 'true' : 'false');
    }
    if (musicLabel) {
      musicLabel.textContent = active ? 'Музыка: вкл' : 'Музыка: выкл';
    }
  };

  musicBtn?.addEventListener('click', async () => {
    const active = await audio.toggle();
    syncMusicUI(active);
  });

  // 7. Camera Preset Smooth Interpolation
  let activeTransition: {
    targetPos: THREE.Vector3;
    targetLook: THREE.Vector3;
  } | null = {
    targetPos: presets.overview.position.clone(),
    targetLook: presets.overview.target.clone(),
  };

  const presetButtons = Array.from(
    document.querySelectorAll<HTMLButtonElement>('.preset-btn')
  );

  const selectPreset = (key: CameraPresetKey) => {
    const p = presets[key];
    activeTransition = {
      targetPos: p.position.clone(),
      targetLook: p.target.clone(),
    };
    presetButtons.forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.preset === key);
    });
  };

  presetButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = (btn.dataset.preset || 'overview') as CameraPresetKey;
      selectPreset(key);
    });
  });

  // Cancel preset tween immediately if user starts manual drag/zoom
  controls.addEventListener('start', () => {
    activeTransition = null;
  });

  // Smooth zoom button controls
  const zoomBy = (factor: number) => {
    activeTransition = null;
    const offset = camera.position.clone().sub(controls.target);
    const nextLen = THREE.MathUtils.clamp(
      offset.length() * factor,
      controls.minDistance,
      controls.maxDistance
    );
    offset.setLength(nextLen);
    camera.position.copy(controls.target).add(offset);
  };

  document.getElementById('zoom-in-btn')?.addEventListener('click', () => zoomBy(0.82));
  document.getElementById('zoom-out-btn')?.addEventListener('click', () => zoomBy(1.22));

  // 8. Globe Shake Interaction (Click/Tap on Globe OR Shake Button)
  let wobbleTimer = 0;
  let wobbleDirX = 1;
  let wobbleDirZ = 1;

  const performShake = () => {
    snowMagic.triggerShake(1.05);
    wobbleTimer = 1.0;
    wobbleDirX = (Math.random() > 0.5 ? 1 : -1) * (0.7 + Math.random() * 0.4);
    wobbleDirZ = (Math.random() > 0.5 ? 1 : -1) * (0.7 + Math.random() * 0.4);
    audio.playShakeChime();
  };

  document.getElementById('shake-btn')?.addEventListener('click', performShake);

  // Raycasting click-vs-drag detection on the 3D globe
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let downX = 0;
  let downY = 0;

  renderer.domElement.addEventListener('pointerdown', (ev) => {
    downX = ev.clientX;
    downY = ev.clientY;
  });

  renderer.domElement.addEventListener('pointerup', (ev) => {
    const moveDist = Math.hypot(ev.clientX - downX, ev.clientY - downY);
    if (moveDist > 7) return; // Was a drag-rotate, not a tap/click

    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;

    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObject(glassGlobe.hitProxy, false);
    if (hits.length > 0) {
      performShake();
    }
  });

  // 9. Responsive Resize
  const onResize = () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
    bloomPass.resolution.set(w, h);
  };
  window.addEventListener('resize', onResize);

  // 10. Animation Loop
  const clock = new THREE.Clock();
  let firstFrameRendered = false;

  const animate = () => {
    requestAnimationFrame(animate);

    const dt = clock.getDelta();
    const elapsed = clock.elapsedTime;

    // Smooth camera preset glide
    if (activeTransition) {
      const alpha = 1 - Math.exp(-dt * 4.2);
      camera.position.lerp(activeTransition.targetPos, alpha);
      controls.target.lerp(activeTransition.targetLook, alpha);
      if (
        camera.position.distanceTo(activeTransition.targetPos) < 0.015 &&
        controls.target.distanceTo(activeTransition.targetLook) < 0.015
      ) {
        activeTransition = null;
      }
    }

    // Physical spring wobble on globe when shaken
    if (wobbleTimer > 0) {
      wobbleTimer = Math.max(0, wobbleTimer - dt * 0.95);
      const decay = wobbleTimer * wobbleTimer;
      const osc = Math.sin((1 - wobbleTimer) * Math.PI * 6.5);
      globePivot.rotation.z = osc * decay * 0.055 * wobbleDirZ;
      globePivot.rotation.x = Math.cos((1 - wobbleTimer) * Math.PI * 5.2) * decay * 0.038 * wobbleDirX;
    } else {
      globePivot.rotation.z = 0;
      globePivot.rotation.x = 0;
    }

    diorama.update(elapsed);
    glassGlobe.update(elapsed);
    snowMagic.update(dt, elapsed);
    controls.update();

    composer.render();

    if (!firstFrameRendered) {
      firstFrameRendered = true;
      const loader = document.getElementById('loader');
      loader?.classList.add('is-hidden');
    }
  };

  animate();
}

bootstrap();
