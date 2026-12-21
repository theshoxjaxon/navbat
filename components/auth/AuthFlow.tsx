"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { ApiError, login, logout, register, type Role, type User } from "@/lib/auth";
import { checkPassword } from "@/lib/password-strength.mjs";
import { PasswordNet, type NetTone, type PasswordNetHandle, type Point } from "./PasswordNet";

type Phase = "form" | "created" | "gather" | "spin" | "check" | "reveal" | "dashboard";
type Stage = { from: Point[]; center: Point; maxR: number };

const LIME = "#C6E000";
const GREEN = "#5ee08a";
const RING_DOTS = 12;
const RING_R = 30;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const ringPoint = (c: Point, i: number): Point => {
  const a = (i / RING_DOTS) * Math.PI * 2 - Math.PI / 2;
  return { x: c.x + RING_R * Math.cos(a), y: c.y + RING_R * Math.sin(a) };
};
const ringOpacity = (i: number) => 0.25 + (0.75 * i) / (RING_DOTS - 1);

const inputCls =
  "h-12 w-full rounded-xl border border-white/15 bg-white/5 px-4 text-white placeholder-white/30 outline-none transition focus:border-[#C6E000]/70 focus:bg-white/10";

export function AuthFlow({ mode }: { mode: "register" | "login" }) {
  const isRegister = mode === "register";
  const reduced = !!useReducedMotion();
  const netRef = useRef<PasswordNetHandle>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  const [password, setPassword] = useState("");
  const [thrown, setThrown] = useState("");
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [phase, setPhase] = useState<Phase>("form");
  const [user, setUser] = useState<User | null>(null);
  const [stage, setStage] = useState<Stage | null>(null);

  const strength = checkPassword(password);
  let tone: NetTone = "neutral";
  let depth = 0;
  if (isRegister && password) {
    tone = strength.level === "strong" ? "green" : "red";
    // More characters on a weak password = deeper sag.
    if (strength.level !== "strong") depth = Math.min(4 + password.length * 1.6, 24);
  }

  const hint = thrown
    ? { text: thrown, cls: "text-[#ff5c6c]" }
    : isRegister
      ? {
          text: strength.hint,
          cls: { empty: "text-white/50", weak: "text-[#ff5c6c]", common: "text-[#9aa3b5]", strong: "text-[#5ee08a]" }[
            strength.level
          ],
        }
      : null;

  async function reject(message: string) {
    await netRef.current?.throwOut();
    setPassword("");
    setThrown(message);
  }

  async function celebrate(u: User) {
    setUser(u);
    if (reduced) return setPhase("dashboard");
    const r = cardRef.current!.getBoundingClientRect();
    const center = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    const maxR = Math.hypot(Math.max(center.x, innerWidth - center.x), Math.max(center.y, innerHeight - center.y)) + 40;
    setStage({ from: netRef.current?.dotPoints() ?? [], center, maxR });
    setPhase("created");
    await wait(450);
    setPhase("gather");
    await wait(750);
    setPhase("spin");
    await wait(800);
    setPhase("check");
    await wait(950);
    setPhase("reveal");
    await wait(800);
    setPhase("dashboard");
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || phase !== "form") return;
    const form = new FormData(e.currentTarget);
    setError("");
    setFieldErrors({});
    if (isRegister && strength.level !== "strong") return reject(strength.thrown || strength.hint);

    setBusy(true);
    try {
      const phone = String(form.get("phone"));
      const u = isRegister
        ? await register({ full_name: String(form.get("full_name")), phone, password, role: form.get("role") as Role })
        : await login(phone, password);
      setBusy(false);
      await celebrate(u);
    } catch (err) {
      setBusy(false);
      if (!(err instanceof ApiError)) return setError("Network error. Is the API running?");
      const { password: pwError, ...rest } = err.errors ?? {};
      setFieldErrors(rest);
      // Server rejected the password (register rule) or the credentials (login): throw the dots out.
      if (pwError || (!isRegister && err.status === 401)) await reject(pwError || err.message);
      else setError(err.message);
    }
  }

  function onLogout() {
    logout();
    setPassword("");
    setThrown("");
    setUser(null);
    setStage(null);
    setPhase("form");
  }

  const formVisible = phase === "form" || phase === "created";
  const buttonText =
    phase !== "form"
      ? isRegister ? "Account created" : "Signed in"
      : busy
        ? isRegister ? "Creating…" : "Signing in…"
        : isRegister ? "Create account" : "Sign in";
  const fade = reduced ? { duration: 0 } : { duration: 0.35 };

  return (
    <main className="relative flex flex-1 items-center justify-center overflow-hidden bg-[#0B1530] px-4 py-10 text-white">
      <div aria-hidden className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full bg-[#2b4bff]/30 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -bottom-40 -right-24 h-[28rem] w-[28rem] rounded-full bg-[#C6E000]/10 blur-3xl" />

      <div
        ref={cardRef}
        className="relative w-full max-w-md rounded-3xl border border-white/15 bg-white/[0.06] p-6 shadow-2xl shadow-black/40 backdrop-blur-xl sm:p-8"
      >
        <motion.div
          inert={!formVisible}
          animate={{ opacity: formVisible ? 1 : 0, y: formVisible ? 0 : -8 }}
          transition={fade}
        >
          <h1 className="text-2xl font-semibold tracking-tight">{isRegister ? "Create your account" : "Welcome back"}</h1>
          <p className="mt-1 text-sm text-white/50">Navbat — {isRegister ? "takes 20 seconds" : "sign in to continue"}</p>

          <form onSubmit={onSubmit} className="mt-6 flex flex-col gap-4">
            {isRegister && (
              <div className="flex flex-col gap-1.5">
                <label htmlFor="full_name" className="text-sm text-white/70">Full name</label>
                <input id="full_name" name="full_name" required minLength={2} maxLength={100} autoComplete="name" className={inputCls} />
                {fieldErrors.full_name && <span className="text-sm text-[#ff5c6c]">{fieldErrors.full_name}</span>}
              </div>
            )}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="phone" className="text-sm text-white/70">Phone</label>
              <input id="phone" name="phone" type="tel" required autoComplete="tel" placeholder="+998901234567" className={inputCls} />
              {fieldErrors.phone && <span className="text-sm text-[#ff5c6c]">{fieldErrors.phone}</span>}
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="password" className="text-sm text-white/70">Password</label>
              <PasswordNet
                ref={netRef}
                id="password"
                value={password}
                onChange={(v) => {
                  setPassword(v);
                  if (thrown) setThrown("");
                }}
                tone={tone}
                depth={depth}
                reduced={reduced}
                describedBy="password-hint"
                autoComplete={isRegister ? "new-password" : "current-password"}
              />
              <p id="password-hint" aria-live="polite" className={`min-h-5 text-sm ${hint?.cls ?? ""}`}>
                {hint?.text}
              </p>
            </div>
            {isRegister && (
              <fieldset className="flex flex-wrap gap-2">
                <legend className="mb-1.5 text-sm text-white/70">I am a</legend>
                {[
                  ["client", "Client"],
                  ["owner", "Business owner"],
                ].map(([value, label]) => (
                  <label
                    key={value}
                    className="cursor-pointer rounded-full border border-white/15 px-4 py-2 text-sm text-white/70 transition has-[:checked]:border-[#C6E000] has-[:checked]:bg-[#C6E000]/10 has-[:checked]:text-white has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[#C6E000]"
                  >
                    <input type="radio" name="role" value={value} defaultChecked={value === "client"} className="sr-only" />
                    {label}
                  </label>
                ))}
              </fieldset>
            )}
            {error && <p role="alert" className="text-sm text-[#ff5c6c]">{error}</p>}
            <motion.button
              type="submit"
              disabled={busy || phase !== "form"}
              whileTap={reduced ? undefined : { scale: 0.97 }}
              style={{ backgroundColor: LIME }}
              className="mt-2 h-12 rounded-xl font-semibold text-[#0B1530] shadow-lg shadow-[#C6E000]/20 outline-none transition hover:brightness-105 focus-visible:ring-2 focus-visible:ring-white disabled:cursor-default"
            >
              {buttonText}
            </motion.button>
          </form>
          <p className="mt-5 text-center text-sm text-white/50">
            {isRegister ? "Already have an account? " : "No account yet? "}
            <Link href={isRegister ? "/login" : "/register"} className="text-[#C6E000] underline-offset-4 hover:underline">
              {isRegister ? "Sign in" : "Create one"}
            </Link>
          </p>
        </motion.div>
      </div>

      {stage && <Loader phase={phase} stage={stage} />}

      <AnimatePresence>
        {(phase === "reveal" || phase === "dashboard") && user && (
          <Dashboard key="dash" user={user} stage={stage} reduced={reduced} onLogout={onLogout} />
        )}
      </AnimatePresence>
    </main>
  );
}

