import React, { useId, useMemo } from 'react';
import { CoulombicAtomProfile } from '../utils/coulombicPhysics';

interface CoulombicAtomSVGProps {
  profile: CoulombicAtomProfile;
  scaleMaxPm: number;
  compareRadiusPm?: number;
  compareSymbol?: string;
  showForceArrows: boolean;
  showShielding: boolean;
  showSizeOverlay: boolean;
  animateOrbits: boolean;
  isDark: boolean;
}

interface ElectronPoint {
  x: number;
  y: number;
}

/**
 * Computes evenly distributed or Hund-paired electron positions along a 2D circular shell.
 */
function getShellElectronPositions(
  count: number,
  shellIndex: number,
  radius: number,
  cx: number,
  cy: number
): ElectronPoint[] {
  if (count <= 0) return [];

  // K shell (n=1, up to 2 electrons): top and bottom or balanced pair
  if (shellIndex === 0) {
    if (count === 1) {
      return [{ x: cx, y: cy - radius }];
    }
    return [
      { x: cx, y: cy - radius },
      { x: cx, y: cy + radius },
    ];
  }

  // Up to 8 electrons: clean cardinal Hund filling (N, E, S, W singly, then spin-pairs)
  if (count <= 8) {
    const stations = [-Math.PI / 2, 0, Math.PI / 2, Math.PI];
    const counts = [0, 0, 0, 0];
    for (let i = 0; i < count; i++) {
      counts[i % 4] += 1;
    }
    const pairGap = Math.min(0.24, Math.max(0.08, 7.5 / Math.max(radius, 20)));
    const pts: ElectronPoint[] = [];
    for (let s = 0; s < 4; s++) {
      const angle = stations[s];
      if (counts[s] === 1) {
        pts.push({
          x: cx + radius * Math.cos(angle),
          y: cy + radius * Math.sin(angle),
        });
      } else if (counts[s] === 2) {
        pts.push({
          x: cx + radius * Math.cos(angle - pairGap),
          y: cy + radius * Math.sin(angle - pairGap),
        });
        pts.push({
          x: cx + radius * Math.cos(angle + pairGap),
          y: cy + radius * Math.sin(angle + pairGap),
        });
      }
    }
    return pts;
  }

  // 9–32 electrons (inner d/f-filled shells): clean uniform radial spacing
  const pts: ElectronPoint[] = [];
  const startAngle = -Math.PI / 2 + (shellIndex % 2 === 0 ? 0 : Math.PI / count);
  for (let i = 0; i < count; i++) {
    const angle = startAngle + (i / count) * Math.PI * 2;
    pts.push({
      x: cx + radius * Math.cos(angle),
      y: cy + radius * Math.sin(angle),
    });
  }
  return pts;
}

