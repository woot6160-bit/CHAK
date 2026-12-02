import React from 'react';
import { SubmissionGrade } from '../types';
import { motion } from 'motion/react';

export type LetterGradeRank = 'S' | 'A' | 'B+' | 'B' | 'C+' | 'C' | 'D+' | 'D' | 'F';

export interface RankMeta {
  rank: LetterGradeRank;
  title: string;
  shortDesc: string;
  badgeClass: string;
  textColor: string;
}

export const RANK_META_MAP: Record<LetterGradeRank, RankMeta> = {
  S: {
    rank: 'S',
    title: 'การ์ดนางฟ้า (S)',
    shortDesc: 'ผลงานยอดเยี่ยมที่สุด',
    badgeClass:
      'bg-gradient-to-r from-[#fff8dc] via-[#fde68a] to-[#fce7f3] border-[#d4af37] text-[#7c4d03] shadow-[0_3px_14px_-2px_rgba(212,175,55,0.55)]',
    textColor: '#854d0e'
  },
  A: {
    rank: 'A',
    title: 'Rank A',
    shortDesc: 'ยอดเยี่ยม (80% ขึ้นไป)',
    badgeClass:
      'bg-gradient-to-br from-[#065f46] via-[#047857] to-[#0d9488] border-[#d4af37]/80 text-[#fef08a] shadow-[0_3px_10px_-2px_rgba(6,95,70,0.4)]',
    textColor: '#065f46'
  },
  'B+': {
    rank: 'B+',
    title: 'Rank B+',
    shortDesc: 'ดีมาก (75–79%)',
    badgeClass: 'bg-gradient-to-br from-teal-500 to-emerald-600 border-teal-300 text-white shadow-xs',
    textColor: '#0f766e'
  },
  B: {
    rank: 'B',
    title: 'Rank B',
    shortDesc: 'ดี (70–74%)',
    badgeClass: 'bg-gradient-to-br from-sky-500 to-blue-600 border-sky-300 text-white shadow-xs',
    textColor: '#0369a1'
  },
  'C+': {
    rank: 'C+',
    title: 'Rank C+',
    shortDesc: 'ค่อนข้างดี (65–69%)',
    badgeClass: 'bg-gradient-to-br from-indigo-500 to-violet-600 border-indigo-300 text-white shadow-xs',
    textColor: '#4338ca'
  },
  C: {
    rank: 'C',
    title: 'Rank C',
    shortDesc: 'ปานกลาง (60–64%)',
    badgeClass: 'bg-gradient-to-br from-amber-400 to-amber-600 border-amber-300 text-white shadow-xs',
    textColor: '#b45309'
  },
  'D+': {
    rank: 'D+',
    title: 'Rank D+',
    shortDesc: 'พอใช้ (55–59%)',
    badgeClass: 'bg-gradient-to-br from-orange-400 to-orange-600 border-orange-300 text-white shadow-xs',
    textColor: '#c2410c'
  },
  D: {
    rank: 'D',
    title: 'Rank D',
    shortDesc: 'ส่งงานแล้ว (ต่ำกว่า 55%)',
    badgeClass: 'bg-gradient-to-br from-rose-400 to-pink-600 border-rose-300 text-white shadow-xs',
    textColor: '#be123c'
  },
  F: {
    rank: 'F',
    title: 'Rank F',
    shortDesc: 'ไม่ส่งงาน',
    badgeClass: 'bg-rose-50 border-rose-300 text-rose-700',
    textColor: '#be123c'
  }
};

/**
 * Game-style English rank calculation:
 * - S (การ์ดนางฟ้า): Manually selected by teacher for the standout best artwork.
 * - A (80%+), B+ (75%+), B (70%+), C+ (65%+), C (60%+), D+ (55%+), D (submitted with score > 0).
 * - F (Lowest): Not submitted (missing / pending) or 0 score.
 */
