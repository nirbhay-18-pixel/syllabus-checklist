/**
 * Pure astronomical constants and Keplerian orbital mechanics for the Solar System.
 * Zero Three.js imports so this module can be unit-tested directly with `node:test`.
 *
 * All orbital periods, semi-major axes (AU), eccentricities, inclinations,
 * axial tilts, mean orbital speeds (km/s), diameters, moon counts, and sidereal
 * rotation periods come from NASA Planetary Fact Sheet & IAU/MPC references.
 */

export type PlanetId =
  | 'mercury'
  | 'venus'
  | 'earth'
  | 'mars'
  | 'jupiter'
  | 'saturn'
  | 'uranus'
  | 'neptune';

export type CelestialSelection =
  | { kind: 'sun' }
  | { kind: 'planet'; planetId: PlanetId }
  | { kind: 'moon'; planetId: PlanetId; moonId: string };

export interface MoonSpec {
  id: string;
  name: string;
  orbitRadius: number; // local scene units around parent planet
  radius: number; // scene sphere radius
  periodDays: number; // real sidereal orbital period in Earth days (negative = retrograde)
  orbitalSpeedKmS: number; // real mean orbital speed around parent planet in km/s
  diameterKm: number; // real mean diameter in km
  distanceFromParentKm: number; // mean semi-major axis around parent planet in km
  initialAngleRad: number;
  inclinationDeg: number;
  colorHex: string;
  highlight?: string;
}

export interface PlanetSpec {
  id: PlanetId;
  name: string;
  category: 'Terrestrial' | 'Gas Giant' | 'Ice Giant';
  /** Real sidereal orbital period in Earth days */
  orbitalPeriodDays: number;
  /** Real mean orbital velocity around the Sun in km/s */
  orbitalSpeedKmS: number;
  /** Real semi-major axis in Astronomical Units (AU) */
  distanceAU: number;
  /** Real orbital eccentricity (0 = circle, >0 = ellipse) */
  eccentricity: number;
  /** Real orbital inclination relative to ecliptic (degrees) */
  inclinationDeg: number;
  /** Real longitude of ascending node (degrees, visual 3D spread) */
  ascendingNodeDeg: number;
  /** Real axial tilt / obliquity (degrees) */
  axialTiltDeg: number;
  /** Real sidereal rotation period in Earth days (negative = retrograde) */
  rotationPeriodDays: number;
  /** Real equatorial radius in km (reference metadata) */
  realRadiusKm: number;
  /** Real mean diameter in km */
  diameterKm: number;
  /** Latest confirmed total moon count per NASA/IAU Minor Planet Center */
  moonCount: number;
  moonCountNote?: string;
  /** Starting mean anomaly at simDay = 0 (radians) chosen for balanced composition */
  initialMeanAnomalyRad: number;
  /** Artistic scene orbital radius (compressed non-linearly so all 8 fit visibly) */
  sceneOrbitRadius: number;
  /** Artistic scene planetary sphere radius (readable while preserving clear hierarchy) */
  sceneRadius: number;
  /** Subtle accent color for orbit line and UI indicator */
  accentHex: string;
  /** Optional planetary ring parameters (inner/outer multipliers of sceneRadius) */
  ring?: {
    innerScale: number;
    outerScale: number;
    variant: 'saturn' | 'uranus' | 'jupiter';
  };
  /** Clickable natural satellites with real relative orbital periods, speeds & diameters */
  moons?: MoonSpec[];
}

export const EARTH_YEAR_DAYS = 365.256;
export const EARTH_DIAMETER_KM = 12742;
export const EARTH_ORBITAL_SPEED_KMS = 29.78;
export const EARTH_MOON_DIAMETER_KM = 3474.8;
export const EARTH_MOON_SPEED_KMS = 1.022;
export const AU_IN_KM = 149597870.7;
export const LIGHT_SPEED_KMS = 299792.458;

/**
 * Base simulation rate at 1x speed:
 * 1 Earth year (365.256 days) = 18 real seconds.
 * Strictly preserves exact NASA/Keplerian period ratios (1:1 relative angular speeds).
 */
