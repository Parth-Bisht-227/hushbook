// Hush, the Hushbook mascot (v6). One drawing, five poses:
//   idle  — blinks, sprout sways (Home, empty states)
//   talk  — lower jaw moves (onboarding, tips; put a speech bubble next to it)
//   think — eyes look around, head tilts (reading a statement, waiting on Gemini)
//   happy — smiling eyes, hops; `rain` adds falling ₹ coins/notes (real wins only)
//   zip   — privacy only: the pull zips the mouth shut right→left, a lock clicks on, "shh"
// Respects prefers-reduced-motion (shows a still pose). Styles: ./hush.css (import once).
import { useId } from "react";
import "./hush.css";

export type HushPose = "idle" | "talk" | "think" | "happy" | "zip";
const O = "#052e16";

function Zipper({ x1, x2, y }: { x1: number; x2: number; y: number }) {
  const clip = useId();
  const w = x2 - x1;
  const teeth = [];
  for (let x = x1 + 1.5; x < x2; x += 3.2)
    teeth.push(
      <g key={x}>
        <rect x={x} y={y - 3} width="1.8" height="3" fill="#cbd5d1" />
        <rect x={x + 1.6} y={y} width="1.8" height="3" fill="#94a3a0" />
      </g>,
    );
  return (
    <g>
      <defs>
        <clipPath id={clip}>
          <rect className="hush-cut" x={x1} y={y - 6} width={w} height="12" />
        </clipPath>
      </defs>
      <path d={`M${x1} ${y}H${x2}`} stroke="#1d3a28" strokeWidth="7" strokeLinecap="round" />
      <g clipPath={`url(#${clip})`}>
        <path d={`M${x1} ${y}H${x2}`} stroke="#4b5d55" strokeWidth="6.5" strokeLinecap="round" />
        {teeth}
      </g>
      <g className="hush-slider" style={{ ["--zw" as string]: `${w}px` }}>
        <rect x={x1 - 5} y={y - 4.5} width="9" height="9" rx="2.5" fill="#e5e7eb" stroke={O} strokeWidth="1.8" />
      </g>
      <g className="hush-lock">
        <path d={`M${x1 - 3.5} ${y + 7.5}v-2.5a3 3 0 0 1 6 0v2.5`} fill="none" stroke={O} strokeWidth="1.8" />
        <rect x={x1 - 5} y={y + 7} width="9" height="7.5" rx="2" fill="#39ff88" stroke={O} strokeWidth="1.8" />
        <circle cx={x1 - 0.5} cy={y + 10.7} r="1.1" fill={O} />
      </g>
    </g>
  );
}

const DROPS: [number, number, boolean][] = [
  [8, 0, true], [22, 0.9, false], [36, 1.7, true], [58, 0.4, false],
  [70, 1.3, true], [84, 2.1, false], [48, 2.4, false], [14, 1.9, false],
];

export function Hush({
  pose = "idle",
  size = 120,
  rain = false,
  className,
  label,
  once = false,
}: {
  pose?: HushPose;
  size?: number;
  rain?: boolean;
  className?: string;
  /** accessible name; omit when the text next to Hush already says it all */
  label?: string;
  /** play the animation once and hold the last pose (e.g. zip on a card that appears often) */
  once?: boolean;
}) {
  const zip = pose === "zip";
  const closedEyes = pose === "happy" || zip;
  const figure = (
    <svg
      className={`hush hush-${pose}${once ? " hush-once" : ""}`}
      width={size}
      height={size}
      viewBox="0 0 120 120"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <ellipse cx="60" cy="112" rx="28" ry="4" fill="#000" opacity=".3" />
      <path d="M43 76H77V90C77 93 75 95 72 95H48C45 95 43 93 43 90Z" fill="#031a0c" />
      <g className="hush-jaw">
        <path d="M40 80H80V88C80 94 76 98 70 98H50C44 98 40 94 40 88Z" fill="#c8fad6" stroke={O} strokeWidth="4" strokeLinejoin="round" />
        {!zip && <path d="M51 81V86M57 81V87M63 81V87M69 81V86" stroke={O} strokeWidth="2.2" strokeLinecap="round" />}
      </g>
      <g className="hush-head">
        <g className="hush-sprout">
          <path d="M60 22V28" stroke="#16a34a" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M60 23C59 15 53 11 45 11C47 18 53 22 60 23Z" fill="#4ade80" />
          <path d="M60 23C62 14 69 10 76 11C73 19 67 23 60 23Z" fill="#22c55e" />
        </g>
        <path d="M28 56C28 37 42 26 60 26S92 37 92 56C92 66 87 72 81 75V79C81 81 79 82 77 82H43C41 82 39 81 39 79V75C33 72 28 66 28 56Z" fill="#c8fad6" stroke={O} strokeWidth="4" strokeLinejoin="round" />
        {!zip && <path d="M51 74V81M57 73V81M63 73V81M69 74V81" stroke={O} strokeWidth="2.2" strokeLinecap="round" />}
        <path d="M38 40q6-7 14-8" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" opacity=".7" />
        {closedEyes ? (
          <path d="M38 56q8-9 16 0M66 56q8-9 16 0" fill="none" stroke={O} strokeWidth="4" strokeLinecap="round" />
        ) : (
          <g className="hush-eyes">
            <ellipse cx="46" cy="54" rx="9" ry="10" fill={O} />
            <ellipse cx="74" cy="54" rx="9" ry="10" fill={O} />
            <circle cx="49" cy="50.5" r="2.8" fill="#e9fff0" />
            <circle cx="77" cy="50.5" r="2.8" fill="#e9fff0" />
          </g>
        )}
        <path d="M60 61l-4 6h8z" fill={O} />
      </g>
      {zip && (
        <>
          <Zipper x1={44} x2={76} y={80} />
          <text className="hush-shh" x="88" y="44" fontFamily="inherit" fontWeight="700" fontSize="15" fill="#39ff88">
            shh
          </text>
        </>
      )}
    </svg>
  );
  if (!rain) return <span className={className}>{figure}</span>;
  return (
    <span className={`hush-rain ${className ?? ""}`} style={{ width: size * 1.2, height: size * 1.2 }}>
      {DROPS.map(([x, d, note]) => (
        <i key={x} style={{ left: `${x}%`, animationDelay: `${d}s` }} aria-hidden="true">
          {note ? (
            <svg width="22" height="14" viewBox="0 0 22 14"><rect x="1" y="1" width="20" height="12" rx="2" fill="#22c55e" stroke={O} strokeWidth="1.5" /><text x="11" y="10.5" fontSize="9" fontWeight="700" textAnchor="middle" fill={O}>₹</text></svg>
          ) : (
            <svg width="16" height="16" viewBox="0 0 16 16"><circle cx="8" cy="8" r="7" fill="#fde047" stroke="#854d0e" strokeWidth="1.5" /><text x="8" y="11.5" fontSize="9" fontWeight="700" textAnchor="middle" fill="#854d0e">₹</text></svg>
          )}
        </i>
      ))}
      <span className="hush-rain-figure">{figure}</span>
    </span>
  );
}
