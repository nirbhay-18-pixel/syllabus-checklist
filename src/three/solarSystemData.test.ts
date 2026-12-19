import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COSMIC_SCALE_REFERENCE,
  SOLAR_SYSTEM_PLANETS,
  SUN_META,
  compareMoonToEarthMoon,
  compareSizeToEarth,
  compareSpeedToEarth,
  computeInstantaneousSpeedFactor,
  computeMeanAngularVelocityRadPerDay,
  computePlanetPosition,
  computeVisualSpinRateRadPerSec,
  formatOrbitalPeriod,
  sampleOrbitCurvePoints,
  solveKeplerAnomaly,
} from './solarSystemData';

test('solar system includes all 8 planets in exact heliocentric order', () => {
  assert.deepEqual(
    SOLAR_SYSTEM_PLANETS.map((p) => p.id),
    ['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune']
  );
});

test('inner planets strictly revolve faster than outer planets per Keplerian periods and NASA velocities', () => {
  for (let i = 0; i < SOLAR_SYSTEM_PLANETS.length - 1; i++) {
    const inner = SOLAR_SYSTEM_PLANETS[i];
    const outer = SOLAR_SYSTEM_PLANETS[i + 1];

    const wInner = computeMeanAngularVelocityRadPerDay(inner.orbitalPeriodDays);
    const wOuter = computeMeanAngularVelocityRadPerDay(outer.orbitalPeriodDays);
    assert.ok(
      wInner > wOuter,
      `${inner.name} angular speed (${wInner}) must exceed ${outer.name} (${wOuter})`
    );
    assert.ok(
      inner.orbitalSpeedKmS > outer.orbitalSpeedKmS,
      `${inner.name} velocity (${inner.orbitalSpeedKmS} km/s) must exceed ${outer.name} (${outer.orbitalSpeedKmS} km/s)`
    );
    assert.ok(
      inner.orbitalPeriodDays < outer.orbitalPeriodDays,
      `${inner.name} period must be shorter than ${outer.name}`
    );
    assert.ok(
      inner.sceneOrbitRadius < outer.sceneOrbitRadius,
      `${inner.name} orbit radius must be inside ${outer.name}`
    );
  }

  const mercury = SOLAR_SYSTEM_PLANETS.find((p) => p.id === 'mercury')!;
  const earth = SOLAR_SYSTEM_PLANETS.find((p) => p.id === 'earth')!;
  const neptune = SOLAR_SYSTEM_PLANETS.find((p) => p.id === 'neptune')!;

  const mercuryToEarthRatio = earth.orbitalPeriodDays / mercury.orbitalPeriodDays;
  assert.ok(Math.abs(mercuryToEarthRatio - 4.152) < 0.01);

  const mercuryToNeptuneRatio = neptune.orbitalPeriodDays / mercury.orbitalPeriodDays;
  assert.ok(Math.abs(mercuryToNeptuneRatio - 684.3) < 1.0);
});

test('Kepler equation solver converges accurately and honors Kepler 2nd Law (faster at perihelion)', () => {
  const mercury = SOLAR_SYSTEM_PLANETS.find((p) => p.id === 'mercury')!;
  for (const M of [0, 0.4, 1.2, 2.3, 3.14, 4.9, 6.0]) {
    const E = solveKeplerAnomaly(M, mercury.eccentricity);
    const residual = Math.abs(E - mercury.eccentricity * Math.sin(E) - M);
    assert.ok(residual < 1e-8, `residual ${residual} too large for M=${M}`);
  }

  const perihelionSpeed = computeInstantaneousSpeedFactor(mercury.eccentricity, 0);
  const aphelionSpeed = computeInstantaneousSpeedFactor(mercury.eccentricity, Math.PI);
  assert.ok(perihelionSpeed > aphelionSpeed);
});