export function computeAssignmentLetterRank(params: {
  score?: number;
  maxScore: number;
  status?: SubmissionGrade['status'];
  isAngelCard?: boolean;
}): LetterGradeRank {
  const { score = 0, maxScore, status = 'pending', isAngelCard = false } = params;

  if (isAngelCard) {
    return 'S';
  }

  if (status === 'missing' || status === 'pending' || score <= 0) {
    return 'F';
  }

  const pct = maxScore > 0 ? (score / maxScore) * 100 : 0;
  if (pct >= 80) return 'A';
  if (pct >= 75) return 'B+';
  if (pct >= 70) return 'B';
  if (pct >= 65) return 'C+';
  if (pct >= 60) return 'C';
  if (pct >= 55) return 'D+';
  return 'D';
}

/** Handcrafted heavenly angel wings SVG for the Rank S Angel Card */
const AngelWingsIcon: React.FC<{ className?: string; active?: boolean }> = ({
  className = 'w-4 h-4',
  active = false
}) => (
  <svg viewBox="0 0 36 22" fill="none" className={className} aria-hidden="true">
    {/* Halo ring above */}
    <ellipse
      cx="18"
      cy="4.2"
      rx="5.2"
      ry="1.7"
      stroke={active ? '#b45309' : 'currentColor'}
      strokeWidth="1.5"
      fill={active ? '#fef08a' : 'none'}
      fillOpacity={active ? '0.65' : '0'}
    />
    {/* Left wing */}
    <path
      d="M15.2 12.2C12.5 8.5 7.5 6.8 2.4 7.6C4.4 9.9 6.2 11.1 8.4 11.7C5.8 11.9 4.2 12.8 3.2 14.2C5.8 14.9 8.2 14.7 10.6 13.8C8.6 15.3 7.6 16.5 7.2 17.8C10.5 17.8 13.5 16.1 15.2 13.8"
      fill={active ? '#fffbeb' : 'currentColor'}
      fillOpacity={active ? '0.95' : '0.22'}
      stroke={active ? '#b45309' : 'currentColor'}
      strokeWidth="1.35"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Right wing */}
    <path
      d="M20.8 12.2C23.5 8.5 28.5 6.8 33.6 7.6C31.6 9.9 29.8 11.1 27.6 11.7C30.2 11.9 31.8 12.8 32.8 14.2C30.2 14.9 27.8 14.7 25.4 13.8C27.4 15.3 28.4 16.5 28.8 17.8C25.5 17.8 22.5 16.1 20.8 13.8"
      fill={active ? '#fffbeb' : 'currentColor'}
      fillOpacity={active ? '0.95' : '0.22'}
      stroke={active ? '#b45309' : 'currentColor'}
      strokeWidth="1.35"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Center star gem */}
    <path
      d="M18 8.2L19.1 11L21.9 12.1L19.1 13.2L18 16L16.9 13.2L14.1 12.1L16.9 11L18 8.2Z"
      fill={active ? '#f59e0b' : 'currentColor'}
    />
  </svg>
);

interface AssignmentGradeRankControlsProps {
  score?: number;
  maxScore: number;
  status?: SubmissionGrade['status'];
  isAngelCard?: boolean;
  onToggleAngelCard: () => void;
}

