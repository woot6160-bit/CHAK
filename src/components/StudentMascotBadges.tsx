import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'motion/react';
import { X, Check, Sparkles, Award } from 'lucide-react';
import { Student } from '../types';
import {
  STUDENT_REPRESENTATIVE_BADGES,
  StudentRepresentativeBadge,
  getStudentBadges
} from '../data/studentBadges';

/**
 * Custom illustrated mini school-mascot SVG emblems.
 * Each emblem has its own playful-yet-prestigious school mascot silhouette.
 */
export const MascotEmblemSvg: React.FC<{ badgeId: string; className?: string }> = ({
  badgeId,
  className = 'w-5 h-5'
}) => {
  switch (badgeId) {
    case 'athlete':
      // Golden flame tiger/trophy mascot emblem
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <circle cx="16" cy="16" r="14.5" fill="#FFF4E5" stroke="#F97316" strokeWidth="1.5" />
          {/* Trophy cup & dynamic lightning wings */}
          <path d="M10 9.5h12v5.2c0 3.3-2.7 6-6 6s-6-2.7-6-6V9.5z" fill="#F59E0B" stroke="#B45309" strokeWidth="1.2" />
          <path d="M10 11.5H7.3c0 2.5 1.1 4.2 2.9 4.5" stroke="#EA580C" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M22 11.5h2.7c0 2.5-1.1 4.2-2.9 4.5" stroke="#EA580C" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M16 20.7v3.3M12.5 24h7" stroke="#B45309" strokeWidth="1.6" strokeLinecap="round" />
          {/* Mini mascot star on trophy */}
          <path d="M16 11.8l1 2.1 2.2.3-1.6 1.5.4 2.2-2-1.1-2 1.1.4-2.2-1.6-1.5 2.2-.3 1-2.1z" fill="#FFFBEB" />
        </svg>
      );

    case 'singer':
      // Vocalist mascot microphone + musical sparkle
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <circle cx="16" cy="16" r="14.5" fill="#FDF2F8" stroke="#EC4899" strokeWidth="1.5" />
          <rect x="12.5" y="7.5" width="7" height="10.5" rx="3.5" fill="#F43F5E" stroke="#9D174D" strokeWidth="1.2" />
          <path d="M13.5 11h5M13.5 13.5h5" stroke="#FCE7F3" strokeWidth="1.1" strokeLinecap="round" />
          <path d="M9.8 14.5c0 3.4 2.8 6.2 6.2 6.2s6.2-2.8 6.2-6.2" stroke="#BE185D" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M16 20.7v3.8M13 24.5h6" stroke="#BE185D" strokeWidth="1.5" strokeLinecap="round" />
          {/* Floating note */}
          <path d="M23 9.5v4.2a1.4 1.4 0 11-1-1.3V10l2.8-.8v1.4L23 11.2" fill="#D97706" />
        </svg>
      );

    case 'artist':
      // Royal Art Palette & Golden Brush Mascot
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <circle cx="16" cy="16" r="14.5" fill="#ECFDF5" stroke="#059669" strokeWidth="1.5" />
          <path
            d="M16 7.8c-4.8 0-8.6 3.5-8.6 8 0 4.3 3.4 7.7 7.6 7.7 1.3 0 2.2-.8 2.2-1.8 0-.6-.3-1.1-.6-1.5-.3-.4-.1-1.1.5-1.1h2.1c2.9 0 5.3-2.2 5.3-4.9 0-3.6-3.8-6.4-8.5-6.4z"
            fill="#10B981"
            stroke="#065F46"
            strokeWidth="1.2"
          />
          <circle cx="11.6" cy="14.5" r="1.4" fill="#FDE047" />
          <circle cx="14.5" cy="11.3" r="1.4" fill="#FB7185" />
          <circle cx="18.6" cy="11.5" r="1.4" fill="#38BDF8" />
          <circle cx="21.2" cy="14.5" r="1.3" fill="#FFFBEB" />
          <circle cx="13.5" cy="18.8" r="1.6" fill="#ECFDF5" stroke="#065F46" strokeWidth="1" />
        </svg>
      );

    case 'musician':
      // Golden Marching Horn / Double Note Mascot
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <circle cx="16" cy="16" r="14.5" fill="#EEF2FF" stroke="#4F46E5" strokeWidth="1.5" />
          <path d="M12.8 20.8V10.5l9.4-2.2v10.2" stroke="#4338CA" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M12.8 13.6l9.4-2.2" stroke="#D97706" strokeWidth="1.5" />
          <ellipse cx="10.8" cy="21" rx="2.7" ry="2.1" transform="rotate(-15 10.8 21)" fill="#4F46E5" />
          <ellipse cx="20.2" cy="18.8" rx="2.7" ry="2.1" transform="rotate(-15 20.2 18.8)" fill="#6366F1" />
          <circle cx="23.5" cy="11" r="1.3" fill="#F59E0B" />
        </svg>
      );

    case 'dancer':
      // Performing Star & Graceful Ribbon Mascot
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <circle cx="16" cy="16" r="14.5" fill="#FAF5FF" stroke="#9333EA" strokeWidth="1.5" />
          <path d="M8.5 21.5c3.2-5 5.2-11.2 9.5-11.2 3.2 0 5.5 2.4 5.5 5.2 0 3.3-3.1 5.3-6.2 4.1-2.5-1-2.3-4.6.5-5.2" stroke="#A855F7" strokeWidth="2.1" strokeLinecap="round" />
          <path d="M16.2 7.5l1.1 2.4 2.5.3-1.9 1.7.5 2.5-2.2-1.2-2.2 1.2.5-2.5-1.9-1.7 2.5-.3 1.1-2.4z" fill="#F59E0B" stroke="#B45309" strokeWidth="0.9" />
        </svg>
      );

    case 'academic':
      // Wise Scholar Owl Mascot with Golden Cap
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <circle cx="16" cy="16" r="14.5" fill="#F0F9FF" stroke="#0284C7" strokeWidth="1.5" />
          {/* Owl head/body */}
          <ellipse cx="16" cy="18" rx="6.8" ry="6.2" fill="#0EA5E9" stroke="#0369A1" strokeWidth="1.2" />
          {/* Eyes */}
          <circle cx="13.4" cy="17.2" r="2.1" fill="#FFFFFF" />
          <circle cx="18.6" cy="17.2" r="2.1" fill="#FFFFFF" />
          <circle cx="13.5" cy="17.3" r="0.9" fill="#0F172A" />
          <circle cx="18.5" cy="17.3" r="0.9" fill="#0F172A" />
          {/* Beak */}
          <path d="M16 18.6l-1.3 1.8h2.6L16 18.6z" fill="#F59E0B" />
          {/* Graduation cap */}
          <path d="M9.5 11.4L16 8.2l6.5 3.2-6.5 3-6.5-3z" fill="#0369A1" stroke="#0C4A6E" strokeWidth="1" />
          <path d="M22.5 11.4v3.4" stroke="#F59E0B" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );

    case 'council':
      // Golden Crowned Lion / School Ambassador Crest Mascot
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <circle cx="16" cy="16" r="14.5" fill="#FEFCE8" stroke="#CA8A04" strokeWidth="1.5" />
          {/* Lion mane scalloped circle */}
          <circle cx="16" cy="18.2" r="6.8" fill="#D97706" />
          <circle cx="16" cy="18.4" r="4.8" fill="#FDE68A" />
          <circle cx="14.2" cy="17.8" r="0.85" fill="#1F2937" />
          <circle cx="17.8" cy="17.8" r="0.85" fill="#1F2937" />
          <path d="M15.1 19.6h1.8l-.9 1.1-.9-1.1z" fill="#92400E" />
          {/* Royal Golden Crown */}
          <path d="M11 12.2l1.2-4.2 3.8 2.4 3.8-2.4 1.2 4.2H11z" fill="#FACC15" stroke="#A16207" strokeWidth="1.1" strokeLinejoin="round" />
        </svg>
      );

    case 'mascot':
    default:
      // Cheerful School Star Mascot with Smile & Crown Sparkle
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <circle cx="16" cy="16" r="14.5" fill="#FEF2F2" stroke="#DC2626" strokeWidth="1.5" />
          <path
            d="M16 6.8l2.5 5.2 5.7.8-4.1 4 1 5.7-5.1-2.7-5.1 2.7 1-5.7-4.1-4 5.7-.8L16 6.8z"
            fill="#F59E0B"
            stroke="#B45309"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          {/* Cute mascot smile inside star */}
          <circle cx="14.2" cy="15.3" r="0.9" fill="#451A03" />
          <circle cx="17.8" cy="15.3" r="0.9" fill="#451A03" />
          <path d="M14.4 17.5c.8.8 2.4.8 3.2 0" stroke="#451A03" strokeWidth="1.1" strokeLinecap="round" />
        </svg>
      );
  }
};

