import React from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';

/**
 * Ambient Quiet-Luxury Atelier Motion Graphics Backdrop
 * Renders GPU-composited kinetic golden-ratio rings, sweeping SVG calligraphy ribbons,
 * softly orbiting light halos, and drifting geometric diamond sparks.
 * Strictly non-interactive (`pointer-events-none`) and excluded from print (`no-print`).
 */
export const AtelierMotionBackdrop: React.FC = () => {
  const prefersReducedMotion = useReducedMotion();

  const motes = [
    { id: 'm1', left: '8%', top: '24%', size: 8, delay: 0, duration: 11, color: '#c9a227' },
    { id: 'm2', left: '22%', top: '76%', size: 6, delay: 1.8, duration: 13, color: '#059669' },
    { id: 'm3', left: '84%', top: '18%', size: 9, delay: 0.9, duration: 12, color: '#c9a227' },
    { id: 'm4', left: '91%', top: '62%', size: 7, delay: 2.6, duration: 14, color: '#047857' },
    { id: 'm5', left: '68%', top: '86%', size: 6, delay: 3.4, duration: 10.5, color: '#b08826' },
    { id: 'm6', left: '14%', top: '52%', size: 5, delay: 4.2, duration: 15, color: '#d4af37' }
  ];

  return (
    <div
      className="fixed inset-0 pointer-events-none overflow-hidden z-0 no-print"
      aria-hidden="true"
    >
      {/* Slowly Breathing Champagne & Emerald Ambient Orbs */}
      <motion.div
        className="absolute -top-36 -right-12 w-[560px] h-[560px] rounded-full bg-[radial-gradient(circle_at_center,rgba(212,175,55,0.11)_0%,transparent_66%)] blur-3xl"
        animate={
          prefersReducedMotion
            ? undefined
            : {
                x: [0, -28, 12, 0],
                y: [0, 22, -10, 0],
                scale: [1, 1.07, 0.97, 1]
              }
        }
        transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.div
        className="absolute -bottom-24 -left-24 w-[620px] h-[620px] rounded-full bg-[radial-gradient(circle_at_center,rgba(6,95,70,0.08)_0%,transparent_66%)] blur-3xl"
        animate={
          prefersReducedMotion
            ? undefined
            : {
                x: [0, 32, -12, 0],
                y: [0, -24, 14, 0],
                scale: [1, 0.95, 1.06, 1]
              }
        }
        transition={{ duration: 21, repeat: Infinity, ease: 'easeInOut' }}
      />

      {/* Top-Right Rotating Golden-Ratio Atelier Compass / Astrolabe */}
      <motion.svg
        viewBox="0 0 360 360"
        fill="none"
        className="absolute -top-24 -right-24 w-[360px] h-[360px] opacity-[0.42] hidden sm:block"
        animate={prefersReducedMotion ? undefined : { rotate: 360 }}
        transition={{ duration: 72, repeat: Infinity, ease: 'linear' }}
      >
        <circle cx="180" cy="180" r="164" stroke="#c9a227" strokeOpacity="0.28" strokeWidth="1" strokeDasharray="6 8" />
        <circle cx="180" cy="180" r="128" stroke="#065f46" strokeOpacity="0.18" strokeWidth="1" />
        <circle cx="180" cy="180" r="92" stroke="#b08826" strokeOpacity="0.22" strokeWidth="0.9" strokeDasharray="2 6" />
        <path d="M180 12v22M180 326v22M12 180h22M326 180h22" stroke="#c9a227" strokeOpacity="0.35" strokeWidth="1.2" strokeLinecap="round" />
        <circle cx="180" cy="52" r="3.5" fill="#c9a227" fillOpacity="0.55" />
        <circle cx="308" cy="180" r="2.8" fill="#047857" fillOpacity="0.45" />
      </motion.svg>

      {/* Bottom-Left Counter-Rotating Architectural Geometry */}
      <motion.svg
        viewBox="0 0 420 420"
        fill="none"
        className="absolute -bottom-36 -left-32 w-[420px] h-[420px] opacity-[0.36] hidden md:block"
        animate={prefersReducedMotion ? undefined : { rotate: -360 }}
        transition={{ duration: 90, repeat: Infinity, ease: 'linear' }}
      >
        <circle cx="210" cy="210" r="192" stroke="#065f46" strokeOpacity="0.2" strokeWidth="1" strokeDasharray="10 10" />
        <circle cx="210" cy="210" r="146" stroke="#c9a227" strokeOpacity="0.25" strokeWidth="1" />
        <polygon
          points="210,44 354,293 66,293"
          stroke="#c9a227"
          strokeOpacity="0.16"
          strokeWidth="1"
          fill="none"
        />
        <circle cx="210" cy="64" r="3" fill="#047857" fillOpacity="0.5" />
      </motion.svg>

      {/* Sweeping Animated Golden Calligraphy Brushstroke Ribbon (Top Edge) */}
      <svg
        viewBox="0 0 1440 220"
        fill="none"
        preserveAspectRatio="none"
        className="absolute top-20 left-0 w-full h-[180px] opacity-65"
      >
        <defs>
          <linearGradient id="atelierRibbonGold" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#c9a227" stopOpacity="0" />
            <stop offset="30%" stopColor="#c9a227" stopOpacity="0.22" />
            <stop offset="55%" stopColor="#059669" stopOpacity="0.16" />
            <stop offset="80%" stopColor="#c9a227" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#c9a227" stopOpacity="0" />
          </linearGradient>
        </defs>
        <motion.path
          d="M-40 135 C 240 45, 480 205, 760 112 C 1020 26, 1230 165, 1480 86"
          stroke="url(#atelierRibbonGold)"
          strokeWidth="2"
          strokeLinecap="round"
          initial={{ pathLength: 0.25, pathOffset: 0, opacity: 0.4 }}
          animate={
            prefersReducedMotion
              ? { pathLength: 1, opacity: 0.6 }
              : {
                  pathLength: [0.35, 0.85, 0.35],
                  pathOffset: [0, 0.15, 0],
                  opacity: [0.35, 0.75, 0.35]
                }
          }
          transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.path
          d="M-40 165 C 280 95, 520 215, 820 142 C 1090 78, 1260 185, 1480 120"
          stroke="url(#atelierRibbonGold)"
          strokeWidth="1.2"
          strokeDasharray="5 9"
          initial={{ opacity: 0.3 }}
          animate={
            prefersReducedMotion
              ? { opacity: 0.4 }
              : {
                  opacity: [0.22, 0.55, 0.22],
                  y: [0, -6, 0]
                }
          }
          transition={{ duration: 11, repeat: Infinity, ease: 'easeInOut' }}
        />
      </svg>

      {/* Floating Geometric Diamond & Starlight Motes */}
      {!prefersReducedMotion &&
        motes.map((mote) => (
          <motion.svg
            key={mote.id}
            viewBox="0 0 16 16"
            fill="none"
            style={{
              position: 'absolute',
              left: mote.left,
              top: mote.top,
              width: mote.size * 2,
              height: mote.size * 2
            }}
            animate={{
              y: [0, -24, 6, 0],
              x: [0, 10, -8, 0],
              rotate: [0, 45, 90, 0],
              opacity: [0.16, 0.52, 0.22, 0.16]
            }}
            transition={{
              duration: mote.duration,
              delay: mote.delay,
              repeat: Infinity,
              ease: 'easeInOut'
            }}
          >
            <path
              d="M8 1L9.8 6.2L15 8L9.8 9.8L8 15L6.2 9.8L1 8L6.2 6.2L8 1Z"
              fill={mote.color}
              fillOpacity="0.65"
            />
          </motion.svg>
        ))}
    </div>
  );
};