export const BASE_EARTH_YEAR_SECONDS = 18;
export const BASE_DAYS_PER_SECOND = EARTH_YEAR_DAYS / BASE_EARTH_YEAR_SECONDS;

export const SUN_META = {
  name: 'Sun',
  category: 'G2V Yellow Dwarf Star',
  sceneRadius: 0.78,
  realRadiusKm: 696340,
  diameterKm: 1392680,
  rotationPeriodDays: 25.38,
  surfaceTempK: 5778,
  solarSystemMassPercent: 99.86,
};

export const COSMIC_SCALE_REFERENCE = {
  earthToSun: {
    distanceAU: 1,
    distanceKmLabel: '149.6M km',
    lightTimeLabel: '8 min 20 sec',
    sunDiameterRatio: SUN_META.diameterKm / EARTH_DIAMETER_KM, // ~109.3x
    earthsInsideSunVolume: Math.round(Math.pow(SUN_META.diameterKm / EARTH_DIAMETER_KM, 3)), // ~1.3M
  },
  nearestStar: {
    name: 'Proxima Centauri',
    distanceLightYears: 4.244,
    distanceAU: 268770,
    distanceKmLabel: '40.15T km',
    diameterKm: 214550,
    sizeVsEarthRatio: 214550 / EARTH_DIAMETER_KM, // ~16.8x wider than Earth
    sizeVsSunRatio: 214550 / SUN_META.diameterKm, // ~0.154x Sun
  },
  solarSystemWidth: {
    neptuneDistanceAU: 30.07,
    neptuneDistanceKmLabel: '4.50B km',
    neptuneLightTimeLabel: '4 hrs 10 min',
  },
};

