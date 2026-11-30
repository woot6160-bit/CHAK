import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { useApp } from '../context/AppContext';
import { AttendanceStatusConfig } from '../types';
import {
  X,
  Plus,
  Edit2,
  Trash2,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Palette
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface StatusModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const LUXURY_PALETTES = [
  { name: 'มรกตเขียว (Emerald)', color: '#059669' },
  { name: 'ทองคำอร่าม (Royal Gold)', color: '#b08826' },
  { name: 'ทองแชมเปญ (Champagne)', color: '#c9a227' },
  { name: 'ทับทิมสยาม (Ruby Red)', color: '#dc2626' },
  { name: 'ไพลินน้ำเงิน (Sapphire)', color: '#2563eb' },
  { name: 'อำพันส้ม (Amber Topaz)', color: '#d97706' },
  { name: 'อเมทิสต์ม่วง (Amethyst)', color: '#7c3aed' },
  { name: 'หยกมินต์ (Jade Mint)', color: '#047857' },
  { name: 'เพทายฟ้า (Cyan Zircon)', color: '#0891b2' },
  { name: 'ชมพูกลีบบัว (Rose Pearl)', color: '#db2777' },
  { name: 'สเลทเทา (Slate)', color: '#475569' },
  { name: 'ทองแดงบรอนซ์ (Bronze Gold)', color: '#b45309' }
];

export const StatusModal: React.FC<StatusModalProps> = ({ isOpen, onClose }) => {
  const { statuses, addStatus, updateStatus, deleteStatus, resetStatusesToDefault } = useApp();

  const [activeTab, setActiveTab] = useState<'list' | 'create'>('list');
  const [editingStatus, setEditingStatus] = useState<AttendanceStatusConfig | null>(null);

  const [formCode, setFormCode] = useState('');
  const [formLabel, setFormLabel] = useState('');
  const [formColor, setFormColor] = useState('#059669');
  const [statusToDelete, setStatusToDelete] = useState<AttendanceStatusConfig | null>(null);

  const startEdit = (st: AttendanceStatusConfig) => {
    setEditingStatus(st);
    setFormCode(st.code);
    setFormLabel(st.label);
    setFormColor(st.color);
    setActiveTab('create');
  };

  const startCreate = () => {
    setEditingStatus(null);
    setFormCode('');
    setFormLabel('');
    setFormColor('#b08826');
    setActiveTab('create');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formCode.trim()) return;

    if (editingStatus) {
      await updateStatus(editingStatus.id, {
        code: formCode.trim(),
        label: formLabel.trim() || formCode.trim(),
        color: formColor,
        bgColor: 'bg-stone-100 text-stone-800 border-stone-300',
        borderColor: 'border-stone-300'
      });
    } else {
      await addStatus({
        code: formCode.trim(),
        label: formLabel.trim() || formCode.trim(),
        color: formColor,
        bgColor: 'bg-stone-100 text-stone-800 border-stone-300',
        borderColor: 'border-stone-300',
        isCustom: true
      });
    }

    setEditingStatus(null);
    setFormCode('');
    setFormLabel('');
    setActiveTab('list');
  };

  const confirmDelete = async () => {
    if (statusToDelete) {
      await deleteStatus(statusToDelete.id);
      setStatusToDelete(null);
    }
  };

  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 backdrop-blur-sm overflow-hidden transition-all animate-in fade-in duration-150"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 10 }}
        className="w-full max-w-2xl max-h-[92vh] sm:max-h-[88vh] bg-white border border-[#dec98b] rounded-3xl text-[#14201b] shadow-[0_24px_70px_rgba(15,41,30,0.22)] relative overflow-hidden flex flex-col"
      >
        {/* Top Accent Bar */}
        <div className="h-1 w-full bg-gradient-to-r from-[#064e3b] via-[#c9a227] to-[#047857] shrink-0" />

        {/* Modal Header */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-[#e8e2d2] bg-white relative z-10 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[#faf5e6] border border-[#dec98b] flex items-center justify-center shrink-0">
              <Palette className="w-5 h-5 text-[#9a7418]" />
            </div>
            <div className="min-w-0">
              <h3 className="font-extrabold text-sm sm:text-base text-[#0f291e] flex items-center gap-2 truncate">
                จัดการสถานะเช็กชื่อ
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#faf5e6] border border-[#dec98b] text-[#8f6d18]">
                  EMERALD & GOLD
                </span>
              </h3>
              <p className="text-[11px] text-[#5c6860] truncate">
                แก้ไขชื่อย่อ, คำอธิบายเต็ม, โทนสี หรือลบ/เพิ่มสถานะการเช็กชื่อ
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#faf9f5] hover:bg-[#efeadd] text-[#5c6860] hover:text-[#0f291e] border border-[#e6e0d0] flex items-center justify-center transition-all cursor-pointer active:scale-90 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sub Navigation Bar */}
        <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-2.5 border-b border-[#e8e2d2] bg-[#faf9f5] relative z-10 shrink-0">
          <div className="flex items-center gap-1.5 bg-white p-1 rounded-2xl border border-[#e6e0d0]">
            <button
              onClick={() => { setActiveTab('list'); setEditingStatus(null); }}
              className={`px-3 sm:px-4 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer active:scale-95 ${
                activeTab === 'list'
                  ? 'luxury-btn-gold'
                  : 'text-[#5c6860] hover:text-[#0f291e] hover:bg-[#faf9f5]'
              }`}
            >
              รายการสถานะ ({statuses.length})
            </button>
            <button
              onClick={startCreate}
              className={`px-3 sm:px-4 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer active:scale-95 flex items-center gap-1.5 ${
                activeTab === 'create'
                  ? 'bg-[#064e3b] text-white shadow-xs'
                  : 'text-[#5c6860] hover:text-[#0f291e] hover:bg-[#faf9f5]'
              }`}
            >
              <Plus className="w-3.5 h-3.5" />
              {editingStatus ? 'แก้ไขสถานะ' : 'เพิ่มสถานะ'}
            </button>
          </div>

          {activeTab === 'list' && (
            <button
              onClick={resetStatusesToDefault}
              className="px-2.5 py-1.5 rounded-xl border border-[#dfd7c2] bg-white text-[11px] font-semibold text-[#5c6860] hover:text-[#0f291e] hover:border-[#c9a227] transition-all flex items-center gap-1 cursor-pointer active:scale-95 shrink-0"
              title="คืนค่าสถานะมาตรฐานเริ่มต้น"
            >
              <RotateCcw className="w-3 h-3 text-[#9a7418]" />
              <span className="hidden sm:inline">คืนค่าเริ่มต้น</span>
            </button>
          )}
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5 relative z-10">
          {activeTab === 'list' ? (
            <div className="space-y-2">
              {statuses.map((st, idx) => (
                <div
                  key={st.id}
                  className="flex items-center justify-between p-3.5 rounded-2xl bg-[#faf9f5] border border-[#e6e0d0] hover:border-[#c9a227] hover:bg-white transition-all group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="text-xs font-mono text-[#6b7770] w-5 text-right tabular-nums">{idx + 1}.</span>

                    <div
                      className="px-3 py-1 rounded-xl text-xs font-bold flex items-center gap-2 shrink-0 border"
                      style={{
                        backgroundColor: `${st.color}16`,
                        borderColor: `${st.color}48`,
                        color: st.color
                      }}
                    >
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: st.color }} />
                      <span>{st.code}</span>
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-[#0f291e] truncate">{st.label}</p>
                      <p className="text-[11px] text-[#6b7770] font-mono flex items-center gap-2">
                        <span>สี: {st.color}</span>
                        {st.isCustom && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-sans font-semibold">
                            กำหนดเอง
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => startEdit(st)}
                      className="p-2 rounded-xl bg-white hover:bg-[#faf5e6] text-[#9a7418] border border-[#e6e0d0] hover:border-[#c9a227] transition-all cursor-pointer active:scale-90"
                      title="แก้ไขสถานะนี้"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setStatusToDelete(st)}
                      disabled={statuses.length <= 1}
                      className={`p-2 rounded-xl border transition-all cursor-pointer active:scale-90 ${
                        statuses.length <= 1
                          ? 'opacity-30 cursor-not-allowed bg-[#faf9f5] text-[#9aa59e] border-[#e6e0d0]'
                          : 'bg-white hover:bg-rose-50 text-rose-600 border-[#e6e0d0] hover:border-rose-300'
                      }`}
                      title={statuses.length <= 1 ? 'ต้องมีสถานะอย่างน้อย 1 รายการ' : 'ลบสถานะนี้'}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="bg-[#faf9f5] p-4 rounded-2xl border border-[#e6e0d0]">
                <h4 className="text-xs font-bold text-[#8f6d18] uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" /> ตัวอย่างสถานะที่จะแสดงในสมุดเช็กชื่อ
                </h4>
                <div className="flex items-center gap-3">
                  <div
                    className="px-4 py-2 rounded-xl text-sm font-extrabold flex items-center gap-2 border shadow-xs"
                    style={{
                      backgroundColor: `${formColor}18`,
                      borderColor: `${formColor}55`,
                      color: formColor
                    }}
                  >
                    <span className="w-3 h-3 rounded-full" style={{ backgroundColor: formColor }} />
                    <span>{formCode.trim() || 'ชื่อย่อสถานะ'}</span>
                  </div>
                  <span className="text-sm text-[#4a574f] font-medium">
                    {formLabel.trim() || '(คำอธิบายเต็มของสถานะ)'}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#8f6d18] mb-1">
                    ชื่อย่อ / รหัสปุ่มเช็กชื่อ: *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="เช่น มา, ขาด, ซ้อม, แข่งขัน, กิจกรรม"
                    value={formCode}
                    onChange={(e) => setFormCode(e.target.value)}
                    className="w-full frosted-input rounded-xl px-3.5 py-2.5 text-sm outline-none transition-all"
                  />
                  <p className="text-[11px] text-[#6b7770] mt-1">ข้อความสั้นที่จะปรากฏบนปุ่มเช็กชื่อของนักเรียน</p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#0f291e] mb-1">
                    คำอธิบายเต็ม:
                  </label>
                  <input
                    type="text"
                    placeholder="เช่น ไปแข่งขันโครงงานศิลปะระดับเขต"
                    value={formLabel}
                    onChange={(e) => setFormLabel(e.target.value)}
                    className="w-full frosted-input rounded-xl px-3.5 py-2.5 text-sm outline-none transition-all"
                  />
                  <p className="text-[11px] text-[#6b7770] mt-1">จะใช้ในรายงานและการแสดงผลแบบละเอียด</p>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#8f6d18] mb-2 flex items-center justify-between">
                  <span>เลือกโทนสีหรูหรา (Emerald, Gold & Gemstones):</span>
                  <span className="font-mono text-[#5c6860]">{formColor}</span>
                </label>

                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 mb-3">
                  {LUXURY_PALETTES.map(pal => (
                    <button
                      type="button"
                      key={pal.color}
                      onClick={() => setFormColor(pal.color)}
                      className={`px-2.5 py-2 rounded-xl text-xs font-semibold border flex items-center gap-2 transition-all cursor-pointer active:scale-95 ${
                        formColor.toLowerCase() === pal.color.toLowerCase()
                          ? 'border-[#0f291e] ring-2 ring-[#c9a227] bg-white shadow-xs'
                          : 'border-[#e6e0d0] hover:border-[#c9a227] bg-[#faf9f5]'
                      }`}
                    >
                      <span className="w-3.5 h-3.5 rounded-full shrink-0" style={{ backgroundColor: pal.color }} />
                      <span className="truncate text-[11px] text-[#0f291e]">{pal.name.split(' ')[0]}</span>
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-3 p-3 rounded-2xl bg-[#faf9f5] border border-[#e6e0d0]">
                  <input
                    type="color"
                    value={formColor}
                    onChange={(e) => setFormColor(e.target.value)}
                    className="w-10 h-10 rounded-xl cursor-pointer bg-transparent border-0"
                  />
                  <div className="flex-1">
                    <span className="text-xs text-[#4a574f] font-medium block">หรือกำหนดรหัสสีแบบกำหนดเอง (HEX):</span>
                    <input
                      type="text"
                      value={formColor}
                      onChange={(e) => setFormColor(e.target.value)}
                      placeholder="#059669"
                      className="mt-1 w-32 frosted-input rounded-lg px-2 py-1 text-xs font-mono outline-none uppercase"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#e8e2d2]">
                <button
                  type="button"
                  onClick={() => { setActiveTab('list'); setEditingStatus(null); }}
                  className="px-5 py-2.5 rounded-2xl text-xs sm:text-sm font-semibold text-[#5c6860] hover:text-[#0f291e] hover:bg-[#faf9f5] transition-all cursor-pointer active:scale-95"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="luxury-btn-gold px-6 py-2.5 rounded-2xl text-xs sm:text-sm font-bold transition-all cursor-pointer active:scale-95 flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {editingStatus ? 'บันทึกการแก้ไขสถานะ' : 'สร้างสถานะใหม่'}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Delete Confirmation Sub-modal */}
        <AnimatePresence>
          {statusToDelete && (
            <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-sm">
              <motion.div
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.94 }}
                className="bg-white border border-rose-200 rounded-3xl p-6 max-w-sm w-full shadow-2xl text-center"
              >
                <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center mx-auto mb-3">
                  <AlertTriangle className="w-6 h-6" />
                </div>
                <h4 className="text-base font-extrabold text-[#0f291e]">ยืนยันการลบสถานะเช็กชื่อ?</h4>
                <p className="text-xs text-[#5c6860] mt-2">
                  คุณกำลังจะลบสถานะ <strong className="text-rose-700">"{statusToDelete.label || statusToDelete.code}"</strong> ออกจากระบบ
                </p>
                <div className="flex items-center justify-center gap-3 mt-5">
                  <button
                    onClick={() => setStatusToDelete(null)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-[#5c6860] hover:bg-[#faf9f5] border border-[#dfd7c2] transition-all cursor-pointer active:scale-95"
                  >
                    ยกเลิก
                  </button>
                  <button
                    onClick={confirmDelete}
                    className="px-5 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white shadow-sm transition-all cursor-pointer active:scale-95"
                  >
                    ยืนยันการลบ
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>,
    document.body
  );
};