interface StudentMascotBadgesProps {
  badgeIds?: string[];
  note?: string;
  compact?: boolean;
  onClick?: () => void;
}

export const StudentMascotBadges: React.FC<StudentMascotBadgesProps> = ({
  badgeIds,
  note,
  compact = false,
  onClick
}) => {
  const badges = getStudentBadges(badgeIds);
  if (badges.length === 0) return null;

  return (
    <span className="inline-flex items-center flex-wrap gap-1 align-middle">
      {badges.map((badge) => {
        const tooltipText = note
          ? `${badge.label} (${badge.mascotTitle}) — ${note}`
          : `${badge.label} (${badge.mascotTitle})`;

        return (
          <motion.span
            key={badge.id}
            whileHover={{ y: -1.5, scale: 1.04 }}
            transition={{ type: 'spring', stiffness: 420, damping: 24 }}
            onClick={onClick}
            title={tooltipText}
            className={`inline-flex items-center gap-1 rounded-full border font-bold select-none shrink-0 shadow-[0_1px_4px_rgba(20,32,27,0.06)] ${
              onClick ? 'cursor-pointer' : ''
            } ${compact ? 'pl-0.5 pr-1.5 py-0.5 text-[10px]' : 'pl-1 pr-2 py-0.5 text-[10.5px]'}`}
            style={{
              backgroundColor: badge.bgTint,
              borderColor: badge.borderTint,
              color: badge.accentColor
            }}
          >
            <MascotEmblemSvg
              badgeId={badge.id}
              className={compact ? 'w-4 h-4 shrink-0 mascot-bob' : 'w-[18px] h-[18px] shrink-0 mascot-bob'}
            />
            <span className="leading-none whitespace-nowrap">{badge.shortLabel}</span>
          </motion.span>
        );
      })}
      {note && !compact && (
        <span
          className="text-[10px] font-medium text-[#7c5d12] italic truncate max-w-[130px]"
          title={note}
        >
          ({note})
        </span>
      )}
    </span>
  );
};

