import React from 'react';
import { ArrowLeft, Maximize2, X } from 'lucide-react';
import {
  COSMIC_SCALE_REFERENCE,
  CelestialSelection,
  EARTH_DIAMETER_KM,
  EARTH_MOON_DIAMETER_KM,
  EARTH_MOON_SPEED_KMS,
  SOLAR_SYSTEM_PLANETS,
  SUN_META,
  compareMoonToEarthMoon,
  compareSizeToEarth,
  compareSpeedToEarth,
  formatDistanceKmFromAU,
  formatLightTimeFromAU,
  formatOrbitalPeriod,
} from '../three/solarSystemData';

interface CelestialInfoPanelProps {
  selection: CelestialSelection;
  onSelectBody: (selection: CelestialSelection) => void;
  onClose: () => void;
  /** Optional button to jump straight into full-screen observatory view when clicked from the front screen */
  onOpenObservatory?: () => void;
  /** Optional compact positioning mode */
  variant?: 'hero' | 'observatory';
}

export const CelestialInfoPanel: React.FC<CelestialInfoPanelProps> = ({
  selection,
  onSelectBody,
  onClose,
  onOpenObservatory,
  variant = 'hero',
}) => {
  const isSun = selection.kind === 'sun';
  const planet =
    selection.kind === 'planet' || selection.kind === 'moon'
      ? SOLAR_SYSTEM_PLANETS.find((p) => p.id === selection.planetId) ?? null
      : null;
  const moon =
    selection.kind === 'moon' && planet?.moons
      ? planet.moons.find((m) => m.id === selection.moonId) ?? null
      : null;

  const wrapperClass =
    variant === 'hero'
      ? 'fixed right-5 top-24 z-30 w-[min(370px,calc(100vw-2.5rem))] max-h-[calc(100vh-8rem)] overflow-y-auto'
      : 'fixed right-5 top-5 z-30 w-[min(360px,calc(100vw-2.5rem))] max-h-[calc(100vh-14.5rem)] overflow-y-auto';

  return (
    <aside
      data-observatory-ui
      role="region"
      aria-label="Selected celestial body details"
      className={`orbit-panel ${wrapperClass} p-4 text-slate-100 shadow-2xl`}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3 border-b border-slate-400/15 pb-3">
        <div className="min-w-0">
          {moon && planet && (
            <button
              type="button"
              onClick={() => onSelectBody({ kind: 'planet', planetId: planet.id })}
              className="mb-1 inline-flex items-center gap-1 font-mono text-[10px] tracking-[0.08em] text-sky-300/90 uppercase hover:text-sky-200"
            >
              <ArrowLeft className="h-3 w-3" />
              <span>{planet.name} moon</span>
            </button>
          )}
          <div className="flex items-center gap-2">
            {planet && !moon && (
              <span
                className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: planet.accentHex }}
                aria-hidden="true"
              />
            )}
            {moon && (
              <span
                className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: moon.colorHex }}
                aria-hidden="true"
              />
            )}
            <h3 className="truncate font-display text-lg font-semibold text-slate-50">
              {isSun ? SUN_META.name : moon ? moon.name : planet?.name}
            </h3>
          </div>
          <p className="mt-0.5 text-[11px] text-slate-400">
            {isSun
              ? SUN_META.category
              : moon && planet
                ? `Natural satellite of ${planet.name}`
                : planet?.category}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {onOpenObservatory && (
            <button
              type="button"
              onClick={onOpenObservatory}
              title="Zoom in full-screen"
              aria-label="Open in full-screen solar system"
              className="inline-flex h-7 w-7 items-center justify-center border border-slate-400/18 bg-[#080d1a] text-slate-300 transition-colors hover:border-sky-300/45 hover:text-white"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close celestial details"
            className="inline-flex h-7 w-7 items-center justify-center border border-slate-400/18 bg-[#080d1a] text-slate-300 transition-colors hover:border-sky-300/45 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* SUN DETAILS */}
      {isSun && (
        <div className="mt-3 space-y-3">
          <div className="grid grid-cols-2 gap-2.5">
            <StatCell
              label="Diameter"
              value={`${SUN_META.diameterKm.toLocaleString()} km`}
              sub={`${COSMIC_SCALE_REFERENCE.earthToSun.sunDiameterRatio.toFixed(1)}× wider than Earth`}
            />
            <StatCell
              label="Volume vs Earth"
              value={`~1.3M Earths`}
              sub={`${SUN_META.solarSystemMassPercent}% of system mass`}
            />
            <StatCell
              label="Surface Temp"
              value={`${SUN_META.surfaceTempK.toLocaleString()} K`}
              sub="G2V photosphere"
            />
            <StatCell
              label="Distance to Earth"
              value={COSMIC_SCALE_REFERENCE.earthToSun.distanceKmLabel}
              sub={`1 AU · ${COSMIC_SCALE_REFERENCE.earthToSun.lightTimeLabel} light`}
            />
          </div>
          <p className="text-[11px] leading-relaxed text-slate-300">
            Click any of the eight planets or their orbiting moons to compare their exact size,
            orbital speed, and moon counts against Earth and Earth’s Moon.
          </p>
        </div>
      )}

      {/* PLANET DETAILS */}
      {planet && !moon && (() => {
        const sizeVsEarth = compareSizeToEarth(planet.diameterKm);
        const speedVsEarth = compareSpeedToEarth(planet.orbitalSpeedKmS);
        return (
          <div className="mt-3 space-y-3">
            <div className="grid grid-cols-2 gap-2.5">
              <StatCell
                label="Size vs Earth"
                value={sizeVsEarth.text}
                sub={`Ø ${planet.diameterKm.toLocaleString()} km`}
              />
              <StatCell
                label="Orbital Speed"
                value={`${planet.orbitalSpeedKmS.toFixed(2)} km/s`}
                sub={speedVsEarth.text}
              />
              <StatCell
                label="Distance from Sun"
                value={`${planet.distanceAU.toFixed(2)} AU`}
                sub={`${formatDistanceKmFromAU(planet.distanceAU)} · ${formatLightTimeFromAU(planet.distanceAU)} light`}
              />
              <StatCell
                label="Orbital Period"
                value={formatOrbitalPeriod(planet.orbitalPeriodDays)}
                sub={planet.rotationPeriodDays < 0 ? 'Retrograde spin' : `Axial tilt ${planet.axialTiltDeg.toFixed(1)}°`}
              />
            </div>

            {/* Moon Count & Moon Comparison vs Earth's Moon */}
            <div className="border-t border-slate-400/12 pt-3">
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-mono text-[10px] tracking-[0.12em] text-slate-400 uppercase">
                  Moons ({planet.moonCount})
                </span>
                {planet.moonCountNote && (
                  <span className="text-[10px] text-slate-400">{planet.moonCountNote}</span>
                )}
              </div>

              {planet.moonCount === 0 ? (
                <p className="mt-1.5 text-xs text-slate-400">
                  {planet.name} has no natural moons.
                </p>
              ) : (
                <div className="mt-2 space-y-1.5">
                  {planet.moons?.map((m) => {
                    const cmp = compareMoonToEarthMoon(m);
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() =>
                          onSelectBody({ kind: 'moon', planetId: planet.id, moonId: m.id })
                        }
                        className="w-full border border-slate-400/14 bg-[#080d1a] px-2.5 py-2 text-left transition-colors hover:border-sky-300/45"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-100">
                            <span
                              className="inline-block h-2 w-2 rounded-full"
                              style={{ backgroundColor: m.colorHex }}
                              aria-hidden="true"
                            />
                            {m.name}
                          </span>
                          <span className="font-mono text-[11px] text-sky-200 tabular-nums">
                            {m.orbitalSpeedKmS.toFixed(2)} km/s
                          </span>
                        </div>
                        <div className="mt-1 grid grid-cols-1 gap-0.5 text-[10px] text-slate-400">
                          <span>Speed: {cmp.speedText}</span>
                          <span>
                            Size: {cmp.sizeText} (Ø {m.diameterKm.toLocaleString()} km)
                          </span>
                        </div>
                      </button>
                    );
                  })}
                  {planet.moonCount > (planet.moons?.length ?? 0) && (
                    <p className="pt-0.5 text-[10px] text-slate-400">
                      Showing {planet.moons?.length === 1 ? 'major' : `${planet.moons?.length} major`} moon
                      {(planet.moons?.length ?? 0) === 1 ? '' : 's'} out of {planet.moonCount} confirmed.
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* MOON DETAILS */}
      {moon && planet && (() => {
        const cmp = compareMoonToEarthMoon(moon);
        const sizeVsEarth = compareSizeToEarth(moon.diameterKm);
        return (
          <div className="mt-3 space-y-3">
            {moon.highlight && (
              <p className="border-l-2 border-sky-400/50 pl-2.5 text-xs text-sky-100/90">
                {moon.highlight}
              </p>
            )}
            <div className="grid grid-cols-2 gap-2.5">
              <StatCell
                label="Moon Speed"
                value={`${moon.orbitalSpeedKmS.toFixed(2)} km/s`}
                sub={cmp.speedText}
              />
              <StatCell
                label="Size vs Earth’s Moon"
                value={cmp.sizeText}
                sub={`Ø ${moon.diameterKm.toLocaleString()} km`}
              />
              <StatCell
                label="Size vs Earth"
                value={sizeVsEarth.text}
                sub={`Earth Ø ${EARTH_DIAMETER_KM.toLocaleString()} km`}
              />
              <StatCell
                label="Orbital Period"
                value={formatOrbitalPeriod(moon.periodDays)}
                sub={moon.periodDays < 0 ? 'Retrograde orbit' : `${moon.distanceFromParentKm.toLocaleString()} km from ${planet.name}`}
              />
            </div>
            <p className="text-[10px] text-slate-400">
              Baseline Earth’s Moon: {EARTH_MOON_SPEED_KMS.toFixed(3)} km/s · Ø{' '}
              {EARTH_MOON_DIAMETER_KM.toLocaleString()} km · {planet.name} has {planet.moonCount} confirmed moon
              {planet.moonCount === 1 ? '' : 's'}.
            </p>
          </div>
        );
      })()}

      {/* Cosmic Scale Footer (shown on hero popup; Observatory dock displays it persistently below) */}
      {variant === 'hero' && (
        <div className="mt-3 border-t border-slate-400/15 pt-2.5 text-[10px] leading-relaxed text-slate-400">
          <div className="font-mono tracking-[0.12em] text-slate-300 uppercase">
            Earth · Sun · Star Scale
          </div>
          <div className="mt-1 space-y-0.5">
            <div>
              <span className="text-slate-200">Earth → Sun:</span>{' '}
              {COSMIC_SCALE_REFERENCE.earthToSun.distanceKmLabel} (1 AU ·{' '}
              {COSMIC_SCALE_REFERENCE.earthToSun.lightTimeLabel} light) · Sun is{' '}
              <span className="font-mono text-amber-200 tabular-nums">
                {COSMIC_SCALE_REFERENCE.earthToSun.sunDiameterRatio.toFixed(1)}×
              </span>{' '}
              wider (~1.3M Earths inside)
            </div>
            <div>
              <span className="text-slate-200">Nearest star ({COSMIC_SCALE_REFERENCE.nearestStar.name}):</span>{' '}
              <span className="font-mono text-sky-200 tabular-nums">
                {COSMIC_SCALE_REFERENCE.nearestStar.distanceLightYears.toFixed(2)} ly
              </span>{' '}
              ({COSMIC_SCALE_REFERENCE.nearestStar.distanceAU.toLocaleString()} AU ·{' '}
              {COSMIC_SCALE_REFERENCE.nearestStar.sizeVsEarthRatio.toFixed(1)}× wider than Earth)
            </div>
          </div>
        </div>
      )}
    </aside>
  );
};

const StatCell: React.FC<{ label: string; value: string; sub: string }> = ({
  label,
  value,
  sub,
}) => (
  <div className="border border-slate-400/12 bg-[#070c18] p-2">
    <div className="font-mono text-[9px] tracking-[0.1em] text-slate-400 uppercase">{label}</div>
    <div className="mt-0.5 font-mono text-xs font-semibold text-slate-100 tabular-nums leading-snug">
      {value}
    </div>
    <div className="mt-0.5 text-[10px] text-slate-400 leading-tight">{sub}</div>
  </div>
);
