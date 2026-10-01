import React, { useState, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { GradeSummaryModal } from './GradeSummaryModal';
import { StudentAttendanceDetailModal } from './StudentAttendanceDetailModal';
import { AttendanceReportPrintModal } from './AttendanceReportPrintModal';
import { Student } from '../types';
import {
  formatThaiSlashDate,
  formatThaiFullDate,
  getThaiDayOfWeek,
  getAcademicYearDateRange,
  getAcademicYearFromDate
} from '../utils/dateUtils';
import {
  FileText,
  Download,
  Printer,
  Calendar,
  Filter,
  CheckCircle2,
  Sparkles,
  School as SchoolIcon,
  FileSpreadsheet,
  Award,
  Users,
  UserCheck,
  Search,
  ChevronRight,
  Eye,
  Layers,
  ArrowUpDown,
  Table
} from 'lucide-react';
import * as XLSX from 'xlsx';

export const ReportsTab: React.FC = () => {
  const {
    students,
    attendanceRecords,
    assignments,
    grades,
    examRecords,
    selectedSchoolId,
    selectedClassId,
    setSelectedSchoolId,
    setSelectedClassId,
    schools,
    classRooms,
    statuses,
    addNotification
  } = useApp();

  const [viewMode, setViewMode] = useState<'class_table' | 'daily_matrix' | 'student_cards'>('class_table');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedStudentForDetail, setSelectedStudentForDetail] = useState<Student | null>(null);
  const [showGradeSummaryModal, setShowGradeSummaryModal] = useState(false);
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [startDate, setStartDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return d.toISOString().split('T')[0];
  });
  const [endDate, setEndDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [teacherName, setTeacherName] = useState('ครูผู้สอนวิชาศิลปะ');
  const [reportTitle, setReportTitle] = useState('รายงานสรุปการเข้าเรียนทุกสถานะและผลการประเมิน');

  // School and Class filter sync
  const currentSchoolClasses = useMemo(() => {
    if (!selectedSchoolId) return classRooms;
    return classRooms.filter(c => c.schoolId === selectedSchoolId);
  }, [classRooms, selectedSchoolId]);

  const currentSchool = schools.find(s => s.id === selectedSchoolId);
  const currentClass = classRooms.find(c => c.id === selectedClassId);

  // Filter students for current class
  const classStudents = useMemo(() => {
    return students
      .filter(s => s.classId === selectedClassId)
      .sort((a, b) => (parseInt(a.studentNumber) || 0) - (parseInt(b.studentNumber) || 0));
  }, [students, selectedClassId]);

  // Filter attendance records in date range
  const rangeRecords = useMemo(() => {
    return attendanceRecords.filter(r =>
      r.classId === selectedClassId &&
      r.date >= startDate &&
      r.date <= endDate
    );
  }, [attendanceRecords, selectedClassId, startDate, endDate]);

  // Distinct dates in range
  const datesInRange = useMemo(() => {
    const set = new Set(rangeRecords.map(r => r.date));
    return Array.from(set).sort();
  }, [rangeRecords]);

  // Assignments for current class
  const classAssignments = useMemo(() => {
    return assignments.filter(a => a.classId === selectedClassId);
  }, [assignments, selectedClassId]);

  const totalMaxScore = useMemo(() => {
    return classAssignments.reduce((sum, a) => sum + (a.maxScore || 0), 0);
  }, [classAssignments]);

  // Dynamic status counts aggregated per student
  const studentReportData = useMemo(() => {
    return classStudents.map(student => {
      const studentRangeRecords = rangeRecords.filter(r => r.studentId === student.id);
      
      // Dynamic count for EVERY status in `statuses`
      const countsByStatus: Record<string, number> = {};
      statuses.forEach(st => {
        countsByStatus[st.code] = 0;
      });

      const recordsByDate: Record<string, typeof rangeRecords[0]> = {};

      studentRangeRecords.forEach(r => {
        countsByStatus[r.status] = (countsByStatus[r.status] || 0) + 1;
        recordsByDate[r.date] = r;
      });

      // Attended dates (status 'มา', 'ซ้อม', or 'On Hand')
      const attendedRecords = studentRangeRecords
        .filter(r => r.status === 'มา' || r.status === 'ซ้อม' || r.status === 'On Hand')
        .sort((a, b) => (a.date > b.date ? 1 : -1));

      const attendedDates = attendedRecords.map(r => r.date);
      const attendedDatesFormatted = attendedRecords.map(r => formatThaiSlashDate(r.date));

      // Absent records (not 'มา', 'ซ้อม', 'On Hand')
      const absentRecords = studentRangeRecords
        .filter(r => r.status !== 'มา' && r.status !== 'ซ้อม' && r.status !== 'On Hand')
        .sort((a, b) => (a.date > b.date ? 1 : -1));
      const absentDatesFormatted = absentRecords.map(r => `${formatThaiSlashDate(r.date)} (${r.status})`);

      // Present-equivalent statuses
      const presentCount = (countsByStatus['มา'] || 0) + (countsByStatus['ซ้อม'] || 0) + (countsByStatus['On Hand'] || 0);
      const absentCount = (countsByStatus['ขาด'] || 0) + (countsByStatus['หลบ'] || 0);
      const lateCount = countsByStatus['สาย'] || 0;
      const leaveCount = (countsByStatus['ลา'] || 0) + (countsByStatus['ฝาก'] || 0);

      const totalRecorded = studentRangeRecords.length || 0;
      const attendancePct = totalRecorded > 0 ? Math.round((presentCount / totalRecorded) * 100) : 0;

      // Grades
      const studentGrades = grades.filter(g => g.studentId === student.id && classAssignments.some(a => a.id === g.assignmentId));
      const totalScore = studentGrades.reduce((sum, g) => sum + (g.score || 0), 0);

      return {
        student,
        countsByStatus,
        totalRecorded,
        presentCount,
        lateCount,
        absentCount,
        leaveCount,
        attendancePct,
        totalScore,
        attendedDates,
        attendedDatesFormatted,
        recordsByDate
      };
    });
  }, [classStudents, rangeRecords, grades, classAssignments, statuses]);

  // Filtered by search term
  const filteredReportData = useMemo(() => {
    if (!searchTerm.trim()) return studentReportData;
    const term = searchTerm.toLowerCase();
    return studentReportData.filter(d =>
      (d.student.name && d.student.name.toLowerCase().includes(term)) ||
      (d.student.studentNumber && String(d.student.studentNumber).includes(term)) ||
      (d.student.studentCode && String(d.student.studentCode).includes(term))
    );
  }, [studentReportData, searchTerm]);

  // Overall classroom stats across all statuses
  const classStatusTotals = useMemo(() => {
    const totals: Record<string, number> = {};
    statuses.forEach(st => {
      totals[st.code] = 0;
    });

    studentReportData.forEach(d => {
      statuses.forEach(st => {
        totals[st.code] = (totals[st.code] || 0) + (d.countsByStatus[st.code] || 0);
      });
    });

    return totals;
  }, [statuses, studentReportData]);

  // Export to Excel with ALL status columns and formatted attendance dates (15/ก.ย./69)
  const handleExportExcel = () => {
    const exportRows = studentReportData.map(d => {
      const row: Record<string, any> = {
        'เลขที่': d.student.studentNumber,
        'รหัสประจำตัว': d.student.studentCode || '-',
        'ชื่อ-นามสกุล': d.student.name,
        'วันที่เข้าเรียน (วัน/ด./ป.)': d.attendedDatesFormatted.join(', ') || 'ไม่มีข้อมูล',
        'เช็กทั้งหมด (วัน)': d.totalRecorded,
      };

      // Add each status count dynamically
      statuses.forEach(st => {
        row[`${st.label} (${st.code})`] = d.countsByStatus[st.code] || 0;
      });

      // Daily date columns with 15/ก.ย./69
      datesInRange.forEach(dateStr => {
        const thaiHeader = `วันที่ ${formatThaiSlashDate(dateStr)}`;
        const rec = d.recordsByDate[dateStr];
        row[thaiHeader] = rec ? rec.status : '-';
      });

      row['อัตราการเข้าเรียน (%)'] = `${d.attendancePct}%`;
      row['คะแนนสะสม'] = d.totalScore;
      row['คะแนนเต็ม'] = totalMaxScore;
      row['สถานะการประเมิน'] = d.attendancePct >= 80 ? 'ผ่านเกณฑ์' : 'เวลาเรียนไม่พอ';

      return row;
    });

    const worksheet = XLSX.utils.json_to_sheet(exportRows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'รายงานการเข้าเรียนทุกสถานะ');

    const fileName = `ArtRoll_Attendance_${currentClass?.name || 'Class'}_${startDate}_to_${endDate}.xlsx`;
    XLSX.writeFile(workbook, fileName);
    addNotification('ส่งออก Excel สำเร็จ', `ดาวน์โหลดไฟล์ ${fileName} เรียบร้อยแล้ว`, 'success');
  };

  // Print Handler (opens modal with print & PDF download)
  const handlePrint = () => {
    setShowPrintModal(true);
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Top Filter & Control Card (Hidden on Print) */}
      <div className="no-print starry-canvas-card rounded-3xl p-4 sm:p-6 border border-[#d4af37]/25 shadow-xl space-y-4">
        {/* Row 1: Title & School / Classroom Selector */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[#d4af37]/20">
          <div>
            <div className="flex items-center gap-2">
              <div className="p-2.5 rounded-2xl bg-gradient-to-br from-[#021810] to-[#062f20] border border-[#d4af37]/40 text-[#d4af37]">
                <FileText className="w-5 h-5 text-[#f3d375]" />
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-black text-[#fcfbf7] leading-tight">
                  รายงานการเข้าเรียน & สรุปทุกสถานะ
                </h2>
                <p className="text-xs text-gray-300 mt-0.5">
                  สรุปการมาเรียน ขาด หลบ ลา สาย และทุกสถานะที่ได้เช็ก ทั้งแบบรายห้องและรายคน
                </p>
              </div>
            </div>
          </div>

          {/* School & Classroom Quick Selectors */}
          <div className="flex items-center flex-wrap gap-2">
            {/* School Selector */}
            <div className="flex items-center gap-1.5 bg-[#031810] border border-[#d4af37]/40 rounded-xl px-2.5 py-1.5 shadow-inner">
              <SchoolIcon className="w-4 h-4 text-[#d4af37] shrink-0" />
              <select
                value={selectedSchoolId}
                onChange={(e) => {
                  const newSchoolId = e.target.value;
                  setSelectedSchoolId(newSchoolId);
                  const matchingClasses = classRooms.filter(c => c.schoolId === newSchoolId);
                  if (matchingClasses.length > 0) {
                    setSelectedClassId(matchingClasses[0].id);
                  }
                }}
                className="bg-transparent text-[#f3d375] font-bold text-xs outline-none cursor-pointer max-w-[150px] sm:max-w-[200px] truncate"
                title="เลือกโรงเรียน"
              >
                {schools.map(s => (
                  <option key={s.id} value={s.id} className="bg-[#031810] text-white">
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Classroom Selector */}
            <div className="flex items-center gap-1.5 bg-[#031810] border border-[#d4af37]/40 rounded-xl px-2.5 py-1.5 shadow-inner">
              <span className="text-xs text-[#d4af37] font-semibold">ห้อง:</span>
              <select
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className="bg-transparent text-[#f3d375] font-bold text-xs outline-none cursor-pointer max-w-[140px] sm:max-w-[180px] truncate"
                title="เลือกห้องเรียน"
              >
                {currentSchoolClasses.map(c => (
                  <option key={c.id} value={c.id} className="bg-[#031810] text-white">
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Grade summary modal trigger */}
            <button
              onClick={() => setShowGradeSummaryModal(true)}
              className="px-3.5 py-2 bg-gradient-to-r from-[#10b981] via-[#059669] to-[#047857] text-white text-xs font-bold rounded-xl shadow-md hover:brightness-110 transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-[#f3d375]" /> ตารางคะแนน & สอบ
            </button>
          </div>
        </div>

        {/* Row 2: Date Filters & Display Mode Toggle & Export Buttons */}
        <div className="space-y-3 pt-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-bold text-[#d4af37]">เลือกเทอม / ปีการศึกษาด่วน:</span>
            <button
              type="button"
              onClick={() => {
                const currentYear = getAcademicYearFromDate(new Date().toISOString().split('T')[0]);
                const range = getAcademicYearDateRange(currentYear, '1');
                setStartDate(range.startDate);
                setEndDate(range.endDate);
              }}
              className="px-2.5 py-1 rounded-xl text-xs font-bold bg-[#032014] text-emerald-300 border border-emerald-500/30 hover:bg-emerald-950/60 transition-all cursor-pointer"
            >
              🌱 ภาคเรียนที่ 1
            </button>
            <button
              type="button"
              onClick={() => {
                const currentYear = getAcademicYearFromDate(new Date().toISOString().split('T')[0]);
                const range = getAcademicYearDateRange(currentYear, '2');
                setStartDate(range.startDate);
                setEndDate(range.endDate);
              }}
              className="px-2.5 py-1 rounded-xl text-xs font-bold bg-[#032014] text-emerald-300 border border-emerald-500/30 hover:bg-emerald-950/60 transition-all cursor-pointer"
            >
              🍁 ภาคเรียนที่ 2
            </button>
            <button
              type="button"
              onClick={() => {
                const currentYear = getAcademicYearFromDate(new Date().toISOString().split('T')[0]);
                const range = getAcademicYearDateRange(currentYear, 'all');
                setStartDate(range.startDate);
                setEndDate(range.endDate);
              }}
              className="px-2.5 py-1 rounded-xl text-xs font-black bg-gradient-to-r from-[#d4af37]/25 to-[#10b981]/25 text-[#f3d375] border border-[#d4af37]/40 hover:border-[#d4af37] transition-all cursor-pointer"
            >
              👑 รวม 1 ปีการศึกษา (เทอม 1 + 2)
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-[#d4af37] mb-1">ตั้งแต่วันที่:</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full bg-[#02140d] border border-[#d4af37]/30 focus:border-[#d4af37] rounded-xl px-3 py-2 text-xs text-[#fcfbf7] outline-none cursor-pointer"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#d4af37] mb-1">ถึงวันที่:</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full bg-[#02140d] border border-[#d4af37]/30 focus:border-[#d4af37] rounded-xl px-3 py-2 text-xs text-[#fcfbf7] outline-none cursor-pointer"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#10b981] mb-1">ชื่อรายงาน:</label>
              <input
                type="text"
                value={reportTitle}
                onChange={(e) => setReportTitle(e.target.value)}
                className="w-full bg-[#02140d] border border-[#10b981]/30 focus:border-[#d4af37] rounded-xl px-3 py-2 text-xs text-[#fcfbf7] outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#10b981] mb-1">ชื่อครูผู้สอน:</label>
              <input
                type="text"
                value={teacherName}
                onChange={(e) => setTeacherName(e.target.value)}
                className="w-full bg-[#02140d] border border-[#10b981]/30 focus:border-[#d4af37] rounded-xl px-3 py-2 text-xs text-[#fcfbf7] outline-none"
              />
            </div>

            <div className="flex flex-col justify-end gap-1.5">
              <span className="text-[11px] font-bold text-gray-300">ส่งออก / พิมพ์:</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleExportExcel}
                  className="flex-1 py-2 px-2 bg-white/[0.08] hover:bg-white/[0.15] text-white border border-white/20 text-xs font-bold rounded-xl shadow transition-all flex items-center justify-center gap-1 cursor-pointer active:scale-95"
                  title="ดาวน์โหลดไฟล์ Excel ทุกสถานะ"
                >
                  <Download className="w-3.5 h-3.5 text-emerald-400" /> Excel
                </button>
                <button
                  type="button"
                  onClick={() => setShowPrintModal(true)}
                  className="flex-1 py-2 px-2 bg-[#04281a] hover:bg-[#073d28] text-[#f3d375] border border-[#d4af37]/35 text-xs font-bold rounded-xl shadow transition-all flex items-center justify-center gap-1 cursor-pointer active:scale-95"
                  title="เปิดหน้าต่างดาวน์โหลด PDF ทางการ"
                >
                  <FileText className="w-3.5 h-3.5 text-[#f3d375]" /> PDF
                </button>
                <button
                  type="button"
                  onClick={handlePrint}
                  className="flex-1 py-2 px-2 bg-gradient-to-r from-[#d4af37] via-[#f3d375] to-[#c5a059] text-[#02130c] text-xs font-bold rounded-xl shadow-md transition-all flex items-center justify-center gap-1 cursor-pointer active:scale-95"
                  title="พิมพ์รายงาน A4"
                >
                  <Printer className="w-3.5 h-3.5" /> พิมพ์ A4
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Row 3: Class All Status Overview Pills */}
        <div className="pt-2 border-t border-[#d4af37]/15">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-[#d4af37] flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5" /> สรุปจำนวนครั้งทั้งหมดในห้อง (แยกตามทุกสถานะที่ได้เช็ก):
            </span>
            <span className="text-xs text-gray-300">
              นักเรียน {classStudents.length} คน | วันที่สอน {datesInRange.length} วัน
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-8 gap-2">
            {statuses.map(st => {
              const totalCount = classStatusTotals[st.code] || 0;
              return (
                <div
                  key={st.id}
                  className={`p-2 rounded-xl border flex flex-col justify-between ${st.bgColor}`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[11px] font-bold truncate">{st.label}</span>
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: st.color }}
                    />
                  </div>
                  <div className="mt-1 flex items-baseline justify-between">
                    <span className="text-lg font-black">{totalCount}</span>
                    <span className="text-[10px] opacity-75">ครั้ง</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Row 4: View Mode Switcher & Search Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
          {/* View Mode Toggle (แบบรายห้อง vs แบบรายวัน vs แบบรายคน) */}
          <div className="flex items-center p-1 bg-[#02140d] border border-[#d4af37]/30 rounded-2xl w-fit flex-wrap gap-1">
            <button
              onClick={() => setViewMode('class_table')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                viewMode === 'class_table'
                  ? 'bg-gradient-to-r from-[#d4af37] to-[#e5c158] text-[#02130c] shadow-md font-black'
                  : 'text-gray-300 hover:text-white'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>สรุปแบบรายห้อง (ตารางทุกสถานะ)</span>
            </button>
            <button
              onClick={() => setViewMode('daily_matrix')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                viewMode === 'daily_matrix'
                  ? 'bg-gradient-to-r from-[#d4af37] to-[#e5c158] text-[#02130c] shadow-md font-black'
                  : 'text-gray-300 hover:text-white'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>ตารางเช็กชื่อรายวัน (ระบุวันที่ 15/ก.ย./69)</span>
            </button>
            <button
              onClick={() => setViewMode('student_cards')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                viewMode === 'student_cards'
                  ? 'bg-gradient-to-r from-[#d4af37] to-[#e5c158] text-[#02130c] shadow-md font-black'
                  : 'text-gray-300 hover:text-white'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>สรุปแบบรายคน (ดูประวัติรายคน)</span>
            </button>
          </div>

          {/* Search bar */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#d4af37] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="ค้นหาชื่อ หรือเลขที่..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full sm:w-64 bg-[#02140d] border border-[#d4af37]/30 focus:border-[#d4af37] rounded-xl pl-8 pr-3 py-1.5 text-xs text-[#fcfbf7] outline-none"
            />
          </div>
        </div>
      </div>

      {/* VIEW 1: CLASSROOM TABLE VIEW (Also Printable A4 Document) */}
      {viewMode === 'class_table' && (
        <div className="bg-white text-gray-900 rounded-3xl p-4 sm:p-8 shadow-2xl border border-gray-200 print-a4-page">
          {/* Quick Toolbar above Table (Hidden on Print) */}
          <div className="no-print flex flex-wrap items-center justify-between gap-2 pb-3 mb-4 border-b border-gray-200">
            <span className="text-xs font-bold text-gray-600 flex items-center gap-1.5">
              <FileSpreadsheet className="w-4 h-4 text-emerald-600" /> ตารางสรุปเวลาเรียนทุกสถานะ ({filteredReportData.length} คน)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExportExcel}
                className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs font-bold rounded-xl border border-gray-300 transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
                title="ส่งออกเป็น Excel"
              >
                <Download className="w-3.5 h-3.5 text-emerald-600" /> ส่งออก Excel
              </button>
              <button
                type="button"
                onClick={handlePrint}
                className="px-3.5 py-1.5 bg-gradient-to-r from-[#d4af37] to-[#e5c158] hover:brightness-105 text-[#02130c] text-xs font-black rounded-xl shadow transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
                title="เปิดหน้าต่างพิมพ์ A4 หรือดาวน์โหลดเป็น PDF"
              >
                <Printer className="w-3.5 h-3.5" /> พิมพ์ A4 / ส่งออก PDF
              </button>
            </div>
          </div>

          {/* Document Header */}
          <div className="text-center pb-5 border-b-2 border-gray-800">
            <h2 className="text-lg sm:text-2xl font-black text-gray-900">{reportTitle}</h2>
            <p className="text-xs sm:text-sm font-semibold text-gray-700 mt-1">
              โรงเรียน {currentSchool?.name || '-'} | ห้องเรียน {currentClass?.name || '-'}
            </p>
            <p className="text-[11px] sm:text-xs text-gray-500 mt-0.5">
              ช่วงเวลาที่ประเมิน: <span className="font-bold text-gray-800">{formatThaiSlashDate(startDate)}</span> ถึง <span className="font-bold text-gray-800">{formatThaiSlashDate(endDate)}</span> (รวม {datesInRange.length} วันที่มีการสอน | เช็กแล้ว {rangeRecords.length} บันทึก)
            </p>
          </div>

          {/* Report Content Table with ALL statuses + Attended Dates Column */}
          <div className="mt-5 overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-emerald-950 text-white font-bold">
                  <th className="py-2.5 px-2 border border-emerald-900 text-center whitespace-nowrap">เลขที่</th>
                  <th className="py-2.5 px-2 border border-emerald-900 whitespace-nowrap">รหัส</th>
                  <th className="py-2.5 px-3 border border-emerald-900 whitespace-nowrap min-w-[140px]">ชื่อ-นามสกุล</th>
                  <th className="py-2.5 px-3 border border-emerald-900 text-left whitespace-nowrap min-w-[180px]">วันที่เข้าเรียน (วัน/ด./ป.)</th>
                  
                  {/* Dynamic Status Columns for every status */}
                  {statuses.map(st => (
                    <th
                      key={st.id}
                      className="py-2 px-2 border border-emerald-900 text-center whitespace-nowrap"
                      title={st.label}
                    >
                      {st.code}
                    </th>
                  ))}

                  <th className="py-2.5 px-2 border border-emerald-900 text-center whitespace-nowrap">% เข้าเรียน</th>
                  <th className="py-2.5 px-2.5 border border-emerald-900 text-right whitespace-nowrap">คะแนนรวม</th>
                  <th className="py-2.5 px-2.5 border border-emerald-900 text-center whitespace-nowrap">ผลประเมิน</th>
                  <th className="no-print py-2.5 px-2.5 border border-emerald-900 text-center whitespace-nowrap">ดูรายคน</th>
                </tr>
              </thead>
              <tbody>
                {filteredReportData.map((d, idx) => (
                  <tr key={d.student.id} className={idx % 2 === 0 ? 'bg-gray-50' : 'bg-white hover:bg-emerald-50/50'}>
                    <td className="py-2 px-2 border border-gray-300 text-center font-bold text-gray-800">{d.student.studentNumber}</td>
                    <td className="py-2 px-2 border border-gray-300 font-mono text-gray-600 text-[11px]">{d.student.studentCode || '-'}</td>
                    <td className="py-2 px-3 border border-gray-300 font-medium text-gray-900">
                      {d.student.name}
                    </td>

                    {/* Attended Dates in Thai Slash Format (e.g., 15/ก.ย./69) */}
                    <td className="py-2 px-2.5 border border-gray-300 text-left">
                      {d.attendedDatesFormatted.length > 0 ? (
                        <div className="flex flex-wrap gap-1 max-w-[240px]">
                          {d.attendedDatesFormatted.map((dtStr, i) => (
                            <span
                              key={i}
                              className="inline-flex items-center px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-900 border border-emerald-300 text-[10.5px] font-bold shadow-xs whitespace-nowrap"
                              title={`เข้าเรียนวันที่ ${dtStr}`}
                            >
                              {dtStr}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-gray-400 text-[11px] italic">ไม่มีข้อมูลเข้าเรียน</span>
                      )}
                    </td>

                    {/* Dynamic Counts for each status */}
                    {statuses.map(st => {
                      const count = d.countsByStatus[st.code] || 0;
                      return (
                        <td
                          key={st.id}
                          className={`py-2 px-2 border border-gray-300 text-center font-bold ${
                            count > 0 ? 'text-gray-900' : 'text-gray-300'
                          }`}
                        >
                          {count}
                        </td>
                      );
                    })}

                    <td className="py-2 px-2 border border-gray-300 text-center font-bold text-gray-900">
                      <span className={d.attendancePct >= 80 ? 'text-emerald-700' : 'text-rose-600'}>
                        {d.attendancePct}%
                      </span>
                    </td>
                    <td className="py-2 px-2.5 border border-gray-300 text-right font-bold text-amber-900">
                      {d.totalScore} / {totalMaxScore}
                    </td>
                    <td className="py-2 px-2.5 border border-gray-300 text-center font-semibold text-[11px]">
                      {d.attendancePct >= 80 ? (
                        <span className="text-emerald-700">ผ่านเกณฑ์</span>
                      ) : (
                        <span className="text-rose-600 font-bold">เวลาเรียนไม่พอ</span>
                      )}
                    </td>
                    <td className="no-print py-2 px-2 border border-gray-300 text-center">
                      <button
                        type="button"
                        onClick={() => setSelectedStudentForDetail(d.student)}
                        className="px-2 py-1 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-[11px] font-bold transition-all flex items-center gap-1 mx-auto cursor-pointer"
                        title="ดูสรุปทุกสถานะรายคน"
                      >
                        <Eye className="w-3 h-3" /> รายคน
                      </button>
                    </td>
                  </tr>
                ))}

                {/* Total Row */}
                <tr className="bg-gray-100 font-bold border-t-2 border-gray-800">
                  <td colSpan={4} className="py-2.5 px-3 border border-gray-300 text-right text-xs font-black text-gray-900">
                    รวมจำนวนครั้งทั้งห้อง:
                  </td>
                  {statuses.map(st => (
                    <td key={st.id} className="py-2.5 px-2 border border-gray-300 text-center font-black text-gray-900">
                      {classStatusTotals[st.code] || 0}
                    </td>
                  ))}
                  <td className="py-2.5 px-2 border border-gray-300 text-center font-black">-</td>
                  <td className="py-2.5 px-2.5 border border-gray-300 text-right font-black text-amber-900">-</td>
                  <td className="py-2.5 px-2.5 border border-gray-300 text-center font-black">-</td>
                  <td className="no-print py-2.5 px-2 border border-gray-300 text-center">-</td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Official Signatures footer */}
          <div className="mt-10 pt-5 grid grid-cols-2 gap-8 text-center text-xs text-gray-700">
            <div>
              <div className="w-48 border-b border-gray-400 mx-auto mb-2" />
              <p className="font-semibold">({teacherName})</p>
              <p className="text-gray-500">ครูผู้สอนวิชาศิลปะ</p>
            </div>

            <div>
              <div className="w-48 border-b border-gray-400 mx-auto mb-2" />
              <p className="font-semibold">(..........................................................)</p>
              <p className="text-gray-500">หัวหน้าฝ่ายวิชาการ / ผู้อำนวยการ</p>
            </div>
          </div>
        </div>
      )}

      {/* VIEW 2: DAILY MATRIX VIEW (ตารางเช็กชื่อรายวัน ระบุวันที่ 15/ก.ย./69) */}
      {viewMode === 'daily_matrix' && (
        <div className="bg-white text-gray-900 rounded-3xl p-4 sm:p-8 shadow-2xl border border-gray-200 print-a4-page">
          {/* Quick Toolbar above Table */}
          <div className="no-print flex flex-wrap items-center justify-between gap-2 pb-3 mb-4 border-b border-gray-200">
            <span className="text-xs font-bold text-gray-600 flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-emerald-600" /> ตารางเช็กชื่อรายวันแบบระบุวันที่ ({datesInRange.length} วันที่มีการสอน | {filteredReportData.length} คน)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExportExcel}
                className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs font-bold rounded-xl border border-gray-300 transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
                title="ส่งออกเป็น Excel พร้อมคอลัมน์วันที่"
              >
                <Download className="w-3.5 h-3.5 text-emerald-600" /> ส่งออก Excel
              </button>
              <button
                type="button"
                onClick={handlePrint}
                className="px-3.5 py-1.5 bg-gradient-to-r from-[#d4af37] to-[#e5c158] hover:brightness-105 text-[#02130c] text-xs font-black rounded-xl shadow transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
                title="เปิดหน้าต่างพิมพ์ A4 หรือดาวน์โหลดเป็น PDF"
              >
                <Printer className="w-3.5 h-3.5" /> พิมพ์ A4 / ส่งออก PDF
              </button>
            </div>
          </div>

          {/* Document Header */}
          <div className="text-center pb-5 border-b-2 border-gray-800">
            <h2 className="text-lg sm:text-2xl font-black text-gray-900">{reportTitle} (รายวัน)</h2>
            <p className="text-xs sm:text-sm font-semibold text-gray-700 mt-1">
              โรงเรียน {currentSchool?.name || '-'} | ห้องเรียน {currentClass?.name || '-'}
            </p>
            <p className="text-[11px] sm:text-xs text-gray-500 mt-0.5">
              ช่วงเวลาที่ประเมิน: <span className="font-bold text-gray-800">{formatThaiSlashDate(startDate)}</span> ถึง <span className="font-bold text-gray-800">{formatThaiSlashDate(endDate)}</span> (รวม {datesInRange.length} วันที่มีการสอน | เช็กแล้ว {rangeRecords.length} บันทึก)
            </p>
          </div>

          {/* Daily Matrix Table */}
          <div className="mt-5 overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-emerald-950 text-white font-bold">
                  <th className="py-2 px-2 border border-emerald-900 text-center whitespace-nowrap w-8">เลขที่</th>
                  <th className="py-2 px-2 border border-emerald-900 whitespace-nowrap w-14">รหัส</th>
                  <th className="py-2 px-3 border border-emerald-900 whitespace-nowrap min-w-[130px]">ชื่อ-นามสกุล</th>
                  
                  {/* Attended Dates Column (วัน/ด./ป.) */}
                  <th className="py-2 px-3 border border-emerald-900 text-left whitespace-nowrap min-w-[170px] bg-emerald-900 text-amber-200">
                    <div>วันที่เข้าเรียน (วัน/ด./ป.)</div>
                    <div className="text-[9.5px] font-normal text-gray-300">ระบุวันเข้าเรียนรูปแบบทับ</div>
                  </th>

                  {/* Daily Date Columns formatted as 15/ก.ย./69 with VERTICAL orientation */}
                  {datesInRange.length > 0 ? (
                    datesInRange.map(dateStr => {
                      const dayOfWeek = getThaiDayOfWeek(dateStr);
                      return (
                        <th
                          key={dateStr}
                          className="border border-emerald-900 text-center whitespace-nowrap bg-emerald-900 text-amber-200 align-bottom p-0 w-8 min-w-[34px] max-w-[36px]"
                          style={{ height: '112px', backgroundColor: '#064e3b', color: '#ffffff', padding: 0 }}
                          title={`วันที่ ${formatThaiFullDate(dateStr)} (${dateStr})`}
                        >
                          <div
                            style={{
                              display: 'flex',
                              flexDirection: 'column',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              height: '112px',
                              width: '100%',
                              padding: '4px 0',
                              overflow: 'hidden'
                            }}
                          >
                            <span style={{ fontSize: '10px', fontWeight: 700, color: '#6ee7b7', lineHeight: 1 }}>
                              {dayOfWeek}
                            </span>
                            <div
                              style={{
                                height: '86px',
                                width: '100%',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                position: 'relative'
                              }}
                            >
                              <span
                                style={{
                                  display: 'inline-block',
                                  transform: 'rotate(-90deg)',
                                  transformOrigin: 'center center',
                                  whiteSpace: 'nowrap',
                                  fontSize: '11px',
                                  fontWeight: 800,
                                  color: '#ffffff',
                                  letterSpacing: '-0.2px',
                                  userSelect: 'none'
                                }}
                              >
                                {formatThaiSlashDate(dateStr)}
                              </span>
                            </div>
                          </div>
                        </th>
                      );
                    })
                  ) : (
                    <th className="py-2 px-3 border border-emerald-900 text-center text-gray-300">
                      ไม่มีวันที่บันทึกในช่วงนี้
                    </th>
                  )}

                  <th className="py-2.5 px-2 border border-emerald-900 text-center whitespace-nowrap bg-emerald-800 text-white">มา</th>
                  <th className="py-2.5 px-2 border border-emerald-900 text-center whitespace-nowrap bg-rose-900 text-white">ขาด</th>
                  <th className="py-2.5 px-2 border border-emerald-900 text-center whitespace-nowrap bg-amber-900 text-white">ลา/สาย</th>
                  <th className="py-2.5 px-2 border border-emerald-900 text-center whitespace-nowrap">% เข้าเรียน</th>
                  <th className="no-print py-2.5 px-2.5 border border-emerald-900 text-center whitespace-nowrap">ดูรายคน</th>
                </tr>
              </thead>
              <tbody>
                {filteredReportData.map((d, idx) => (
                  <tr key={d.student.id} className={idx % 2 === 0 ? 'bg-gray-50' : 'bg-white hover:bg-emerald-50/50'}>
                    <td className="py-2 px-2 border border-gray-300 text-center font-bold text-gray-800">{d.student.studentNumber}</td>
                    <td className="py-2 px-2 border border-gray-300 font-mono text-gray-600 text-[11px]">{d.student.studentCode || '-'}</td>
                    <td className="py-2 px-3 border border-gray-300 font-medium text-gray-900">{d.student.name}</td>

                    {/* Attended Dates Column with badges */}
                    <td className="py-1.5 px-2.5 border border-gray-300 text-left">
                      {d.attendedDatesFormatted.length > 0 ? (
                        <div className="flex flex-wrap gap-1 max-w-[240px]">
                          {d.attendedDatesFormatted.map((dtStr, i) => (
                            <span
                              key={i}
                              className="inline-block px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-950 border border-emerald-300 text-[10px] font-bold shadow-xs whitespace-nowrap"
                            >
                              {dtStr}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-gray-400 text-[11px] italic">ไม่มีข้อมูล</span>
                      )}
                    </td>

                    {/* Status badges for each date */}
                    {datesInRange.length > 0 ? (
                      datesInRange.map(dateStr => {
                        const rec = d.recordsByDate[dateStr];
                        const st = rec ? statuses.find(s => s.code === rec.status) : null;
                        const statusText = rec?.status || '-';
                        return (
                          <td
                            key={dateStr}
                            className="py-1.5 px-0.5 border border-gray-300 text-center w-8 min-w-[32px]"
                          >
                            {rec ? (
                              <span
                                className={`inline-block px-1 py-0.5 rounded text-[10px] font-black ${
                                  st?.bgColor || 'bg-gray-100 text-gray-800'
                                }`}
                                title={`${formatThaiSlashDate(dateStr)}: ${st?.label || statusText}${rec.note ? ` (${rec.note})` : ''}`}
                              >
                                {statusText}
                              </span>
                            ) : (
                              <span className="text-gray-300 text-[10px]">-</span>
                            )}
                          </td>
                        );
                      })
                    ) : (
                      <td className="py-2 px-2 border border-gray-300 text-center text-gray-400 italic text-[11px]">
                        -
                      </td>
                    )}

                    <td className="py-2 px-2 border border-gray-300 text-center font-bold text-emerald-700">{d.presentCount}</td>
                    <td className="py-2 px-2 border border-gray-300 text-center font-bold text-rose-600">{d.absentCount}</td>
                    <td className="py-2 px-2 border border-gray-300 text-center font-bold text-amber-700">{d.leaveCount + d.lateCount}</td>
                    <td className="py-2 px-2 border border-gray-300 text-center font-bold text-gray-900">
                      <span className={d.attendancePct >= 80 ? 'text-emerald-700' : 'text-rose-600'}>
                        {d.attendancePct}%
                      </span>
                    </td>
                    <td className="no-print py-2 px-2 border border-gray-300 text-center">
                      <button
                        type="button"
                        onClick={() => setSelectedStudentForDetail(d.student)}
                        className="px-2 py-1 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-[11px] font-bold transition-all flex items-center gap-1 mx-auto cursor-pointer"
                        title="ดูสรุปทุกสถานะรายคน"
                      >
                        <Eye className="w-3 h-3" /> รายคน
                      </button>
                    </td>
                  </tr>
                ))}

                {/* Daily Total Row: Count students present on each date (ดูรวมเป็นห้องได้) */}
                {datesInRange.length > 0 && (
                  <tr className="bg-gray-100 font-bold border-t-2 border-gray-800">
                    <td colSpan={4} className="py-2.5 px-3 border border-gray-300 text-right text-xs font-black text-gray-900">
                      รวมนักเรียนเข้าเรียน (มา/ซ้อม/On Hand):
                    </td>
                    {datesInRange.map(dateStr => {
                      const presentCountOnDate = filteredReportData.filter(d => {
                        const rec = d.recordsByDate[dateStr];
                        return rec && (rec.status === 'มา' || rec.status === 'ซ้อม' || rec.status === 'On Hand');
                      }).length;
                      return (
                        <td key={dateStr} className="py-2 px-0.5 border border-gray-300 text-center font-black text-emerald-800 text-[10.5px]">
                          {presentCountOnDate}
                        </td>
                      );
                    })}
                    <td colSpan={5} className="py-2 px-2 border border-gray-300 text-center text-gray-500">-</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Official Signatures footer */}
          <div className="mt-10 pt-5 grid grid-cols-2 gap-8 text-center text-xs text-gray-700">
            <div>
              <div className="w-48 border-b border-gray-400 mx-auto mb-2" />
              <p className="font-semibold">({teacherName})</p>
              <p className="text-gray-500">ครูผู้สอนวิชาศิลปะ</p>
            </div>

            <div>
              <div className="w-48 border-b border-gray-400 mx-auto mb-2" />
              <p className="font-semibold">(..........................................................)</p>
              <p className="text-gray-500">หัวหน้าฝ่ายวิชาการ / ผู้อำนวยการ</p>
            </div>
          </div>
        </div>
      )}

      {/* VIEW 3: INDIVIDUAL STUDENT CARDS VIEW (แบบรายคน) */}
      {viewMode === 'student_cards' && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
            {filteredReportData.map(d => (
              <div
                key={d.student.id}
                className="starry-canvas-card rounded-3xl p-4 border border-[#d4af37]/25 shadow-lg hover:border-[#d4af37]/60 transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-white/10">
                    <div className="flex items-center gap-2">
                      <span className="w-8 h-8 rounded-xl bg-[#d4af37]/20 border border-[#d4af37]/40 flex items-center justify-center text-[#f3d375] font-black text-xs shrink-0">
                        {d.student.studentNumber}
                      </span>
                      <div>
                        <h4 className="font-bold text-sm text-white leading-tight">
                          {d.student.name}
                        </h4>
                        <span className="text-[11px] text-gray-400 font-mono">
                          {d.student.studentCode || 'ไม่มีรหัส'}
                        </span>
                      </div>
                    </div>
                    <span className={`px-2 py-0.5 rounded-lg text-xs font-black border ${
                      d.attendancePct >= 80
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                        : 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                    }`}>
                      {d.attendancePct}%
                    </span>
                  </div>

                  {/* Summary of ALL statuses for this student */}
                  <div className="mt-3 space-y-1.5">
                    <span className="text-[11px] font-bold text-[#d4af37]">สรุปสถานะการเข้าเรียน:</span>
                    <div className="grid grid-cols-4 gap-1.5">
                      {statuses.map(st => {
                        const count = d.countsByStatus[st.code] || 0;
                        return (
                          <div
                            key={st.id}
                            className={`p-1.5 rounded-xl border text-center ${st.bgColor}`}
                          >
                            <p className="text-[10px] font-bold truncate opacity-80">{st.code}</p>
                            <p className="text-xs font-black">{count} <span className="text-[9px] font-normal">วัน</span></p>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Dates of Attendance in Thai Slash Format */}
                  <div className="mt-3 space-y-1">
                    <span className="text-[11px] font-bold text-[#d4af37]">วันที่เข้าเรียน (วัน/ด./ป.):</span>
                    {d.attendedDatesFormatted.length > 0 ? (
                      <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto pr-1">
                        {d.attendedDatesFormatted.map((dtStr, idx) => (
                          <span
                            key={idx}
                            className="px-1.5 py-0.5 rounded-lg bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-bold text-[10px]"
                          >
                            {dtStr}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[11px] text-gray-400 italic">ไม่มีข้อมูลการเข้าเรียนในช่วงเวลานี้</p>
                    )}
                  </div>

                  <div className="mt-3 pt-2 border-t border-white/10 flex items-center justify-between text-xs">
                    <span className="text-gray-400">เช็กทั้งหมด: <strong className="text-white">{d.totalRecorded}</strong> วัน</span>
                    <span className="text-[#f3d375] font-bold">คะแนน: {d.totalScore}/{totalMaxScore}</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedStudentForDetail(d.student)}
                  className="mt-3 w-full py-2 px-3 rounded-xl bg-gradient-to-r from-[#d4af37]/20 via-[#10b981]/20 to-[#d4af37]/20 hover:from-[#d4af37]/30 hover:to-[#10b981]/30 border border-[#d4af37]/40 text-[#fcfbf7] font-bold text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
                >
                  <Eye className="w-3.5 h-3.5 text-[#f3d375]" />
                  <span>ดูรายละเอียดประวัติรายคน</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* STUDENT DETAILED ATTENDANCE MODAL */}
      <StudentAttendanceDetailModal
        isOpen={Boolean(selectedStudentForDetail)}
        onClose={() => setSelectedStudentForDetail(null)}
        student={selectedStudentForDetail}
        records={rangeRecords}
        statuses={statuses}
        schoolName={currentSchool?.name}
        className={currentClass?.name}
        startDate={startDate}
        endDate={endDate}
      />

      {/* GRADE & SUBMISSION SUMMARY MODAL */}
      <GradeSummaryModal
        isOpen={showGradeSummaryModal}
        onClose={() => setShowGradeSummaryModal(false)}
      />

      {/* A4 PRINT & PDF PREVIEW MODAL */}
      <AttendanceReportPrintModal
        isOpen={showPrintModal}
        onClose={() => setShowPrintModal(false)}
        reportTitle={reportTitle}
        teacherName={teacherName}
        schoolName={currentSchool?.name}
        className={currentClass?.name}
        startDate={startDate}
        endDate={endDate}
        datesInRange={datesInRange}
        studentReportData={studentReportData}
        statuses={statuses}
        classStatusTotals={classStatusTotals}
        totalMaxScore={totalMaxScore}
      />
    </div>
  );
};
