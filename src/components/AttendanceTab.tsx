import React, { useState, useMemo, useCallback } from 'react';
import { useApp } from '../context/AppContext';
import { AttendanceRecord } from '../types';
import { StatusModal } from './StatusModal';
import { AttendanceCelebrationModal } from './AttendanceCelebrationModal';
import * as XLSX from 'xlsx';
import {
  playSuccessChime,
  playCheckTick,
  triggerSaveConfetti,
  triggerGrandCelebration
} from '../utils/soundEffects';
import {
  Calendar,
  Search,
  CheckCircle2,
  Lock,
  Unlock,
  Settings2,
  Clock,
  Zap,
  Users,
  X,
  ChevronDown,
  Check,
  Sparkles,
  Award,
  Layers,
  Download
} from 'lucide-react';

export const AttendanceTab: React.FC = () => {
  const {
    students,
    statuses,
    attendanceRecords,
    classRooms,
    selectedSchoolId,
    selectedClassId,
    setSelectedClassId,
    selectedDate,
    setSelectedDate,
    recordAttendance,
    batchRecordAttendance,
    updateStudent,
    addNotification
  } = useApp();

  const [searchTerm, setSearchTerm] = useState('');
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [showCelebrationModal, setShowCelebrationModal] = useState(false);
  const [celebrationMode, setCelebrationMode] = useState<'manual_save' | 'all_complete'>('manual_save');
  const [justUpdatedStudentId, setJustUpdatedStudentId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const handleCloseCelebration = useCallback(() => {
    setShowCelebrationModal(false);
  }, []);

  // Current classroom details
  const currentClass = useMemo(() => {
    return classRooms.find(c => c.id === selectedClassId);
  }, [classRooms, selectedClassId]);

  // Filter students for current classroom
  const currentClassStudents = useMemo(() => {
    return students
      .filter(s => s.classId === selectedClassId)
      .sort((a, b) => (parseInt(a.studentNumber) || 0) - (parseInt(b.studentNumber) || 0));
  }, [students, selectedClassId]);

  // Search filtered
  const filteredStudents = useMemo(() => {
    if (!searchTerm.trim()) return currentClassStudents;
    const term = searchTerm.toLowerCase();
    return currentClassStudents.filter(s =>
      (s.name && s.name.toLowerCase().includes(term)) ||
      (s.studentNumber && String(s.studentNumber).includes(term)) ||
      (s.studentCode && String(s.studentCode).includes(term))
    );
  }, [currentClassStudents, searchTerm]);

  // Map student attendance for selected date
  const dateAttendanceMap = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    attendanceRecords
      .filter(r => r.date === selectedDate && r.classId === selectedClassId)
      .forEach(r => {
        map.set(r.studentId, r);
      });
    return map;
  }, [attendanceRecords, selectedDate, selectedClassId]);

  // Calculate quick stats for selected date
  const attendanceStats = useMemo(() => {
    const stats: Record<string, number> = {};
    statuses.forEach(st => {
      stats[st.code] = 0;
    });
    let checkedCount = 0;

    currentClassStudents.forEach(st => {
      const rec = dateAttendanceMap.get(st.id);
      if (rec && rec.status) {
        checkedCount++;
        stats[rec.status] = (stats[rec.status] || 0) + 1;
      }
    });

    return {
      total: currentClassStudents.length,
      checked: checkedCount,
      pending: currentClassStudents.length - checkedCount,
      stats
    };
  }, [statuses, currentClassStudents, dateAttendanceMap]);

  // Status breakdown array for celebration modal
  const statusBreakdown = useMemo(() => {
    return statuses.map(st => ({
      code: st.code,
      label: st.label,
      count: attendanceStats.stats[st.code] || 0,
      color: st.color
    }));
  }, [statuses, attendanceStats]);

  // Handle single attendance check
  const handleSetStatus = async (studentId: string, statusCode: string) => {
    const student = students.find(s => s.id === studentId);
    if (student?.isLocked) {
      return; // Locked students cannot be changed without unlocking
    }

    // Interactive sound & highlight effect
    playCheckTick();
    setJustUpdatedStudentId(studentId);
    setTimeout(() => {
      setJustUpdatedStudentId(prev => (prev === studentId ? null : prev));
    }, 1200);

    const now = new Date();
    const timeStr = now.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

    await recordAttendance({
      date: selectedDate,
      schoolId: selectedSchoolId,
      classId: selectedClassId,
      studentId,
      status: statusCode,
      checkInTime: timeStr,
      timestamp: Date.now()
    });

    // Check if this action completed the entire classroom
    const existingRec = dateAttendanceMap.get(studentId);
    const wasAlreadyChecked = !!(existingRec && existingRec.status);
    const newCheckedCount = wasAlreadyChecked ? attendanceStats.checked : attendanceStats.checked + 1;

    if (!wasAlreadyChecked && newCheckedCount === currentClassStudents.length && currentClassStudents.length > 0) {
      setCelebrationMode('all_complete');
      setShowCelebrationModal(true);
    }
  };

  // Quick mark all present or other status
  const handleMarkAll = async (statusCode: string) => {
    const now = new Date();
    const timeStr = now.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

    const recordsToSave: Omit<AttendanceRecord, 'id'>[] = [];

    currentClassStudents.forEach(st => {
      if (st.isLocked && st.lockedStatus) {
        recordsToSave.push({
          date: selectedDate,
          schoolId: selectedSchoolId,
          classId: selectedClassId,
          studentId: st.id,
          status: st.lockedStatus,
          checkInTime: timeStr,
          timestamp: Date.now()
        });
      } else {
        recordsToSave.push({
          date: selectedDate,
          schoolId: selectedSchoolId,
          classId: selectedClassId,
          studentId: st.id,
          status: statusCode,
          checkInTime: timeStr,
          timestamp: Date.now()
        });
      }
    });

    await batchRecordAttendance(recordsToSave);

    // Trigger grand celebration effect
    setCelebrationMode('all_complete');
    setShowCelebrationModal(true);
    triggerGrandCelebration();
  };

  // Explicit Save Attendance Handler with Celebration Effects
  const handleSaveAttendance = async () => {
    setIsSaving(true);
    try {
      playSuccessChime();
      triggerSaveConfetti();

      // Ensure all current entries have verified records
      const now = new Date();
      const timeStr = now.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

      const recordsToConfirm: Omit<AttendanceRecord, 'id'>[] = [];
      currentClassStudents.forEach(st => {
        const existing = dateAttendanceMap.get(st.id);
        if (existing) {
          recordsToConfirm.push({
            date: selectedDate,
            schoolId: selectedSchoolId,
            classId: selectedClassId,
            studentId: st.id,
            status: existing.status,
            checkInTime: existing.checkInTime || timeStr,
            timestamp: Date.now()
          });
        }
      });

      if (recordsToConfirm.length > 0) {
        await batchRecordAttendance(recordsToConfirm);
      }

      setCelebrationMode('manual_save');
      setShowCelebrationModal(true);
      triggerGrandCelebration();

      addNotification(
        'บันทึกการเช็กชื่อสำเร็จ',
        `บันทึกข้อมูลวันที่ ${selectedDate} ห้อง ${currentClass?.name || ''} เรียบร้อยแล้ว (เช็กแล้ว ${attendanceStats.checked}/${attendanceStats.total} คน)`,
        'success'
      );
    } catch (e) {
      console.error('Save attendance error:', e);
    } finally {
      setIsSaving(false);
    }
  };

  // Toggle student lock status
  const toggleStudentLock = async (studentId: string, currentStatus?: string) => {
    const student = students.find(s => s.id === studentId);
    if (!student) return;

    const newLocked = !student.isLocked;
    await updateStudent(studentId, {
      isLocked: newLocked,
      lockedStatus: newLocked ? (currentStatus || 'มา') : undefined
    });
  };

  const handleExportDailyExcel = () => {
    if (currentClassStudents.length === 0) {
      addNotification('ไม่มีข้อมูล', 'ไม่มีนักเรียนในห้องนี้สำหรับส่งออก', 'warning');
      return;
    }

    const rows = currentClassStudents.map(student => {
      const rec = dateAttendanceMap.get(student.id);
      return {
        'เลขที่': student.studentNumber,
        'รหัสประจำตัว': student.studentCode || '-',
        'ชื่อ-นามสกุล': student.name,
        'วันที่': selectedDate,
        'ห้องเรียน': currentClass?.name || '-',
        'สถานะการเช็กชื่อ': rec ? rec.status : 'ยังไม่ระบุ',
        'เวลาที่บันทึก': rec ? (rec.checkInTime || (rec.timestamp ? new Date(rec.timestamp).toLocaleTimeString('th-TH') : '-')) : '-',
        'หมายเหตุ': rec?.note || '-'
      };
    });

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, `เช็กชื่อ_${selectedDate}`);

    const fileName = `ArtRoll_เช็กชื่อ_${currentClass?.name || 'Class'}_${selectedDate}.xlsx`;
    XLSX.writeFile(wb, fileName);
    addNotification('ส่งออก Excel สำเร็จ', `ดาวน์โหลดไฟล์ ${fileName} เรียบร้อยแล้ว`, 'success');
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Top Controls: Date picker, Fast Batch Actions & Search */}
      <div className="starry-canvas-card rounded-3xl p-4 sm:p-6 border border-[#d4af37]/25 shadow-[0_16px_40px_rgba(0,0,0,0.7)]">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Date Selector & Total info */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 bg-[#02140d]/80 px-4 py-2.5 rounded-2xl border border-[#d4af37]/30 backdrop-blur-xl shadow-inner">
              <Calendar className="w-4 h-4 text-[#d4af37]" />
              <label className="text-xs text-[#d4af37] font-bold">วันที่เช็กชื่อ:</label>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="bg-transparent text-sm text-[#fcfbf7] font-semibold outline-none cursor-pointer"
              />
            </div>

            {/* Quick Classroom Selector */}
            <div className="flex items-center gap-2 bg-[#02140d]/80 px-3.5 py-2.5 rounded-2xl border border-[#10b981]/40 backdrop-blur-xl shadow-inner">
              <Layers className="w-4 h-4 text-[#10b981]" />
              <label className="text-xs text-[#10b981] font-bold">ห้องเรียน:</label>
              <select
                id="attendance-quick-class-select"
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className="bg-transparent text-xs sm:text-sm text-[#fcfbf7] font-bold outline-none cursor-pointer"
              >
                {classRooms
                  .filter(c => !selectedSchoolId || c.schoolId === selectedSchoolId)
                  .map(c => (
                    <option key={c.id} value={c.id} className="bg-[#031810] text-white">
                      {c.name}
                    </option>
                  ))}
              </select>
            </div>

            <div className="flex items-center gap-2 text-xs text-[#fcfbf7]/80 bg-white/[0.04] px-3.5 py-2 rounded-2xl border border-white/10">
              <Users className="w-4 h-4 text-[#10b981]" />
              <span>นักเรียนในห้อง: <strong className="text-white font-bold">{currentClassStudents.length}</strong> คน</span>
            </div>
          </div>

          {/* Quick Mark All Bar & Primary Save & Manage Statuses Button */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Primary Save Attendance Button */}
            <button
              type="button"
              onClick={handleSaveAttendance}
              disabled={isSaving || currentClassStudents.length === 0}
              className="px-4 py-2 bg-gradient-to-r from-[#d4af37] via-[#f3d375] to-[#c5a059] hover:brightness-110 text-[#02140d] text-xs sm:text-sm font-black rounded-xl shadow-lg shadow-[#d4af37]/30 transition-all flex items-center gap-2 cursor-pointer active:scale-95 disabled:opacity-50"
              title="บันทึกและยืนยันการเช็กชื่อของวันนี้"
            >
              <Sparkles className="w-4 h-4 text-[#02140d] animate-spin" style={{ animationDuration: '6s' }} />
              <span>{isSaving ? 'กำลังบันทึก...' : 'บันทึกการเช็กชื่อ'}</span>
            </button>

            <span className="text-xs text-[#d4af37] font-bold mx-1 hidden sm:inline">|</span>

            <span className="text-xs text-[#d4af37] font-bold mr-1 flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 text-[#d4af37]" /> เช็กทั้งห้อง:
            </span>
            <button
              onClick={() => handleMarkAll('มา')}
              className="px-3.5 py-2 bg-gradient-to-r from-[#059669] via-[#10b981] to-[#047857] hover:brightness-110 text-white text-xs font-bold rounded-xl shadow-md shadow-[#10b981]/25 transition-all flex items-center gap-1.5 cursor-pointer active:scale-90"
            >
              <CheckCircle2 className="w-3.5 h-3.5" /> มาหมด
            </button>
            <button
              onClick={() => handleMarkAll('ขาด')}
              className="px-3.5 py-2 bg-gradient-to-r from-rose-700 to-rose-600 hover:brightness-110 text-white text-xs font-bold rounded-xl shadow-md transition-all cursor-pointer active:scale-90"
            >
              ขาดหมด
            </button>
            <button
              onClick={() => handleMarkAll('On Hand')}
              className="px-3.5 py-2 bg-gradient-to-r from-[#b45309] to-[#d97706] hover:brightness-110 text-white text-xs font-bold rounded-xl shadow-md transition-all cursor-pointer active:scale-90"
            >
              On Hand ทั้งหมด
            </button>

            {/* Export Daily Excel Button */}
            <button
              type="button"
              onClick={handleExportDailyExcel}
              className="px-3 py-2 bg-[#04281a] hover:bg-[#073d28] text-white border border-emerald-500/40 text-xs font-bold rounded-xl shadow-sm transition-all flex items-center gap-1.5 cursor-pointer active:scale-90"
              title="ส่งออกผลการเช็กชื่อของวันนี้เป็น Excel"
            >
              <Download className="w-3.5 h-3.5 text-emerald-400" />
              <span>ส่งออก Excel</span>
            </button>

            {/* Manage/Edit Statuses Button */}
            <button
              onClick={() => setShowStatusModal(true)}
              className="px-3.5 py-2 bg-gradient-to-r from-[#d4af37]/20 via-[#f3d375]/25 to-[#d4af37]/20 hover:bg-[#d4af37]/35 text-[#fcfbf7] border border-[#d4af37]/50 text-xs font-bold rounded-xl shadow-sm transition-all flex items-center gap-1.5 cursor-pointer active:scale-90 ml-auto sm:ml-0"
              title="จัดการ, แก้ไข หรือลบสถานะเช็กชื่อ"
            >
              <Settings2 className="w-4 h-4 text-[#d4af37]" />
              <span>จัดการ/แก้ไขสถานะ</span>
            </button>
          </div>
        </div>

        {/* 100% Checked Achievement Banner */}
        {attendanceStats.checked === attendanceStats.total && attendanceStats.total > 0 && (
          <div className="mt-3.5 p-3 sm:p-3.5 rounded-2xl bg-gradient-to-r from-[#042d1c] via-[#08482d] to-[#042d1c] border-2 border-[#10b981]/70 shadow-[0_0_25px_rgba(16,185,129,0.3)] flex flex-wrap items-center justify-between gap-3 animate-in fade-in slide-in-from-top-2 duration-300">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-[#10b981]/25 border border-[#10b981]/60 flex items-center justify-center text-[#10b981] shadow-inner shrink-0">
                <Award className="w-6 h-6 text-[#f3d375] animate-bounce" />
              </div>
              <div>
                <h4 className="text-xs sm:text-sm font-black text-white flex items-center gap-2 flex-wrap">
                  <span>🎉 เช็กชื่อครบ 100% ทั้งห้องเรียนแล้ว!</span>
                  <span className="text-[11px] font-bold text-[#f3d375] bg-[#d4af37]/25 px-2 py-0.5 rounded-lg border border-[#d4af37]/40">
                    {attendanceStats.checked}/{attendanceStats.total} คน
                  </span>
                </h4>
                <p className="text-[11px] text-emerald-200/90 mt-0.5">
                  ยอดเยี่ยมมาก! บันทึกข้อมูลเรียบร้อย ข้อมูลพร้อมแสดงผลในรายงานสรุป
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleSaveAttendance}
              className="px-3.5 py-1.5 bg-gradient-to-r from-[#d4af37] to-[#f3d375] text-[#02140d] font-black text-xs rounded-xl shadow-md transition-all flex items-center gap-1.5 cursor-pointer hover:brightness-110 active:scale-95 shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>บันทึก & แสดงเอฟเฟคอีกครั้ง</span>
            </button>
          </div>
        )}

        {/* Live Attendance Stats Pills */}
        <div className="mt-4 pt-3.5 border-t border-[#d4af37]/20 flex flex-wrap items-center gap-2 text-xs">
          <div className="px-3 py-1.5 rounded-xl bg-white/[0.04] border border-[#d4af37]/30 text-[#fcfbf7]/90 backdrop-blur-md shadow-sm">
            เช็กแล้ว: <span className="font-extrabold text-[#10b981]">{attendanceStats.checked}</span> / {attendanceStats.total} คน
          </div>
          {statuses.map(st => {
            const count = attendanceStats.stats[st.code] || 0;
            return (
              <div
                key={st.id}
                className="px-3 py-1.5 rounded-xl border text-xs flex items-center gap-2 font-bold backdrop-blur-md shadow-sm transition-all"
                style={{
                  backgroundColor: `${st.color}1c`,
                  borderColor: `${st.color}50`,
                  color: st.color
                }}
              >
                <span className="w-2 h-2 rounded-full shadow-sm" style={{ backgroundColor: st.color }} />
                <span>{st.code}: <strong className="text-white ml-0.5">{count}</strong></span>
              </div>
            );
          })}
        </div>

        {/* Search Bar */}
        <div className="mt-3.5 relative">
          <Search className="w-4 h-4 text-[#d4af37] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="ค้นหาชื่อ, เลขที่, หรือรหัสประจำตัวนักเรียน..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-[#02140d]/70 border border-[#d4af37]/25 focus:border-[#d4af37] focus:ring-1 focus:ring-[#d4af37]/30 rounded-2xl pl-10 pr-4 py-2.5 text-xs sm:text-sm text-[#fcfbf7] placeholder-gray-400 outline-none backdrop-blur-md transition-all shadow-inner"
          />
          {searchTerm && (
            <button
              onClick={() => setSearchTerm('')}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white cursor-pointer active:scale-90"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Student Attendance List / Compact Space-Saving Table & Cards */}
      {filteredStudents.length === 0 ? (
        <div className="starry-canvas-card rounded-3xl p-8 sm:p-12 text-center border border-[#d4af37]/20">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#d4af37]/20 to-[#10b981]/20 text-[#d4af37] flex items-center justify-center mx-auto mb-3 border border-[#d4af37]/30 backdrop-blur-md shadow-lg">
            <Users className="w-8 h-8" />
          </div>
          <h3 className="text-base sm:text-lg font-bold text-[#fcfbf7]">
            {searchTerm ? 'ไม่พบรายชื่อนักเรียนที่ตรงกับคำค้นหา' : 'ยังไม่มีข้อมูลนักเรียนในห้องเรียนนี้'}
          </h3>
          <p className="text-xs sm:text-sm text-gray-400 mt-1 max-w-md mx-auto">
            {searchTerm ? 'กรุณาลองค้นหาด้วยคำอื่น หรือกดกากบาทเพื่อล้างคำค้น' : 'สามารถเพิ่มนักเรียนรายคนหรือนำเข้าจากไฟล์ Excel/CSV ได้ที่แท็บ "จัดการข้อมูล"'}
          </p>
        </div>
      ) : (
        <div className="starry-canvas-card rounded-3xl border border-[#d4af37]/25 overflow-hidden shadow-[0_16px_40px_rgba(0,0,0,0.6)]">
          {/* Header Bar for List */}
          <div className="hidden sm:grid sm:grid-cols-12 gap-4 px-5 py-3 bg-[#021810]/90 border-b border-[#d4af37]/20 text-xs font-bold text-[#d4af37]">
            <div className="sm:col-span-1 text-center">เลขที่</div>
            <div className="sm:col-span-7">ชื่อ - นามสกุล นักเรียน</div>
            <div className="sm:col-span-4 text-center">สถานะการเช็กชื่อ</div>
          </div>

          <div className="divide-y divide-[#d4af37]/15">
            {filteredStudents.map((student) => {
              const record = dateAttendanceMap.get(student.id);
              const currentStatus = record?.status;
              const isLocked = !!student.isLocked;
              const activeStatusObj = statuses.find(s => s.code === currentStatus);
              const isJustUpdated = justUpdatedStudentId === student.id;

              return (
                <div
                  key={student.id}
                  className={`p-3 sm:px-5 sm:py-3.5 transition-all duration-300 flex flex-col sm:grid sm:grid-cols-12 items-stretch sm:items-center gap-3 sm:gap-4 ${
                    isJustUpdated
                      ? 'bg-[#08482d] ring-2 ring-[#d4af37] shadow-[0_0_20px_rgba(212,175,55,0.4)] scale-[1.008]'
                      : isLocked
                      ? 'bg-[#06241a]/90'
                      : 'hover:bg-[#052b1f]/60 bg-transparent'
                  }`}
                >
                  {/* Column 1: Student Number Badge (Mobile + Desktop) */}
                  <div className="sm:col-span-1 flex items-center sm:justify-center">
                    <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-br from-[#021810] to-[#062f20] border border-[#d4af37]/40 backdrop-blur-md flex flex-col items-center justify-center shrink-0 shadow-sm">
                      <span className="text-xs sm:text-sm font-extrabold text-[#fcfbf7] leading-none">
                        {student.studentNumber}
                      </span>
                    </div>
                  </div>

                  {/* Column 2: Full Name & Surname in Single Unified Block */}
                  <div className="sm:col-span-7 min-w-0 flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      {/* Name & Surname on same row */}
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-sm text-[#fcfbf7] leading-tight break-words">
                          {student.name}
                        </span>

                        {isLocked && (
                          <span className="px-1.5 py-0.5 rounded-md text-[9px] font-bold bg-[#d4af37]/25 text-[#f3d375] border border-[#d4af37]/50 flex items-center gap-0.5 shrink-0 shadow-sm">
                            <Lock className="w-2.5 h-2.5" /> ล็อก
                          </span>
                        )}
                      </div>

                      {/* Sub-info: Student ID Code & Check-in timestamp */}
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-gray-300 mt-1">
                        {student.studentCode && (
                          <span>รหัส: <strong className="text-white font-mono">{student.studentCode}</strong></span>
                        )}
                        {record?.checkInTime && (
                          <span className="flex items-center gap-1 text-[#10b981] font-medium">
                            <Clock className="w-2.5 h-2.5" /> {record.checkInTime}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Quick Lock Button */}
                    <button
                      onClick={() => toggleStudentLock(student.id, currentStatus)}
                      className={`p-1.5 sm:p-2 rounded-xl border transition-all shrink-0 cursor-pointer active:scale-90 ${
                        isLocked
                          ? 'bg-[#d4af37]/25 text-[#f3d375] border-[#d4af37]/50 shadow-sm'
                          : 'bg-white/[0.04] text-gray-400 border-white/10 hover:text-white hover:bg-white/10 hover:border-[#d4af37]/30'
                      }`}
                      title={isLocked ? 'ปลดล็อกเพื่อแก้ไขสถานะ' : 'ล็อกสถานะ'}
                    >
                      {isLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                    </button>
                  </div>

                  {/* Column 3: Single Compact Unified Status Selector */}
                  <div className="sm:col-span-4 flex items-center justify-end sm:justify-center">
                    <div className="relative w-full max-w-[200px] sm:max-w-none">
                      {/* Styled Custom Select Box */}
                      <div
                        className={`w-full px-3.5 py-2 rounded-xl text-xs font-bold border transition-all flex items-center justify-between gap-2 shadow-sm ${
                          isLocked
                            ? 'opacity-75 cursor-not-allowed bg-black/40 border-white/10'
                            : 'cursor-pointer hover:brightness-110 active:scale-95'
                        }`}
                        style={{
                          backgroundColor: activeStatusObj ? `${activeStatusObj.color}25` : '#02150e',
                          borderColor: activeStatusObj ? activeStatusObj.color : 'rgba(212,175,55,0.3)',
                          color: activeStatusObj ? '#ffffff' : 'rgba(252,251,247,0.7)',
                          boxShadow: activeStatusObj ? `0 0 12px ${activeStatusObj.color}35` : 'none'
                        }}
                      >
                        <div className="flex items-center gap-2 truncate">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0 shadow-sm"
                            style={{
                              backgroundColor: activeStatusObj ? activeStatusObj.color : '#9ca3af'
                            }}
                          />
                          <span className="truncate">
                            {activeStatusObj ? activeStatusObj.code : 'ยังไม่ได้เช็ก'}
                          </span>
                        </div>

                        <ChevronDown className="w-3.5 h-3.5 text-gray-300 shrink-0 opacity-70" />
                      </div>

                      {/* Native Select Overlay for 100% Reliable Cross-Platform & Mobile Interaction */}
                      <select
                        disabled={isLocked}
                        value={currentStatus || ''}
                        onChange={(e) => handleSetStatus(student.id, e.target.value)}
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed z-10"
                        title="คลิกเพื่อเลือกสถานะเช็กชื่อ"
                      >
                        <option value="" disabled className="bg-[#02150e] text-gray-400">
                          -- เลือกสถานะ --
                        </option>
                        {statuses.map((st) => (
                          <option
                            key={st.id}
                            value={st.code}
                            className="bg-[#021810] text-[#fcfbf7] py-1 font-semibold"
                          >
                            {st.code} {st.label ? `(${st.label})` : ''}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Full Status Management Modal */}
      <StatusModal
        isOpen={showStatusModal}
        onClose={() => setShowStatusModal(false)}
      />

      {/* Floating Quick Save Button on scroll */}
      {attendanceStats.checked > 0 && (
        <div className="fixed bottom-20 sm:bottom-6 right-4 sm:right-8 z-40 animate-in fade-in slide-in-from-bottom-3 duration-300">
          <button
            type="button"
            onClick={handleSaveAttendance}
            disabled={isSaving}
            className="px-4 py-2.5 bg-gradient-to-r from-[#d4af37] via-[#f3d375] to-[#c5a059] text-[#02140d] font-black text-xs sm:text-sm rounded-2xl shadow-[0_10px_25px_rgba(212,175,55,0.45)] hover:brightness-110 flex items-center gap-2 cursor-pointer active:scale-90 border border-white/40 backdrop-blur-md transition-all"
            title="บันทึกและแสดงเอฟเฟค"
          >
            <Sparkles className="w-4 h-4 text-[#02140d] animate-pulse" />
            <span>บันทึก ({attendanceStats.checked}/{attendanceStats.total})</span>
          </button>
        </div>
      )}

      {/* Attendance Celebration Modal with Confetti and Sound Effects */}
      <AttendanceCelebrationModal
        isOpen={showCelebrationModal}
        onClose={handleCloseCelebration}
        dateStr={selectedDate}
        classNameStr={currentClass?.name || 'ห้องเรียน'}
        totalStudents={attendanceStats.total}
        checkedStudents={attendanceStats.checked}
        statusBreakdown={statusBreakdown}
        mode={celebrationMode}
      />
    </div>
  );
};