export const SOLAR_SYSTEM_PLANETS: PlanetSpec[] = [
  {
    id: 'mercury',
    name: 'Mercury',
    category: 'Terrestrial',
    orbitalPeriodDays: 87.969,
    orbitalSpeedKmS: 47.36,
    distanceAU: 0.387,
    eccentricity: 0.2056,
    inclinationDeg: 7.0,
    ascendingNodeDeg: 48.3,
    axialTiltDeg: 0.03,
    rotationPeriodDays: 58.646,
    realRadiusKm: 2439.7,
    diameterKm: 4879.4,
    moonCount: 0,
    initialMeanAnomalyRad: 0.45,
    sceneOrbitRadius: 1.32,
    sceneRadius: 0.115,
    accentHex: '#b8b2a8',
  },
  {
    id: 'venus',
    name: 'Venus',
    category: 'Terrestrial',
    orbitalPeriodDays: 224.701,
    orbitalSpeedKmS: 35.02,
    distanceAU: 0.723,
    eccentricity: 0.0068,
    inclinationDeg: 3.39,
    ascendingNodeDeg: 76.7,
    axialTiltDeg: 177.36,
    rotationPeriodDays: -243.025,
    realRadiusKm: 6051.8,
    diameterKm: 12103.6,
    moonCount: 0,
    initialMeanAnomalyRad: 2.05,
    sceneOrbitRadius: 1.76,
    sceneRadius: 0.165,
    accentHex: '#e3c792',
  },
  {
    id: 'earth',
    name: 'Earth',
    category: 'Terrestrial',
    orbitalPeriodDays: 365.256,
    orbitalSpeedKmS: 29.78,
    distanceAU: 1.0,
    eccentricity: 0.0167,
    inclinationDeg: 0.0,
    ascendingNodeDeg: 0.0,
    axialTiltDeg: 23.44,
    rotationPeriodDays: 0.997,
    realRadiusKm: 6371.0,
    diameterKm: 12742,
    moonCount: 1,
    initialMeanAnomalyRad: 5.55,
    sceneOrbitRadius: 2.28,
    sceneRadius: 0.185,
    accentHex: '#60a5fa',
    moons: [
      {
        id: 'moon',
        name: 'Moon',
        orbitRadius: 0.35,
        radius: 0.052,
        periodDays: 27.322,
        orbitalSpeedKmS: 1.022,
        diameterKm: 3474.8,
        distanceFromParentKm: 384400,
        initialAngleRad: 0.7,
        inclinationDeg: 5.14,
        colorHex: '#cbd5e1',
        highlight: 'Reference moon (1.0× speed & size baseline)',
      },
    ],
  },
  {
    id: 'mars',
    name: 'Mars',
    category: 'Terrestrial',
    orbitalPeriodDays: 686.98,
    orbitalSpeedKmS: 24.07,
    distanceAU: 1.524,
    eccentricity: 0.0934,
    inclinationDeg: 1.85,
    ascendingNodeDeg: 49.6,
    axialTiltDeg: 25.19,
    rotationPeriodDays: 1.026,
    realRadiusKm: 3389.5,
    diameterKm: 6779,
    moonCount: 2,
    moonCountNote: 'Phobos & Deimos',
    initialMeanAnomalyRad: 3.65,
    sceneOrbitRadius: 2.84,
    sceneRadius: 0.145,
    accentHex: '#d97855',
    moons: [
      {
        id: 'phobos',
        name: 'Phobos',
        orbitRadius: 0.25,
        radius: 0.03,
        periodDays: 0.319,
        orbitalSpeedKmS: 2.138,
        diameterKm: 22.4,
        distanceFromParentKm: 9376,
        initialAngleRad: 1.4,
        inclinationDeg: 1.09,
        colorHex: '#b8a395',
        highlight: 'Orbits Mars over 3 times per day',
      },
    ],
  },
  {
    id: 'jupiter',
    name: 'Jupiter',
    category: 'Gas Giant',
    orbitalPeriodDays: 4332.59,
    orbitalSpeedKmS: 13.07,
    distanceAU: 5.203,
    eccentricity: 0.0489,
    inclinationDeg: 1.3,
    ascendingNodeDeg: 100.5,
    axialTiltDeg: 3.13,
    rotationPeriodDays: 0.414,
    realRadiusKm: 69911,
    diameterKm: 139822,
    moonCount: 101,
    moonCountNote: '100+ confirmed (incl. 4 Galilean)',
    initialMeanAnomalyRad: 0.85,
    sceneOrbitRadius: 3.92,
    sceneRadius: 0.42,
    accentHex: '#d8b48c',
    ring: {
      innerScale: 1.28,
      outerScale: 1.54,
      variant: 'jupiter',
    },
    moons: [
      {
        id: 'io',
        name: 'Io',
        orbitRadius: 0.6,
        radius: 0.032,
        periodDays: 1.769,
        orbitalSpeedKmS: 17.334,
        diameterKm: 3643.2,
        distanceFromParentKm: 421700,
        initialAngleRad: 0.3,
        inclinationDeg: 0.05,
        colorHex: '#e7cf7a',
        highlight: 'Fastest major moon in the Solar System',
      },
      {
        id: 'europa',
        name: 'Europa',
        orbitRadius: 0.72,
        radius: 0.029,
        periodDays: 3.551,
        orbitalSpeedKmS: 13.74,
        diameterKm: 3121.6,
        distanceFromParentKm: 670900,
        initialAngleRad: 2.1,
        inclinationDeg: 0.47,
        colorHex: '#d4dce6',
        highlight: 'Icy crust above a global saltwater ocean',
      },
      {
        id: 'ganymede',
        name: 'Ganymede',
        orbitRadius: 0.85,
        radius: 0.04,
        periodDays: 7.155,
        orbitalSpeedKmS: 10.88,
        diameterKm: 5262.4,
        distanceFromParentKm: 1070400,
        initialAngleRad: 4.1,
        inclinationDeg: 0.2,
        colorHex: '#bfb6a8',
        highlight: 'Largest moon in the Solar System (bigger than Mercury)',
      },
      {
        id: 'callisto',
        name: 'Callisto',
        orbitRadius: 0.99,
        radius: 0.036,
        periodDays: 16.689,
        orbitalSpeedKmS: 8.204,
        diameterKm: 4820.6,
        distanceFromParentKm: 1882700,
        initialAngleRad: 5.4,
        inclinationDeg: 0.19,
        colorHex: '#9c9690',
        highlight: 'Heavily cratered outer Galilean moon',
      },
    ],
  },
  {
    id: 'saturn',
    name: 'Saturn',
    category: 'Gas Giant',
    orbitalPeriodDays: 10759.22,
    orbitalSpeedKmS: 9.68,
    distanceAU: 9.537,
    eccentricity: 0.0565,
    inclinationDeg: 2.49,
    ascendingNodeDeg: 113.7,
    axialTiltDeg: 26.73,
    rotationPeriodDays: 0.444,
    realRadiusKm: 58232,
    diameterKm: 116464,
    moonCount: 285,
    moonCountNote: 'Most confirmed moons of any planet',
    initialMeanAnomalyRad: 2.72,
    sceneOrbitRadius: 5.22,
    sceneRadius: 0.35,
    accentHex: '#e0cfa0',
    ring: {
      innerScale: 1.32,
      outerScale: 2.38,
      variant: 'saturn',
    },
    moons: [
      {
        id: 'titan',
        name: 'Titan',
        orbitRadius: 0.96,
        radius: 0.044,
        periodDays: 15.945,
        orbitalSpeedKmS: 5.57,
        diameterKm: 5149.5,
        distanceFromParentKm: 1221870,
        initialAngleRad: 0.8,
        inclinationDeg: 0.35,
        colorHex: '#e0ad63',
        highlight: 'Larger than Mercury with a thick nitrogen atmosphere',
      },
    ],
  },
  {
    id: 'uranus',
    name: 'Uranus',
    category: 'Ice Giant',
    orbitalPeriodDays: 30688.5,
    orbitalSpeedKmS: 6.8,
    distanceAU: 19.191,
    eccentricity: 0.0457,
    inclinationDeg: 0.77,
    ascendingNodeDeg: 74.0,
    axialTiltDeg: 97.77,
    rotationPeriodDays: -0.718,
    realRadiusKm: 25362,
    diameterKm: 50724,
    moonCount: 29,
    initialMeanAnomalyRad: 4.68,
    sceneOrbitRadius: 6.24,
    sceneRadius: 0.235,
    accentHex: '#9ad8e4',
    ring: {
      innerScale: 1.48,
      outerScale: 1.82,
      variant: 'uranus',
    },
    moons: [
      {
        id: 'titania',
        name: 'Titania',
        orbitRadius: 0.52,
        radius: 0.032,
        periodDays: 8.706,
        orbitalSpeedKmS: 3.64,
        diameterKm: 1577.8,
        distanceFromParentKm: 435910,
        initialAngleRad: 2.2,
        inclinationDeg: 0.34,
        colorHex: '#c8d2dc',
        highlight: 'Largest moon of Uranus',
      },
    ],
  },
  {
    id: 'neptune',
    name: 'Neptune',
    category: 'Ice Giant',
    orbitalPeriodDays: 60195.0,
    orbitalSpeedKmS: 5.43,
    distanceAU: 30.069,
    eccentricity: 0.0113,
    inclinationDeg: 1.77,
    ascendingNodeDeg: 131.8,
    axialTiltDeg: 28.32,
    rotationPeriodDays: 0.671,
    realRadiusKm: 24622,
    diameterKm: 49244,
    moonCount: 16,
    initialMeanAnomalyRad: 1.52,
    sceneOrbitRadius: 7.05,
    sceneRadius: 0.225,
    accentHex: '#5b82f6',
    moons: [
      {
        id: 'triton',
        name: 'Triton',
        orbitRadius: 0.44,
        radius: 0.034,
        periodDays: -5.877,
        orbitalSpeedKmS: 4.39,
        diameterKm: 2706.8,
        distanceFromParentKm: 354759,
        initialAngleRad: 3.9,
        inclinationDeg: 23.0,
        colorHex: '#c5d0df',
        highlight: 'Orbits Neptune backwards (retrograde capture)',
      },
    ],
  },
];

