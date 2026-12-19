import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ASTEROID_BELT_SPEC,
  BASE_DAYS_PER_SECOND,
  CelestialSelection,
  MoonSpec,
  PlanetSpec,
  SOLAR_SYSTEM_PLANETS,
  SUN_META,
  computePlanetPosition,
  computeVisualSpinRateRadPerSec,
  sampleOrbitCurvePoints,
} from './solarSystemData';
import {
  generateEarthTextures,
  generateJupiterTexture,
  generateMarsTextures,
  generateMercuryTextures,
  generateMoonTextures,
  generateNeptuneTexture,
  generateRingTexture,
  generateSaturnTexture,
  generateSunTexture,
  generateUranusTexture,
  generateVenusTexture,
} from './proceduralTextures';

interface SpaceSceneProps {
  /** Scroll fraction (0 at top hero, increases downward) for cinematic parallax */
  scrollRef: React.MutableRefObject<number>;
  /** Reduced motion override from Settings or system preference */
  reducedMotion: boolean;
  /** Compact mode when viewing inner pages so the 3D field acts as quiet ambient backdrop */
  ambientMode: boolean;
  /** Full-screen interactive Solar System Observatory mode */
  observatoryMode?: boolean;
  /** Simulation speed multiplier (1x = 1 Earth yr / 18s, strictly preserves Keplerian ratios) */
  speedMultiplier?: number;
  /** Pause orbital revolution */
  paused?: boolean;
  /** Currently selected Sun, planet, or moon */
  selectedBody?: CelestialSelection | null;
  /** Fired when user clicks directly on the Sun, any planet, or any moon in 3D */
  onSelectBody?: (selection: CelestialSelection) => void;
  /** Incremented to smoothly reset observatory camera view */
  resetCameraSignal?: number;
}

// Reusable scratch math objects allocated once outside animation loop (zero GC)
const _tmpPos = { x: 0, y: 0, z: 0 };
const _targetLook = new THREE.Vector3();
const _smoothLook = new THREE.Vector3();
const _camGoal = new THREE.Vector3();
const _focusWorldPos = new THREE.Vector3();
const _earthToSunDir = new THREE.Vector3();
const _invEarthQuat = new THREE.Quaternion();
const _raycaster = new THREE.Raycaster();
const _pointerNdc = new THREE.Vector2();

function detectSoftwareGl(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function isWebGLSupported(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch {
    return false;
  }
}

function createRadialRingGeometry(innerR: number, outerR: number, thetaSegments = 128): THREE.BufferGeometry {
  const geo = new THREE.RingGeometry(innerR, outerR, thetaSegments, 1);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  const span = Math.max(outerR - innerR, 1e-5);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const r = Math.sqrt(x * x + y * y);
    uv.setXY(i, (r - innerR) / span, 0.5);
  }
  uv.needsUpdate = true;
  return geo;
}

function createSunGlowTexture(): HTMLCanvasElement {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0.0, 'rgba(255, 250, 224, 0.95)');
  grad.addColorStop(0.16, 'rgba(255, 214, 130, 0.72)');
  grad.addColorStop(0.38, 'rgba(255, 148, 56, 0.28)');
  grad.addColorStop(0.68, 'rgba(186, 86, 28, 0.08)');
  grad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return canvas;
}

function createOrbitalSatellite(): THREE.Group {
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    metalness: 0.85,
    roughness: 0.28,
  });
  const foilMat = new THREE.MeshStandardMaterial({
    color: 0xd4a559,
    metalness: 0.9,
    roughness: 0.34,
  });
  const panelMat = new THREE.MeshStandardMaterial({
    color: 0x162b4d,
    metalness: 0.65,
    roughness: 0.22,
    emissive: 0x0b1a33,
    emissiveIntensity: 0.5,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.72,
    roughness: 0.62,
  });

  const bus = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.022, 8), foilMat);
  group.add(bus);

  const sensorCap = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.01, 0.007, 10), darkMat);
  sensorCap.position.y = 0.014;
  group.add(sensorCap);

  const dish = new THREE.Mesh(
    new THREE.SphereGeometry(0.011, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.42),
    bodyMat
  );
  dish.rotation.x = Math.PI;
  dish.position.set(0, -0.019, 0);
  group.add(dish);

  const feed = new THREE.Mesh(new THREE.CylinderGeometry(0.001, 0.0015, 0.012, 6), darkMat);
  feed.position.set(0, -0.014, 0);
  group.add(feed);

  const wingGeo = new THREE.BoxGeometry(0.048, 0.0016, 0.016);
  const leftWing = new THREE.Mesh(wingGeo, panelMat);
  leftWing.position.set(-0.038, 0, 0);
  group.add(leftWing);

  const rightWing = new THREE.Mesh(wingGeo, panelMat);
  rightWing.position.set(0.038, 0, 0);
  group.add(rightWing);

  const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.0016, 0.0016, 0.084, 6), bodyMat);
  boom.rotation.z = Math.PI / 2;
  group.add(boom);

  return group;
}

function isInteractiveUiTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el || typeof el.closest !== 'function') return false;
  return Boolean(
    el.closest('button, a, input, select, textarea, label, header, nav, footer, [data-observatory-ui], .orbit-panel, [role="dialog"]')
  );
}

interface MoonRuntime {
  spec: MoonSpec;
  pivot: THREE.Group;
  mesh: THREE.Mesh;
}