/** Dots fly from the password field into a spinning ring, then the ring becomes a green ✓. */
function Loader({ phase, stage }: { phase: Phase; stage: Stage }) {
  const { from, center } = stage;
  const ring = Array.from({ length: RING_DOTS }, (_, i) => ringPoint(center, i));
  const size = RING_R * 2 + 16;

  if (phase === "gather")
    return (
      <svg aria-hidden className="pointer-events-none fixed inset-0 z-20 h-full w-full">
        {ring.map((p, i) => {
          const src = from.length ? from[i % from.length] : center;
          return (
            <motion.circle
              key={i}
              r={3.4}
              fill="white"
              initial={{ cx: src.x, cy: src.y, opacity: 1 }}
              animate={{ cx: p.x, cy: p.y, opacity: ringOpacity(i) }}
              transition={{ type: "spring", stiffness: 140, damping: 15, delay: i * 0.025 }}
            />
          );
        })}
      </svg>
    );

  if (phase === "spin")
    return (
      <motion.div
        aria-hidden
        className="pointer-events-none fixed z-20"
        style={{ left: center.x - size / 2, top: center.y - size / 2, width: size, height: size }}
        animate={{ rotate: 360 }}
        transition={{ duration: 0.8, ease: "linear", repeat: Infinity }}
      >
        {ring.map((p, i) => (
          <span
            key={i}
            className="absolute h-[7px] w-[7px] rounded-full bg-white"
            style={{ left: p.x - center.x + size / 2 - 3.5, top: p.y - center.y + size / 2 - 3.5, opacity: ringOpacity(i) }}
          />
        ))}
      </motion.div>
    );

  if (phase === "check" || phase === "reveal")
    return (
      <svg
        role="img"
        aria-label="Account created"
        className="pointer-events-none fixed z-20 overflow-visible"
        style={{ left: center.x - size / 2, top: center.y - size / 2, width: size, height: size }}
        viewBox={`${-size / 2} ${-size / 2} ${size} ${size}`}
      >
        <motion.circle
          r={RING_R}
          fill={`${GREEN}22`}
          stroke={GREEN}
          strokeWidth={3}
          transform="rotate(-90)"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.45, ease: "easeInOut" }}
        />
        <motion.path
          d="M -12 1 L -4 9 L 13 -9"
          fill="none"
          stroke={GREEN}
          strokeWidth={4}
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.35, delay: 0.4, ease: "easeOut" }}
        />
      </svg>
    );

  return null;
}