export const ASTEROID_BELT_SPEC = {
  innerRadius: 3.16,
  outerRadius: 3.44,
  countDesktop: 340,
  countMobile: 160,
  /** Approximate Ceres / main belt orbital period in Earth days (~4.6 yr) */
  orbitalPeriodDays: 1680,
};

export const SPEED_PRESETS = [
  { label: '1×', multiplier: 1, hint: '1 yr / 18s' },
  { label: '5×', multiplier: 5, hint: 'Inner planets rapid' },
  { label: '20×', multiplier: 20, hint: 'Watch Jupiter & Saturn' },
  { label: '100×', multiplier: 100, hint: 'Watch Neptune move' },
] as const;

const DEG_TO_RAD = Math.PI / 180;
const TWO_PI = Math.PI * 2;

export function solveKeplerAnomaly(meanAnomalyRad: number, eccentricity: number): number {
  const M = ((meanAnomalyRad % TWO_PI) + TWO_PI) % TWO_PI;
  let E = eccentricity < 0.8 ? M : Math.PI;
  for (let i = 0; i < 6; i++) {
    const f = E - eccentricity * Math.sin(E) - M;
    const fp = 1 - eccentricity * Math.cos(E);
    const delta = f / fp;
    E -= delta;
    if (Math.abs(delta) < 1e-9) break;
  }
  return E;
}

