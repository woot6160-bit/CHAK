import React, { useEffect, useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { CheckCircle2, Sparkles, Award, Users, Calendar, X, Heart } from 'lucide-react';
import { triggerGrandCelebration } from '../utils/soundEffects';

interface AttendanceCelebrationModalProps {
  isOpen: boolean;
  onClose: () => void;
  dateStr: string;
  classNameStr: string;
  totalStudents: number;
  checkedStudents: number;
  statusBreakdown: { code: string; label?: string; count: number; color: string }[];
  mode?: 'manual_save' | 'all_complete';
}

export const AttendanceCelebrationModal: React.FC<AttendanceCelebrationModalProps> = ({
  isOpen,
  onClose,
  dateStr,
  classNameStr,
  totalStudents,
  checkedStudents,
  statusBreakdown,
  mode = 'manual_save'
}) => {
  const [progress, setProgress] = useState(100);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return;

    // Trigger celebration effects
    triggerGrandCelebration();
    setProgress(100);

    const duration = 4500;
    const interval = 50;
    const startTime = Date.now();

    const progressTimer = setInterval(() => {
      const elapsed = Date.now() - startTime;
      const remainingPct = Math.max(0, 100 - (elapsed / duration) * 100);
      setProgress(remainingPct);
    }, interval);

    const dismissTimer = setTimeout(() => {
      onCloseRef.current();
    }, duration);

    return () => {
      clearInterval(progressTimer);
      clearTimeout(dismissTimer);
    };
  }, [isOpen]);

  if (!isOpen || typeof document === 'undefined') return null;

  const isFullComplete = checkedStudents >= totalStudents && totalStudents > 0;

  // Format date in Thai
  let displayDate = dateStr;
  try {
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      const d = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
      displayDate = d.toLocaleDateString('th-TH', {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      });
    }
  } catch (e) {
    displayDate = dateStr;
  }

  return createPortal(
    <div className="fixed inset-0 z-[10000] flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md transition-all">
      <AnimatePresence>
        <motion.div
          initial={{ opacity: 0, scale: 0.85, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: -20 }}
          transition={{ type: 'spring', damping: 25, stiffness: 350 }}
          className="relative w-full max-w-md rounded-3xl overflow-hidden border-2 border-[#d4af37]/60 shadow-[0_25px_70px_rgba(0,0,0,0.9),0_0_40px_rgba(212,175,55,0.25)] bg-gradient-to-b from-[#05261a] via-[#031c13] to-[#02130d] text-[#fcfbf7] p-6 sm:p-7 flex flex-col items-center text-center"
        >
          {/* Close button */}
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-gray-300 hover:text-white flex items-center justify-center transition-all cursor-pointer active:scale-90"
          >
            <X className="w-4 h-4" />
          </button>

          {/* Glowing Animated Icon Badge */}
          <div className="relative mb-4">
            <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-[#d4af37] to-[#10b981] blur-xl opacity-60 animate-pulse" />
            <div className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-3xl bg-gradient-to-br from-[#063b27] to-[#021810] border-2 border-[#d4af37] flex items-center justify-center shadow-inner">
              {isFullComplete ? (
                <Award className="w-10 h-10 sm:w-12 sm:h-12 text-[#f3d375] animate-bounce" />
              ) : (
                <CheckCircle2 className="w-10 h-10 sm:w-12 sm:h-12 text-[#10b981]" />
              )}
              <Sparkles className="w-5 h-5 text-[#f3d375] absolute -top-1 -right-1 animate-spin" style={{ animationDuration: '6s' }} />
            </div>
          </div>

          {/* Title & Badge */}
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#d4af37]/20 border border-[#d4af37]/40 text-[#f3d375] text-xs font-bold mb-2 shadow-sm">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{isFullComplete ? 'เช็กชื่อครบ 100% แล้ว!' : 'บันทึกข้อมูลเรียบร้อย'}</span>
          </div>

          <h3 className="text-xl sm:text-2xl font-black text-white tracking-tight">
            {mode === 'all_complete' || isFullComplete ? '🎉 ยอดเยี่ยม! เช็กชื่อครบทั้งห้อง' : 'บันทึกการเช็กชื่อสำเร็จ!'}
          </h3>

          <p className="text-xs sm:text-sm text-[#d4af37]/90 mt-1">
            ห้อง {classNameStr} • {displayDate}
          </p>

          {/* Summary Breakdown Grid */}
          <div className="w-full mt-4 p-3.5 rounded-2xl bg-black/40 border border-white/10 flex flex-col gap-2.5">
            <div className="flex items-center justify-between text-xs text-gray-300 border-b border-white/10 pb-2">
              <span className="flex items-center gap-1.5 font-medium">
                <Users className="w-3.5 h-3.5 text-[#10b981]" /> เช็กแล้วทั้งหมด
              </span>
              <span className="font-extrabold text-white text-sm">
                <strong className="text-[#10b981]">{checkedStudents}</strong> / {totalStudents} คน
              </span>
            </div>

            {/* Individual Status counts */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 text-xs">
              {statusBreakdown.map((item) => (
                <div
                  key={item.code}
                  className="px-2 py-1.5 rounded-xl border flex items-center justify-between gap-1"
                  style={{
                    backgroundColor: `${item.color}15`,
                    borderColor: `${item.color}40`,
                    color: item.color
                  }}
                >
                  <span className="font-semibold truncate">{item.code}</span>
                  <span className="font-extrabold text-white">{item.count}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Inspiring Message */}
          <div className="mt-3.5 text-[11px] sm:text-xs text-gray-300 flex items-center gap-1.5">
            <Heart className="w-3.5 h-3.5 text-rose-400 fill-rose-400 shrink-0" />
            <span>ข้อมูลถูกบันทึกสู่ระบบและประมวลผลไปยังรายงานแล้ว</span>
          </div>

          {/* Action Button */}
          <button
            type="button"
            onClick={onClose}
            className="w-full mt-5 py-2.5 px-4 bg-gradient-to-r from-[#059669] via-[#10b981] to-[#047857] hover:brightness-110 text-white font-bold text-sm rounded-xl shadow-lg shadow-[#10b981]/30 transition-all cursor-pointer active:scale-95 flex items-center justify-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>เรียบร้อย (รับทราบ)</span>
          </button>

          {/* Auto-dismiss progress indicator */}
          <div className="w-full h-1 bg-white/10 rounded-full mt-3 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#d4af37] to-[#10b981] transition-all duration-75"
              style={{ width: `${progress}%` }}
            />
          </div>
        </motion.div>
      </AnimatePresence>
    </div>,
    document.body
  );
};
