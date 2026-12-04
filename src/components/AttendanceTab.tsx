import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  useApp,
  DEFAULT_SUBJECT_ID,
  isRecordForSubject,
  buildSubjectScopedId
} from '../context/AppContext';
import { AttendanceRecord, ExamRecord, Student } from '../types';
import { StatusModal } from './StatusModal';
import { SubjectModal } from './SubjectModal';
import { StudentMascotBadges, StudentBadgePickerModal } from './StudentMascotBadges';
import { AttendanceProgressRing } from './MotionAtelierDecor';
import { getStudentBadges } from '../data/studentBadges';
import * as XLSX from 'xlsx';
import { playCheckTick } from '../utils/soundEffects';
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
  Award,
  Layers,
  Download,
  BookOpen,
  Settings
} from 'lucide-react';

export const AttendanceTab: React.FC = () => {
  const {
    students,
    statuses,
    attendanceRecords,
    examRecords,
    classRooms,
    subjects,
    selectedSchoolId,
    selectedClassId,
    setSelectedClassId,
    selectedSubjectId,
    setSelectedSubjectId,
    selectedDate,
    setSelectedDate,
    recordAttendance,
    batchRecordAttendance,
    saveExamRecord,
    updateStudent,
    addNotification
  } = useApp();

  const [searchTerm, setSearchTerm] = useState('');
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [showSubjectModal, setShowSubjectModal] = useState(false);
  const [badgePickerStudent, setBadgePickerStudent] = useState<Student | null>(null);
  const [justUpdatedStudentId, setJustUpdatedStudentId] = useState<string | null>(null);
  const [bonusPulseStudentId, setBonusPulseStudentId] = useState<string | null>(null);
  const justUpdatedTimerRef = useRef<number | null>(null);
  const bonusPulseTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (justUpdatedTimerRef.current !== null) window.clearTimeout(justUpdatedTimerRef.current);
      if (bonusPulseTimerRef.current !== null) window.clearTimeout(bonusPulseTimerRef.current);
    };
  }, []);

  // Current classroom & subject details
  const currentClass = useMemo(() => {
    return classRooms.find(c => c.id === selectedClassId);
  }, [classRooms, selectedClassId]);

  const currentSubject = useMemo(() => {
    return subjects.find(s => s.id === selectedSubjectId) || subjects[0];
  }, [subjects, selectedSubjectId]);

  const currentSubjectLabel = currentSubject
    ? (currentSubject.code ? `${currentSubject.code} ${currentSubject.name}` : currentSubject.name)
    : 'ไม่ระบุรายวิชา';

  // Filter students for current classroom
  const currentClassStudents = useMemo(() => {
    return students
      .filter(s => s.classId === selectedClassId)
      .sort((a, b) => (parseInt(a.studentNumber) || 0) - (parseInt(b.studentNumber) || 0));
  }, [students, selectedClassId]);

  // Search filtered (also matches representative mascot badge labels & notes)
  const filteredStudents = useMemo(() => {
    if (!searchTerm.trim()) return currentClassStudents;
    const term = searchTerm.toLowerCase();
    return currentClassStudents.filter(s => {
      const badges = getStudentBadges(s.representativeBadges);
      const badgeMatch = badges.some(
        b => b.label.toLowerCase().includes(term) || b.shortLabel.toLowerCase().includes(term) || b.mascotTitle.toLowerCase().includes(term)
      );
      return (
        (s.name && s.name.toLowerCase().includes(term)) ||
        (s.studentNumber && String(s.studentNumber).includes(term)) ||
        (s.studentCode && String(s.studentCode).includes(term)) ||
        (s.representativeNote && s.representativeNote.toLowerCase().includes(term)) ||
        badgeMatch
      );
    });
  }, [currentClassStudents, searchTerm]);

  // Map student attendance for selected date & subject (keeps legacy records without subjectId on default subject)
  const dateAttendanceMap = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    const activeSubjectId = currentSubject?.id || selectedSubjectId;
    const isPrimarySubject =
      activeSubjectId === DEFAULT_SUBJECT_ID ||
      (!subjects.some(s => s.id === DEFAULT_SUBJECT_ID) && activeSubjectId === subjects[0]?.id);

    attendanceRecords
      .filter(r => {
        if (r.date !== selectedDate || r.classId !== selectedClassId) return false;
        if (r.subjectId) return r.subjectId === activeSubjectId;
        return isPrimarySubject;
      })
      .forEach(r => {
        map.set(r.studentId, r);
      });
    return map;
  }, [attendanceRecords, selectedDate, selectedClassId, currentSubject, selectedSubjectId, subjects]);

  // Map student exam/bonus records for current classroom & subject (synced with GradeSummaryModal)
  const activeSubjectId = currentSubject?.id || selectedSubjectId;
  const examRecordMap = useMemo(() => {
    const map = new Map<string, ExamRecord>();
    if (!selectedClassId) return map;
    examRecords
      .filter(r => r.classId === selectedClassId && isRecordForSubject(r.subjectId, activeSubjectId, subjects))
      .forEach(r => {
        map.set(r.studentId, r);
      });
    return map;
  }, [examRecords, selectedClassId, activeSubjectId, subjects]);

  // Add/subtract คะแนนช่วยพิเศษ (+1 / -1) right from Attendance roll call
  const handleAdjustBonusScore = async (student: Student, delta: number) => {
    if (!selectedClassId) return;
    const existing = examRecordMap.get(student.id);
    const currentBonus = existing?.bonusScore ?? 0;
    const nextBonus = Math.max(0, Number((currentBonus + delta).toFixed(2)));
    if (nextBonus === currentBonus) return;

    playCheckTick();
    if (delta > 0) {
      setBonusPulseStudentId(student.id);
      if (bonusPulseTimerRef.current !== null) window.clearTimeout(bonusPulseTimerRef.current);
      bonusPulseTimerRef.current = window.setTimeout(() => {
        setBonusPulseStudentId(prev => (prev === student.id ? null : prev));
        bonusPulseTimerRef.current = null;
      }, 450);
    }

    await saveExamRecord({
      id: buildSubjectScopedId('exam', selectedClassId, student.id, activeSubjectId),
      studentId: student.id,
      classId: selectedClassId,
      schoolId: currentClass?.schoolId || selectedSchoolId,
      subjectId: activeSubjectId,
      subjectName: currentSubjectLabel,
      midtermScore: existing?.midtermScore ?? 0,
      finalScore: existing?.finalScore ?? 0,
      affectiveScore: existing?.affectiveScore ?? 0,
      bonusScore: nextBonus
    });
  };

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

  // Handle single attendance check (auto-saves silently without celebration popup/fireworks)
  const handleSetStatus = async (studentId: string, statusCode: string) => {
    const student = students.find(s => s.id === studentId);
    if (student?.isLocked) {
      return;
    }

    playCheckTick();
    setJustUpdatedStudentId(studentId);
    if (justUpdatedTimerRef.current !== null) window.clearTimeout(justUpdatedTimerRef.current);
    justUpdatedTimerRef.current = window.setTimeout(() => {
      setJustUpdatedStudentId(prev => (prev === studentId ? null : prev));
      justUpdatedTimerRef.current = null;
    }, 900);

    const now = new Date();
    const timeStr = now.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

    await recordAttendance({
      date: selectedDate,
      schoolId: selectedSchoolId,
      classId: selectedClassId,
      subjectId: currentSubject?.id || selectedSubjectId,
      subjectName: currentSubjectLabel,
      studentId,
      status: statusCode,
      checkInTime: timeStr,
      timestamp: Date.now()
    });
  };

  // Quick mark all present or other status (auto-saves without celebration popup/fireworks)
  const handleMarkAll = async (statusCode: string) => {
    playCheckTick();
    const now = new Date();
    const timeStr = now.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

    const recordsToSave: Omit<AttendanceRecord, 'id'>[] = [];
    const activeSubjectId = currentSubject?.id || selectedSubjectId;

    currentClassStudents.forEach(st => {
      if (st.isLocked && st.lockedStatus) {
        recordsToSave.push({
          date: selectedDate,
          schoolId: selectedSchoolId,
          classId: selectedClassId,
          subjectId: activeSubjectId,
          subjectName: currentSubjectLabel,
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
          subjectId: activeSubjectId,
          subjectName: currentSubjectLabel,
          studentId: st.id,
          status: statusCode,
          checkInTime: timeStr,
          timestamp: Date.now()
        });
      }
    });

    await batchRecordAttendance(recordsToSave);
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

  // Save student representative / mascot badges
  const handleSaveStudentBadges = async (studentId: string, badges: string[], note: string) => {
    await updateStudent(studentId, {
      representativeBadges: badges,
      representativeNote: note ? note : undefined
    });
  };

  const handleExportDailyExcel = () => {
    if (currentClassStudents.length === 0) {
      addNotification('ไม่มีข้อมูล', 'ไม่มีนักเรียนในห้องนี้สำหรับส่งออก', 'warning');
      return;
    }

    const rows = currentClassStudents.map(student => {
      const rec = dateAttendanceMap.get(student.id);
      const repLabels = getStudentBadges(student.representativeBadges).map(b => b.label).join(', ');
      return {
        'เลขที่': student.studentNumber,
        'รหัสประจำตัว': student.studentCode || '-',
        'ชื่อ-นามสกุล': student.name,
        'ตัวแทนโรงเรียน': repLabels || '-',
        'รายวิชา': currentSubjectLabel,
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

    const safeSubject = (currentSubject?.code || currentSubject?.name || 'Subject').replace(/[/\\?%*:|"<>]/g, '');
    const fileName = `ArtRoll_เช็กชื่อ_${safeSubject}_${currentClass?.name || 'Class'}_${selectedDate}.xlsx`;
    XLSX.writeFile(wb, fileName);
    addNotification('ส่งออก Excel สำเร็จ', `ดาวน์โหลดไฟล์ ${fileName} เรียบร้อยแล้ว`, 'success');
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Top Controls: Date picker, Fast Batch Actions, Animated Progress Ring & Search */}
      <div className="starry-canvas-card luxury-shimmer rounded-3xl p-4 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Date Selector & Total info */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 bg-[#faf9f5] px-4 py-2.5 rounded-2xl border border-[#e2dccb] shadow-xs">
              <Calendar className="w-4 h-4 text-[#9a7418]" />
              <label className="text-xs text-[#8f6d18] font-bold">วันที่เช็กชื่อ:</label>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="bg-transparent text-sm text-[#14201b] font-semibold outline-none cursor-pointer"
              />
            </div>

            {/* Quick Subject Selector + Manage Subjects Button */}
            <div className="flex items-center gap-1.5 bg-[#faf9f5] pl-3.5 pr-1.5 py-1.5 rounded-2xl border border-[#dec98b] shadow-xs">
              <BookOpen
                className="w-4 h-4 shrink-0"
                style={{ color: currentSubject?.color || '#9a7418' }}
              />
              <label
                htmlFor="attendance-subject-select"
                className="text-xs font-bold shrink-0"
                style={{ color: currentSubject?.color || '#8f6d18' }}
              >
                รายวิชา:
              </label>
              <select
                id="attendance-subject-select"
                value={currentSubject?.id || ''}
                onChange={(e) => setSelectedSubjectId(e.target.value)}
                className="bg-transparent text-xs sm:text-sm text-[#14201b] font-bold outline-none cursor-pointer max-w-[180px] sm:max-w-[230px] truncate py-1"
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
                className="p-1.5 rounded-xl bg-white hover:bg-[#faf5e6] text-[#9a7418] border border-[#e2dccb] hover:border-[#c9a227] transition-all cursor-pointer active:scale-95 shadow-xs shrink-0"
                title="เพิ่ม / แก้ไข / จัดการรายวิชาที่สอน"
              >
                <Settings className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Quick Classroom Selector */}
            <div className="flex items-center gap-2 bg-[#faf9f5] px-3.5 py-2.5 rounded-2xl border border-[#d6e4dd] shadow-xs">
              <Layers className="w-4 h-4 text-[#047857]" />
              <label className="text-xs text-[#047857] font-bold">ห้องเรียน:</label>
              <select
                id="attendance-quick-class-select"
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className="bg-transparent text-xs sm:text-sm text-[#14201b] font-bold outline-none cursor-pointer"
              >
                {classRooms
                  .filter(c => !selectedSchoolId || c.schoolId === selectedSchoolId)
                  .map(c => (
                    <option key={c.id} value={c.id} className="bg-white text-[#14201b]">
                      {c.name}
                    </option>
                  ))}
              </select>
            </div>

            <div className="flex items-center gap-2 text-xs text-[#4b5851] bg-[#faf9f5] px-3.5 py-2 rounded-2xl border border-[#e7e4dc]">
              <Users className="w-4 h-4 text-[#047857]" />
              <span>นักเรียนในห้อง: <strong className="text-[#0f291e] font-bold tabular-nums">{currentClassStudents.length}</strong> คน</span>
            </div>

            {/* Animated SVG Progress Ring */}
            <AttendanceProgressRing
              checked={attendanceStats.checked}
              total={attendanceStats.total}
            />
          </div>

          {/* Quick Mark All Bar & Manage Statuses Button */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-[#8f6d18] font-bold mr-1 flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 text-[#b08826]" /> เช็กทั้งห้อง:
            </span>
            <button
              type="button"
              onClick={() => handleMarkAll('มา')}
              className="px-3.5 py-2 bg-gradient-to-r from-[#065f46] to-[#047857] hover:brightness-105 hover:-translate-y-0.5 active:scale-[0.96] text-white text-xs font-bold rounded-xl shadow-sm transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" /> มาหมด
            </button>
            <button
              type="button"
              onClick={() => handleMarkAll('ขาด')}
              className="px-3.5 py-2 bg-gradient-to-r from-rose-600 to-rose-700 hover:brightness-105 hover:-translate-y-0.5 active:scale-[0.96] text-white text-xs font-bold rounded-xl shadow-sm transition-all cursor-pointer"
            >
              ขาดหมด
            </button>
            <button
              type="button"
              onClick={() => handleMarkAll('On Hand')}
              className="px-3.5 py-2 bg-gradient-to-r from-amber-600 to-orange-600 hover:brightness-105 hover:-translate-y-0.5 active:scale-[0.96] text-white text-xs font-bold rounded-xl shadow-sm transition-all cursor-pointer"
            >
              On Hand ทั้งหมด
            </button>

            {/* Export Daily Excel Button */}
            <button
              type="button"
              onClick={handleExportDailyExcel}
              className="px-3 py-2 bg-emerald-50 hover:bg-emerald-100 hover:-translate-y-0.5 active:scale-[0.96] text-emerald-800 border border-emerald-200 text-xs font-bold rounded-xl shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
              title="ส่งออกผลการเช็กชื่อของวันนี้เป็น Excel"
            >
              <Download className="w-3.5 h-3.5 text-emerald-700" />
              <span>ส่งออก Excel</span>
            </button>

            {/* Manage/Edit Statuses Button */}
            <button
              type="button"
              onClick={() => setShowStatusModal(true)}
              className="px-3.5 py-2 bg-[#faf5e6] hover:bg-[#f3ead2] hover:-translate-y-0.5 active:scale-[0.96] text-[#7c5d12] border border-[#dec98b] text-xs font-bold rounded-xl shadow-xs transition-all flex items-center gap-1.5 cursor-pointer ml-auto sm:ml-0"
              title="จัดการ, แก้ไข หรือลบสถานะเช็กชื่อ"
            >
              <Settings2 className="w-4 h-4 text-[#9a7418]" />
              <span>จัดการ/แก้ไขสถานะ</span>
            </button>
          </div>
        </div>

        {/* Live Attendance Stats Summary */}
        <div className="mt-4 pt-3.5 border-t border-[#efeae0] flex flex-wrap items-center gap-2 text-xs">
          <div className="px-3 py-1.5 rounded-xl bg-[#faf9f5] border border-[#e5decb] text-[#374151] shadow-xs tabular-nums">
            เช็กแล้ว: <span className="font-extrabold text-[#047857]">{attendanceStats.checked}</span> / {attendanceStats.total} คน
          </div>
          {statuses.map(st => {
            const count = attendanceStats.stats[st.code] || 0;
            return (
              <div
                key={st.id}
                className="px-3 py-1.5 rounded-xl border text-xs flex items-center gap-2 font-bold shadow-xs transition-all tabular-nums"
                style={{
                  backgroundColor: `${st.color}12`,
                  borderColor: `${st.color}40`,
                  color: st.color
                }}
              >
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: st.color }} />
                <span>{st.code}: <strong className="text-[#14201b] ml-0.5">{count}</strong></span>
              </div>
            );
          })}
        </div>

        {/* Search Bar */}
        <div className="mt-3.5 relative">
          <Search className="w-4 h-4 text-[#9a7418] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="ค้นหาชื่อ, เลขที่, รหัสประจำตัว หรือตัวแทนโรงเรียน (เช่น นักกีฬา, นักร้อง)..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-white border border-[#dfd8c8] focus:border-[#b08826] focus:ring-2 focus:ring-[#d4af37]/20 rounded-2xl pl-10 pr-4 py-2.5 text-xs sm:text-sm text-[#14201b] placeholder-[#9ca3af] outline-none transition-all shadow-xs"
          />
          {searchTerm && (
            <button
              onClick={() => setSearchTerm('')}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#7a857e] hover:text-[#14201b] cursor-pointer active:scale-90"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Student Attendance List */}
      {filteredStudents.length === 0 ? (
        <div className="starry-canvas-card rounded-3xl p-8 sm:p-12 text-center">
          <div className="w-16 h-16 rounded-2xl bg-[#faf5e6] text-[#9a7418] flex items-center justify-center mx-auto mb-3 border border-[#e3d3a5]">
            <Users className="w-8 h-8" />
          </div>
          <h3 className="text-base sm:text-lg font-bold text-[#0f291e]">
            {searchTerm ? 'ไม่พบรายชื่อนักเรียนที่ตรงกับคำค้นหา' : 'ยังไม่มีข้อมูลนักเรียนในห้องเรียนนี้'}
          </h3>
          <p className="text-xs sm:text-sm text-[#6b7770] mt-1 max-w-md mx-auto">
            {searchTerm ? 'กรุณาลองค้นหาด้วยคำอื่น หรือกดกากบาทเพื่อล้างคำค้น' : 'สามารถเพิ่มนักเรียนรายคนหรือนำเข้าจากไฟล์ Excel/CSV ได้ที่แท็บ "จัดการข้อมูล"'}
          </p>
        </div>
      ) : (
        <div className="starry-canvas-card rounded-3xl overflow-hidden">
          {/* Header Bar for List */}
          <div className="hidden sm:grid sm:grid-cols-12 gap-4 px-5 py-3 bg-[#faf8f3] border-b border-[#e8e1d1] text-xs font-bold text-[#7c5d12] tracking-wide">
            <div className="sm:col-span-1 text-center">เลขที่</div>
            <div className="sm:col-span-5">ชื่อ - นามสกุล นักเรียน &amp; ตัวแทนโรงเรียน</div>
            <div className="sm:col-span-3 text-center">คะแนนช่วยพิเศษ</div>
            <div className="sm:col-span-3 text-center">สถานะการเช็กชื่อ</div>
          </div>

          <div className="divide-y divide-[#efeae0]">
            {filteredStudents.map((student) => {
              const record = dateAttendanceMap.get(student.id);
              const currentStatus = record?.status;
              const isLocked = !!student.isLocked;
              const activeStatusObj = statuses.find(s => s.code === currentStatus);
              const isJustUpdated = justUpdatedStudentId === student.id;
              const hasRepBadges = (student.representativeBadges?.length || 0) > 0;
              const bonusScore = examRecordMap.get(student.id)?.bonusScore ?? 0;
              const isBonusPulsing = bonusPulseStudentId === student.id;

              // Full-row color highlight matching selected status on crisp white canvas
              const statusRowStyle = activeStatusObj ? {
                backgroundColor: `${activeStatusObj.color}1c`,
                borderLeft: `4px solid ${activeStatusObj.color}`
              } : undefined;

              return (
                <div
                  key={student.id}
                  style={statusRowStyle}
                  className={`p-3 sm:px-5 sm:py-3.5 transition-colors duration-200 flex flex-col sm:grid sm:grid-cols-12 items-stretch sm:items-center gap-3 sm:gap-4 ${
                    isJustUpdated
                      ? 'ring-2 ring-inset ring-[#c9a227] shadow-[0_0_16px_rgba(176,136,38,0.22)]'
                      : isLocked
                      ? 'bg-[#f6f5f0]'
                      : activeStatusObj
                      ? 'hover:brightness-[0.98]'
                      : 'hover:bg-[#faf9f5] bg-white'
                  }`}
                >
                  {/* Column 1: Student Number Badge */}
                  <div className="sm:col-span-1 flex items-center sm:justify-center">
                    <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-white border border-[#e0d7c3] flex flex-col items-center justify-center shrink-0 shadow-xs">
                      <span className="text-xs sm:text-sm font-extrabold text-[#0f291e] leading-none tabular-nums">
                        {student.studentNumber}
                      </span>
                    </div>
                  </div>

                  {/* Column 2: Full Name, School Mascot / Representative Badges & Quick Actions */}
                  <div className="sm:col-span-5 min-w-0 flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-sm text-[#111827] leading-tight break-words">
                          {student.name}
                        </span>

                        {/* School Representative / Mascot Badges */}
                        <StudentMascotBadges
                          badgeIds={student.representativeBadges}
                          note={student.representativeNote}
                          onClick={() => setBadgePickerStudent(student)}
                        />

                        {isLocked && (
                          <span className="px-1.5 py-0.5 rounded-md text-[9px] font-bold bg-[#faf5e6] text-[#8f6d18] border border-[#dec98b] flex items-center gap-0.5 shrink-0">
                            <Lock className="w-2.5 h-2.5" /> ล็อก
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-[#5c6860] mt-1">
                        {student.studentCode && (
                          <span>รหัส: <strong className="text-[#1f2937] font-mono">{student.studentCode}</strong></span>
                        )}
                        {record?.checkInTime && (
                          <span className="flex items-center gap-1 text-[#047857] font-semibold tabular-nums">
                            <Clock className="w-2.5 h-2.5" /> {record.checkInTime}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Quick Mascot Badge Assign & Lock Buttons */}
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setBadgePickerStudent(student)}
                        className={`p-1.5 sm:p-2 rounded-xl border transition-all shrink-0 cursor-pointer active:scale-90 ${
                          hasRepBadges
                            ? 'bg-[#faf5e6] text-[#9a7418] border-[#dec98b] shadow-xs'
                            : 'bg-white/90 text-[#7a857e] border-[#e5e0d4] hover:text-[#9a7418] hover:border-[#c9a227]'
                        }`}
                        title={
                          hasRepBadges
                            ? 'แก้ไขสัญลักษณ์ตัวแทน/มาสคอตโรงเรียน'
                            : 'ติดสัญลักษณ์ตัวแทนโรงเรียน (นักกีฬา / นักร้อง / มาสคอต)'
                        }
                      >
                        <Award className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => toggleStudentLock(student.id, currentStatus)}
                        className={`p-1.5 sm:p-2 rounded-xl border transition-all shrink-0 cursor-pointer active:scale-90 ${
                          isLocked
                            ? 'bg-[#faf5e6] text-[#8f6d18] border-[#dec98b] shadow-xs'
                            : 'bg-white/90 text-[#7a857e] border-[#e5e0d4] hover:text-[#14201b] hover:border-[#c9a227]'
                        }`}
                        title={isLocked ? 'ปลดล็อกเพื่อแก้ไขสถานะ' : 'ล็อกสถานะ'}
                      >
                        {isLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  {/* Column 3: Quick Bonus Score (+1 คะแนนช่วยพิเศษ) */}
                  <div className="sm:col-span-3 flex items-center justify-between sm:justify-center gap-2">
                    <span className="sm:hidden text-[11px] font-bold text-emerald-700">
                      คะแนนช่วยพิเศษ:
                    </span>
                    <div className="inline-flex items-center gap-1.5 bg-white/95 border border-emerald-200/90 rounded-xl px-1.5 py-1 shadow-xs">
                      <button
                        type="button"
                        disabled={bonusScore <= 0}
                        onClick={() => handleAdjustBonusScore(student, -1)}
                        title="ลดคะแนนช่วยพิเศษ -1"
                        className="w-6 h-7 rounded-lg bg-[#faf9f5] hover:bg-rose-50 text-[#6b7770] hover:text-rose-600 border border-[#e5dfd0] text-xs font-bold transition-all cursor-pointer active:scale-90 disabled:opacity-35 disabled:cursor-not-allowed select-none"
                      >
                        -
                      </button>

                      <span
                        className={`inline-block min-w-[34px] text-center text-xs sm:text-sm font-black tabular-nums transition-transform duration-200 ${
                          isBonusPulsing ? 'scale-125' : 'scale-100'
                        } ${
                          bonusScore > 0 ? 'text-emerald-700' : 'text-[#8c9690]'
                        }`}
                        title="คะแนนช่วยพิเศษสะสมในวิชานี้ (แสดงในตารางสรุปคะแนน)"
                      >
                        {bonusScore > 0 ? `+${bonusScore}` : '0'}
                      </span>

                      <button
                        type="button"
                        onClick={() => handleAdjustBonusScore(student, 1)}
                        title="กด 1 ครั้ง บวกคะแนนช่วยพิเศษ +1 (ส่งเข้าตารางสรุปคะแนนอัตโนมัติ)"
                        className="bonus-plus-btn inline-flex items-center gap-1 h-7 px-2.5 rounded-lg text-xs font-extrabold tabular-nums cursor-pointer select-none"
                      >
                        <svg
                          viewBox="0 0 16 16"
                          fill="currentColor"
                          className="w-3 h-3 text-[#fef08a] bonus-sparkle-twinkle relative z-10 shrink-0"
                          aria-hidden="true"
                        >
                          <path d="M8 0.8L9.6 5.4L14.2 7L9.6 8.6L8 13.2L6.4 8.6L1.8 7L6.4 5.4L8 0.8Z" />
                        </svg>
                        <span className="relative z-10 leading-none">+1</span>
                      </button>
                    </div>
                  </div>

                  {/* Column 4: Compact Unified Status Selector */}
                  <div className="sm:col-span-3 flex items-center justify-end sm:justify-center">
                    <div className="relative w-full max-w-[200px] sm:max-w-none">
                      <div
                        className={`w-full px-3.5 py-2 rounded-xl text-xs font-bold border transition-all flex items-center justify-between gap-2 shadow-xs ${
                          isLocked
                            ? 'opacity-70 cursor-not-allowed bg-stone-100 border-stone-300'
                            : 'cursor-pointer hover:brightness-[0.98] active:scale-[0.98]'
                        }`}
                        style={{
                          backgroundColor: activeStatusObj ? '#ffffff' : '#faf9f5',
                          borderColor: activeStatusObj ? activeStatusObj.color : '#ddd6c5',
                          color: activeStatusObj ? activeStatusObj.color : '#6b7280',
                          boxShadow: activeStatusObj ? `0 2px 10px -2px ${activeStatusObj.color}30` : 'none'
                        }}
                      >
                        <div className="flex items-center gap-2 truncate">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{
                              backgroundColor: activeStatusObj ? activeStatusObj.color : '#9ca3af'
                            }}
                          />
                          <span className="truncate font-bold">
                            {activeStatusObj ? activeStatusObj.code : 'ยังไม่ได้เช็ก'}
                          </span>
                        </div>

                        <ChevronDown className="w-3.5 h-3.5 shrink-0 opacity-70" />
                      </div>

                      <select
                        disabled={isLocked}
                        value={currentStatus || ''}
                        onChange={(e) => handleSetStatus(student.id, e.target.value)}
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed z-10"
                        title="คลิกเพื่อเลือกสถานะเช็กชื่อ"
                      >
                        <option value="" disabled className="bg-white text-gray-500">
                          -- เลือกสถานะ --
                        </option>
                        {statuses.map((st) => (
                          <option
                            key={st.id}
                            value={st.code}
                            className="bg-white text-[#14201b] py-1 font-semibold"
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

      {/* Subject Management Modal */}
      <SubjectModal
        isOpen={showSubjectModal}
        onClose={() => setShowSubjectModal(false)}
      />

      {/* School Representative / Mascot Badge Picker Modal */}
      <StudentBadgePickerModal
        isOpen={Boolean(badgePickerStudent)}
        student={badgePickerStudent}
        onClose={() => setBadgePickerStudent(null)}
        onSave={handleSaveStudentBadges}
      />
    </div>
  );
};
