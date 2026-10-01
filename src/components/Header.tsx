import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { useApp } from '../context/AppContext';
import { 
  Palette, 
  Bell, 
  Wifi, 
  WifiOff, 
  RefreshCw, 
  X, 
  CheckCircle2, 
  AlertTriangle, 
  Info, 
  Sparkles, 
  School as SchoolIcon, 
  Layers, 
  Settings, 
  Trash2,
  CheckCheck,
  BellRing,
  Send
} from 'lucide-react';
import { motion } from 'motion/react';
import { SchoolModal } from './SchoolModal';
import { NotificationDrawer } from './NotificationDrawer';

interface HeaderProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

export const Header: React.FC<HeaderProps> = ({ activeTab, setActiveTab }) => {
  const {
    isOnline,
    isSyncing,
    notifications,
    schools,
    classRooms,
    selectedSchoolId,
    selectedClassId,
    setSelectedSchoolId,
    setSelectedClassId,
    openNotificationModal
  } = useApp();

  const [showSchoolModal, setShowSchoolModal] = useState(false);

  const unreadCount = notifications.filter(n => !n.read).length;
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
    <header className="no-print sticky top-0 z-40 bg-[#031810]/85 backdrop-blur-2xl border-b border-[#d4af37]/25 shadow-[0_10px_30px_rgba(0,0,0,0.6)]">
      {/* Decorative Luminous Gold & Emerald Accent Bar */}
      <div className="h-[2.5px] w-full bg-gradient-to-r from-[#059669] via-[#d4af37] to-[#10b981] opacity-90 shadow-[0_0_12px_rgba(212,175,55,0.6)]" />

      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-3 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        {/* Logo & Brand */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="relative w-11 h-11 rounded-2xl bg-gradient-to-br from-[#d4af37] via-[#e5c158] to-[#047857] p-[1.5px] shadow-[0_0_20px_rgba(212,175,55,0.3)] flex items-center justify-center group hover:scale-105 transition-transform duration-300">
              <div className="w-full h-full bg-[#03150e]/95 backdrop-blur-md rounded-[14px] flex items-center justify-center relative overflow-hidden">
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(212,175,55,0.35)_0%,transparent_70%)] opacity-80" />
                <Palette className="w-5 h-5 text-[#d4af37] relative z-10" />
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xl sm:text-2xl font-black tracking-wider bg-gradient-to-r from-[#fcfbf7] via-[#f3d375] to-[#d4af37] bg-clip-text text-transparent drop-shadow-sm">
                  ART ROLL
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-gradient-to-r from-[#d4af37]/20 to-[#10b981]/20 border border-[#d4af37]/40 text-[#f3d375] flex items-center gap-1 shadow-sm">
                  <Sparkles className="w-2.5 h-2.5 text-[#d4af37]" /> EMERALD & GOLD
                </span>
              </div>
              <p className="text-[11px] text-[#fcfbf7]/70 font-light flex items-center gap-1">
                <span>สมุดเช็กชื่อห้องศิลปะ</span>
                <span className="text-[#d4af37]/80 font-medium">| ระบบออนไลน์ & คลาวด์</span>
              </p>
            </div>
          </div>

          {/* Quick Stats / Right actions on Mobile */}
          <div className="flex md:hidden items-center gap-2">
            {/* Mobile Clickable Notification Bell */}
            <button
              type="button"
              onClick={openNotificationModal}
              aria-label="เปิดการแจ้งเตือน"
              className="relative p-2.5 min-w-[42px] min-h-[42px] flex items-center justify-center rounded-2xl bg-[#042116] hover:bg-[#d4af37]/20 text-[#fcfbf7] border border-[#d4af37]/40 shadow-md active:scale-90 transition-all cursor-pointer z-20"
              title="คลิกเพื่อดูการแจ้งเตือนและประวัติกิจกรรม"
            >
              <Bell className={`w-5 h-5 ${unreadCount > 0 ? 'text-[#f3d375] animate-pulse' : 'text-[#d4af37]'}`} />
              {unreadCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 bg-gradient-to-r from-[#d4af37] via-[#e5c158] to-[#10b981] text-[#02130c] text-[10px] font-black rounded-full flex items-center justify-center shadow-lg border border-[#02130c]">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </button>
            <div className={`p-2 rounded-2xl border text-[11px] flex items-center gap-1 ${
              isOnline ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300' : 'bg-amber-500/15 border-amber-500/40 text-amber-300'
            }`}>
              {isOnline ? <Wifi className="w-4 h-4" /> : <WifiOff className="w-4 h-4" />}
            </div>
          </div>
        </div>

        {/* Global Classroom & School Filter Bar */}
        <div className="flex flex-wrap items-center gap-2 bg-[#042116]/80 backdrop-blur-xl p-1.5 rounded-2xl border border-[#d4af37]/30 shadow-inner">
          <div className="flex items-center gap-1">
            <SchoolIcon className="w-3.5 h-3.5 text-[#d4af37] ml-1 hidden sm:inline" />
            <select
              value={selectedSchoolId}
              onChange={(e) => {
                setSelectedSchoolId(e.target.value);
                const firstClass = classRooms.find(c => c.schoolId === e.target.value);
                if (firstClass) setSelectedClassId(firstClass.id);
              }}
              className="bg-[#02140d]/80 text-xs sm:text-sm text-[#fcfbf7] font-medium rounded-xl px-2.5 py-1.5 border border-[#d4af37]/25 focus:border-[#d4af37] focus:ring-1 focus:ring-[#d4af37]/40 outline-none cursor-pointer max-w-[140px] sm:max-w-[180px] truncate transition-all"
            >
              {schools.map(s => (
                <option key={s.id} value={s.id} className="bg-[#041c14] text-[#fcfbf7]">{s.name}</option>
              ))}
            </select>
            <button
              onClick={() => setShowSchoolModal(true)}
              className="p-1.5 rounded-xl bg-white/[0.05] hover:bg-[#d4af37]/20 text-[#d4af37] border border-[#d4af37]/30 transition-all cursor-pointer active:scale-90"
              title="เพิ่ม / แก้ไข / จัดการโรงเรียน"
            >
              <Settings className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-[#10b981] ml-1 hidden sm:inline" />
            <select
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="bg-[#02140d]/80 text-xs sm:text-sm text-[#fcfbf7] font-medium rounded-xl px-2.5 py-1.5 border border-[#10b981]/30 focus:border-[#d4af37] focus:ring-1 focus:ring-[#d4af37]/40 outline-none cursor-pointer max-w-[140px] sm:max-w-[170px] truncate transition-all"
            >
              {currentSchoolClasses.length === 0 ? (
                <option value="" className="bg-[#041c14] text-[#fcfbf7]">ไม่มีห้องเรียน</option>
              ) : (
                currentSchoolClasses.map(c => (
                  <option key={c.id} value={c.id} className="bg-[#041c14] text-[#fcfbf7]">{c.name}</option>
                ))
              )}
            </select>
          </div>

          {/* Desktop Right items */}
          <div className="hidden md:flex items-center gap-2 ml-auto">
            <div className={`px-3 py-1.5 rounded-xl border text-xs flex items-center gap-1.5 ${
              isOnline ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300' : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
            }`}>
              {isOnline ? <Wifi className="w-3.5 h-3.5 text-emerald-400" /> : <WifiOff className="w-3.5 h-3.5 text-amber-400" />}
              <span className="font-medium">{isOnline ? (isSyncing ? 'กำลังซิงค์...' : 'คลาวด์ออนไลน์ (Firebase Active)') : 'โหมดออฟไลน์'}</span>
              {isSyncing && <RefreshCw className="w-3 h-3 animate-spin text-amber-300" />}
            </div>

            {/* Desktop Clickable Notification Bell */}
            <button
              type="button"
              onClick={openNotificationModal}
              aria-label="เปิดการแจ้งเตือน"
              className="relative p-2.5 min-w-[42px] min-h-[42px] flex items-center justify-center rounded-2xl bg-[#042116] hover:bg-[#d4af37]/20 text-[#fcfbf7] border border-[#d4af37]/40 hover:border-[#d4af37]/70 shadow-md hover:shadow-[0_0_15px_rgba(212,175,55,0.35)] transition-all cursor-pointer active:scale-90 z-20"
              title="คลิกเพื่อดูการแจ้งเตือนและประวัติกิจกรรม"
            >
              <Bell className={`w-4 h-4 ${unreadCount > 0 ? 'text-[#f3d375] animate-pulse' : 'text-[#d4af37]'}`} />
              {unreadCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 bg-gradient-to-r from-[#d4af37] via-[#e5c158] to-[#10b981] text-[#02130c] text-[10px] font-black rounded-full flex items-center justify-center shadow-lg border border-[#02130c]">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Desktop Navigation Tabs */}
      <div className="hidden md:block border-t border-[#d4af37]/15 bg-[#02110a]/40">
        <div className="max-w-7xl mx-auto px-6 flex items-center gap-2 overflow-x-auto py-1.5">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`relative px-4 py-2 rounded-2xl text-sm font-semibold transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer active:scale-95 ${
                  isActive
                    ? 'bg-gradient-to-r from-[#d4af37]/25 via-[#e5c158]/20 to-[#059669]/25 text-[#fcfbf7] border border-[#d4af37]/50 shadow-[0_0_15px_rgba(212,175,55,0.25)]'
                    : 'text-[#fcfbf7]/70 hover:text-white hover:bg-white/[0.05] hover:border-white/10'
                }`}
              >
                <span className="text-base">{item.icon}</span>
                <span>{item.label}</span>
                {isActive && (
                  <motion.div
                    layoutId="activeTabBadge"
                    className="absolute -bottom-1.5 left-3 right-3 h-0.5 bg-gradient-to-r from-[#059669] via-[#d4af37] to-[#10b981] rounded-full shadow-[0_0_10px_#d4af37]"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* SCHOOL MANAGER MODAL */}
      <SchoolModal
        isOpen={showSchoolModal}
        onClose={() => setShowSchoolModal(false)}
      />
    </header>
  );
};