interface StudentBadgePickerModalProps {
  isOpen: boolean;
  student: Student | null;
  onClose: () => void;
  onSave: (studentId: string, badges: string[], note: string) => Promise<void> | void;
}

export const StudentBadgePickerModal: React.FC<StudentBadgePickerModalProps> = ({
  isOpen,
  student,
  onClose,
  onSave
}) => {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [customNote, setCustomNote] = useState<string>('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (isOpen && student) {
      setSelectedIds(student.representativeBadges || []);
      setCustomNote(student.representativeNote || '');
    }
  }, [isOpen, student]);

  if (!isOpen || !student) return null;

  const toggleBadge = (id: string) => {
    setSelectedIds(prev =>
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await onSave(student.id, selectedIds, customNote.trim());
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  const modalContent = (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 backdrop-blur-sm overflow-hidden"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        className="relative bg-white rounded-3xl w-full max-w-lg max-h-[90vh] flex flex-col border border-[#dec98b] text-[#14201b] shadow-[0_24px_70px_rgba(15,41,30,0.22)] overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-[#e8e2d2] bg-[#faf9f5] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[#064e3b] border border-[#c9a227]/60 text-[#e6c568] flex items-center justify-center shrink-0 shadow-xs">
              <Award className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-extrabold text-sm sm:text-base text-[#0f291e] truncate">
                สัญลักษณ์ตัวแทน / มาสคอตโรงเรียน
              </h3>
              <p className="text-xs text-[#5c6860] truncate">
                เลขที่ {student.studentNumber} · {student.name}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white hover:bg-[#efeadd] text-[#5c6860] hover:text-[#0f291e] border border-[#e6e0d0] flex items-center justify-center transition-all cursor-pointer active:scale-90 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5 space-y-4">
          <p className="text-xs text-[#5c6860]">
            เลือกสัญลักษณ์มาสคอตประจำตัวนักเรียน (เลือกได้มากกว่า 1 บทบาท) เพื่อให้สังเกตได้ง่ายในหน้ารายชื่อ
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {STUDENT_REPRESENTATIVE_BADGES.map((badge: StudentRepresentativeBadge) => {
              const isSelected = selectedIds.includes(badge.id);
              return (
                <button
                  key={badge.id}
                  type="button"
                  onClick={() => toggleBadge(badge.id)}
                  className={`p-3 rounded-2xl border text-left transition-all flex items-center gap-3 cursor-pointer active:scale-[0.98] ${
                    isSelected
                      ? 'shadow-sm ring-2 ring-offset-1'
                      : 'bg-[#faf9f5] border-[#e6e0d0] hover:border-[#c9a227] hover:bg-white'
                  }`}
                  style={
                    isSelected
                      ? {
                          backgroundColor: badge.bgTint,
                          borderColor: badge.accentColor,
                          boxShadow: `0 4px 12px -4px ${badge.accentColor}30`
                        }
                      : undefined
                  }
                >
                  <MascotEmblemSvg badgeId={badge.id} className="w-9 h-9 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className="text-xs font-extrabold truncate"
                        style={{ color: isSelected ? badge.accentColor : '#0f291e' }}
                      >
                        {badge.label}
                      </span>
                      {isSelected && (
                        <span
                          className="w-4 h-4 rounded-full text-white flex items-center justify-center shrink-0"
                          style={{ backgroundColor: badge.accentColor }}
                        >
                          <Check className="w-2.5 h-2.5" />
                        </span>
                      )}
                    </div>
                    <p className="text-[10.5px] text-[#5c6860] truncate mt-0.5">
                      {badge.mascotTitle}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Optional Custom Detail */}
          <div>
            <label className="block text-xs font-bold text-[#8f6d18] mb-1.5 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#b08826]" />
              รายละเอียดเพิ่มเติม (ไม่บังคับ)
            </label>
            <input
              type="text"
              maxLength={60}
              value={customNote}
              onChange={(e) => setCustomNote(e.target.value)}
              placeholder="เช่น ฟุตบอลโรงเรียน, นักร้องวงสตริง, วาดภาพระดับภาค"
              className="w-full frosted-input rounded-xl px-3.5 py-2 text-xs sm:text-sm outline-none"
            />
          </div>

          {/* Actions */}
          <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#e8e2d2]">
            {selectedIds.length > 0 ? (
              <button
                type="button"
                onClick={() => {
                  setSelectedIds([]);
                  setCustomNote('');
                }}
                className="text-xs font-semibold text-rose-600 hover:text-rose-700 cursor-pointer px-2 py-1"
              >
                ล้างสัญลักษณ์ทั้งหมด
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-[#5c6860] hover:bg-[#faf9f5] cursor-pointer active:scale-95"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="luxury-btn-gold px-5 py-2 rounded-xl text-xs sm:text-sm font-bold cursor-pointer active:scale-95 disabled:opacity-50"
              >
                {isSaving ? 'กำลังบันทึก...' : 'บันทึกสัญลักษณ์'}
              </button>
            </div>
          </div>
        </form>
      </motion.div>
    </div>
  );

  return createPortal(modalContent, document.body);
};
