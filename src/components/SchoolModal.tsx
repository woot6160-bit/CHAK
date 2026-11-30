import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useApp } from '../context/AppContext';
import { School } from '../types';
import {
  School as SchoolIcon,
  Plus,
  Edit2,
  Trash2,
  X,
  Building,
  CheckCircle2,
  AlertTriangle,
  Layers,
  ArrowRight
} from 'lucide-react';

interface SchoolModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialEditingSchool?: School | null;
}

export const SchoolModal: React.FC<SchoolModalProps> = ({
  isOpen,
  onClose,
  initialEditingSchool
}) => {
  const {
    schools,
    classRooms,
    selectedSchoolId,
    setSelectedSchoolId,
    setSelectedClassId,
    addSchool,
    updateSchool,
    deleteSchool,
    addNotification
  } = useApp();

  const [editingSchool, setEditingSchool] = useState<School | null>(null);
  const [schoolName, setSchoolName] = useState('');
  const [schoolCode, setSchoolCode] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deleteConfirmSchool, setDeleteConfirmSchool] = useState<School | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (initialEditingSchool) {
      setEditingSchool(initialEditingSchool);
      setSchoolName(initialEditingSchool.name);
      setSchoolCode(initialEditingSchool.code || '');
    } else {
      setEditingSchool(null);
      setSchoolName('');
      setSchoolCode('');
    }
  }, [initialEditingSchool, isOpen]);

  useEffect(() => {
    if (successMsg) {
      const t = setTimeout(() => setSuccessMsg(null), 3000);
      return () => clearTimeout(t);
    }
  }, [successMsg]);

  const handleStartAdd = () => {
    setEditingSchool(null);
    setSchoolName('');
    setSchoolCode('');
  };

  const handleStartEdit = (school: School) => {
    setEditingSchool(school);
    setSchoolName(school.name);
    setSchoolCode(school.code || '');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schoolName.trim() || isSubmitting) return;

    setIsSubmitting(true);
    try {
      if (editingSchool) {
        await updateSchool(editingSchool.id, schoolName.trim(), schoolCode.trim());
        setSuccessMsg(`แก้ไขข้อมูลโรงเรียน "${schoolName.trim()}" สำเร็จ`);
      } else {
        await addSchool(schoolName.trim(), schoolCode.trim());
        setSuccessMsg(`เพิ่มโรงเรียน "${schoolName.trim()}" สำเร็จ`);
      }
      setEditingSchool(null);
      setSchoolName('');
      setSchoolCode('');
    } catch (err) {
      console.error('Error saving school:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmDelete = async (school: School) => {
    if (schools.length <= 1) {
      addNotification('ไม่สามารถลบได้', 'ต้องมีโรงเรียนในระบบอย่างน้อย 1 แห่ง', 'warning');
      return;
    }

    try {
      await deleteSchool(school.id);
      setSuccessMsg(`ลบโรงเรียน "${school.name}" เรียบร้อย`);
      setDeleteConfirmSchool(null);
      if (editingSchool?.id === school.id) {
        setEditingSchool(null);
        setSchoolName('');
        setSchoolCode('');
      }
    } catch (err) {
      console.error('Error deleting school:', err);
    }
  };

  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-5 bg-slate-900/50 backdrop-blur-sm overflow-hidden animate-in fade-in duration-150"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-2xl max-h-[92vh] sm:max-h-[88vh] rounded-3xl overflow-hidden border border-[#dec98b] shadow-[0_24px_70px_rgba(15,41,30,0.22)] bg-white text-[#14201b] flex flex-col animate-in zoom-in-95 duration-150">
        {/* Top Accent Bar */}
        <div className="h-1 w-full bg-gradient-to-r from-[#064e3b] via-[#c9a227] to-[#047857] shrink-0" />

        {/* MODAL HEADER */}
        <div className="p-4 sm:p-5 border-b border-[#e8e2d2] bg-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2.5 rounded-2xl bg-[#faf5e6] border border-[#dec98b] text-[#9a7418] shrink-0">
              <SchoolIcon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-extrabold text-[#0f291e] flex items-center gap-2 truncate">
                จัดการและแก้ไขโรงเรียน
                <span className="px-2.5 py-0.5 rounded-full bg-[#faf5e6] border border-[#dec98b] text-[#8f6d18] text-xs font-bold shrink-0 tabular-nums">
                  {schools.length} โรงเรียน
                </span>
              </h3>
              <p className="text-xs text-[#5c6860] truncate">
                เพิ่มโรงเรียนใหม่ แก้ไขชื่อ/รหัส หรือสลับโรงเรียนเพื่อบันทึกข้อมูล
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-2xl bg-[#faf9f5] hover:bg-[#efeadd] text-[#5c6860] hover:text-[#0f291e] flex items-center justify-center transition-all cursor-pointer active:scale-90 shrink-0 border border-[#e6e0d0]"
            title="ปิดหน้าต่าง"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* SUCCESS NOTICE */}
        {successMsg && (
          <div className="mx-4 mt-3 p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2 animate-in fade-in duration-200 shrink-0">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="truncate">{successMsg}</span>
          </div>
        )}

        {/* MODAL BODY */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5 space-y-4">
          {/* CARD: FORM INPUT */}
          <div className="p-4 sm:p-5 rounded-2xl bg-[#faf9f5] border border-[#e6e0d0]">
            <div className="flex items-center justify-between mb-3 pb-2 border-b border-[#e8e2d2]">
              <h4 className="text-sm font-bold text-[#0f291e] flex items-center gap-2 truncate">
                {editingSchool ? (
                  <>
                    <Edit2 className="w-4 h-4 text-[#9a7418] shrink-0" />
                    <span className="truncate">กำลังแก้ไข: <strong className="text-[#065f46] underline">{editingSchool.name}</strong></span>
                  </>
                ) : (
                  <>
                    <Plus className="w-4 h-4 text-[#059669] shrink-0" />
                    <span>เพิ่มโรงเรียนใหม่ในระบบ</span>
                  </>
                )}
              </h4>

              {editingSchool && (
                <button
                  type="button"
                  onClick={handleStartAdd}
                  className="px-2.5 py-1 rounded-xl text-xs font-semibold text-[#8f6d18] hover:text-[#0f291e] bg-white hover:bg-[#faf5e6] border border-[#dec98b] transition-all cursor-pointer shrink-0 ml-2"
                >
                  + เปลี่ยนเป็นเพิ่มใหม่
                </button>
              )}
            </div>

            <form onSubmit={handleSave} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-[#8f6d18] mb-1">
                    ชื่อโรงเรียน / สถาบันการศึกษา: <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={schoolName}
                    onChange={(e) => setSchoolName(e.target.value)}
                    placeholder="เช่น โรงเรียนสาธิตศิลปศึกษา"
                    className="w-full frosted-input rounded-xl px-3.5 py-2.5 text-sm outline-none transition-all font-medium"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#5c6860] mb-1">
                    รหัสย่อ (ไม่บังคับ):
                  </label>
                  <input
                    type="text"
                    value={schoolCode}
                    onChange={(e) => setSchoolCode(e.target.value)}
                    placeholder="เช่น ST-ART"
                    className="w-full frosted-input rounded-xl px-3.5 py-2.5 text-sm outline-none font-mono transition-all"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1.5">
                {editingSchool && (
                  <button
                    type="button"
                    onClick={handleStartAdd}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-[#5c6860] hover:bg-[#efeadd] transition-all cursor-pointer active:scale-95"
                  >
                    ยกเลิก
                  </button>
                )}
                <button
                  type="submit"
                  disabled={!schoolName.trim() || isSubmitting}
                  className="luxury-btn-gold px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center gap-2 cursor-pointer active:scale-95 disabled:opacity-40"
                >
                  {isSubmitting ? (
                    'กำลังบันทึก...'
                  ) : editingSchool ? (
                    <>
                      <Edit2 className="w-4 h-4" /> บันทึกการแก้ไข
                    </>
                  ) : (
                    <>
                      <Plus className="w-4 h-4" /> บันทึกเพิ่มโรงเรียน
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>

          {/* LIST OF ALL SCHOOLS */}
          <div className="space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-1">
              <h4 className="text-xs sm:text-sm font-bold text-[#0f291e] flex items-center gap-2">
                <Building className="w-4 h-4 text-[#059669]" />
                รายชื่อโรงเรียนทั้งหมด ({schools.length} แห่ง)
              </h4>
              <span className="text-[11px] text-[#6b7770]">
                คลิก "เลือกใช้งาน" เพื่อเปลี่ยนโรงเรียนที่ต้องการจัดการ
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2.5">
              {schools.map((school) => {
                const isCurrentSelected = school.id === selectedSchoolId;
                const schoolClassCount = classRooms.filter(c => c.schoolId === school.id).length;
                const isBeingEdited = editingSchool?.id === school.id;

                return (
                  <div
                    key={school.id}
                    className={`p-3.5 sm:p-4 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      isCurrentSelected
                        ? 'bg-emerald-50/70 border-emerald-300 shadow-xs'
                        : isBeingEdited
                        ? 'bg-[#faf5e6] border-[#c9a227]'
                        : 'bg-[#faf9f5] border-[#e6e0d0] hover:border-[#c9a227]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div
                        className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 border ${
                          isCurrentSelected
                            ? 'bg-emerald-100 border-emerald-300 text-[#065f46]'
                            : 'bg-white border-[#e6e0d0] text-[#5c6860]'
                        }`}
                      >
                        <SchoolIcon className="w-5 h-5" />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h5 className="text-sm font-bold text-[#0f291e] truncate">
                            {school.name}
                          </h5>
                          {school.code && (
                            <span className="px-2 py-0.5 rounded-lg bg-[#faf5e6] border border-[#dec98b] text-[#8f6d18] font-mono text-xs font-bold">
                              {school.code}
                            </span>
                          )}
                          {isCurrentSelected && (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-100 border border-emerald-300 text-emerald-800 text-[11px] font-bold flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5" /> กำลังใช้งาน
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#5c6860] mt-1 flex items-center gap-1.5 tabular-nums">
                          <Layers className="w-3.5 h-3.5 text-[#9a7418]" />
                          ห้องเรียนในสังกัด: <strong className="text-[#0f291e] font-bold">{schoolClassCount}</strong> ห้อง
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                      {!isCurrentSelected ? (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedSchoolId(school.id);
                            const firstClass = classRooms.find(c => c.schoolId === school.id);
                            if (firstClass) setSelectedClassId(firstClass.id);
                            setSuccessMsg(`เปลี่ยนโรงเรียนเป็น "${school.name}" แล้ว`);
                          }}
                          className="px-3.5 py-1.5 rounded-xl bg-white hover:bg-emerald-50 text-[#0f291e] hover:text-[#065f46] border border-[#dfd7c2] hover:border-emerald-300 text-xs font-bold transition-all flex items-center gap-1 cursor-pointer active:scale-95"
                        >
                          <span>เลือกใช้งาน</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <span className="px-3 py-1.5 rounded-xl bg-emerald-100/80 text-emerald-800 text-xs font-bold border border-emerald-200">
                          โรงเรียนปัจจุบัน
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={() => handleStartEdit(school)}
                        className={`p-2 rounded-xl border transition-all cursor-pointer active:scale-90 ${
                          isBeingEdited
                            ? 'bg-[#c9a227] text-white border-[#b08826]'
                            : 'bg-white hover:bg-[#faf5e6] text-[#9a7418] border-[#e6e0d0]'
                        }`}
                        title="แก้ไขชื่อโรงเรียน"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => setDeleteConfirmSchool(school)}
                        disabled={schools.length <= 1}
                        className="p-2 rounded-xl bg-white hover:bg-rose-50 text-rose-600 border border-[#e6e0d0] transition-all cursor-pointer active:scale-90 disabled:opacity-25 disabled:cursor-not-allowed"
                        title={schools.length <= 1 ? 'ต้องมีโรงเรียนอย่างน้อย 1 แห่ง' : 'ลบโรงเรียนนี้'}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* MODAL FOOTER */}
        <div className="p-4 border-t border-[#e8e2d2] bg-[#faf9f5] flex items-center justify-between gap-3 shrink-0">
          <p className="text-xs text-[#6b7770] truncate">
            ✨ ข้อมูลโรงเรียนซิงค์คลาวด์อัตโนมัติแบบเรียลไทม์
          </p>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl text-xs sm:text-sm font-bold bg-white hover:bg-[#efeadd] text-[#0f291e] border border-[#dfd7c2] transition-all cursor-pointer active:scale-95 shrink-0"
          >
            ปิดหน้าต่าง
          </button>
        </div>
      </div>

      {/* CONFIRM DELETE MODAL */}
      {deleteConfirmSchool && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-white border border-rose-200 rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-rose-600">
              <div className="p-2.5 rounded-2xl bg-rose-50 border border-rose-200 shrink-0">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h4 className="font-extrabold text-base text-[#0f291e]">ยืนยันการลบโรงเรียน?</h4>
                <p className="text-xs text-rose-700 font-semibold mt-0.5">{deleteConfirmSchool.name}</p>
              </div>
            </div>

            <p className="text-xs text-[#5c6860] leading-relaxed">
              การลบโรงเรียนนี้จะลบข้อมูลที่สังกัดโรงเรียนนี้ คุณต้องการดำเนินการต่อหรือไม่?
            </p>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmSchool(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-[#5c6860] hover:bg-[#faf9f5] border border-[#dfd7c2] cursor-pointer active:scale-95"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={() => handleConfirmDelete(deleteConfirmSchool)}
                className="px-5 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white shadow-sm cursor-pointer active:scale-95"
              >
                ยืนยันการลบ
              </button>
            </div>
          </div>
        </div>
      )}
    </div>,
    document.body
  );
};