/**
 * Smooth Tab Transition Wrapper (180ms settle curve, compositor-only).
 */
export const AtelierTabStage: React.FC<{
  activeKey: string;
  children: React.ReactNode;
}> = ({ activeKey, children }) => {
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion) {
    return <>{children}</>;
  }

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={activeKey}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -6 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
};

/**
 * Animated Circular SVG Progress Gauge for Attendance Completion.
 * Gives instant kinetic feedback while checking students in—without popups or fireworks.
 */
export const AttendanceProgressRing: React.FC<{
  checked: number;
  total: number;
}> = ({ checked, total }) => {
  const pct = total > 0 ? Math.min(100, Math.round((checked / total) * 100)) : 0;
  const radius = 16;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (pct / 100) * circumference;
  const isComplete = total > 0 && checked === total;

  return (
    <div
      className="flex items-center gap-2.5 px-3 py-1.5 rounded-2xl bg-[#faf9f5] border border-[#e5decb] shadow-xs shrink-0"
      title={`ความคืบหน้าการเช็กชื่อ ${checked} จาก ${total} คน (${pct}%)`}
    >
      <div className="relative w-10 h-10 flex items-center justify-center shrink-0">
        <svg viewBox="0 0 40 40" className="w-10 h-10 -rotate-90">
          <defs>
            <linearGradient id="progressRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#065f46" />
              <stop offset="55%" stopColor="#059669" />
              <stop offset="100%" stopColor="#c9a227" />
            </linearGradient>
          </defs>
          <circle
            cx="20"
            cy="20"
            r={radius}
            fill="none"
            stroke="#e8e1d1"
            strokeWidth="3.5"
          />
          <motion.circle
            cx="20"
            cy="20"
            r={radius}
            fill="none"
            stroke="url(#progressRingGrad)"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={false}
            animate={{ strokeDashoffset: dashOffset }}
            transition={{ type: 'spring', stiffness: 120, damping: 20 }}
          />
        </svg>
        <span
          className={`absolute text-[10px] font-black tabular-nums ${
            isComplete ? 'text-[#047857]' : 'text-[#0f291e]'
          }`}
        >
          {pct}%
        </span>
      </div>
      <div className="leading-tight">
        <div className="text-[10px] font-bold text-[#8f6d18]">ความคืบหน้า</div>
        <div className="text-xs font-extrabold text-[#0f291e] tabular-nums">
          {checked}/{total} <span className="font-medium text-[#5c6860]">คน</span>
        </div>
      </div>
    </div>
  );
};
