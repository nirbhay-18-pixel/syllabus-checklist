import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';
import * as THREE from 'three';

type QualityTier = 'high' | 'medium' | 'low';

interface EarthSceneProps {
  active: boolean;
  onReady: () => void;
}

interface SceneProps {
  tier: QualityTier;
  onDegrade: () => void;
  onReady: () => void;
}

const TEXTURE_PATHS = [
  '/textures/earth-day.jpg',
  '/textures/earth-clouds.png',
  '/textures/earth-normal.jpg',
  '/textures/earth-specular.jpg',
  '/textures/earth-lights.png',
  '/textures/moon.jpg',
] as const;

const STAR_COUNTS: Record<QualityTier, number> = { high: 1050, medium: 520, low: 240 };
const EARTH_RADIUS = 1.72;

/* ------------------------------ Starfield ------------------------------ */

function mulberry32(seed: number) {
  let t = seed;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

const STAR_PALETTE = [
  new THREE.Color('#f4f8ff'),
  new THREE.Color('#c9dcff'),
  new THREE.Color('#a9c4ff'),
  new THREE.Color('#e4dcff'),
  new THREE.Color('#ffffff'),
  new THREE.Color('#ffe9d2'),
];

function Starfield({ tier }: { tier: QualityTier }) {
  const count = STAR_COUNTS[tier];
  const groupRef = useRef<THREE.Points>(null);

  const { positions, colors } = useMemo(() => {
    const random = mulberry32(20270117);
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      const radius = 6.2 + random() * 8.2;
      const theta = random() * Math.PI * 2;
      const spread = 0.25 + random() * 0.95;
      // Bias stars toward a broad forward-facing shell behind the planet.
      const x = Math.cos(theta) * radius * spread + (random() - 0.5) * 8;
      const y = Math.sin(theta) * radius * spread * 0.72 + (random() - 0.5) * 5;
      const z = -Math.abs(Math.sin(theta * 0.5)) * radius * 0.42 - 2.5 - random() * 7;
      pos[i * 3] = x;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = z;
      const tint = STAR_PALETTE[Math.floor(random() * STAR_PALETTE.length)];
      const brightness = 0.45 + random() * 0.55;
      col[i * 3] = tint.r * brightness;
      col[i * 3 + 1] = tint.g * brightness;
      col[i * 3 + 2] = tint.b * brightness;
    }
    return { positions: pos, colors: col };
  }, [count]);

  useFrame((_, delta) => {
    if (groupRef.current) groupRef.current.rotation.z += Math.min(delta, 0.05) * 0.004;
  });

  return (
    <points ref={groupRef} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-color" args={[colors, 3]} />
      </bufferGeometry>
      <pointsMaterial
        size={tier === 'low' ? 0.055 : 0.047}
        sizeAttenuation
        vertexColors
        transparent
        opacity={0.9}
        depthWrite={false}
        toneMapped={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}

/* ----------------------------- Atmosphere ------------------------------ */

const HALO_VERTEX = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vViewDir;
  void main() {
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPosition.xyz);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const HALO_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uStrength;
  uniform float uPower;
  varying vec3 vNormal;
  varying vec3 vViewDir;
  void main() {
    float rim = pow(clamp(-dot(normalize(vNormal), normalize(vViewDir)), 0.0, 1.0), uPower);
    gl_FragColor = vec4(uColor * rim * uStrength, 1.0);
  }
`;

const RIM_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uStrength;
  varying vec3 vNormal;
  varying vec3 vViewDir;
  void main() {
    float facing = clamp(dot(normalize(vNormal), normalize(vViewDir)), 0.0, 1.0);
    float rim = pow(1.0 - facing, 3.2);
    gl_FragColor = vec4(uColor * rim * uStrength, rim);
  }
`;

function Atmosphere() {
  const haloUniforms = useMemo(
    () => ({
      uColor: { value: new THREE.Color('#4f8dff') },
      uStrength: { value: 2.5 },
      uPower: { value: 2.15 },
    }),
    [],
  );
  const rimUniforms = useMemo(
    () => ({
      uColor: { value: new THREE.Color('#6ea6ff') },
      uStrength: { value: 0.95 },
    }),
    [],
  );

  return (
    <>
      <mesh renderOrder={2}>
        <sphereGeometry args={[1.97, 64, 64]} />
        <shaderMaterial
          vertexShader={HALO_VERTEX}
          fragmentShader={HALO_FRAGMENT}
          uniforms={haloUniforms}
          side={THREE.BackSide}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </mesh>
      <mesh renderOrder={3}>
        <sphereGeometry args={[1.729, 64, 64]} />
        <shaderMaterial
          vertexShader={HALO_VERTEX}
          fragmentShader={RIM_FRAGMENT}
          uniforms={rimUniforms}
          side={THREE.FrontSide}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </mesh>
    </>
  );
}

/* ----------------------------- Orbit rings ----------------------------- */

interface OrbitRingProps {
  radius: number;
  tilt: [number, number, number];
  color: string;
  opacity: number;
  speed: number;
  phase?: number;
  dashed?: boolean;
  markerSize: number;
}

function OrbitRing({ radius, tilt, color, opacity, speed, phase = 0, dashed = false, markerSize }: OrbitRingProps) {
  const spinRef = useRef<THREE.Group>(null);

  const line = useMemo(() => {
    const curve = new THREE.EllipseCurve(0, 0, radius, radius, 0, Math.PI * 2, false, 0);
    const points = curve.getSpacedPoints(240).map((p) => new THREE.Vector3(p.x, 0, p.y));
    const geometry = new THREE.BufferGeometry().setFromPoints(points);
    const material = dashed
      ? new THREE.LineDashedMaterial({
          color,
          transparent: true,
          opacity,
          dashSize: 0.055,
          gapSize: 0.06,
          depthWrite: false,
          toneMapped: false,
        })
      : new THREE.LineBasicMaterial({
          color,
          transparent: true,
          opacity,
          depthWrite: false,
          toneMapped: false,
        });
    const object = new THREE.Line(geometry, material);
    if (dashed) object.computeLineDistances();
    return object;
  }, [radius, color, opacity, dashed]);

  useEffect(
    () => () => {
      line.geometry.dispose();
      (line.material as THREE.Material).dispose();
    },
    [line],
  );

  useFrame((_, delta) => {
    if (spinRef.current) spinRef.current.rotation.y += Math.min(delta, 0.05) * speed;
  });

  return (
    <group rotation={tilt}>
      <primitive object={line} />
      <group ref={spinRef} rotation={[0, phase, 0]}>
        <mesh position={[radius, 0, 0]}>
          <sphereGeometry args={[markerSize, 16, 16]} />
          <meshBasicMaterial color={color} toneMapped={false} />
        </mesh>
        <mesh position={[radius, 0, 0]}>
          <sphereGeometry args={[markerSize * 2.7, 14, 14]} />
          <meshBasicMaterial
            color={color}
            transparent
            opacity={0.16}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            toneMapped={false}
          />
        </mesh>
      </group>
    </group>
  );
}

/* ------------------------------ Planet scene ---------------------------- */

function PlanetScene({ tier, onDegrade, onReady }: SceneProps) {
  const gl = useThree((state) => state.gl);
  const textures = useLoader(THREE.TextureLoader, TEXTURE_PATHS as unknown as string[]) as THREE.Texture[];
  const [dayMap, cloudMap, normalMap, specularMap, lightsMap, moonMap] = textures;

  const earthRef = useRef<THREE.Mesh>(null);
  const cloudRef = useRef<THREE.Mesh>(null);
  const moonRef = useRef<THREE.Mesh>(null);
  const moonletRef = useRef<THREE.Mesh>(null);
  const parallaxRef = useRef<THREE.Group>(null);
  const pointer = useRef({ x: 0, y: 0 });
  const perf = useRef({ time: 0, frames: 0, cycles: 0 });

  const segments = tier === 'high' ? 96 : tier === 'medium' ? 64 : 40;
  const cloudSegments = tier === 'high' ? 72 : tier === 'medium' ? 48 : 32;
  const moonSegments = tier === 'low' ? 24 : 40;

  const earthConfig = useMemo(() => {
    const normalScale = new THREE.Vector2(0.95, 0.95);
    const specularColor = new THREE.Color('#8eb6f0');
    const emissiveColor = new THREE.Color('#ffb769');
    return { normalScale, specularColor, emissiveColor };
  }, []);

  useEffect(() => {
    const srgb = [dayMap, lightsMap, moonMap];
    const data = [cloudMap, normalMap, specularMap];
    const anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
    for (const texture of srgb) {
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = anisotropy;
      texture.needsUpdate = true;
    }
    for (const texture of data) {
      texture.colorSpace = THREE.NoColorSpace;
      texture.anisotropy = anisotropy;
      texture.needsUpdate = true;
    }
    const raf = requestAnimationFrame(() => onReady());
    return () => cancelAnimationFrame(raf);
  }, [gl, dayMap, cloudMap, normalMap, specularMap, lightsMap, moonMap, onReady]);

  useEffect(() => {
    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      pointer.current.x = (event.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = (event.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    return () => window.removeEventListener('pointermove', onPointerMove);
  }, []);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);

    if (earthRef.current) earthRef.current.rotation.y += delta * 0.034;
    if (cloudRef.current) cloudRef.current.rotation.y += delta * 0.046;
    if (moonRef.current) moonRef.current.rotation.y += delta * 0.055;
    if (moonletRef.current) {
      moonletRef.current.rotation.y += delta * 0.14;
      moonletRef.current.rotation.x += delta * 0.06;
    }

    if (parallaxRef.current) {
      const ease = Math.min(1, delta * 2.4);
      parallaxRef.current.rotation.y = THREE.MathUtils.lerp(
        parallaxRef.current.rotation.y,
        pointer.current.x * 0.11,
        ease,
      );
      parallaxRef.current.rotation.x = THREE.MathUtils.lerp(
        parallaxRef.current.rotation.x,
        pointer.current.y * 0.065,
        ease,
      );
    }

    // Adaptive quality: if the average frame rate stays under ~31 FPS, step quality down (max twice).
    if (rawDelta < 0.2) {
      perf.current.time += rawDelta;
      perf.current.frames += 1;
      if (perf.current.time >= 2.4) {
        const fps = perf.current.frames / perf.current.time;
        perf.current.time = 0;
        perf.current.frames = 0;
        if (fps < 31 && perf.current.cycles < 2) {
          perf.current.cycles += 1;
          onDegrade();
        }
      }
    }
  });

  return (
    <>
      <ambientLight intensity={0.34} color="#9fb9e8" />
      <directionalLight position={[-4.8, 2.9, 4.4]} intensity={3.15} color="#fff4e4" />
      <directionalLight position={[4.6, -1.5, 2.2]} intensity={0.32} color="#5b82ff" />
      <pointLight position={[3.4, 1.6, -3.2]} intensity={2.6} color="#5b8cff" distance={12} decay={2} />

      <Starfield tier={tier} />

      <group ref={parallaxRef}>
        <group rotation={[0.17, 0, -0.3]}>
          <mesh ref={earthRef} rotation={[0, -2.9, 0]}>
            <sphereGeometry args={[EARTH_RADIUS, segments, Math.round(segments / 2)]} />
            <meshPhongMaterial
              map={dayMap}
              normalMap={normalMap}
              normalScale={earthConfig.normalScale}
              specularMap={specularMap}
              specular={earthConfig.specularColor}
              shininess={20}
              emissiveMap={lightsMap}
              emissive={earthConfig.emissiveColor}
              emissiveIntensity={1.15}
            />
          </mesh>

          <mesh ref={cloudRef} rotation={[0, -2.84, 0]}>
            <sphereGeometry args={[EARTH_RADIUS + 0.022, cloudSegments, Math.round(cloudSegments / 2)]} />
            <meshLambertMaterial
              color="#ffffff"
              alphaMap={cloudMap}
              transparent
              opacity={0.82}
              depthWrite={false}
            />
          </mesh>

          <Atmosphere />
        </group>

        <OrbitRing
          radius={2.17}
          tilt={[1.25, 0.02, 0.3]}
          color="#93b9ff"
          opacity={0.42}
          speed={0.055}
          phase={0.6}
          markerSize={0.023}
        />
        <OrbitRing
          radius={2.39}
          tilt={[1.36, 0.36, -0.36]}
          color="#d4dff5"
          opacity={0.25}
          speed={-0.035}
          phase={2.2}
          dashed
          markerSize={0.018}
        />
        <OrbitRing
          radius={2.54}
          tilt={[1.07, -0.26, 0.57]}
          color="#b3a2ff"
          opacity={0.24}
          speed={0.028}
          phase={4.1}
          markerSize={0.016}
        />

        {/* Moon — textured, lit by the same sun direction */}
        <mesh ref={moonRef} position={[2.11, 1.28, -0.72]} rotation={[0.35, 0.6, 0.1]}>
          <sphereGeometry args={[0.17, moonSegments, Math.round(moonSegments / 2)]} />
          <meshPhongMaterial map={moonMap} shininess={2} specular="#1c2333" />
        </mesh>

        {/* Two small drifting moonlets for depth */}
        <mesh ref={moonletRef} position={[-2.26, -1.38, -0.42]} rotation={[0.4, 0.2, 0.7]}>
          <icosahedronGeometry args={[0.07, 2]} />
          <meshStandardMaterial color="#8fa6cc" roughness={0.78} metalness={0.22} emissive="#162542" emissiveIntensity={0.5} />
        </mesh>
        <mesh position={[1.48, -1.86, 0.18]} rotation={[1.2, 0.3, 0.2]}>
          <octahedronGeometry args={[0.052, 0]} />
          <meshStandardMaterial color="#c5b39c" roughness={0.6} metalness={0.35} emissive="#2a1c0e" emissiveIntensity={0.45} />
        </mesh>
      </group>
    </>
  );
}

/* ------------------------------ Lazy entry ------------------------------ */

export default function EarthScene({ active, onReady }: EarthSceneProps) {
  const isCompact = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(max-width: 820px), (pointer: coarse)').matches;
  }, []);
  const [tier, setTier] = useState<QualityTier>(isCompact ? 'medium' : 'high');

  const degrade = useCallback(() => {
    setTier((previous) => (previous === 'high' ? 'medium' : previous === 'medium' ? 'low' : previous));
  }, []);

  const handleCreated = useCallback(({ gl }: { gl: THREE.WebGLRenderer }) => {
    gl.outputColorSpace = THREE.SRGBColorSpace;
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = 1.06;
  }, []);

  const dpr = useMemo<[number, number]>(() => {
    if (tier === 'high') return [1, 1.75];
    if (tier === 'medium') return [1, 1.3];
    return [0.8, 1.05];
  }, [tier]);

  const glProps = useMemo(
    () => ({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance' as const,
      stencil: false,
    }),
    [],
  );

  return (
    <Canvas
      className="earth-canvas"
      dpr={dpr}
      frameloop={active ? 'always' : 'never'}
      camera={{ position: [0, 0, 7.4], fov: 37, near: 0.1, far: 60 }}
      gl={glProps}
      onCreated={handleCreated}
      aria-hidden="true"
    >
      <Suspense fallback={null}>
        <PlanetScene tier={tier} onDegrade={degrade} onReady={onReady} />
      </Suspense>
    </Canvas>
  );
}
