import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { SubmissionGrade } from '../types';
import { ChevronDown, Check } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

type SubmissionStatus = SubmissionGrade['status'];

interface StatusMeta {
  value: SubmissionStatus;
  label: string;
  subtitle: string;
  triggerBg: string;
  triggerBorder: string;
  triggerText: string;
  iconBg: string;
  activeRowBg: string;
  dotColor: string;
}

const STATUS_OPTIONS: StatusMeta[] = [
  {
    value: 'graded',
    label: 'ตรวจแล้ว',
    subtitle: 'ตรวจผลงานและบันทึกคะแนนแล้ว',
    triggerBg: 'bg-emerald-50/90 hover:bg-emerald-100/80',
    triggerBorder: 'border-emerald-300/90',
    triggerText: 'text-emerald-900',
    iconBg: 'bg-gradient-to-br from-emerald-500 to-teal-700',
    activeRowBg: 'bg-emerald-50/90 border-emerald-200',
    dotColor: '#059669'
  },
  {
    value: 'submitted',
    label: 'ส่งแล้ว (รอตรวจ)',
    subtitle: 'นักเรียนส่งชิ้นงานเรียบร้อยแล้ว',
    triggerBg: 'bg-sky-50/90 hover:bg-sky-100/80',
    triggerBorder: 'border-sky-300/90',
    triggerText: 'text-sky-900',
    iconBg: 'bg-gradient-to-br from-sky-500 to-indigo-600',
    activeRowBg: 'bg-sky-50/90 border-sky-200',
    dotColor: '#0284c7'
  },
  {
    value: 'late',
    label: 'ส่งช้า',
    subtitle: 'ส่งงานหลังครบกำหนดเวลา',
    triggerBg: 'bg-amber-50/95 hover:bg-amber-100/80',
    triggerBorder: 'border-amber-300/90',
    triggerText: 'text-amber-900',
    iconBg: 'bg-gradient-to-br from-amber-400 to-orange-600',
    activeRowBg: 'bg-amber-50/90 border-amber-200',
    dotColor: '#d97706'
  },
  {
    value: 'pending',
    label: 'ยังไม่ส่ง',
    subtitle: 'อยู่ระหว่างรอนักเรียนส่งงาน',
    triggerBg: 'bg-[#faf8f3] hover:bg-[#f3eee2]',
    triggerBorder: 'border-[#dcd3bf]',
    triggerText: 'text-[#4a524c]',
    iconBg: 'bg-gradient-to-br from-[#c9a227] to-[#8f6d18]',
    activeRowBg: 'bg-[#faf6ea] border-[#e2d3a8]',
    dotColor: '#9a7418'
  },
  {
    value: 'missing',
    label: 'ไม่ส่ง',
    subtitle: 'ขาดส่งชิ้นงานนี้',
    triggerBg: 'bg-rose-50/95 hover:bg-rose-100/80',
    triggerBorder: 'border-rose-300/90',
    triggerText: 'text-rose-900',
    iconBg: 'bg-gradient-to-br from-rose-500 to-red-700',
    activeRowBg: 'bg-rose-50/90 border-rose-200',
    dotColor: '#e11d48'
  }
];

const STATUS_MAP: Record<SubmissionStatus, StatusMeta> = Object.fromEntries(
  STATUS_OPTIONS.map(opt => [opt.value, opt])
) as Record<SubmissionStatus, StatusMeta>;

