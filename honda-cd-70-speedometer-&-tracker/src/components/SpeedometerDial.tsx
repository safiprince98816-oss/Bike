import { RideMode, UnitSystem } from '../types';
import { convertDistance, convertSpeed, distanceUnitLabel, estimateCd70Gear, speedUnitLabel } from '../utils/geo';

interface SpeedometerDialProps {
  speedKmh: number;
  maxSpeedRecordedKmh: number;
  odometerKm: number;
  tripKm: number;
  activeTripSlot: 'A' | 'B';
  onToggleTripSlot: () => void;
  unit: UnitSystem;
  rideMode: RideMode;
  speedAlertKmh: number;
  speedAlertEnabled: boolean;
  isReserveFuel: boolean;
  compact?: boolean;
  mirror?: boolean;
}

const CX = 200;
const CY = 200;
const START_ANGLE = -125; // degrees from 12 o'clock
const END_ANGLE = 125;
const SWEEP = END_ANGLE - START_ANGLE;

function polarToCartesian(cx: number, cy: number, radius: number, angleFromTopDeg: number) {
  const rad = ((angleFromTopDeg - 90) * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  };
}

function describeArc(cx: number, cy: number, radius: number, startAngle: number, endAngle: number): string {
  const start = polarToCartesian(cx, cy, radius, endAngle);
  const end = polarToCartesian(cx, cy, radius, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${radius} ${radius} 0 ${largeArc} 0 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

export function SpeedometerDial({
  speedKmh,
  maxSpeedRecordedKmh,
  odometerKm,
  tripKm,
  activeTripSlot,
  onToggleTripSlot,
  unit,
  rideMode,
  speedAlertKmh,
  speedAlertEnabled,
  isReserveFuel,
  compact = false,
  mirror = false,
}: SpeedometerDialProps) {
  const maxDialValue = unit === 'mph' ? 80 : 120;
  const redZoneStartValue = unit === 'mph' ? 55 : 90;
  const displaySpeed = Math.max(0, convertSpeed(speedKmh, unit));
  const clampedValue = Math.min(maxDialValue, displaySpeed);
  const needleAngle = START_ANGLE + (clampedValue / maxDialValue) * SWEEP;

  const displayAlertValue = convertSpeed(speedAlertKmh, unit);
  const alertAngle =
    speedAlertEnabled && speedAlertKmh > 0
      ? START_ANGLE + (Math.min(maxDialValue, displayAlertValue) / maxDialValue) * SWEEP
      : null;

  const peakDisplayValue = Math.min(maxDialValue, convertSpeed(maxSpeedRecordedKmh, unit));
  const peakAngle =
    maxSpeedRecordedKmh > 2
      ? START_ANGLE + (peakDisplayValue / maxDialValue) * SWEEP
      : null;

  const isOverspeed = speedAlertEnabled && speedKmh >= speedAlertKmh && speedKmh > 5;
  const gear = estimateCd70Gear(speedKmh);

  const majorStep = unit === 'mph' ? 10 : 10;
  const minorStep = unit === 'mph' ? 5 : 5;
  const fineStep = unit === 'mph' ? 2.5 : 2;

  const ticks: { angle: number; type: 'major' | 'minor' | 'fine'; value: number }[] = [];
  for (let v = 0; v <= maxDialValue + 0.001; v += fineStep) {
    const val = Math.round(v * 10) / 10;
    const isMajor = Math.abs(val % majorStep) < 0.01;
    const isMinor = !isMajor && Math.abs(val % minorStep) < 0.01;
    const angle = START_ANGLE + (val / maxDialValue) * SWEEP;
    ticks.push({
      angle,
      type: isMajor ? 'major' : isMinor ? 'minor' : 'fine',
      value: val,
    });
  }

  const redStartAngle = START_ANGLE + (redZoneStartValue / maxDialValue) * SWEEP;
  const activeArcPath =
    clampedValue > 0.5 ? describeArc(CX, CY, 168, START_ANGLE, needleAngle) : null;
  const redZoneArcPath = describeArc(CX, CY, 168, redStartAngle, END_ANGLE);

  const odoConverted = Math.max(0, convertDistance(odometerKm, unit));
  const odoInt = Math.floor(odoConverted) % 100000;
  const odoTenth = Math.floor((odoConverted % 1) * 10);
  const odoDigits = String(odoInt).padStart(5, '0').split('');

  const tripConverted = Math.max(0, convertDistance(tripKm, unit));
  const sizeClass = compact ? 'w-full max-w-[330px]' : 'w-full max-w-[420px]';

  return (
    <div
      className={`relative mx-auto select-none ${sizeClass} ${mirror ? 'hud-mirror' : ''}`}
      aria-label={`Speedometer reading ${Math.round(displaySpeed)} ${speedUnitLabel(unit)}`}
    >
      <svg viewBox="0 0 400 400" className="w-full h-auto block" role="img">
        <defs>
          <radialGradient id="dialFaceDark" cx="50%" cy="42%" r="62%">
            <stop offset="0%" stopColor="#1A1D24" />
            <stop offset="72%" stopColor="#0E1014" />
            <stop offset="100%" stopColor="#07080A" />
          </radialGradient>
          <radialGradient id="dialFaceLight" cx="50%" cy="38%" r="64%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="78%" stopColor="#F2F4F7" />
            <stop offset="100%" stopColor="#E4E7EC" />
          </radialGradient>
          <linearGradient id="bezelDark" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#3B414E" />
            <stop offset="35%" stopColor="#1B1F27" />
            <stop offset="75%" stopColor="#2A2F3A" />
            <stop offset="100%" stopColor="#14171D" />
          </linearGradient>
          <linearGradient id="bezelLight" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#D8DCE3" />
            <stop offset="45%" stopColor="#F7F8FA" />
            <stop offset="100%" stopColor="#C1C7D2" />
          </linearGradient>
        </defs>

        {/* Outer metallic bezel */}
        <circle
          cx={CX}
          cy={CY}
          r="194"
          className="fill-[url(#bezelLight)] dark:fill-[url(#bezelDark)]"
        />
        <circle
          cx={CX}
          cy={CY}
          r="184"
          className="fill-[url(#dialFaceLight)] dark:fill-[url(#dialFaceDark)] stroke-[#D0D5DD] dark:stroke-[#262B35]"
          strokeWidth="1.5"
        />

        {/* Overspeed outer halo ring */}
        {isOverspeed && (
          <circle
            cx={CX}
            cy={CY}
            r="180"
            fill="none"
            stroke="#D91F26"
            strokeWidth="3.5"
            strokeOpacity="0.9"
          />
        )}

        {/* Base scale track */}
        <path
          d={describeArc(CX, CY, 168, START_ANGLE, END_ANGLE)}
          fill="none"
          className="stroke-[#E2E6EC] dark:stroke-[#20242D]"
          strokeWidth="8"
          strokeLinecap="butt"
        />

        {/* Red danger zone arc */}
        <path
          d={redZoneArcPath}
          fill="none"
          stroke="#D91F26"
          strokeWidth="8"
          strokeOpacity="0.88"
        />

        {/* Live active speed arc */}
        {activeArcPath && (
          <path
            d={activeArcPath}
            fill="none"
            stroke={isOverspeed || clampedValue >= redZoneStartValue ? '#D91F26' : '#E5A00D'}
            strokeWidth="4"
            strokeOpacity={isOverspeed ? '0.95' : '0.75'}
          />
        )}

        {/* Peak speed marker triangle */}
        {peakAngle !== null && (
          <g transform={`rotate(${peakAngle} ${CX} ${CY})`}>
            <polygon points="200,26 195,18 205,18" fill="#E5A00D" opacity="0.9" />
          </g>
        )}

        {/* Speed alert threshold tick */}
        {alertAngle !== null && (
          <g transform={`rotate(${alertAngle} ${CX} ${CY})`}>
            <line
              x1="200"
              y1="23"
              x2="200"
              y2="41"
              stroke="#D91F26"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          </g>
        )}

        {/* Dial graduations & numbers */}
        {ticks.map((tick) => {
          const isRedZone = tick.value >= redZoneStartValue;
          if (tick.type === 'fine') {
            const p1 = polarToCartesian(CX, CY, 158, tick.angle);
            const p2 = polarToCartesian(CX, CY, 152, tick.angle);
            return (
              <line
                key={tick.value}
                x1={p1.x}
                y1={p1.y}
                x2={p2.x}
                y2={p2.y}
                stroke={isRedZone ? '#D91F26' : 'currentColor'}
                strokeOpacity={isRedZone ? '0.65' : '0.28'}
                strokeWidth="1.2"
              />
            );
          }
          if (tick.type === 'minor') {
            const p1 = polarToCartesian(CX, CY, 160, tick.angle);
            const p2 = polarToCartesian(CX, CY, 148, tick.angle);
            return (
              <line
                key={tick.value}
                x1={p1.x}
                y1={p1.y}
                x2={p2.x}
                y2={p2.y}
                stroke={isRedZone ? '#D91F26' : 'currentColor'}
                strokeOpacity={isRedZone ? '0.85' : '0.62'}
                strokeWidth="2"
              />
            );
          }
          const p1 = polarToCartesian(CX, CY, 160, tick.angle);
          const p2 = polarToCartesian(CX, CY, 142, tick.angle);
          const labelPos = polarToCartesian(CX, CY, 121, tick.angle);
          return (
            <g key={tick.value}>
              <line
                x1={p1.x}
                y1={p1.y}
                x2={p2.x}
                y2={p2.y}
                stroke={isRedZone ? '#D91F26' : 'currentColor'}
                strokeWidth="3"
                strokeLinecap="round"
              />
              <text
                x={labelPos.x}
                y={labelPos.y}
                textAnchor="middle"
                dominantBaseline="central"
                className={`font-display font-bold text-[22px] ${
                  isRedZone ? 'fill-[#D91F26]' : 'fill-[#111318] dark:fill-[#F3F5F8]'
                }`}
              >
                {tick.value}
              </text>
            </g>
          );
        })}

        {/* Brand stamp inside upper dial face */}
        <text
          x={CX}
          y="108"
          textAnchor="middle"
          className="font-display font-bold text-[15px] tracking-[0.2em] fill-[#D91F26]"
        >
          CD 70
        </text>

        {/* Mechanical rolling drum odometer */}
        <g transform="translate(132, 122)">
          <rect
            x="0"
            y="0"
            width="136"
            height="28"
            rx="4"
            className="fill-[#1D2129] dark:fill-[#07080B] stroke-[#343B48] dark:stroke-[#2A303B]"
            strokeWidth="1.2"
          />
          {odoDigits.map((d, idx) => (
            <g key={idx} transform={`translate(${idx * 22.5}, 0)`}>
              {idx > 0 && (
                <line x1="0" y1="2" x2="0" y2="26" stroke="#2B313C" strokeWidth="1" />
              )}
              <text
                x="11.25"
                y="19.5"
                textAnchor="middle"
                className="font-mono-num text-[14px] font-semibold fill-[#F5F7FA]"
              >
                {d}
              </text>
            </g>
          ))}
          {/* Tenth digit drum */}
          <rect x="113" y="1.5" width="21.5" height="25" rx="2" fill="#D91F26" />
          <text
            x="123.75"
            y="19.5"
            textAnchor="middle"
            className="font-mono-num text-[14px] font-semibold fill-white"
          >
            {odoTenth}
          </text>
        </g>
        <text
          x={CX}
          y="164"
          textAnchor="middle"
          className="font-sans text-[10px] font-medium tracking-[0.08em] fill-[#667085] dark:fill-[#8B93A1]"
        >
          Odometer · {distanceUnitLabel(unit)}
        </text>

        {/* Bottom numeric digital speed readout */}
        <text
          x={CX}
          y="286"
          textAnchor="middle"
          className={`font-display font-bold text-[58px] tabular-nums ${
            isOverspeed ? 'fill-[#D91F26]' : 'fill-[#111318] dark:fill-[#F5F7FA]'
          }`}
        >
          {Math.round(displaySpeed)}
        </text>
        <text
          x={CX}
          y="309"
          textAnchor="middle"
          className="font-sans text-[12px] font-semibold tracking-[0.14em] fill-[#667085] dark:fill-[#8B93A1]"
        >
          {speedUnitLabel(unit).toUpperCase()}
        </text>

        {/* Status warning inside bottom rim */}
        {isOverspeed && (
          <text
            x={CX}
            y="336"
            textAnchor="middle"
            className="font-sans text-[12px] font-semibold fill-[#D91F26]"
          >
            Overspeed alert
          </text>
        )}
        {!isOverspeed && isReserveFuel && (
          <text
            x={CX}
            y="336"
            textAnchor="middle"
            className="font-sans text-[12px] font-semibold fill-[#E5A00D]"
          >
            Reserve fuel level
          </text>
        )}
        {!isOverspeed && !isReserveFuel && rideMode === 'simulated' && (
          <text
            x={CX}
            y="336"
            textAnchor="middle"
            className="font-sans text-[11px] font-medium fill-[#E5A00D]"
          >
            Simulated ride
          </text>
        )}

        {/* Authentic Honda Red pointer needle */}
        <g
          className="needle-transition"
          style={{
            transform: `rotate(${needleAngle}deg)`,
            transformOrigin: `${CX}px ${CY}px`,
          }}
        >
          {/* Tail counterweight */}
          <polygon points="194,200 206,200 202.5,236 197.5,236" fill="#232730" />
          {/* Main needle shaft */}
          <polygon points="196.2,200 203.8,200 200.9,44 199.1,44" fill="#D91F26" />
          {/* Highlight spine */}
          <line x1="200" y1="50" x2="200" y2="198" stroke="#FF7875" strokeWidth="1" opacity="0.65" />
        </g>

        {/* Center chrome pivot cap */}
        <circle cx={CX} cy={CY} r="17" fill="#181B22" stroke="#3D4452" strokeWidth="2" />
        <circle cx={CX} cy={CY} r="7.5" className="fill-[#D0D5DD] dark:fill-[#98A2B3]" />
        <circle cx={CX} cy={CY} r="3" fill="#111318" />
      </svg>

      {/* Interactive Trip & Gear row below dial */}
      <div className="mt-3 flex items-center justify-between px-4 text-sm">
        <button
          type="button"
          onClick={onToggleTripSlot}
          className="min-h-[40px] flex items-center gap-2 text-left text-[#475467] dark:text-[#9AA3B2] hover:text-[#111318] dark:hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D91F26] rounded-md px-1"
          title="Switch between Trip A and Trip B"
        >
          <span className="font-medium">Trip {activeTripSlot}</span>
          <span className="font-mono-num font-semibold text-[#111318] dark:text-[#F5F7FA]">
            {tripConverted.toFixed(1)} {distanceUnitLabel(unit)}
          </span>
        </button>

        <div className="flex items-center gap-2 text-sm text-[#475467] dark:text-[#9AA3B2]">
          <span>Est. gear</span>
          <span
            className={`font-display text-xl font-bold leading-none ${
              gear === 'N' ? 'text-[#2E9E5B]' : 'text-[#111318] dark:text-[#F5F7FA]'
            }`}
          >
            {gear}
          </span>
        </div>
      </div>
    </div>
  );
}
