import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  Palette,
  Wifi,
  WifiOff,
  RefreshCw,
  Sparkles,
  School as SchoolIcon,
  Layers,
  Settings,
  BookOpen
} from 'lucide-react';
import { motion } from 'motion/react';
import { SchoolModal } from './SchoolModal';
import { SubjectModal } from './SubjectModal';

interface HeaderProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

export const Header: React.FC<HeaderProps> = ({ activeTab, setActiveTab }) => {
  const {
    isOnline,
    isSyncing,
    schools,
    classRooms,
    subjects,
    selectedSchoolId,
    selectedClassId,
    selectedSubjectId,
    setSelectedSchoolId,
    setSelectedClassId,
    setSelectedSubjectId
  } = useApp();

  const [showSchoolModal, setShowSchoolModal] = useState(false);
  const [showSubjectModal, setShowSubjectModal] = useState(false);

  const currentSubject = subjects.find(s => s.id === selectedSubjectId) || subjects[0];

  const currentSchoolClasses = classRooms.filter(c => !selectedSchoolId || c.schoolId === selectedSchoolId);

  const navItems = [
    { id: 'attendance', label: 'เช็กชื่อ', icon: '📝' },
    { id: 'assignments', label: 'งาน / คะแนน', icon: '🎨' },
    { id: 'pp5-grade', label: 'ตารางคะแนน ปพ.5', icon: '📋' },
    { id: 'term-daily', label: 'บันทึกเวลาเรียน ปพ.5', icon: '📅' },
    { id: 'summary', label: 'สรุปเทอม', icon: '📊' },
    { id: 'reports', label: 'รายงาน', icon: '📑' },
    { id: 'history', label: 'ประวัติ', icon: '⏳' },
    { id: 'manage', label: 'จัดการข้อมูล', icon: '⚙️' },
  ];

  return (
    <header className="no-print sticky top-0 z-40 bg-white/95 backdrop-blur-2xl border-b border-[#e6e0d0] shadow-[0_6px_24px_-12px_rgba(20,32,27,0.09)]">
      {/* Flowing Motion Gold & Emerald Accent Bar */}
      <div className="h-[3px] w-full accent-ribbon-flow" />

      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-3 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        {/* Logo & Brand with Motion Graphics Monogram */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <motion.div
              whileHover={{ scale: 1.07, rotate: -3 }}
              whileTap={{ scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 360, damping: 20 }}
              className="relative w-11 h-11 rounded-2xl bg-gradient-to-br from-[#c9a227] via-[#e2c265] to-[#065f46] p-[1.5px] shadow-[0_4px_14px_rgba(176,136,38,0.22)] flex items-center justify-center shrink-0"
            >
              {/* Delicate Orbiting Golden Halo Ring */}
              <motion.svg
                viewBox="0 0 56 56"
                fill="none"
                className="absolute -inset-1.5 w-[56px] h-[56px] pointer-events-none"
                animate={{ rotate: 360 }}
                transition={{ duration: 22, repeat: Infinity, ease: 'linear' }}
                aria-hidden="true"
              >
                <circle
                  cx="28"
                  cy="28"
                  r="25"
                  stroke="#c9a227"
                  strokeOpacity="0.45"
                  strokeWidth="1"
                  strokeDasharray="4 7"
                />
                <circle cx="28" cy="3" r="1.8" fill="#c9a227" />
              </motion.svg>
              <div className="w-full h-full bg-[#063d2d] rounded-[14px] flex items-center justify-center relative overflow-hidden">
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(212,175,55,0.28)_0%,transparent_70%)]" />
                <Palette className="w-5 h-5 text-[#e6c568] relative z-10" />
              </div>
            </motion.div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xl sm:text-2xl font-black tracking-wider text-[#0f291e] font-['Cinzel',serif]">
                  ART ROLL
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#faf6ea] border border-[#dcc585] text-[#8f6d18] flex items-center gap-1">
                  <Sparkles className="w-2.5 h-2.5 text-[#b08826]" /> ATELIER EDITION
                </span>
              </div>
              <p className="text-[11px] text-[#5c6860] font-normal flex items-center gap-1">
                <span>สมุดเช็กชื่อห้องศิลปะ</span>
                <span className="text-[#9a7418] font-medium">| ระบบออนไลน์ & คลาวด์</span>
              </p>
            </div>
          </div>

          {/* Mobile Online Status Indicator */}
          <div className="flex md:hidden items-center gap-2">
            <div className={`p-2 rounded-2xl border text-[11px] flex items-center gap-1 ${
              isOnline ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-amber-50 border-amber-200 text-amber-700'
            }`}>
              {isOnline ? <Wifi className="w-4 h-4" /> : <WifiOff className="w-4 h-4" />}
            </div>
          </div>
        </div>

        {/* Global Classroom & School Filter Bar */}
        <div className="flex flex-wrap items-center gap-2 bg-[#faf9f5] p-1.5 rounded-2xl border border-[#e6e0d0] shadow-inner">
          <div className="flex items-center gap-1">
            <SchoolIcon className="w-3.5 h-3.5 text-[#9a7418] ml-1.5 hidden sm:inline" />
            <select
              value={selectedSchoolId}
              onChange={(e) => {
                setSelectedSchoolId(e.target.value);
                const firstClass = classRooms.find(c => c.schoolId === e.target.value);
                if (firstClass) setSelectedClassId(firstClass.id);
              }}
              className="bg-white text-xs sm:text-sm text-[#14201b] font-semibold rounded-xl px-2.5 py-1.5 border border-[#e2dccb] focus:border-[#b08826] focus:ring-2 focus:ring-[#d4af37]/20 outline-none cursor-pointer max-w-[140px] sm:max-w-[180px] truncate transition-all shadow-xs"
            >
              {schools.map(s => (
                <option key={s.id} value={s.id} className="bg-white text-[#14201b]">{s.name}</option>
              ))}
            </select>
            <button
              onClick={() => setShowSchoolModal(true)}
              className="p-1.5 rounded-xl bg-white hover:bg-[#faf5e6] text-[#9a7418] border border-[#e2dccb] hover:border-[#c9a227] transition-all cursor-pointer active:scale-95 shadow-xs"
              title="เพิ่ม / แก้ไข / จัดการโรงเรียน"
            >
              <Settings className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-[#047857] ml-1 hidden sm:inline" />
            <select
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="bg-white text-xs sm:text-sm text-[#14201b] font-semibold rounded-xl px-2.5 py-1.5 border border-[#d7e5de] focus:border-[#047857] focus:ring-2 focus:ring-emerald-600/15 outline-none cursor-pointer max-w-[130px] sm:max-w-[160px] truncate transition-all shadow-xs"
            >
              {currentSchoolClasses.length === 0 ? (
                <option value="" className="bg-white text-[#14201b]">ไม่มีห้องเรียน</option>
              ) : (
                currentSchoolClasses.map(c => (
                  <option key={c.id} value={c.id} className="bg-white text-[#14201b]">{c.name}</option>
                ))
              )}
            </select>
          </div>

          <div className="flex items-center gap-1">
            <BookOpen
              className="w-3.5 h-3.5 ml-1 hidden sm:inline shrink-0"
              style={{ color: currentSubject?.color || '#9a7418' }}
            />
            <select
              value={currentSubject?.id || ''}
              onChange={(e) => setSelectedSubjectId(e.target.value)}
              className="bg-white text-xs sm:text-sm text-[#14201b] font-semibold rounded-xl px-2.5 py-1.5 border border-[#e2dccb] focus:border-[#b08826] focus:ring-2 focus:ring-[#d4af37]/20 outline-none cursor-pointer max-w-[140px] sm:max-w-[185px] truncate transition-all shadow-xs"
              title="เลือกรายวิชาที่สอน (มีผลกับทุกแท็บ)"
            >
              {subjects.map(subj => (
                <option key={subj.id} value={subj.id} className="bg-white text-[#14201b]">
                  {subj.code ? `${subj.code} ${subj.name}` : subj.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setShowSubjectModal(true)}
              className="p-1.5 rounded-xl bg-white hover:bg-[#faf5e6] text-[#9a7418] border border-[#e2dccb] hover:border-[#c9a227] transition-all cursor-pointer active:scale-95 shadow-xs"
              title="เพิ่ม / แก้ไข / จัดการรายวิชา"
            >
              <Settings className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Desktop Online Status */}
          <div className="hidden md:flex items-center gap-2 ml-auto">
            <div className={`px-3 py-1.5 rounded-xl border text-xs flex items-center gap-1.5 ${
              isOnline ? 'bg-emerald-50/80 border-emerald-200 text-emerald-800' : 'bg-amber-50 border-amber-200 text-amber-800'
            }`}>
              {isOnline ? <Wifi className="w-3.5 h-3.5 text-emerald-600" /> : <WifiOff className="w-3.5 h-3.5 text-amber-600" />}
              <span className="font-medium">{isOnline ? (isSyncing ? 'กำลังซิงค์...' : 'เรียลไทม์ออนไลน์') : 'โหมดออฟไลน์'}</span>
              {isSyncing && <RefreshCw className="w-3 h-3 animate-spin text-amber-600" />}
            </div>
          </div>
        </div>
      </div>

      {/* Desktop Navigation Tabs */}
      <div className="hidden md:block border-t border-[#efeae0] bg-[#fcfbf8]">
        <div className="max-w-7xl mx-auto px-6 flex items-center gap-1.5 overflow-x-auto py-1.5">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <motion.button
                key={item.id}
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.97 }}
                transition={{ duration: 0.14 }}
                onClick={() => setActiveTab(item.id)}
                className={`relative px-4 py-2 rounded-xl text-sm font-semibold transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-white text-[#064e3b] border border-[#dec98b] shadow-[0_2px_10px_-2px_rgba(176,136,38,0.18)]'
                    : 'text-[#525d56] hover:text-[#0f291e] hover:bg-white/80 border border-transparent'
                }`}
              >
                <span className="text-base">{item.icon}</span>
                <span>{item.label}</span>
                {isActive && (
                  <motion.div
                    layoutId="activeTabBadge"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute -bottom-1.5 left-3 right-3 h-0.5 bg-gradient-to-r from-[#065f46] via-[#c9a227] to-[#047857] rounded-full"
                  />
                )}
              </motion.button>
            );
          })}
        </div>
      </div>

      {/* SCHOOL MANAGER MODAL */}
      <SchoolModal
        isOpen={showSchoolModal}
        onClose={() => setShowSchoolModal(false)}
      />

      {/* SUBJECT MANAGER MODAL */}
      <SubjectModal
        isOpen={showSubjectModal}
        onClose={() => setShowSubjectModal(false)}
      />
    </header>
  );
};
