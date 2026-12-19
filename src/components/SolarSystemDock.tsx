import React, { useState } from 'react';
import { ArrowLeft, ChevronDown, ChevronUp, Pause, Play, RotateCcw } from 'lucide-react';
import {
  COSMIC_SCALE_REFERENCE,
  CelestialSelection,
  SOLAR_SYSTEM_PLANETS,
  SPEED_PRESETS,
} from '../three/solarSystemData';
import { CelestialInfoPanel } from './CelestialInfoPanel';

interface SolarSystemDockProps {
  speedMultiplier: number;
  paused: boolean;
  selectedBody: CelestialSelection | null;
  onChangeSpeed: (multiplier: number) => void;
  onTogglePause: () => void;
  onSelectBody: (selection: CelestialSelection | null) => void;
  onResetView: () => void;
  onExit: () => void;
}

export const SolarSystemDock: React.FC<SolarSystemDockProps> = ({
  speedMultiplier,
  paused,
  selectedBody,
  onChangeSpeed,
  onTogglePause,
  onSelectBody,
  onResetView,
  onExit,
}) => {
  const [collapsed, setCollapsed] = useState(false);

  const focusedPlanetId =
    selectedBody && (selectedBody.kind === 'planet' || selectedBody.kind === 'moon')
      ? selectedBody.planetId
      : null;

  return (
    <>
      {/* Minimal top-left exit / title pill so center viewport stays 100% unobstructed */}
      <div
        data-observatory-ui
        className="fixed top-5 left-5 z-30 flex items-center gap-3"
      >
        <button
          type="button"
          onClick={onExit}
          className="orbit-panel inline-flex min-h-[40px] items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-100 transition-colors hover:border-sky-300/50 hover:text-white focus-visible:outline-2 focus-visible:outline-sky-300"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Syllabus</span>
        </button>

        <div className="orbit-panel hidden px-3.5 py-2 sm:block">
          <div className="font-mono text-[11px] tracking-[0.16em] text-sky-300/90 uppercase">
            Keplerian Solar System
          </div>
        </div>
      </div>

      {/* Selected Planet / Moon / Sun Detail Card (top-right, unobstructed center) */}
      {selectedBody && (
        <CelestialInfoPanel
          selection={selectedBody}
          variant="observatory"
          onSelectBody={(next) => onSelectBody(next)}
          onClose={() => onSelectBody(null)}
        />
      )}

      {/* Collapsible Unified Bottom Control Dock */}
      <div
        data-observatory-ui
        className="fixed bottom-4 left-1/2 z-30 w-[min(1280px,96vw)] -translate-x-1/2"
      >
        <div className="mb-1.5 flex justify-center">
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="orbit-panel inline-flex items-center gap-1.5 px-3 py-1 font-mono text-[11px] text-slate-300 transition-colors hover:border-sky-300/40 hover:text-white focus-visible:outline-2 focus-visible:outline-sky-300"
          >
            {collapsed ? (
              <>
                <ChevronUp className="h-3.5 w-3.5" />
                <span>Show Controls</span>
              </>
            ) : (
              <>
                <ChevronDown className="h-3.5 w-3.5" />
                <span>Hide Controls</span>
              </>
            )}
          </button>
        </div>

        {!collapsed && (
          <div className="orbit-panel overflow-hidden px-3.5 py-3 sm:px-4">
            {/* Top row: brief hint + playback & speed controls */}
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 text-xs text-slate-300">
                Click any planet, moon, or the Sun · Drag to orbit · Scroll to zoom
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={onTogglePause}
                  aria-label={paused ? 'Resume orbits' : 'Pause orbits'}
                  className="inline-flex min-h-[32px] items-center gap-1.5 border border-slate-400/20 bg-[#0a1020] px-2.5 py-1 text-xs font-medium text-slate-200 transition-colors hover:border-sky-300/45 hover:text-white focus-visible:outline-2 focus-visible:outline-sky-300"
                >
                  {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                  <span>{paused ? 'Play' : 'Pause'}</span>
                </button>

                <div
                  className="flex items-center border border-slate-400/20 bg-[#0a1020]"
                  role="group"
                  aria-label="Orbital speed"
                >
                  {SPEED_PRESETS.map((preset) => {
                    const active = speedMultiplier === preset.multiplier;
                    return (
                      <button
                        key={preset.multiplier}
                        type="button"
                        onClick={() => onChangeSpeed(preset.multiplier)}
                        title={preset.hint}
                        className={`min-h-[30px] px-2.5 py-1 font-mono text-xs transition-colors focus-visible:outline-2 focus-visible:outline-sky-300 ${
                          active
                            ? 'bg-sky-300/20 text-sky-100'
                            : 'text-slate-400 hover:text-slate-100'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onSelectBody(null);
                    onResetView();
                  }}
                  aria-label="Reset camera view"
                  className="inline-flex min-h-[32px] items-center gap-1.5 border border-slate-400/20 bg-[#0a1020] px-2.5 py-1 text-xs text-slate-300 transition-colors hover:border-sky-300/45 hover:text-white focus-visible:outline-2 focus-visible:outline-sky-300"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Reset</span>
                </button>
              </div>
            </div>

            {/* Middle row: All Planets + Sun + all 8 planets */}
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1 border-t border-slate-400/12 pt-2.5 xl:flex-nowrap">
              <button
                type="button"
                onClick={() => onSelectBody(null)}
                className={`min-h-[30px] shrink-0 whitespace-nowrap border px-2 py-1 text-[11px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-sky-300 ${
                  selectedBody === null
                    ? 'border-sky-300/55 bg-sky-300/16 text-sky-100'
                    : 'border-slate-400/14 bg-[#080d1a] text-slate-300 hover:border-slate-300/35 hover:text-white'
                }`}
              >
                All
              </button>

              <button
                type="button"
                onClick={() => onSelectBody({ kind: 'sun' })}
                className={`inline-flex min-h-[30px] shrink-0 whitespace-nowrap items-center gap-1.5 border px-2 py-1 text-[11px] transition-colors focus-visible:outline-2 focus-visible:outline-sky-300 ${
                  selectedBody?.kind === 'sun'
                    ? 'border-amber-300/65 bg-amber-300/18 text-amber-100'
                    : 'border-slate-400/14 bg-[#080d1a] text-slate-300 hover:border-amber-300/40 hover:text-white'
                }`}
              >
                <span
                  className="inline-block h-2 w-2 shrink-0 rounded-full bg-amber-300"
                  aria-hidden="true"
                />
                <span className="font-medium">Sun</span>
              </button>

              {SOLAR_SYSTEM_PLANETS.map((planet) => {
                const active = focusedPlanetId === planet.id;
                return (
                  <button
                    key={planet.id}
                    type="button"
                    onClick={() => onSelectBody({ kind: 'planet', planetId: planet.id })}
                    className={`inline-flex min-h-[30px] shrink-0 whitespace-nowrap items-center gap-1 border px-1.5 py-1 text-[11px] transition-colors focus-visible:outline-2 focus-visible:outline-sky-300 ${
                      active
                        ? 'border-sky-300/60 bg-sky-300/18 text-white'
                        : 'border-slate-400/14 bg-[#080d1a] text-slate-300 hover:border-slate-300/35 hover:text-white'
                    }`}
                  >
                    <span
                      className="inline-block h-1.5 w-1.5 shrink-0 rounded-full"
                      style={{ backgroundColor: planet.accentHex }}
                      aria-hidden="true"
                    />
                    <span className="font-medium">{planet.name}</span>
                    <span className="hidden font-mono text-[9.5px] text-slate-400 tabular-nums xl:inline">
                      {planet.orbitalSpeedKmS.toFixed(1)} km/s
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Bottom scale reference row: Earth vs Sun & Nearest Star distance/size */}
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-6 gap-y-1 border-t border-slate-400/12 pt-2 text-[11px] text-slate-400">
              <span>
                <span className="text-slate-200">Earth → Sun:</span>{' '}
                <span className="font-mono text-slate-300 tabular-nums">
                  {COSMIC_SCALE_REFERENCE.earthToSun.distanceKmLabel}
                </span>{' '}
                (1 AU · {COSMIC_SCALE_REFERENCE.earthToSun.lightTimeLabel} light) · Sun is{' '}
                <span className="font-mono text-amber-200 tabular-nums">
                  {COSMIC_SCALE_REFERENCE.earthToSun.sunDiameterRatio.toFixed(1)}×
                </span>{' '}
                wider (~1.3M Earths fit inside)
              </span>
              <span>
                <span className="text-slate-200">Nearest Star ({COSMIC_SCALE_REFERENCE.nearestStar.name}):</span>{' '}
                <span className="font-mono text-sky-200 tabular-nums">
                  {COSMIC_SCALE_REFERENCE.nearestStar.distanceLightYears.toFixed(2)} ly
                </span>{' '}
                ({COSMIC_SCALE_REFERENCE.nearestStar.distanceAU.toLocaleString()} AU ·{' '}
                {COSMIC_SCALE_REFERENCE.nearestStar.sizeVsEarthRatio.toFixed(1)}× wider than Earth)
              </span>
            </div>
          </div>
        )}
      </div>
    </>
  );
};
