"use client";

import { motion } from "motion/react";
import { useImperativeHandle, useLayoutEffect, useRef, useState, type Ref } from "react";

export type NetTone = "neutral" | "red" | "gray" | "green";
export type Point = { x: number; y: number };
export type PasswordNetHandle = {
  /** Snap the net up and fling the dots off the card. Resolves when they are gone. */
  throwOut(): Promise<void>;
  /** Dot centres in viewport coordinates (for the success loader). */
  dotPoints(): Point[];
};

const STROKE: Record<NetTone, string> = {
  neutral: "rgba(255,255,255,0.35)",
  red: "#ff5c6c",
  gray: "#9aa3b5",
  green: "#5ee08a",
};
const HEIGHT = 56;
const BASE = 44; // y of the straight line
const PAD = 14;
const GAP = 12;
const MAX_DOTS = 72;

type Flying = Point & { dx: number; up: number; delay: number };

const netPath = (w: number, depth: number) => `M 0 ${BASE} Q ${w / 2} ${BASE + 2 * depth} ${w} ${BASE}`;

/** Dots sit on the quadratic curve, so they ride the sag. */
function layoutDots(count: number, w: number, depth: number): Point[] {
  const n = Math.min(count, MAX_DOTS);
  const gap = n > 1 ? Math.min(GAP, (w - 2 * PAD) / (n - 1)) : 0;
  // Centred, so the dots lie in the deepest part of the net.
  const start = w / 2 - ((n - 1) * gap) / 2;
  return Array.from({ length: n }, (_, i) => {
    const x = start + i * gap;
    const t = x / w;
    return { x, y: BASE + 4 * depth * t * (1 - t) - 7 };
  });
}

type Props = {
  id: string;
  value: string;
  onChange(value: string): void;
  tone: NetTone;
  /** How far the net sags, 0 = straight. */
  depth: number;
  reduced: boolean;
  describedBy?: string;
  autoComplete: string;
  disabled?: boolean;
  ref?: Ref<PasswordNetHandle>;
};

export function PasswordNet({ id, value, onChange, tone, depth, reduced, describedBy, autoComplete, disabled, ref }: Props) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [width, setWidth] = useState(320);
  const [focused, setFocused] = useState(false);
  const [flying, setFlying] = useState<Flying[]>([]);
  const [bounce, setBounce] = useState(0);

  useLayoutEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(120, e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const dots = layoutDots(value.length, width, depth);

  useImperativeHandle(ref, () => ({
    throwOut() {
      if (reduced || !dots.length) return Promise.resolve();
      setFlying(
        dots.map((d, i) => ({
          ...d,
          dx: (Math.random() < 0.5 ? -1 : 1) * (80 + Math.random() * 260),
          up: 140 + Math.random() * 180,
          delay: i * 0.018,
        })),
      );
      setBounce((b) => b + 1);
      return new Promise((resolve) =>
        setTimeout(() => {
          setFlying([]);
          resolve();
        }, 1000),
      );
    },
    dotPoints() {
      const r = svgRef.current?.getBoundingClientRect();
      return r ? dots.map((d) => ({ x: r.left + d.x, y: r.top + d.y })) : [];
    },
  }));

  const spring = reduced ? { duration: 0 } : { type: "spring" as const, stiffness: 260, damping: 16 };
  const throwing = flying.length > 0;

  return (
    <div className="relative" style={{ height: HEIGHT }}>
      <input
        id={id}
        name="password"
        type="password"
        required
        value={value}
        disabled={disabled}
        autoComplete={autoComplete}
        aria-describedby={describedBy}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        maxLength={MAX_DOTS}
        // Real input stays for a11y/autofill; the visible characters are the SVG dots.
        className="absolute inset-x-0 top-0 h-11 w-full bg-transparent px-3 text-transparent caret-transparent outline-none selection:bg-transparent"
      />
      <svg ref={svgRef} aria-hidden width="100%" height={HEIGHT} className="pointer-events-none absolute inset-0 overflow-visible">
        <motion.path
          key={bounce}
          fill="none"
          strokeLinecap="round"
          initial={false}
          animate={{
            d: throwing
              ? [netPath(width, depth), netPath(width, -Math.max(depth, 8) * 0.9), netPath(width, 5), netPath(width, 0)]
              : netPath(width, depth),
            stroke: STROKE[tone],
            strokeWidth: focused ? 2.6 : 1.8,
          }}
          transition={throwing ? { duration: 0.7, times: [0, 0.22, 0.6, 1], ease: "easeOut" } : spring}
        />
        {!throwing &&
          dots.map((d, i) => (
            <motion.circle
              key={i}
              r={3.4}
              fill="white"
              initial={reduced ? false : { cx: d.x, cy: d.y - 12, opacity: 0 }}
              animate={{ cx: d.x, cy: d.y, opacity: 1 }}
              transition={spring}
            />
          ))}
        {flying.map((d, i) => (
          // Projectile: x moves linearly, y rises then falls (gravity), so each dot follows an arc.
          <motion.circle
            key={`f${bounce}-${i}`}
            r={3.4}
            fill="white"
            initial={{ cx: d.x, cy: d.y, opacity: 1 }}
            animate={{ cx: d.x + d.dx, cy: [d.y, d.y - d.up, d.y + 700], opacity: [1, 1, 0] }}
            transition={{
              cx: { duration: 0.95, ease: "linear", delay: d.delay },
              cy: { duration: 0.95, times: [0, 0.32, 1], ease: ["easeOut", "easeIn"], delay: d.delay },
              opacity: { duration: 0.95, times: [0, 0.8, 1], delay: d.delay },
            }}
          />
        ))}
        {focused && !value && !throwing && (
          <rect x={width / 2 - 1} y={BASE - 26} width={2} height={18} fill="white" className="animate-pulse" />
        )}
      </svg>
    </div>
  );
}