test('planet spin direction marks Venus and Uranus retrograde and all positions remain finite', () => {
  const venus = SOLAR_SYSTEM_PLANETS.find((p) => p.id === 'venus')!;
  const uranus = SOLAR_SYSTEM_PLANETS.find((p) => p.id === 'uranus')!;
  const earth = SOLAR_SYSTEM_PLANETS.find((p) => p.id === 'earth')!;
  const jupiter = SOLAR_SYSTEM_PLANETS.find((p) => p.id === 'jupiter')!;

  assert.ok(computeVisualSpinRateRadPerSec(venus.rotationPeriodDays) < 0);
  assert.ok(computeVisualSpinRateRadPerSec(uranus.rotationPeriodDays) < 0);
  assert.ok(computeVisualSpinRateRadPerSec(earth.rotationPeriodDays) > 0);
  assert.ok(
    computeVisualSpinRateRadPerSec(jupiter.rotationPeriodDays) >
      computeVisualSpinRateRadPerSec(earth.rotationPeriodDays)
  );

  for (const planet of SOLAR_SYSTEM_PLANETS) {
    const p0 = computePlanetPosition(planet, 0);
    const p1 = computePlanetPosition(planet, planet.orbitalPeriodDays);
    // After one exact orbital period, planet returns to its starting position
    assert.ok(Math.hypot(p1.x - p0.x, p1.y - p0.y, p1.z - p0.z) < 1e-6);

    const curve = sampleOrbitCurvePoints(planet, 32);
    assert.equal(curve.length, 32);
    for (const pt of curve) {
      assert.ok(Number.isFinite(pt.x) && Number.isFinite(pt.y) && Number.isFinite(pt.z));
    }
  }
});

test('moon counts, clickable moons, Earth-Moon comparisons, and cosmic scale references are accurate', () => {
  const byId = Object.fromEntries(SOLAR_SYSTEM_PLANETS.map((p) => [p.id, p]));

  // Verified NASA/IAU-MPC moon counts
  assert.equal(byId.mercury.moonCount, 0);
  assert.equal(byId.venus.moonCount, 0);
  assert.equal(byId.earth.moonCount, 1);
  assert.equal(byId.mars.moonCount, 2);
  assert.ok(byId.jupiter.moonCount >= 100);
  assert.ok(byId.saturn.moonCount > byId.jupiter.moonCount);
  assert.equal(byId.uranus.moonCount, 29);
  assert.equal(byId.neptune.moonCount, 16);

  // Every planet with moons has clickable moon entries with positive speed & diameter
  for (const planet of SOLAR_SYSTEM_PLANETS) {
    if (planet.moonCount > 0) {
      assert.ok(
        Array.isArray(planet.moons) && planet.moons.length >= 1,
        `${planet.name} has ${planet.moonCount} moons and must include clickable moons`
      );
      for (const m of planet.moons) {
        assert.ok(m.orbitalSpeedKmS > 0);
        assert.ok(m.diameterKm > 0);
        assert.ok(m.periodDays !== 0);
      }
    }
  }

  // Io vs Earth's Moon (~17x faster, ~1.05x wider)
  const io = byId.jupiter.moons!.find((m) => m.id === 'io')!;
  const ioCmp = compareMoonToEarthMoon(io);
  assert.ok(ioCmp.speedRatio > 16.5 && ioCmp.speedRatio < 17.5);
  assert.ok(ioCmp.sizeRatio > 1.03 && ioCmp.sizeRatio < 1.07);
  assert.match(ioCmp.speedText, /faster than Earth’s Moon/);
  assert.match(ioCmp.sizeText, /wider than Earth’s Moon/);

  // Phobos vs Earth's Moon (>2x faster, <0.01x diameter)
  const phobos = byId.mars.moons!.find((m) => m.id === 'phobos')!;
  const phobosCmp = compareMoonToEarthMoon(phobos);
  assert.ok(phobosCmp.speedRatio > 2.0);
  assert.ok(phobosCmp.sizeRatio < 0.01);
  assert.match(formatOrbitalPeriod(phobos.periodDays), /hrs$/);

  // Titan vs Earth's Moon (>1.4x wider, >5x faster)
  const titan = byId.saturn.moons!.find((m) => m.id === 'titan')!;
  const titanCmp = compareMoonToEarthMoon(titan);
  assert.ok(titanCmp.sizeRatio > 1.4);
  assert.ok(titanCmp.speedRatio > 5.0);

  // Sun vs Earth and Proxima Centauri reference
  const sunVsEarth = compareSizeToEarth(SUN_META.diameterKm);
  assert.ok(sunVsEarth.ratio > 109 && sunVsEarth.ratio < 110);
  assert.ok(COSMIC_SCALE_REFERENCE.nearestStar.distanceLightYears > 4.2);

  // Retrograde moon Triton formats with positive period duration
  const triton = byId.neptune.moons!.find((m) => m.id === 'triton')!;
  assert.ok(triton.periodDays < 0);
  assert.match(formatOrbitalPeriod(triton.periodDays), /^5\.9 days$/);

  // Heliocentric speed vs Earth
  const mercSpeed = compareSpeedToEarth(byId.mercury.orbitalSpeedKmS);
  const neptSpeed = compareSpeedToEarth(byId.neptune.orbitalSpeedKmS);
  assert.ok(mercSpeed.ratio > 1.5);
  assert.ok(neptSpeed.ratio < 0.25);
});