export const AssignmentGradeRankControls: React.FC<AssignmentGradeRankControlsProps> = ({
  score,
  maxScore,
  status,
  isAngelCard = false,
  onToggleAngelCard
}) => {
  const rank = computeAssignmentLetterRank({ score, maxScore, status, isAngelCard });
  const meta = RANK_META_MAP[rank];

  return (
    <div className="flex items-center gap-1.5">
      {rank === 'S' ? (
        /* Radiant Collectible Angel Card (Rank S) — click to toggle off */
        <motion.button
          key="angel-s"
          type="button"
          initial={{ scale: 0.82, rotate: -4 }}
          animate={{ scale: 1, rotate: 0 }}
          whileHover={{ scale: 1.05, y: -1 }}
          whileTap={{ scale: 0.94 }}
          transition={{ type: 'spring', stiffness: 420, damping: 20 }}
          onClick={onToggleAngelCard}
          title="การ์ดนางฟ้า (Rank S) — ผลงานยอดเยี่ยมที่สุด! คลิกอีกครั้งเพื่อยกเลิก"
          className="relative overflow-hidden inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border border-[#d4af37] bg-gradient-to-r from-[#fffbeb] via-[#fef08a] to-[#fce7f3] text-[#7c4d03] shadow-[0_4px_14px_-2px_rgba(212,175,55,0.58)] cursor-pointer select-none group"
        >
          {/* Animated heavenly sheen */}
          <motion.span
            aria-hidden="true"
            animate={{ x: ['-120%', '220%'] }}
            transition={{ duration: 2.8, repeat: Infinity, repeatDelay: 1.4, ease: 'easeInOut' }}
            className="absolute inset-y-0 w-8 bg-gradient-to-r from-transparent via-white/80 to-transparent skew-x-[-20deg] pointer-events-none"
          />
          <AngelWingsIcon className="w-5 h-3.5 relative z-10 shrink-0" active />
          <span className="relative z-10 font-black text-sm leading-none tracking-tight font-['Cinzel',serif] text-[#92400e]">
            S
          </span>
          <span className="relative z-10 text-[10px] font-extrabold text-[#9a3412] whitespace-nowrap">
            การ์ดนางฟ้า
          </span>
        </motion.button>
      ) : (
        <>
          {/* Game-Tier English Letter Grade Card (A to F) */}
          <motion.div
            key={rank}
            initial={{ scale: 0.88, opacity: 0.7 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 400, damping: 24 }}
            title={`${meta.title} — ${meta.shortDesc}`}
            className={`relative inline-flex items-center justify-center min-w-[34px] h-7 px-2 rounded-xl border font-black text-xs tracking-wide select-none ${meta.badgeClass}`}
          >
            {rank === 'A' && (
              <svg
                viewBox="0 0 16 16"
                fill="currentColor"
                className="w-2.5 h-2.5 mr-0.5 text-[#fde047] shrink-0"
                aria-hidden="true"
              >
                <path d="M8 1l1.9 4.2L14.5 6l-3.4 3.1.9 4.6L8 11.4 4 13.7l.9-4.6L1.5 6l4.6-.8L8 1z" />
              </svg>
            )}
            <span className="leading-none">{rank}</span>
          </motion.div>

          {/* One-Click "S การ์ดนางฟ้า" Award Toggle Button */}
          <motion.button
            type="button"
            whileHover={{ scale: 1.06 }}
            whileTap={{ scale: 0.92 }}
            onClick={onToggleAngelCard}
            title="มอบการ์ดนางฟ้า (Rank S) สำหรับผลงานดีที่สุด"
            className="inline-flex items-center gap-1 px-2 py-1 rounded-xl border border-dashed border-[#d9c17a] bg-[#fffdf7] hover:bg-gradient-to-r hover:from-[#fffbeb] hover:to-[#fdf2f8] hover:border-[#c9a227] text-[#9a7418] hover:text-[#92400e] text-[10px] font-extrabold transition-all cursor-pointer shadow-2xs"
          >
            <AngelWingsIcon className="w-4 h-3 shrink-0" />
            <span>S</span>
          </motion.button>
        </>
      )}
    </div>
  );
};

/** Compact inline rank pill for summary modal / overview tables */
export const CompactLetterRankBadge: React.FC<{
  score?: number;
  maxScore: number;
  status?: SubmissionGrade['status'];
  isAngelCard?: boolean;
}> = ({ score, maxScore, status, isAngelCard }) => {
  const rank = computeAssignmentLetterRank({ score, maxScore, status, isAngelCard });
  const meta = RANK_META_MAP[rank];

  if (rank === 'S') {
    return (
      <span
        title="การ์ดนางฟ้า (Rank S) — ผลงานยอดเยี่ยมที่สุด"
        className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md border border-[#d4af37] bg-gradient-to-r from-[#fffbeb] via-[#fef08a] to-[#fce7f3] text-[#92400e] text-[10px] font-black leading-none shadow-2xs"
      >
        <AngelWingsIcon className="w-3.5 h-2.5 shrink-0" active />
        <span>S</span>
      </span>
    );
  }

  return (
    <span
      title={`${meta.title} — ${meta.shortDesc}`}
      className={`inline-flex items-center justify-center min-w-[20px] px-1.5 py-0.5 rounded-md border text-[10px] font-black leading-none ${meta.badgeClass}`}
    >
      {rank}
    </span>
  );
};
