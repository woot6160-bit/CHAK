import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'motion/react';
import { useApp } from '../context/AppContext';
import { Subject } from '../types';
import { BookOpen, Plus, Edit2, Trash2, X, Check } from 'lucide-react';

interface SubjectModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SUBJECT_COLOR_PRESETS = [
  '#047857', // Royal Emerald
  '#b08826', // Champagne Gold
  '#0369a1', // Cerulean Blue
  '#7c3aed', // Royal Violet
  '#be185d', // Deep Rose
  '#c2410c', // Terracotta Orange
  '#0f766e', // Deep Teal
  '#334155'  // Slate
];

export const SubjectModal: React.FC<SubjectModalProps> = ({ isOpen, onClose }) => {
  const {
    subjects,
    selectedSubjectId,
    setSelectedSubjectId,
    addSubject,
    updateSubject,
    deleteSubject
  } = useApp();

  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [subjectCode, setSubjectCode] = useState('');
  const [subjectName, setSubjectName] = useState('');
  const [subjectColor, setSubjectColor] = useState(SUBJECT_COLOR_PRESETS[0]);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setEditingSubject(null);
      setSubjectCode('');
      setSubjectName('');
      setSubjectColor(SUBJECT_COLOR_PRESETS[0]);
      setConfirmDeleteId(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleStartEdit = (subj: Subject) => {
    setEditingSubject(subj);
    setSubjectCode(subj.code || '');
    setSubjectName(subj.name);
    setSubjectColor(subj.color || SUBJECT_COLOR_PRESETS[0]);
    setConfirmDeleteId(null);
  };

  const handleCancelEdit = () => {
    setEditingSubject(null);
    setSubjectCode('');
    setSubjectName('');
    setSubjectColor(SUBJECT_COLOR_PRESETS[0]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subjectName.trim()) return;

    if (editingSubject) {
      await updateSubject(editingSubject.id, {
        name: subjectName.trim(),
        code: subjectCode.trim(),
        color: subjectColor
      });
    } else {
      const createdId = await addSubject(subjectName.trim(), subjectCode.trim(), subjectColor);
      if (createdId) {
        setSelectedSubjectId(createdId);
      }
    }

    handleCancelEdit();
  };

  const handleDelete = async (id: string) => {
    await deleteSubject(id);
    setConfirmDeleteId(null);
    if (editingSubject?.id === id) {
      handleCancelEdit();
    }
  };

  const modalContent = (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-5 bg-slate-900/50 backdrop-blur-sm overflow-hidden"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        className="relative bg-white rounded-3xl w-full max-w-lg max-h-[90vh] flex flex-col border border-[#dec98b] text-[#14201b] shadow-[0_24px_70px_rgba(15,41,30,0.22)] overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-[#e8e2d2] bg-[#faf9f5] shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#064e3b] border border-[#c9a227]/60 text-[#e6c568] flex items-center justify-center shadow-xs shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-sm sm:text-base text-[#0f291e]">
                จัดการรายวิชาที่สอน
              </h3>
              <p className="text-xs text-[#5c6860]">
                เพิ่ม แก้ไข หรือเลือกรายวิชาสำหรับเช็กชื่อแยกแต่ละวิชา
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white hover:bg-[#efeadd] text-[#5c6860] hover:text-[#0f291e] border border-[#e6e0d0] flex items-center justify-center transition-all cursor-pointer active:scale-90"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5 space-y-5">
          {/* Add / Edit Subject Form */}
          <form onSubmit={handleSubmit} className="p-4 rounded-2xl bg-[#faf9f5] border border-[#e6e0d0] space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-[#0f291e] flex items-center gap-1.5">
                {editingSubject ? (
                  <>
                    <Edit2 className="w-3.5 h-3.5 text-[#9a7418]" /> แก้ไขรายวิชา
                  </>
                ) : (
                  <>
                    <Plus className="w-3.5 h-3.5 text-[#047857]" /> เพิ่มรายวิชาใหม่
                  </>
                )}
              </span>
              {editingSubject && (
                <button
                  type="button"
                  onClick={handleCancelEdit}
                  className="text-[11px] font-semibold text-[#5c6860] hover:text-[#0f291e] cursor-pointer"
                >
                  ยกเลิกการแก้ไข
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="sm:col-span-1">
                <label className="block text-[11px] font-bold text-[#8f6d18] mb-1">รหัสวิชา</label>
                <input
                  type="text"
                  maxLength={20}
                  value={subjectCode}
                  onChange={(e) => setSubjectCode(e.target.value)}
                  placeholder="เช่น ศ31101"
                  className="w-full frosted-input rounded-xl px-3 py-2 text-xs font-mono outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold text-[#8f6d18] mb-1">ชื่อรายวิชา *</label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={subjectName}
                  onChange={(e) => setSubjectName(e.target.value)}
                  placeholder="เช่น ศิลปะ, วาดเส้น, ดนตรีสากล, การออกแบบ"
                  className="w-full frosted-input rounded-xl px-3 py-2 text-xs sm:text-sm outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-bold text-[#5c6860] mr-1">สีประจำวิชา:</span>
                {SUBJECT_COLOR_PRESETS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setSubjectColor(color)}
                    className={`w-6 h-6 rounded-full flex items-center justify-center transition-transform cursor-pointer ${
                      subjectColor === color ? 'scale-110 ring-2 ring-offset-2 ring-[#b08826]' : 'hover:scale-105'
                    }`}
                    style={{ backgroundColor: color }}
                    title={color}
                  >
                    {subjectColor === color && <Check className="w-3 h-3 text-white" />}
                  </button>
                ))}
              </div>

              <button
                type="submit"
                className="luxury-btn-gold px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer active:scale-95"
              >
                {editingSubject ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                <span>{editingSubject ? 'บันทึกการแก้ไข' : 'เพิ่มรายวิชา'}</span>
              </button>
            </div>
          </form>

          {/* Existing Subjects List */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#5c6860]">
                รายวิชาทั้งหมด ({subjects.length} วิชา)
              </span>
              <span className="text-[11px] text-[#8f6d18]">คลิกเพื่อเลือกใช้เช็กชื่อ</span>
            </div>

            <div className="space-y-2">
              {subjects.map((subj) => {
                const isSelected = subj.id === selectedSubjectId;
                const accent = subj.color || '#047857';
                const isConfirmingDelete = confirmDeleteId === subj.id;

                return (
                  <div
                    key={subj.id}
                    className={`p-3 rounded-2xl border transition-all flex items-center justify-between gap-3 ${
                      isSelected
                        ? 'bg-white shadow-xs ring-1'
                        : 'bg-[#faf9f5] border-[#e6e0d0] hover:bg-white hover:border-[#c9a227]'
                    }`}
                    style={
                      isSelected
                        ? { borderColor: accent, boxShadow: `0 4px 12px -4px ${accent}28` }
                        : undefined
                    }
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedSubjectId(subj.id);
                        onClose();
                      }}
                      className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <span
                        className="w-9 h-9 rounded-xl flex items-center justify-center text-white font-bold text-xs shrink-0 shadow-xs"
                        style={{ backgroundColor: accent }}
                      >
                        <BookOpen className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          {subj.code && (
                            <span
                              className="text-[10.5px] font-mono font-bold px-1.5 py-0.5 rounded-md border"
                              style={{
                                backgroundColor: `${accent}14`,
                                borderColor: `${accent}40`,
                                color: accent
                              }}
                            >
                              {subj.code}
                            </span>
                          )}
                          <span className="text-xs sm:text-sm font-bold text-[#0f291e] truncate">
                            {subj.name}
                          </span>
                          {isSelected && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                              กำลังเลือก
                            </span>
                          )}
                        </div>
                      </div>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      {isConfirmingDelete ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleDelete(subj.id)}
                            className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold cursor-pointer"
                          >
                            ยืนยันลบ
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1 rounded-lg bg-white border border-[#e6e0d0] text-[#5c6860] text-[11px] font-semibold cursor-pointer"
                          >
                            ยกเลิก
                          </button>
                        </div>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => handleStartEdit(subj)}
                            className="p-1.5 rounded-xl bg-white hover:bg-[#faf5e6] text-[#9a7418] border border-[#e6e0d0] transition-all cursor-pointer active:scale-90"
                            title="แก้ไขรายวิชา"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={subjects.length <= 1}
                            onClick={() => setConfirmDeleteId(subj.id)}
                            className="p-1.5 rounded-xl bg-white hover:bg-rose-50 text-rose-600 border border-[#e6e0d0] transition-all cursor-pointer active:scale-90 disabled:opacity-30 disabled:cursor-not-allowed"
                            title="ลบรายวิชา"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );

  return createPortal(modalContent, document.body);
};