export function computeMeanAngularVelocityRadPerDay(orbitalPeriodDays: number): number {
  return TWO_PI / orbitalPeriodDays;
}

export function computeInstantaneousSpeedFactor(
  eccentricity: number,
  eccentricAnomalyRad: number
): number {
  const rRatio = 1 - eccentricity * Math.cos(eccentricAnomalyRad);
  return Math.sqrt((1 + eccentricity) / (1 - eccentricity)) * ((1 - eccentricity) / rRatio);
}

export function computePlanetPosition(
  planet: PlanetSpec,
  simDays: number,
  out: { x: number; y: number; z: number } = { x: 0, y: 0, z: 0 }
): { x: number; y: number; z: number } {
  const meanMotion = TWO_PI / planet.orbitalPeriodDays;
  const meanAnomaly = planet.initialMeanAnomalyRad + meanMotion * simDays;
  const E = solveKeplerAnomaly(meanAnomaly, planet.eccentricity);

  const a = planet.sceneOrbitRadius;
  const e = planet.eccentricity;
  const b = a * Math.sqrt(1 - e * e);

  const ox = a * (Math.cos(E) - e);
  const oz = b * Math.sin(E);

  const inc = planet.inclinationDeg * DEG_TO_RAD;
  const omegaNode = planet.ascendingNodeDeg * DEG_TO_RAD;

  const yInc = oz * Math.sin(inc);
  const zInc = oz * Math.cos(inc);

  const cosN = Math.cos(omegaNode);
  const sinN = Math.sin(omegaNode);

  out.x = ox * cosN - zInc * sinN;
  out.y = yInc;
  out.z = ox * sinN + zInc * cosN;
  return out;
}

export function sampleOrbitCurvePoints(
  planet: PlanetSpec,
  segments = 160
): Array<{ x: number; y: number; z: number }> {
  const a = planet.sceneOrbitRadius;
  const e = planet.eccentricity;
  const b = a * Math.sqrt(1 - e * e);
  const inc = planet.inclinationDeg * DEG_TO_RAD;
  const omegaNode = planet.ascendingNodeDeg * DEG_TO_RAD;
  const cosN = Math.cos(omegaNode);
  const sinN = Math.sin(omegaNode);
  const sinI = Math.sin(inc);
  const cosI = Math.cos(inc);

  const pts: Array<{ x: number; y: number; z: number }> = [];
  for (let i = 0; i < segments; i++) {
    const E = (i / segments) * TWO_PI;
    const ox = a * (Math.cos(E) - e);
    const oz = b * Math.sin(E);
    const yInc = oz * sinI;
    const zInc = oz * cosI;
    pts.push({
      x: ox * cosN - zInc * sinN,
      y: yInc,
      z: ox * sinN + zInc * cosN,
    });
  }
  return pts;
}

export function computeVisualSpinRateRadPerSec(rotationPeriodDays: number): number {
  const sign = rotationPeriodDays < 0 ? -1 : 1;
  const absDays = Math.abs(rotationPeriodDays);
  return sign * Math.min(2.6, 0.34 / Math.pow(absDays, 0.55));
}

export function formatOrbitalPeriod(periodDays: number): string {
  const absDays = Math.abs(periodDays);
  if (absDays < 2) {
    return `${(absDays * 24).toFixed(1)} hrs`;
  }
  if (absDays < 700) {
    return `${absDays >= 100 ? Math.round(absDays) : absDays.toFixed(1)} days`;
  }
  const years = absDays / EARTH_YEAR_DAYS;
  return `${years >= 100 ? years.toFixed(1) : years.toFixed(2)} yrs`;
}

