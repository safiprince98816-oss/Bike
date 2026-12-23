import { RoutePoint, UnitSystem } from '../types';
import { convertSpeed, formatDuration, speedUnitLabel } from '../utils/geo';

interface SpeedChartProps {
  points: RoutePoint[];
  unit: UnitSystem;
}

export function SpeedChart({ points, unit }: SpeedChartProps) {
  if (points.length < 2) {
    return (
      <div className="h-44 flex items-center justify-center rounded-xl border border-[#E4E7EC] dark:border-[#232730] bg-[#F9FAFB] dark:bg-[#0D0F13] text-sm text-[#667085] dark:text-[#8B93A1]">
        Not enough speed samples to draw profile.
      </div>
    );
  }

  const startTime = points[0].timestamp;
  const endTime = points[points.length - 1].timestamp;
  const totalSec = Math.max(1, (endTime - startTime) / 1000);
  const maxVal = Math.max(
    unit === 'mph' ? 50 : 80,
    Math.ceil(Math.max(...points.map((p) => convertSpeed(p.speedKmh, unit))) / 10) * 10
  );

  const width = 520;
  const height = 176;
  const padL = 36;
  const padR = 14;
  const padT = 16;
  const padB = 26;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const coords = points.map((p) => {
    const x = padL + (((p.timestamp - startTime) / 1000) / totalSec) * plotW;
    const val = convertSpeed(p.speedKmh, unit);
    const y = padT + plotH - (val / maxVal) * plotH;
    return { x, y };
  });

  const linePath = coords
    .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`;

  const yTicks = [0, Math.round(maxVal / 2), maxVal];

  return (
    <div className="w-full rounded-xl border border-[#E4E7EC] dark:border-[#232730] bg-[#F9FAFB] dark:bg-[#0D0F13] p-3">
      <div className="flex items-center justify-between text-xs text-[#667085] dark:text-[#8B93A1] mb-1 px-1">
        <span>Speed profile</span>
        <span className="font-mono-num">{speedUnitLabel(unit)}</span>
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto block" role="img" aria-label="Trip speed over time chart">
        {yTicks.map((t) => {
          const y = padT + plotH - (t / maxVal) * plotH;
          return (
            <g key={t}>
              <line
                x1={padL}
                y1={y}
                x2={width - padR}
                y2={y}
                className="stroke-[#E4E7EC] dark:stroke-[#1E222B]"
                strokeWidth="1"
              />
              <text
                x={padL - 8}
                y={y + 4}
                textAnchor="end"
                className="font-mono-num text-[10px] fill-[#667085] dark:fill-[#8B93A1]"
              >
                {t}
              </text>
            </g>
          );
        })}

        <path d={areaPath} fill="#D91F26" opacity="0.12" />
        <path d={linePath} fill="none" stroke="#D91F26" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" />

        <text
          x={padL}
          y={height - 6}
          textAnchor="start"
          className="font-mono-num text-[10px] fill-[#667085] dark:fill-[#8B93A1]"
        >
          00:00
        </text>
        <text
          x={padL + plotW / 2}
          y={height - 6}
          textAnchor="middle"
          className="font-mono-num text-[10px] fill-[#667085] dark:fill-[#8B93A1]"
        >
          {formatDuration(totalSec / 2)}
        </text>
        <text
          x={width - padR}
          y={height - 6}
          textAnchor="end"
          className="font-mono-num text-[10px] fill-[#667085] dark:fill-[#8B93A1]"
        >
          {formatDuration(totalSec)}
        </text>
      </svg>
    </div>
  );
}