function Dashboard({
  user,
  stage,
  reduced,
  onLogout,
}: {
  user: User;
  stage: Stage | null;
  reduced: boolean;
  onLogout(): void;
}) {
  const c = stage?.center ?? { x: 0, y: 0 };
  const circle = (r: number) => `circle(${r}px at ${c.x}px ${c.y}px)`;
  const circular = !reduced && stage;

  return (
    <motion.section
      aria-labelledby="welcome"
      className="fixed inset-0 z-30 flex items-center justify-center bg-gradient-to-b from-[#1d6b45] via-[#0f3b33] to-[#0B1530] p-6 text-white"
      initial={circular ? { clipPath: circle(0) } : { opacity: 0 }}
      animate={circular ? { clipPath: circle(stage.maxR) } : { opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={reduced ? { duration: 0 } : { duration: 0.75, ease: [0.65, 0, 0.35, 1] }}
    >
      <motion.div
        className="w-full max-w-md text-center"
        initial={reduced ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={reduced ? { duration: 0 } : { delay: 0.35, duration: 0.4 }}
      >
        <p className="text-sm uppercase tracking-[0.2em] text-[#5ee08a]">Dashboard</p>
        <h1 id="welcome" className="mt-3 break-words text-3xl font-semibold sm:text-4xl">
          Welcome, {user.full_name}
        </h1>
        <p className="mt-3 text-white/60">
          {user.phone} · {user.role}
        </p>
        <button
          onClick={onLogout}
          autoFocus
          style={{ backgroundColor: LIME }}
          className="mt-8 h-12 w-full max-w-60 rounded-xl font-semibold text-[#0B1530] outline-none hover:brightness-105 focus-visible:ring-2 focus-visible:ring-white"
        >
          Log out
        </button>
      </motion.div>
    </motion.section>
  );
}