export function formatDistanceKmFromAU(distanceAU: number): string {
  const km = distanceAU * AU_IN_KM;
  if (km >= 1e9) return `${(km / 1e9).toFixed(2)}B km`;
  return `${(km / 1e6).toFixed(1)}M km`;
}

export function formatLightTimeFromAU(distanceAU: number): string {
  const seconds = (distanceAU * AU_IN_KM) / LIGHT_SPEED_KMS;
  if (seconds < 3600) {
    const min = Math.floor(seconds / 60);
    const sec = Math.round(seconds % 60);
    return `${min}m ${sec}s`;
  }
  const hrs = seconds / 3600;
  return `${hrs.toFixed(1)} hrs`;
}

/** Compares any celestial body's diameter to Earth's diameter (12,742 km) */
export function compareSizeToEarth(diameterKm: number): {
  ratio: number;
  volumeRatio: number;
  text: string;
} {
  const ratio = diameterKm / EARTH_DIAMETER_KM;
  const volumeRatio = ratio * ratio * ratio;
  if (Math.abs(ratio - 1) < 0.01) {
    return { ratio, volumeRatio, text: '1.00× Earth (same size)' };
  }
  if (ratio > 1) {
    return {
      ratio,
      volumeRatio,
      text: `${ratio >= 20 ? ratio.toFixed(1) : ratio.toFixed(2)}× wider than Earth`,
    };
  }
  const inverse = 1 / ratio;
  if (inverse >= 10) {
    return {
      ratio,
      volumeRatio,
      text: `${Math.round(inverse)}× smaller than Earth`,
    };
  }
  return {
    ratio,
    volumeRatio,
    text: `${ratio.toFixed(2)}× Earth (${inverse.toFixed(2)}× smaller)`,
  };
}

/** Compares a planet's heliocentric orbital velocity to Earth's (29.78 km/s) */
export function compareSpeedToEarth(speedKmS: number): {
  ratio: number;
  text: string;
} {
  const ratio = speedKmS / EARTH_ORBITAL_SPEED_KMS;
  if (Math.abs(ratio - 1) < 0.01) {
    return { ratio, text: 'Same as Earth (1.00×)' };
  }
  if (ratio > 1) {
    return { ratio, text: `${ratio.toFixed(2)}× faster than Earth` };
  }
  return { ratio, text: `${(1 / ratio).toFixed(2)}× slower than Earth` };
}

/** Compares any moon's orbital speed & diameter directly to Earth's Moon (1.022 km/s, 3,474.8 km) */
export function compareMoonToEarthMoon(moon: MoonSpec): {
  speedRatio: number;
  sizeRatio: number;
  speedText: string;
  sizeText: string;
} {
  const speedRatio = moon.orbitalSpeedKmS / EARTH_MOON_SPEED_KMS;
  const sizeRatio = moon.diameterKm / EARTH_MOON_DIAMETER_KM;

  let speedText = 'Same speed as Earth’s Moon (1.0×)';
  if (Math.abs(speedRatio - 1) >= 0.02) {
    speedText =
      speedRatio > 1
        ? `${speedRatio.toFixed(2)}× faster than Earth’s Moon`
        : `${(1 / speedRatio).toFixed(2)}× slower than Earth’s Moon`;
  }

  let sizeText = 'Same size as Earth’s Moon (1.0×)';
  if (Math.abs(sizeRatio - 1) >= 0.02) {
    if (sizeRatio > 1) {
      sizeText = `${sizeRatio.toFixed(2)}× wider than Earth’s Moon`;
    } else if (1 / sizeRatio >= 10) {
      sizeText = `${Math.round(1 / sizeRatio)}× smaller than Earth’s Moon`;
    } else {
      sizeText = `${sizeRatio.toFixed(2)}× Earth’s Moon (${(1 / sizeRatio).toFixed(2)}× smaller)`;
    }
  }

  return { speedRatio, sizeRatio, speedText, sizeText };
}
