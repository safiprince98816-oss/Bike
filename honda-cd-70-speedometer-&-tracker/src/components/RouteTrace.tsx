import { RoutePoint, UnitSystem } from '../types';
import { convertSpeed, speedUnitLabel } from '../utils/geo';

interface RouteTraceProps {
  points: RoutePoint[];
  unit: UnitSystem;
  heightClass?: string;
  emptyMessage?: string;
}

export function RouteTrace({
  points,
  unit,
  heightClass = 'h-56',
  emptyMessage = 'Start a ride to plot your live route path.',
}: RouteTraceProps) {
  if (points.length < 2) {
    return (
      <div
        className={`${heightClass} w-full rounded-xl border border-[#E4E7EC] dark:border-[#232730] bg-[#F9FAFB] dark:bg-[#0D0F13] flex flex-col items-center justify-center px-6 text-center`}
      >
        <svg viewBox="0 0 64 64" className="w-10 h-10 mb-3 text-[#98A2B3] dark:text-[#4E5766]" fill="none">
          <circle cx="32" cy="32" r="24" stroke="currentColor" strokeWidth="1.5" strokeDasharray="4 4" />
          <path d="M18 42 C24 30, 32 36, 46 20" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <circle cx="18" cy="42" r="3" fill="currentColor" />
          <circle cx="46" cy="20" r="3.5" stroke="#D91F26" strokeWidth="2" fill="none" />
        </svg>
        <p className="text-sm text-[#667085] dark:text-[#8B93A1] max-w-xs">{emptyMessage}</p>
      </div>
    );
  }

  const lats = points.map((p) => p.lat);
  const lngs = points.map((p) => p.lng);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);

  const avgLatRad = ((minLat + maxLat) / 2) * (Math.PI / 180);
  const cosLat = Math.cos(avgLatRad) || 1;

  const spanX = Math.max((maxLng - minLng) * cosLat, 0.0004);
  const spanY = Math.max(maxLat - minLat, 0.0004);

  const width = 440;
  const height = 240;
  const pad = 28;
  const scale = Math.min((width - pad * 2) / spanX, (height - pad * 2) / spanY);

  const offsetX = (width - spanX * scale) / 2;
  const offsetY = (height - spanY * scale) / 2;

  const projected = points.map((p) => ({
    x: offsetX + (p.lng - minLng) * cosLat * scale,
    y: height - (offsetY + (p.lat - minLat) * scale),
    speedKmh: p.speedKmh,
  }));

  const maxSpeed = Math.max(10, ...points.map((p) => p.speedKmh));
  const start = projected[0];
  const end = projected[projected.length - 1];
  const prev = projected[Math.max(0, projected.length - 2)];
  const headAngle = (Math.atan2(end.y - prev.y, end.x - prev.x) * 180) / Math.PI;

  const segments = projected.slice(1).map((curr, i) => {
    const p = projected[i];
    const ratio = curr.speedKmh / maxSpeed;
    const stroke = ratio > 0.78 ? '#D91F26' : ratio > 0.45 ? '#E5A00D' : '#4C8BF5';
    return {
      key: i,
      x1: p.x,
      y1: p.y,
      x2: curr.x,
      y2: curr.y,
      stroke,
    };
  });

  const lastPoint = points[points.length - 1];

  return (
    <div
      className={`relative ${heightClass} w-full rounded-xl border border-[#E4E7EC] dark:border-[#232730] bg-[#F9FAFB] dark:bg-[#0D0F13] overflow-hidden`}
    >
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full block" role="img" aria-label="Recorded ride route path">
        {/* Subtle coordinate grid */}
        {[60, 120, 180].map((y) => (
          <line key={`h-${y}`} x1="0" y1={y} x2={width} y2={y} className="stroke-[#E4E7EC] dark:stroke-[#1B1F27]" strokeWidth="1" />
        ))}
        {[110, 220, 330].map((x) => (
          <line key={`v-${x}`} x1={x} y1="0" x2={x} y2={height} className="stroke-[#E4E7EC] dark:stroke-[#1B1F27]" strokeWidth="1" />
        ))}

        {/* Soft halo under path */}
        <polyline
          points={projected.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')}
          fill="none"
          className="stroke-[#D0D5DD] dark:stroke-[#2A3140]"
          strokeWidth="6"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.45"
        />

        {/* Speed-colored segments */}
        {segments.map((s) => (
          <line
            key={s.key}
            x1={s.x1}
            y1={s.y1}
            x2={s.x2}
            y2={s.y2}
            stroke={s.stroke}
            strokeWidth="3"
            strokeLinecap="round"
          />
        ))}

        {/* Start point */}
        <circle cx={start.x} cy={start.y} r="5" fill="#111318" className="dark:fill-[#F5F7FA]" />
        <circle cx={start.x} cy={start.y} r="2.2" fill="#2E9E5B" />

        {/* Live heading marker */}
        <g transform={`translate(${end.x.toFixed(1)}, ${end.y.toFixed(1)}) rotate(${headAngle.toFixed(1)})`}>
          <polygon points="9,0 -6,-5.5 -3,0 -6,5.5" fill="#D91F26" stroke="#FFFFFF" strokeWidth="1.2" />
        </g>

        {/* North indicator */}
        <g transform={`translate(${width - 26}, 24)`}>
          <text x="0" y="0" textAnchor="middle" className="font-mono-num text-[10px] font-semibold fill-[#667085] dark:fill-[#8B93A1]">
            N
          </text>
          <path d="M 0 -16 L -3 -10 L 3 -10 Z" className="fill-[#667085] dark:fill-[#8B93A1]" />
        </g>
      </svg>

      {/* Bottom quiet metadata caption */}
      <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-[11px] font-mono-num text-[#475467] dark:text-[#8B93A1]">
        <span>
          {lastPoint.lat.toFixed(4)}, {lastPoint.lng.toFixed(4)}
        </span>
        <span>
          Peak {Math.round(convertSpeed(maxSpeed, unit))} {speedUnitLabel(unit)}
        </span>
      </div>
    </div>
  );
}