interface PlanetRuntime {
  spec: PlanetSpec;
  root: THREE.Group;
  tiltGroup: THREE.Group;
  bodyMesh: THREE.Mesh;
  cloudMesh?: THREE.Mesh;
  nightMat?: THREE.ShaderMaterial;
  atmosMat?: THREE.ShaderMaterial;
  orbitLineMat: THREE.LineBasicMaterial;
  spinRateRadPerSec: number;
  moons: MoonRuntime[];
  satPivot?: THREE.Group;
}

export const SpaceScene: React.FC<SpaceSceneProps> = ({
  scrollRef,
  reducedMotion,
  ambientMode,
  observatoryMode = false,
  speedMultiplier = 1,
  paused = false,
  selectedBody = null,
  onSelectBody,
  resetCameraSignal = 0,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const reducedMotionRef = useRef(reducedMotion);
  const ambientModeRef = useRef(ambientMode);
  const observatoryModeRef = useRef(observatoryMode);
  const speedMultiplierRef = useRef(speedMultiplier);
  const pausedRef = useRef(paused);
  const selectedBodyRef = useRef<CelestialSelection | null>(selectedBody);
  const onSelectBodyRef = useRef(onSelectBody);
  const orbitAnglesRef = useRef({ azimuth: 0.34, elevation: 0.56, distance: 13.8 });
  const [fallbackActive, setFallbackActive] = useState(false);

  useEffect(() => {
    reducedMotionRef.current = reducedMotion;
  }, [reducedMotion]);

  useEffect(() => {
    ambientModeRef.current = ambientMode;
  }, [ambientMode]);

  useEffect(() => {
    observatoryModeRef.current = observatoryMode;
  }, [observatoryMode]);

  useEffect(() => {
    speedMultiplierRef.current = speedMultiplier;
  }, [speedMultiplier]);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    selectedBodyRef.current = selectedBody;
  }, [selectedBody]);

  useEffect(() => {
    onSelectBodyRef.current = onSelectBody;
  }, [onSelectBody]);

  useEffect(() => {
    if (resetCameraSignal > 0) {
      orbitAnglesRef.current = { azimuth: 0.34, elevation: 0.56, distance: 13.8 };
    }
  }, [resetCameraSignal]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    if (!isWebGLSupported()) {
      setFallbackActive(true);
      return;
    }

    const isSoftwareGl = detectSoftwareGl();
    const isMobile = window.innerWidth < 768;

    let disposed = false;
    let frameId = 0;
    const texturesToDispose: THREE.Texture[] = [];
    const trackTex = <T extends THREE.Texture>(t: T): T => {
      texturesToDispose.push(t);
      return t;
    };

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setFallbackActive(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.14;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(
      container.clientWidth || window.innerWidth,
      container.clientHeight || window.innerHeight
    );
    renderer.shadowMap.enabled = false;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.setAttribute('aria-hidden', 'true');
    renderer.domElement.setAttribute('data-testid', 'orbit-webgl-canvas');

    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
    };
    const onContextRestored = () => {
      if (!disposed) renderer.render(scene, camera);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x04060d);
    scene.fog = new THREE.FogExp2(0x04060d, 0.0075);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = trackTex(pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture);
    scene.environment = envTex;
    pmremGenerator.dispose();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const camera = new THREE.PerspectiveCamera(41, width / height, 0.05, 190);
    camera.position.set(1.2, 9.2, isMobile ? 21.0 : 16.4);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const solarSystem = new THREE.Group();
    scene.add(solarSystem);

    // Balanced heliocentric lighting so cloud bands & day/night terminators look rich and crisp
    const sunPointLight = new THREE.PointLight(0xfff1d6, 1.95, 0, 0);
    sunPointLight.position.set(0, 0, 0);
    solarSystem.add(sunPointLight);

    const hemiLight = new THREE.HemisphereLight(0x527cc7, 0x060a16, 0.14);
    scene.add(hemiLight);

    const ambientFill = new THREE.AmbientLight(0x13203b, 0.09);
    scene.add(ambientFill);

    // Dedicated raycast target list of generous invisible hit spheres for effortless clicking
    const pickables: THREE.Mesh[] = [];
    const hitProxyMat = new THREE.MeshBasicMaterial({
      visible: false,
    });
    const addHitProxy = (
      parent: THREE.Object3D,
      hitRadius: number,
      selection: CelestialSelection
    ) => {
      const proxy = new THREE.Mesh(new THREE.SphereGeometry(hitRadius, 12, 10), hitProxyMat);
      proxy.userData.selection = selection;
      parent.add(proxy);
      pickables.push(proxy);
    };

    // ─── SUN ────────────────────────────────────────────────────────────────
    const sunTex = trackTex(
      new THREE.CanvasTexture(generateSunTexture(isMobile ? 256 : 512, isMobile ? 128 : 256))
    );
    sunTex.colorSpace = THREE.SRGBColorSpace;
    sunTex.anisotropy = maxAniso;

    const sunGroup = new THREE.Group();
    solarSystem.add(sunGroup);

    const sunMesh = new THREE.Mesh(
      new THREE.SphereGeometry(SUN_META.sceneRadius, 48, 36),
      new THREE.MeshBasicMaterial({ map: sunTex })
    );
    sunGroup.add(sunMesh);
    addHitProxy(sunGroup, SUN_META.sceneRadius * 1.15, { kind: 'sun' });

    const coronaMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
      uniforms: { uTime: { value: 0 } },
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vWorldPos;
        void main() {
          vNormal = normalize(mat3(modelMatrix) * normal);
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec3 vNormal;
        varying vec3 vWorldPos;
        void main() {
          vec3 viewDir = normalize(cameraPosition - vWorldPos);
          float facing = clamp(-dot(normalize(vNormal), viewDir), 0.0, 1.0);
          float glow = pow(facing, 2.8) * smoothstep(0.0, 0.32, facing);
          float pulse = 0.94 + 0.06 * sin(uTime * 1.4 + vWorldPos.y * 4.0);
          vec3 col = mix(vec3(0.95, 0.36, 0.06), vec3(1.0, 0.84, 0.48), pow(facing, 1.6));
          gl_FragColor = vec4(col, glow * 0.72 * pulse);
        }
      `,
    });
    const coronaMesh = new THREE.Mesh(
      new THREE.SphereGeometry(SUN_META.sceneRadius * 1.65, 40, 28),
      coronaMat
    );
    sunGroup.add(coronaMesh);

    const sunGlowTex = trackTex(new THREE.CanvasTexture(createSunGlowTexture()));
    sunGlowTex.colorSpace = THREE.SRGBColorSpace;
    const sunGlowSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: sunGlowTex,
        color: 0xffd28a,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    sunGlowSprite.scale.setScalar(SUN_META.sceneRadius * 5.0);
    sunGroup.add(sunGlowSprite);

    // ─── PROCEDURAL PLANET TEXTURES ─────────────────────────────────────────
    const mercuryBundle = generateMercuryTextures(isMobile ? 192 : 256, isMobile ? 96 : 128);
    const mercuryMap = trackTex(new THREE.CanvasTexture(mercuryBundle.albedoCanvas));
    mercuryMap.colorSpace = THREE.SRGBColorSpace;
    mercuryMap.anisotropy = maxAniso;
    const mercuryBump = trackTex(new THREE.CanvasTexture(mercuryBundle.bumpCanvas));

    const venusMap = trackTex(
      new THREE.CanvasTexture(generateVenusTexture(isMobile ? 192 : 256, isMobile ? 96 : 128))
    );
    venusMap.colorSpace = THREE.SRGBColorSpace;
    venusMap.anisotropy = maxAniso;

    const earthBundle = generateEarthTextures(isMobile ? 256 : 512, isMobile ? 128 : 256);
    const earthMap = trackTex(new THREE.CanvasTexture(earthBundle.albedoCanvas));
    earthMap.colorSpace = THREE.SRGBColorSpace;
    earthMap.anisotropy = maxAniso;
    const earthRough = trackTex(new THREE.CanvasTexture(earthBundle.roughnessCanvas));
    const earthBump = trackTex(new THREE.CanvasTexture(earthBundle.bumpCanvas));
    const earthNight = trackTex(new THREE.CanvasTexture(earthBundle.nightCanvas));
    earthNight.colorSpace = THREE.SRGBColorSpace;
    const earthClouds = trackTex(new THREE.CanvasTexture(earthBundle.cloudsCanvas));
    earthClouds.colorSpace = THREE.SRGBColorSpace;

    const moonBundle = generateMoonTextures(128, 64);
    const moonMap = trackTex(new THREE.CanvasTexture(moonBundle.albedoCanvas));
    moonMap.colorSpace = THREE.SRGBColorSpace;
    const moonBump = trackTex(new THREE.CanvasTexture(moonBundle.bumpCanvas));

    const marsBundle = generateMarsTextures(isMobile ? 192 : 256, isMobile ? 96 : 128);
    const marsMap = trackTex(new THREE.CanvasTexture(marsBundle.albedoCanvas));
    marsMap.colorSpace = THREE.SRGBColorSpace;
    marsMap.anisotropy = maxAniso;
    const marsBump = trackTex(new THREE.CanvasTexture(marsBundle.bumpCanvas));

    const jupiterMap = trackTex(
      new THREE.CanvasTexture(generateJupiterTexture(isMobile ? 256 : 512, isMobile ? 128 : 256))
    );
    jupiterMap.colorSpace = THREE.SRGBColorSpace;
    jupiterMap.anisotropy = maxAniso;

    const saturnMap = trackTex(
      new THREE.CanvasTexture(generateSaturnTexture(isMobile ? 256 : 384, isMobile ? 128 : 192))
    );
    saturnMap.colorSpace = THREE.SRGBColorSpace;
    saturnMap.anisotropy = maxAniso;

    const uranusMap = trackTex(new THREE.CanvasTexture(generateUranusTexture(256, 128)));
    uranusMap.colorSpace = THREE.SRGBColorSpace;

    const neptuneMap = trackTex(new THREE.CanvasTexture(generateNeptuneTexture(256, 128)));
    neptuneMap.colorSpace = THREE.SRGBColorSpace;

    const saturnRingMap = trackTex(new THREE.CanvasTexture(generateRingTexture('saturn')));
    saturnRingMap.colorSpace = THREE.SRGBColorSpace;
    saturnRingMap.anisotropy = maxAniso;

    const uranusRingMap = trackTex(new THREE.CanvasTexture(generateRingTexture('uranus')));
    uranusRingMap.colorSpace = THREE.SRGBColorSpace;

    const jupiterRingMap = trackTex(new THREE.CanvasTexture(generateRingTexture('jupiter')));
    jupiterRingMap.colorSpace = THREE.SRGBColorSpace;

    // ─── ALL 8 PLANETS + ORBIT TRACKS + CLICKABLE MOONS ─────────────────────
    const planetRuntimes: PlanetRuntime[] = [];

    for (const spec of SOLAR_SYSTEM_PLANETS) {
      const curvePts = sampleOrbitCurvePoints(spec, 160).map(
        (p) => new THREE.Vector3(p.x, p.y, p.z)
      );
      const orbitGeo = new THREE.BufferGeometry().setFromPoints(curvePts);
      const orbitLineMat = new THREE.LineBasicMaterial({
        color: new THREE.Color(spec.accentHex),
        transparent: true,
        opacity: 0.28,
      });
      const orbitLine = new THREE.LineLoop(orbitGeo, orbitLineMat);
      solarSystem.add(orbitLine);

      const root = new THREE.Group();
      root.name = `planet-${spec.id}`;
      solarSystem.add(root);

      const tiltGroup = new THREE.Group();
      tiltGroup.rotation.z = THREE.MathUtils.degToRad(spec.axialTiltDeg);
      root.add(tiltGroup);

      const segments = spec.sceneRadius > 0.25 ? 40 : 28;
      const bodyGeo = new THREE.SphereGeometry(spec.sceneRadius, segments, Math.round(segments * 0.75));
      let bodyMat: THREE.MeshStandardMaterial;
      let cloudMesh: THREE.Mesh | undefined;
      let nightMat: THREE.ShaderMaterial | undefined;
      let atmosMat: THREE.ShaderMaterial | undefined;

      switch (spec.id) {
        case 'mercury':
          bodyMat = new THREE.MeshStandardMaterial({
            map: mercuryMap,
            bumpMap: mercuryBump,
            bumpScale: 0.015,
            roughness: 0.94,
            metalness: 0.02,
            envMapIntensity: 0.08,
          });
          break;
        case 'venus':
          bodyMat = new THREE.MeshStandardMaterial({
            map: venusMap,
            roughness: 0.82,
            metalness: 0.0,
            envMapIntensity: 0.08,
          });
          break;
        case 'earth':
          bodyMat = new THREE.MeshStandardMaterial({
            map: earthMap,
            roughnessMap: earthRough,
            roughness: 1.0,
            bumpMap: earthBump,
            bumpScale: 0.016,
            metalness: 0.06,
            envMapIntensity: 0.18,
          });
          break;
        case 'mars':
          bodyMat = new THREE.MeshStandardMaterial({
            map: marsMap,
            bumpMap: marsBump,
            bumpScale: 0.016,
            roughness: 0.92,
            metalness: 0.02,
            envMapIntensity: 0.08,
          });
          break;
        case 'jupiter':
          bodyMat = new THREE.MeshStandardMaterial({
            map: jupiterMap,
            roughness: 0.82,
            metalness: 0.0,
            envMapIntensity: 0.06,
          });
          break;
        case 'saturn':
          bodyMat = new THREE.MeshStandardMaterial({
            map: saturnMap,
            roughness: 0.84,
            metalness: 0.0,
            envMapIntensity: 0.06,
          });
          break;
        case 'uranus':
          bodyMat = new THREE.MeshStandardMaterial({
            map: uranusMap,
            roughness: 0.78,
            metalness: 0.0,
            envMapIntensity: 0.08,
          });
          break;
        case 'neptune':
          bodyMat = new THREE.MeshStandardMaterial({
            map: neptuneMap,
            roughness: 0.76,
            metalness: 0.0,
            envMapIntensity: 0.08,
          });
          break;
      }

      const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
      tiltGroup.add(bodyMesh);
      addHitProxy(root, Math.max(spec.sceneRadius * 1.45, 0.24), {
        kind: 'planet',
        planetId: spec.id,
      });

      let satPivot: THREE.Group | undefined;
      if (spec.id === 'earth') {
        cloudMesh = new THREE.Mesh(
          new THREE.SphereGeometry(spec.sceneRadius * 1.028, 32, 24),
          new THREE.MeshStandardMaterial({
            map: earthClouds,
            transparent: true,
            opacity: 0.68,
            roughness: 0.9,
            depthWrite: false,
          })
        );
        tiltGroup.add(cloudMesh);

        nightMat = new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          uniforms: {
            uNightMap: { value: earthNight },
            uSunLocalDir: { value: new THREE.Vector3(-1, 0, 0) },
          },
          vertexShader: `
            varying vec2 vUv;
            varying vec3 vNormal;
            void main() {
              vUv = uv;
              vNormal = normalize(normal);
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `,
          fragmentShader: `
            uniform sampler2D uNightMap;
            uniform vec3 uSunLocalDir;
            varying vec2 vUv;
            varying vec3 vNormal;
            void main() {
              float d = dot(normalize(vNormal), normalize(uSunLocalDir));
              float nightMask = smoothstep(0.18, -0.22, d);
              vec3 c = texture2D(uNightMap, vUv).rgb * nightMask * 0.95;
              gl_FragColor = vec4(c, max(c.r, max(c.g, c.b)));
            }
          `,
        });
        const nightMesh = new THREE.Mesh(
          new THREE.SphereGeometry(spec.sceneRadius * 1.006, 28, 20),
          nightMat
        );
        bodyMesh.add(nightMesh);

        atmosMat = new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          uniforms: { uSunWorldDir: { value: new THREE.Vector3(-1, 0, 0) } },
          vertexShader: `
            varying vec3 vWorldNormal;
            varying vec3 vWorldPos;
            void main() {
              vWorldNormal = normalize(mat3(modelMatrix) * normal);
              vec4 wp = modelMatrix * vec4(position, 1.0);
              vWorldPos = wp.xyz;
              gl_Position = projectionMatrix * viewMatrix * wp;
            }
          `,
          fragmentShader: `
            uniform vec3 uSunWorldDir;
            varying vec3 vWorldNormal;
            varying vec3 vWorldPos;
            void main() {
              vec3 viewDir = normalize(cameraPosition - vWorldPos);
              vec3 n = normalize(vWorldNormal);
              float rim = pow(clamp(1.0 - max(dot(viewDir, n), 0.0), 0.0, 1.0), 2.8);
              float lit = smoothstep(-0.35, 0.75, dot(n, normalize(uSunWorldDir)));
              vec3 col = mix(vec3(0.24, 0.34, 0.72), vec3(0.36, 0.72, 1.0), lit);
              gl_FragColor = vec4(col, rim * (0.25 + lit * 0.65));
            }
          `,
        });
        const atmosMesh = new THREE.Mesh(
          new THREE.SphereGeometry(spec.sceneRadius * 1.08, 28, 20),
          atmosMat
        );
        root.add(atmosMesh);

        satPivot = new THREE.Group();
        satPivot.rotation.set(0.35, 0, 0.45);
        const sat = createOrbitalSatellite();
        sat.position.set(spec.sceneRadius * 1.48, 0, 0);
        satPivot.add(sat);
        root.add(satPivot);
      }

      if (spec.ring) {
        const ringMap =
          spec.ring.variant === 'saturn'
            ? saturnRingMap
            : spec.ring.variant === 'uranus'
              ? uranusRingMap
              : jupiterRingMap;
        const ringGeo = createRadialRingGeometry(
          spec.sceneRadius * spec.ring.innerScale,
          spec.sceneRadius * spec.ring.outerScale,
          spec.ring.variant === 'saturn' ? 128 : 96
        );
        const ringMat = new THREE.MeshStandardMaterial({
          map: ringMap,
          transparent: true,
          side: THREE.DoubleSide,
          roughness: 0.9,
          metalness: 0.0,
          envMapIntensity: 0.08,
          depthWrite: false,
          opacity: spec.ring.variant === 'saturn' ? 0.96 : spec.ring.variant === 'uranus' ? 0.68 : 0.45,
        });
        const ringMesh = new THREE.Mesh(ringGeo, ringMat);
        ringMesh.rotation.x = Math.PI / 2;
        tiltGroup.add(ringMesh);
      }

      // Clickable moons with subtle local orbit ring
      const moons: MoonRuntime[] = [];
      if (spec.moons) {
        for (const m of spec.moons) {
          const incline = new THREE.Group();
          incline.rotation.x = THREE.MathUtils.degToRad(m.inclinationDeg);
          root.add(incline);

          // Delicate hair-thin moon orbit track
          const mOrbitPts: THREE.Vector3[] = [];
          for (let k = 0; k < 48; k++) {
            const a = (k / 48) * Math.PI * 2;
            mOrbitPts.push(new THREE.Vector3(Math.cos(a) * m.orbitRadius, 0, Math.sin(a) * m.orbitRadius));
          }
          const mOrbitLine = new THREE.LineLoop(
            new THREE.BufferGeometry().setFromPoints(mOrbitPts),
            new THREE.LineBasicMaterial({
              color: new THREE.Color(m.colorHex),
              transparent: true,
              opacity: 0.22,
            })
          );
          incline.add(mOrbitLine);

          const pivot = new THREE.Group();
          pivot.rotation.y = m.initialAngleRad;
          incline.add(pivot);

          const mMesh = new THREE.Mesh(
            new THREE.SphereGeometry(m.radius, 18, 14),
            m.id === 'moon'
              ? new THREE.MeshStandardMaterial({
                  map: moonMap,
                  bumpMap: moonBump,
                  bumpScale: 0.01,
                  roughness: 0.92,
                  metalness: 0.04,
                  envMapIntensity: 0.08,
                })
              : new THREE.MeshStandardMaterial({
                  color: new THREE.Color(m.colorHex),
                  roughness: 0.86,
                  metalness: 0.04,
                  envMapIntensity: 0.08,
                })
          );
          mMesh.position.set(m.orbitRadius, 0, 0);
          pivot.add(mMesh);

          // Generous invisible click sphere on each moon so clicking moving moons is effortless
          addHitProxy(mMesh, Math.max(m.radius * 3.1, 0.14), {
            kind: 'moon',
            planetId: spec.id,
            moonId: m.id,
          });

          moons.push({ spec: m, pivot, mesh: mMesh });
        }
      }

      computePlanetPosition(spec, 0, _tmpPos);
      root.position.set(_tmpPos.x, _tmpPos.y, _tmpPos.z);

      planetRuntimes.push({
        spec,
        root,
        tiltGroup,
        bodyMesh,
        cloudMesh,
        nightMat,
        atmosMat,
        orbitLineMat,
        spinRateRadPerSec: computeVisualSpinRateRadPerSec(spec.rotationPeriodDays),
        moons,
        satPivot,
      });
    }

    // ─── MAIN ASTEROID BELT ─────────────────────────────────────────────────
    const beltGroup = new THREE.Group();
    solarSystem.add(beltGroup);

    const asteroidCount = isMobile
      ? ASTEROID_BELT_SPEC.countMobile
      : ASTEROID_BELT_SPEC.countDesktop;
    const asteroidGeo = new THREE.DodecahedronGeometry(0.022, 0);
    const asteroidMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.94,
      metalness: 0.08,
      envMapIntensity: 0.08,
    });
    const asteroidBelt = new THREE.InstancedMesh(asteroidGeo, asteroidMat, asteroidCount);

    let seed = 88421;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967295;
    };

    const dummy = new THREE.Object3D();
    const asteroidColor = new THREE.Color();
    for (let i = 0; i < asteroidCount; i++) {
      const a = rand() * Math.PI * 2;
      const r =
        ASTEROID_BELT_SPEC.innerRadius +
        rand() * (ASTEROID_BELT_SPEC.outerRadius - ASTEROID_BELT_SPEC.innerRadius);
      const ySpread = (rand() - 0.5) * 0.22;
      dummy.position.set(Math.cos(a) * r, ySpread, Math.sin(a) * r);
      dummy.rotation.set(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI);
      const s = 0.48 + rand() * 1.15;
      dummy.scale.set(s * (0.8 + rand() * 0.4), s * (0.6 + rand() * 0.5), s);
      dummy.updateMatrix();
      asteroidBelt.setMatrixAt(i, dummy.matrix);

      const shade = 0.36 + rand() * 0.3;
      asteroidColor.setRGB(shade * 1.04, shade * 0.98, shade * 0.92);
      asteroidBelt.setColorAt(i, asteroidColor);
    }
    asteroidBelt.instanceMatrix.needsUpdate = true;
    if (asteroidBelt.instanceColor) asteroidBelt.instanceColor.needsUpdate = true;
    asteroidBelt.computeBoundingSphere();
    beltGroup.add(asteroidBelt);

    // ─── DEEP STARFIELD ─────────────────────────────────────────────────────
    const starCount = isMobile ? 540 : 1400;
    const starPositions = new Float32Array(starCount * 3);
    const starColors = new Float32Array(starCount * 3);
    const palette = [
      new THREE.Color(0xe2ecff),
      new THREE.Color(0xb8d4ff),
      new THREE.Color(0xffffff),
      new THREE.Color(0xf6ead6),
      new THREE.Color(0xcbc4f5),
    ];

    for (let i = 0; i < starCount; i++) {
      const dist = 28 + rand() * 72;
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(2 * rand() - 1);
      starPositions[i * 3] = dist * Math.sin(phi) * Math.cos(theta);
      starPositions[i * 3 + 1] = dist * Math.cos(phi);
      starPositions[i * 3 + 2] = dist * Math.sin(phi) * Math.sin(theta);

      const c = palette[Math.floor(rand() * palette.length)];
      const brightness = 0.42 + rand() * 0.58;
      starColors[i * 3] = c.r * brightness;
      starColors[i * 3 + 1] = c.g * brightness;
      starColors[i * 3 + 2] = c.b * brightness;
    }

    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));

    const starSpriteCanvas = document.createElement('canvas');
    starSpriteCanvas.width = 64;
    starSpriteCanvas.height = 64;
    const sCtx = starSpriteCanvas.getContext('2d')!;
    const grad = sCtx.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.28, 'rgba(220,235,255,0.82)');
    grad.addColorStop(0.65, 'rgba(160,195,255,0.18)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    sCtx.fillStyle = grad;
    sCtx.fillRect(0, 0, 64, 64);
    const starSpriteTex = trackTex(new THREE.CanvasTexture(starSpriteCanvas));

    const starMat = new THREE.PointsMaterial({
      size: isMobile ? 0.48 : 0.42,
      map: starSpriteTex,
      sizeAttenuation: true,
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // ─── INTERACTION: Raycasting click-to-inspect (Hero + Observatory) ──────
    let targetMouseX = 0;
    let targetMouseY = 0;
    let smoothMouseX = 0;
    let smoothMouseY = 0;
    let smoothScroll = 0;
    let smoothAmbient = ambientModeRef.current ? 1 : 0;
    let smoothObs = observatoryModeRef.current ? 1 : 0;

    let isDragging = false;
    let pointerDownX = 0;
    let pointerDownY = 0;
    let lastDragX = 0;
    let lastDragY = 0;
    let lastHoverCheck = 0;
    let canClickPick = false;

    const pickAtPointer = (clientX: number, clientY: number): CelestialSelection | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return null;
      _pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      _raycaster.setFromCamera(_pointerNdc, camera);
      const hits = _raycaster.intersectObjects(pickables, false);
      if (hits.length === 0) return null;
      // Prioritize smaller moon hit proxy if both moon and parent planet are under cursor
      const moonHit = hits.find((h) => h.object.userData.selection?.kind === 'moon');
      const chosen = moonHit ?? hits[0];
      return (chosen.object.userData.selection as CelestialSelection) ?? null;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (observatoryModeRef.current && isDragging) {
        const dx = e.clientX - lastDragX;
        const dy = e.clientY - lastDragY;
        lastDragX = e.clientX;
        lastDragY = e.clientY;
        orbitAnglesRef.current.azimuth -= dx * 0.0065;
        orbitAnglesRef.current.elevation = THREE.MathUtils.clamp(
          orbitAnglesRef.current.elevation + dy * 0.0055,
          0.08,
          1.45
        );
        return;
      }
      if (!reducedMotionRef.current) {
        targetMouseX = (e.clientX / window.innerWidth - 0.5) * 2;
        targetMouseY = (e.clientY / window.innerHeight - 0.5) * 2;
      }

      // Throttled hover cursor cue when hovering planets/moons/Sun (only on overview or observatory)
      const now = performance.now();
      if (now - lastHoverCheck > 65 && (!ambientModeRef.current || observatoryModeRef.current)) {
        lastHoverCheck = now;
        if (isInteractiveUiTarget(e.target)) {
          document.body.style.cursor = '';
        } else {
          const hovered = pickAtPointer(e.clientX, e.clientY);
          document.body.style.cursor = hovered ? 'pointer' : '';
        }
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (isInteractiveUiTarget(e.target)) {
        canClickPick = false;
        return;
      }
      pointerDownX = e.clientX;
      pointerDownY = e.clientY;
      lastDragX = e.clientX;
      lastDragY = e.clientY;
      canClickPick = !ambientModeRef.current || observatoryModeRef.current;
      if (observatoryModeRef.current) {
        isDragging = true;
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      isDragging = false;
      if (!canClickPick) return;
      canClickPick = false;
      const moved = Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY);
      if (moved < 6 && !isInteractiveUiTarget(e.target)) {
        const picked = pickAtPointer(e.clientX, e.clientY);
        if (picked && onSelectBodyRef.current) {
          onSelectBodyRef.current(picked);
        }
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (!observatoryModeRef.current) return;
      if (isInteractiveUiTarget(e.target)) return;
      orbitAnglesRef.current.distance = THREE.MathUtils.clamp(
        orbitAnglesRef.current.distance + e.deltaY * 0.012,
        6.0,
        28
      );
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    window.addEventListener('wheel', onWheel, { passive: true });

    const onResize = () => {
      if (disposed || !container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 6);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 75);
          }
        };
        frameId = window.setTimeout(poll, 6);
      } else {
        frameId = window.setTimeout(cb, 100);
      }
    }

    let simDays = 0;
    let shaderTime = 0;
    let lastTime = performance.now();

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.08);
      lastTime = now;

      const damp = 1 - Math.exp(-3.8 * dt);
      smoothMouseX = THREE.MathUtils.lerp(smoothMouseX, targetMouseX, damp);
      smoothMouseY = THREE.MathUtils.lerp(smoothMouseY, targetMouseY, damp);
      smoothScroll = THREE.MathUtils.lerp(smoothScroll, scrollRef.current, damp);
      smoothAmbient = THREE.MathUtils.lerp(smoothAmbient, ambientModeRef.current ? 1 : 0, damp);
      smoothObs = THREE.MathUtils.lerp(smoothObs, observatoryModeRef.current ? 1 : 0, damp);

      const isMoving = !reducedMotionRef.current && !pausedRef.current;
      if (isMoving) {
        const deltaDays = dt * BASE_DAYS_PER_SECOND * speedMultiplierRef.current;
        simDays += deltaDays;
        shaderTime += dt;
        sunMesh.rotation.y += dt * 0.08;
        coronaMat.uniforms.uTime.value = shaderTime;
        stars.rotation.y += dt * 0.004;
      }

      beltGroup.rotation.y = (simDays / ASTEROID_BELT_SPEC.orbitalPeriodDays) * Math.PI * 2;

      const sel = selectedBodyRef.current;
      let focusObject: THREE.Object3D | null = null;
      let focusRadius = 0;
      let focusHasRings = false;

      if (sel?.kind === 'sun' && observatoryModeRef.current) {
        focusObject = sunGroup;
        focusRadius = SUN_META.sceneRadius;
      }

      for (let i = 0; i < planetRuntimes.length; i++) {
        const pr = planetRuntimes[i];
        computePlanetPosition(pr.spec, simDays, _tmpPos);
        pr.root.position.set(_tmpPos.x, _tmpPos.y, _tmpPos.z);

        if (isMoving) {
          pr.bodyMesh.rotation.y += dt * pr.spinRateRadPerSec;
          if (pr.cloudMesh) pr.cloudMesh.rotation.y += dt * pr.spinRateRadPerSec * 1.18;
          if (pr.satPivot) pr.satPivot.rotation.y += dt * 1.45;
        }

        if (pr.nightMat && pr.atmosMat) {
          _earthToSunDir.set(-_tmpPos.x, -_tmpPos.y, -_tmpPos.z).normalize();
          pr.atmosMat.uniforms.uSunWorldDir.value.copy(_earthToSunDir);
          pr.bodyMesh.getWorldQuaternion(_invEarthQuat).invert();
          _earthToSunDir.applyQuaternion(_invEarthQuat).normalize();
          pr.nightMat.uniforms.uSunLocalDir.value.copy(_earthToSunDir);
        }

        const isPlanetSel =
          sel && (sel.kind === 'planet' || sel.kind === 'moon') && sel.planetId === pr.spec.id;

        for (let m = 0; m < pr.moons.length; m++) {
          const mr = pr.moons[m];
          mr.pivot.rotation.y = mr.spec.initialAngleRad + (simDays / mr.spec.periodDays) * Math.PI * 2;
          if (
            observatoryModeRef.current &&
            sel?.kind === 'moon' &&
            sel.planetId === pr.spec.id &&
            sel.moonId === mr.spec.id
          ) {
            focusObject = mr.mesh;
            focusRadius = mr.spec.radius;
            focusHasRings = false;
          }
        }

        if (observatoryModeRef.current && sel?.kind === 'planet' && sel.planetId === pr.spec.id) {
          focusObject = pr.root;
          focusRadius = pr.spec.sceneRadius;
          focusHasRings = Boolean(pr.spec.ring);
        }

        const targetOpacity = isPlanetSel
          ? 0.78
          : observatoryModeRef.current
            ? sel
              ? 0.16
              : 0.36
            : 0.3;
        pr.orbitLineMat.opacity = THREE.MathUtils.lerp(pr.orbitLineMat.opacity, targetOpacity, damp);
      }

      // Position Solar System bigger & framed across the right-center hero zone so copy stays crisp
      const heroShiftX = isMobile ? 0.0 : 2.35;
      const heroShiftY = isMobile ? 0.65 : 0.6;
      const baseX = THREE.MathUtils.lerp(heroShiftX, 2.8, smoothAmbient);
      const baseY = THREE.MathUtils.lerp(heroShiftY - smoothScroll * 0.4, 0.3, smoothAmbient);
      const baseZ = THREE.MathUtils.lerp(-smoothScroll * 1.6, -1.8, smoothAmbient);
      solarSystem.position.set(
        THREE.MathUtils.lerp(baseX, 0, smoothObs),
        THREE.MathUtils.lerp(baseY, 0, smoothObs),
        THREE.MathUtils.lerp(baseZ, 0, smoothObs)
      );

      if (observatoryModeRef.current) {
        if (focusObject) {
          focusObject.getWorldPosition(_focusWorldPos);
          const zoomD = Math.max(focusRadius * (focusHasRings ? 8.0 : 6.2), sel?.kind === 'moon' ? 0.85 : 1.65);
          _targetLook.set(_focusWorldPos.x, _focusWorldPos.y - zoomD * 0.1, _focusWorldPos.z);
          const az = orbitAnglesRef.current.azimuth;
          const el = THREE.MathUtils.clamp(orbitAnglesRef.current.elevation, 0.18, 0.95);
          _camGoal.set(
            _focusWorldPos.x + Math.cos(el) * Math.sin(az) * zoomD,
            _focusWorldPos.y + Math.sin(el) * zoomD,
            _focusWorldPos.z + Math.cos(el) * Math.cos(az) * zoomD
          );
        } else {
          _targetLook.set(0, -0.55, 0);
          const az = orbitAnglesRef.current.azimuth;
          const el = orbitAnglesRef.current.elevation;
          const d = isMobile
            ? Math.max(orbitAnglesRef.current.distance, 19.5)
            : orbitAnglesRef.current.distance;
          _camGoal.set(
            Math.cos(el) * Math.sin(az) * d,
            Math.sin(el) * d,
            Math.cos(el) * Math.cos(az) * d
          );
        }
      } else {
        // Bigger front-screen Solar System framing: all 8 planets + full Neptune orbit visible!
        _targetLook.set(isMobile ? 0 : 0.1, isMobile ? 0.15 : -0.45, 0);
        const heroDist = isMobile ? 21.0 : 16.4;
        const heroEl = 0.56 - smoothMouseY * 0.04;
        const heroAz = 0.08 + smoothMouseX * 0.06;
        _camGoal.set(
          Math.cos(heroEl) * Math.sin(heroAz) * heroDist + smoothMouseX * 0.28,
          Math.sin(heroEl) * heroDist - smoothMouseY * 0.2 + smoothAmbient * 1.4,
          Math.cos(heroEl) * Math.cos(heroAz) * heroDist + smoothAmbient * 2.2
        );
      }

      const camDamp = 1 - Math.exp(-4.5 * dt);
      camera.position.lerp(_camGoal, camDamp);
      _smoothLook.lerp(_targetLook, camDamp);
      camera.lookAt(_smoothLook);

      renderer.render(scene, camera);

      if (reducedMotionRef.current) {
        frameId = window.setTimeout(tick, isSoftwareGl ? 200 : 120);
      } else if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      document.body.style.cursor = '';
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      scene.traverse((obj) => {
        const maybe = obj as THREE.Mesh;
        if (maybe.geometry) maybe.geometry.dispose();
        if (maybe.material) {
          if (Array.isArray(maybe.material)) {
            maybe.material.forEach((m) => m.dispose());
          } else {
            maybe.material.dispose();
          }
        }
      });
      hitProxyMat.dispose();
      for (const tex of texturesToDispose) tex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [scrollRef]);

  return (
    <div
      className={`fixed inset-0 z-0 overflow-hidden ${observatoryMode ? 'cursor-grab active:cursor-grabbing' : 'pointer-events-none'}`}
      aria-hidden={!observatoryMode}
    >
      {fallbackActive ? (
        <div className="orbit-fallback-sky h-full w-full" />
      ) : (
        <div ref={mountRef} className="h-full w-full" />
      )}
      <div
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: observatoryMode ? 0 : 1,
          background: ambientMode
            ? 'linear-gradient(180deg, rgba(4,6,13,0.82) 0%, rgba(4,6,13,0.88) 55%, rgba(4,6,13,0.95) 100%)'
            : 'radial-gradient(ellipse 74% 70% at 68% 42%, rgba(4,6,13,0.0) 0%, rgba(4,6,13,0.22) 60%, rgba(4,6,13,0.78) 100%), linear-gradient(90deg, rgba(4,6,13,0.88) 0%, rgba(4,6,13,0.62) 28%, rgba(4,6,13,0.18) 48%, rgba(4,6,13,0.0) 64%)',
        }}
      />
    </div>
  );
};