/** Handcrafted bespoke duotone SVG emblems for each submission status */
export const SubmissionStatusEmblem: React.FC<{
  status: SubmissionStatus;
  size?: 'sm' | 'md';
}> = ({ status, size = 'sm' }) => {
  const dim = size === 'md' ? 'w-7 h-7' : 'w-6 h-6';
  const svgDim = size === 'md' ? 'w-4 h-4' : 'w-3.5 h-3.5';
  const meta = STATUS_MAP[status] || STATUS_MAP.pending;

  return (
    <span
      className={`${dim} rounded-lg ${meta.iconBg} text-white flex items-center justify-center shrink-0 shadow-[0_2px_6px_-1px_rgba(15,41,30,0.25)] ring-1 ring-white/40 relative overflow-hidden`}
      aria-hidden="true"
    >
      {/* Subtle top-left satin sheen */}
      <span className="absolute inset-0 bg-gradient-to-br from-white/30 via-transparent to-black/10 pointer-events-none" />

      {status === 'graded' && (
        /* Scalloped Rosette Award Seal with Checkmark */
        <svg viewBox="0 0 24 24" fill="none" className={`${svgDim} relative z-10`}>
          <path
            d="M12 2.5l2.1 1.6 2.6-.3 1.1 2.4 2.4 1.1-.3 2.6L21.5 12l-1.6 2.1.3 2.6-2.4 1.1-1.1 2.4-2.6-.3L12 21.5l-2.1-1.6-2.6.3-1.1-2.4-2.4-1.1.3-2.6L2.5 12l1.6-2.1-.3-2.6 2.4-1.1 1.1-2.4 2.6.3L12 2.5z"
            fill="currentColor"
            fillOpacity="0.22"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path
            d="M8.5 12.2l2.3 2.4 4.8-5"
            stroke="#fef08a"
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )}

      {status === 'submitted' && (
        /* Crisp Art Portfolio / Paper Plane Tray Emblem */
        <svg viewBox="0 0 24 24" fill="none" className={`${svgDim} relative z-10`}>
          <path
            d="M4 13.5V17a3 3 0 003 3h10a3 3 0 003-3v-3.5"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M12 4v10m0 0l-3.5-3.5M12 14l3.5-3.5"
            stroke="#e0f2fe"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="18.5" cy="6.5" r="2" fill="#fde68a" />
        </svg>
      )}

      {status === 'late' && (
        /* Refined Clock Dial with Warm Glow Accent */
        <svg viewBox="0 0 24 24" fill="none" className={`${svgDim} relative z-10`}>
          <circle
            cx="12"
            cy="12.5"
            r="7.8"
            fill="currentColor"
            fillOpacity="0.18"
            stroke="currentColor"
            strokeWidth="1.9"
          />
          <path
            d="M12 8.2v4.3l3 1.8"
            stroke="#fef9c3"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M9.5 3h5"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      )}

      {status === 'pending' && (
        /* Atelier Champagne Hourglass Emblem */
        <svg viewBox="0 0 24 24" fill="none" className={`${svgDim} relative z-10`}>
          <path
            d="M6.5 3.5h11M6.5 20.5h11"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M8 3.5v3.2a4 4 0 001.6 3.2L12 11.7l2.4-1.8A4 4 0 0016 6.7V3.5M8 20.5v-3.2a4 4 0 011.6-3.2L12 12.3l2.4 1.8a4 4 0 011.6 3.2v3.2"
            fill="currentColor"
            fillOpacity="0.2"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <path
            d="M10 18.5h4l-2-2.2-2 2.2z"
            fill="#fef08a"
          />
        </svg>
      )}

      {status === 'missing' && (
        /* Clean Geometric Seal X Emblem */
        <svg viewBox="0 0 24 24" fill="none" className={`${svgDim} relative z-10`}>
          <circle
            cx="12"
            cy="12"
            r="8.5"
            fill="currentColor"
            fillOpacity="0.18"
            stroke="currentColor"
            strokeWidth="1.8"
          />
          <path
            d="M9 9l6 6M15 9l-6 6"
            stroke="#ffe4e6"
            strokeWidth="2.3"
            strokeLinecap="round"
          />
        </svg>
      )}
    </span>
  );
};

interface SubmissionStatusPickerProps {
  value: SubmissionStatus;
  onChange: (status: SubmissionStatus) => void;
}

export const SubmissionStatusPicker: React.FC<SubmissionStatusPickerProps> = ({
  value,
  onChange
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [coords, setCoords] = useState<{
    top?: number;
    bottom?: number;
    left: number;
    openUpward: boolean;
  }>({
    top: 0,
    left: 0,
    openUpward: false
  });
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const current = STATUS_MAP[value] || STATUS_MAP.pending;

  const updatePosition = () => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    // Auto-close if trigger scrolled out of viewport
    if (rect.bottom < 0 || rect.top > window.innerHeight) {
      setIsOpen(false);
      return;
    }
    const menuHeight = 280;
    const menuWidth = 248;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUpward = spaceBelow < menuHeight && rect.top > menuHeight;
    const left = Math.min(Math.max(12, rect.left), window.innerWidth - menuWidth - 12);
    if (openUpward) {
      setCoords({
        top: undefined,
        bottom: Math.max(12, window.innerHeight - rect.top + 8),
        left,
        openUpward: true
      });
    } else {
      setCoords({
        top: rect.bottom + 8,
        bottom: undefined,
        left,
        openUpward: false
      });
    }
  };

  const toggleOpen = () => {
    if (!isOpen) {
      updatePosition();
    }
    setIsOpen(prev => !prev);
  };

  useEffect(() => {
    if (!isOpen) return;

    let rafId: number | null = null;

    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setIsOpen(false);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };

    const handleScrollOrResize = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        updatePosition();
      });
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [isOpen]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={toggleOpen}
        className={`inline-flex items-center justify-between gap-2 min-w-[162px] pl-1.5 pr-2.5 py-1.5 rounded-xl border text-xs font-bold transition-all active:scale-[0.97] cursor-pointer shadow-xs ${current.triggerBg} ${current.triggerBorder} ${current.triggerText} ${
          isOpen ? 'ring-2 ring-[#d4af37]/35 border-[#b08826]' : ''
        }`}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
      >
        <span className="flex items-center gap-2 min-w-0">
          <SubmissionStatusEmblem status={current.value} size="sm" />
          <span className="truncate">{current.label}</span>
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 opacity-70 shrink-0 transition-transform duration-150 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {isOpen && (
              <motion.div
                ref={menuRef}
                role="listbox"
                initial={{ opacity: 0, y: coords.openUpward ? 6 : -6, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: coords.openUpward ? 4 : -4, scale: 0.97 }}
                transition={{ duration: 0.14 }}
                style={{
                  position: 'fixed',
                  top: coords.top,
                  bottom: coords.bottom,
                  left: coords.left,
                  width: 248
                }}
                className="z-[10000] rounded-2xl bg-white border border-[#dfd5be] shadow-[0_18px_40px_-12px_rgba(15,41,30,0.28)] p-1.5 space-y-1"
              >
                {STATUS_OPTIONS.map((opt) => {
                  const isSelected = opt.value === current.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => {
                        onChange(opt.value);
                        setIsOpen(false);
                      }}
                      className={`w-full flex items-center justify-between gap-2.5 p-2 rounded-xl border text-left transition-all cursor-pointer ${
                        isSelected
                          ? `${opt.activeRowBg} shadow-xs`
                          : 'border-transparent hover:bg-[#faf8f3]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <SubmissionStatusEmblem status={opt.value} size="md" />
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-[#0f291e] leading-tight">
                            {opt.label}
                          </div>
                          <div className="text-[10px] text-[#6b7770] truncate mt-0.5">
                            {opt.subtitle}
                          </div>
                        </div>
                      </div>
                      {isSelected && (
                        <span
                          className="w-5 h-5 rounded-full flex items-center justify-center text-white shrink-0"
                          style={{ backgroundColor: opt.dotColor }}
                        >
                          <Check className="w-3 h-3 stroke-[3]" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </>
  );
};