export const CoulombicAtomSVG: React.FC<CoulombicAtomSVGProps> = ({
  profile,
  scaleMaxPm,
  compareRadiusPm,
  compareSymbol,
  showForceArrows,
  showShielding,
  showSizeOverlay,
  animateOrbits,
  isDark,
}) => {
  const uid = useId().replace(/:/g, '');
  const width = 400;
  const height = 276;
  const cx = 200;
  const cy = 128;
  const maxVisualR = 104;

  // Map empirical/ionic radius (pm) linearly onto SVG visual radius using the shared scale
  const mapPmToVisualR = (pm: number) => {
    const ratio = Math.max(0.08, Math.min(1.06, pm / Math.max(120, scaleMaxPm)));
    return Math.max(25, ratio * maxVisualR);
  };

  const outerR = mapPmToVisualR(profile.radiusPm);
  const compareR =
    compareRadiusPm !== undefined ? mapPmToVisualR(compareRadiusPm) : undefined;

  // Nucleus size scales gently so tiny atoms (He 31 pm, F 42 pm) stay crisp and uncrowded
  const nucleusR = outerR < 38 ? 11.5 : outerR < 52 ? 13.5 : 16;

  // Compute concentric shell radii for all occupied principal energy levels (1..n)
  const shellRadii = useMemo(() => {
    const n = profile.shells.length;
    if (n <= 1) return [outerR];
    const minInnerR = nucleusR + Math.min(11, Math.max(6, (outerR - nucleusR) * 0.25));
    const span = Math.max(6, outerR - minInnerR);
    return profile.shells.map((_, idx) => {
      if (idx === n - 1) return outerR;
      // Slightly tighter spacing near core, breathing room before valence shell
      const t = idx / (n - 1);
      return minInnerR + span * Math.pow(t, 0.92);
    });
  }, [profile.shells, outerR, nucleusR]);

  const outermostCoreR =
    shellRadii.length > 1 ? shellRadii[shellRadii.length - 2] : 0;

  // Normalize Coulombic pull force for visual arrow strength (0.15 to 1.0)
  const forceStrength = useMemo(() => {
    const norm = Math.log10(profile.relativeForce + 1) / 1.55;
    return Math.max(0.18, Math.min(1, norm));
  }, [profile.relativeForce]);

  // Reference scale tick rings (100 pm and 200 pm) so both atoms share a visible ruler
  const scaleTicksPm = useMemo(() => {
    const ticks = [100, 200];
    if (scaleMaxPm >= 290) ticks.push(300);
    return ticks.filter((t) => mapPmToVisualR(t) <= maxVisualR + 4);
  }, [scaleMaxPm]);

  const forceAngles = [Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4];
  const arrowStrokeWidth = 1.6 + forceStrength * 2.6;
  const arrowLen = Math.min(
    Math.max(12, (outerR - nucleusR) * (0.28 + forceStrength * 0.34)),
    Math.max(10, outerR - nucleusR - 9)
  );

  // Semantic colors tuned for WCAG AA contrast in both light & dark modes
  const gridColor = isDark ? '#1E293B' : '#E2E8F0';
  const tickTextColor = isDark ? '#64748B' : '#94A3B8';
  const coreRingColor = isDark ? '#F59E0B' : '#D97706';
  const coreDotFill = isDark ? '#FBBF24' : '#D97706';
  const valenceRingColor = isDark ? '#38BDF8' : '#0284C7';
  const valenceDotFill = isDark ? '#7DD3FC' : '#0369A1';
  const valenceDotStroke = isDark ? '#0B1120' : '#FFFFFF';
  const forceArrowColor = isDark ? '#34D399' : '#059669';
  const compareRingColor = isDark ? '#94A3B8' : '#64748B';
  const rulerColor = isDark ? '#E2E8F0' : '#334155';

  const isSmallerThanCompare =
    compareRadiusPm !== undefined && profile.radiusPm < compareRadiusPm;
  const isLargerThanCompare =
    compareRadiusPm !== undefined && profile.radiusPm > compareRadiusPm;

  return (
    <div className="w-full h-full flex items-center justify-center relative select-none">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-full max-h-[285px]"
        role="img"
        aria-label={`2D Coulombic shell diagram of ${profile.displayName}, atomic radius ${profile.radiusPm} picometers, ${profile.protons} protons, ${profile.energyLevels} energy levels, effective nuclear charge ${profile.zEff}`}
      >
        <defs>
          {/* Radial Amber Core Shielding Halo */}
          <radialGradient id={`shield-${uid}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={coreRingColor} stopOpacity={isDark ? 0.32 : 0.24} />
            <stop offset="78%" stopColor={coreRingColor} stopOpacity={isDark ? 0.16 : 0.13} />
            <stop offset="100%" stopColor={coreRingColor} stopOpacity={0.04} />
          </radialGradient>

          {/* Subtle Nucleus Gradient */}
          <radialGradient id={`nucleus-${uid}`} cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#F87171" />
            <stop offset="65%" stopColor="#DC2626" />
            <stop offset="100%" stopColor="#991B1B" />
          </radialGradient>

          {/* Arrowhead Marker for Inward Coulombic Pull */}
          <marker
            id={`arrow-${uid}`}
            viewBox="0 0 10 10"
            refX="7"
            refY="5"
            markerWidth="5.2"
            markerHeight="5.2"
            orient="auto-start-reverse"
          >
            <path d="M 0 1.2 L 8.5 5 L 0 8.8 z" fill={forceArrowColor} />
          </marker>
        </defs>

        {/* Background Reference Picometer Ruler Rings */}
        {scaleTicksPm.map((pm) => {
          const r = mapPmToVisualR(pm);
          return (
            <g key={`tick-${pm}`}>
              <circle
                cx={cx}
                cy={cy}
                r={r}
                fill="none"
                stroke={gridColor}
                strokeWidth="1"
                strokeDasharray="2 4"
              />
              <text
                x={cx + r + 3}
                y={cy - 3}
                fontSize="9.5"
                fontFamily="ui-monospace, monospace"
                fill={tickTextColor}
              >
                {pm}
              </text>
            </g>
          );
        })}

        {/* Comparison Ghost Silhouette Overlay (Shows Exact Contraction/Expansion vs Other Atom) */}
        {showSizeOverlay && compareR !== undefined && compareRadiusPm !== profile.radiusPm && (
          <g>
            <circle
              cx={cx}
              cy={cy}
              r={compareR}
              fill={
                isSmallerThanCompare
                  ? isDark
                    ? 'rgba(56, 189, 248, 0.05)'
                    : 'rgba(2, 132, 199, 0.05)'
                  : 'none'
              }
              stroke={compareRingColor}
              strokeWidth="1.6"
              strokeDasharray="5 4"
              style={{ transition: 'r 320ms cubic-bezier(0.16, 1, 0.3, 1)' }}
            />
            <text
              x={cx}
              y={Math.max(12, cy - compareR - 6)}
              textAnchor="middle"
              fontSize="10.5"
              fontWeight="600"
              fontFamily="ui-monospace, monospace"
              fill={isDark ? '#CBD5E1' : '#475569'}
            >
              vs {compareSymbol}: {compareRadiusPm} pm
            </text>
          </g>
        )}

        {/* Inner Core Shielding Cloud (Between Nucleus and Valence Shell) */}
        {showShielding && profile.coreElectrons > 0 && outermostCoreR > nucleusR && (
          <g>
            <circle
              cx={cx}
              cy={cy}
              r={outermostCoreR + 4}
              fill={`url(#shield-${uid})`}
              stroke={coreRingColor}
              strokeOpacity={isDark ? 0.55 : 0.45}
              strokeWidth="1.2"
              strokeDasharray="3 3"
              style={{ transition: 'r 320ms cubic-bezier(0.16, 1, 0.3, 1)' }}
            />
          </g>
        )}

        {/* Concentric Shells + Real Electrons */}
        {profile.shells.map((electronCount, idx) => {
          const isValence = idx === profile.shells.length - 1;
          const r = shellRadii[idx];
          const pts = getShellElectronPositions(electronCount, idx, r, cx, cy);
          const dotR = isValence
            ? outerR < 38
              ? 3.6
              : 4.5
            : electronCount > 16
              ? 2.2
              : 3.1;

          return (
            <g key={`shell-${idx}`}>
              {/* Shell Orbit Ring */}
              <circle
                cx={cx}
                cy={cy}
                r={r}
                fill="none"
                stroke={isValence ? valenceRingColor : coreRingColor}
                strokeWidth={isValence ? 2.2 : 1.15}
                strokeOpacity={isValence ? 0.92 : isDark ? 0.5 : 0.48}
                style={{ transition: 'r 320ms cubic-bezier(0.16, 1, 0.3, 1)' }}
              />

              {/* Electrons on This Shell */}
              <g
                style={
                  animateOrbits
                    ? {
                        transformOrigin: `${cx}px ${cy}px`,
                        animation: `${idx % 2 === 1 ? 'orbit-ccw' : 'orbit-cw'} ${16 + idx * 8}s linear infinite`,
                      }
                    : undefined
                }
              >
                {pts.map((pt, eIdx) => (
                  <circle
                    key={`e-${idx}-${eIdx}`}
                    cx={pt.x}
                    cy={pt.y}
                    r={dotR}
                    fill={isValence ? valenceDotFill : coreDotFill}
                    stroke={isValence ? valenceDotStroke : isDark ? '#0F172A' : '#FFFFFF'}
                    strokeWidth={isValence ? 1.4 : 0.8}
                    style={{
                      transition: 'cx 320ms cubic-bezier(0.16, 1, 0.3, 1), cy 320ms cubic-bezier(0.16, 1, 0.3, 1)',
                    }}
                  />
                ))}
              </g>
            </g>
          );
        })}

        {/* Inward Coulombic Attraction Force Arrows (F ∝ Z_eff / r²) */}
        {showForceArrows && outerR - nucleusR >= 16 && (
          <g>
            {forceAngles.map((angle, i) => {
              const startR = outerR - 4;
              const endR = Math.max(nucleusR + 6, startR - arrowLen);
              const x1 = cx + startR * Math.cos(angle);
              const y1 = cy + startR * Math.sin(angle);
              const x2 = cx + endR * Math.cos(angle);
              const y2 = cy + endR * Math.sin(angle);
              return (
                <line
                  key={`force-${i}`}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={forceArrowColor}
                  strokeWidth={arrowStrokeWidth}
                  strokeLinecap="round"
                  strokeOpacity={0.55 + forceStrength * 0.45}
                  markerEnd={`url(#arrow-${uid})`}
                />
              );
            })}
          </g>
        )}

        {/* Center Nucleus with +Z Proton Charge */}
        <g>
          <circle
            cx={cx}
            cy={cy}
            r={nucleusR}
            fill={`url(#nucleus-${uid})`}
            stroke={isDark ? '#FCA5A5' : '#991B1B'}
            strokeWidth="1.5"
          />
          <text
            x={cx}
            y={cy + 4}
            textAnchor="middle"
            fontSize={nucleusR < 13 ? 10 : 11.5}
            fontWeight="800"
            fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
            fill="#FFFFFF"
          >
            +{profile.protons}
          </text>
        </g>

        {/* Bottom Proportional Radius Caliper Ruler (r = XX pm) */}
        <g transform={`translate(0, ${height - 24})`}>
          {/* Full diameter guide tick */}
          <line
            x1={cx}
            y1={0}
            x2={cx + outerR}
            y2={0}
            stroke={rulerColor}
            strokeWidth="1.8"
            style={{ transition: 'x2 320ms cubic-bezier(0.16, 1, 0.3, 1)' }}
          />
          <line x1={cx} y1={-4} x2={cx} y2={4} stroke={rulerColor} strokeWidth="1.8" />
          <line
            x1={cx + outerR}
            y1={-4}
            x2={cx + outerR}
            y2={4}
            stroke={rulerColor}
            strokeWidth="1.8"
            style={{ transition: 'x1 320ms cubic-bezier(0.16, 1, 0.3, 1), x2 320ms cubic-bezier(0.16, 1, 0.3, 1)' }}
          />
          <text
            x={cx - 8}
            y={4}
            textAnchor="end"
            fontSize="12"
            fontWeight="700"
            fontFamily="ui-monospace, monospace"
            fill={isDark ? '#F8FAFC' : '#0F172A'}
          >
            r = {profile.radiusPm} pm
          </text>

          {/* Compact size diff hint when comparing */}
          {showSizeOverlay && compareRadiusPm !== undefined && compareRadiusPm !== profile.radiusPm && (
            <text
              x={cx + outerR + 8}
              y={4}
              textAnchor="start"
              fontSize="11"
              fontWeight="700"
              fontFamily="ui-monospace, monospace"
              fill={
                isSmallerThanCompare
                  ? isDark
                    ? '#34D399'
                    : '#047857'
                  : isLargerThanCompare
                    ? isDark
                      ? '#FBBF24'
                      : '#B45309'
                    : tickTextColor
              }
            >
              {profile.radiusPm < compareRadiusPm ? 'Smaller' : 'Larger'}
            </text>
          )}
        </g>

        {/* Corner Legend Key (Unboxed Crisp Metadata) */}
        <g transform="translate(10, 14)" fontSize="10.5" fontWeight="600">
          <circle cx={4} cy={-3} r={3.5} fill="#DC2626" />
          <text x={11} y={0} fill={isDark ? '#CBD5E1' : '#334155'}>
            +{profile.protons} p⁺
          </text>

          <circle cx={4} cy={13} r={3.5} fill={valenceDotFill} />
          <text x={11} y={16} fill={isDark ? '#CBD5E1' : '#334155'}>
            {profile.valenceElectrons} val e⁻ (n={profile.energyLevels})
          </text>

          {profile.coreElectrons > 0 && (
            <>
              <circle cx={4} cy={29} r={3.5} fill={coreDotFill} />
              <text x={11} y={32} fill={isDark ? '#CBD5E1' : '#334155'}>
                {profile.coreElectrons} core e⁻
              </text>
            </>
          )}
        </g>

        {/* Top-Right Force Strength Readout */}
        {showForceArrows && (
          <g transform={`translate(${width - 10}, 14)`} textAnchor="end" fontSize="10.5" fontWeight="700">
            <text x={0} y={0} fill={forceArrowColor} fontFamily="ui-monospace, monospace">
              Pull F: {profile.relativeForce.toFixed(1)}
            </text>
            <text x={0} y={14} fill={isDark ? '#94A3B8' : '#64748B'} fontFamily="ui-monospace, monospace">
              Z_eff: {profile.zEff.toFixed(2)}
            </text>
          </g>
        )}
      </svg>
    </div>
  );
};
