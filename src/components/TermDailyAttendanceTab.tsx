import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { Student } from '../types';
import { exportElementToPdf } from '../utils/pdfExport';
import {
  formatThaiSlashDate,
  formatThaiFullDate,
  getThaiDayOfWeek,
  getThaiDateComponents,
  getAcademicYearDateRange,
  getAcademicYearFromDate,
  getTermFromDate
} from '../utils/dateUtils';
import {
  Calendar,
  School as SchoolIcon,
  Download,
  Printer,
  Search,
  Filter,
  Users,
  CheckCircle2,
  AlertTriangle,
  Award,
  Clock,
  Layers,
  Sparkles,
  ChevronRight,
  Eye,
  ArrowUpDown,
  BookOpen,
  CalendarDays,
  Copy,
  Check,
  RotateCw,
  Plus,
  Trash2,
  Edit2,
  FileSpreadsheet,
  FileText,
  Settings2,
  X
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { StudentAttendanceDetailModal } from './StudentAttendanceDetailModal';

export const TermDailyAttendanceTab: React.FC = () => {
  const {
    students,
    attendanceRecords,
    selectedSchoolId,
    selectedClassId,
    setSelectedSchoolId,
    setSelectedClassId,
    schools,
    classRooms,
    statuses,
    addNotification
  } = useApp();

  // Academic Year selection (e.g., 2569, 2568, 2567)
  const currentBeYear = useMemo(() => {
    return getAcademicYearFromDate(new Date().toISOString().split('T')[0]);
  }, []);

  // Persistent list of academic years with localStorage
  const [academicYears, setAcademicYears] = useState<number[]>(() => {
    try {
      const saved = localStorage.getItem('artroll_academic_years');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map((y: any) => Number(y)).filter((y: number) => !isNaN(y) && y >= 2400 && y <= 2700).sort((a: number, b: number) => b - a);
        }
      }
    } catch (e) {
      console.warn('Error reading academic years:', e);
    }
    const be = getAcademicYearFromDate(new Date().toISOString().split('T')[0]);
    return [be + 2, be + 1, be, be - 1, be - 2];
  });

  const [selectedAcademicYear, setSelectedAcademicYear] = useState<number>(currentBeYear);
  const [showYearManageModal, setShowYearManageModal] = useState(false);
  const [newYearInput, setNewYearInput] = useState('');
  const [editingYear, setEditingYear] = useState<{ original: number; value: string } | null>(null);
  const [directYearInput, setDirectYearInput] = useState('');
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const printTableRef = useRef<HTMLDivElement>(null);

  // Helper to save academic years
  const saveAcademicYears = (years: number[]) => {
    const uniqueSorted = Array.from(new Set(years.map(y => Number(y)).filter(y => !isNaN(y) && y >= 2400 && y <= 2700))).sort((a, b) => b - a);
    setAcademicYears(uniqueSorted);
    try {
      localStorage.setItem('artroll_academic_years', JSON.stringify(uniqueSorted));
    } catch (e) {
      console.warn('Error saving academic years:', e);
    }
  };

  // Add academic year
  const handleAddAcademicYear = (yearToAdd: number) => {
    if (isNaN(yearToAdd) || yearToAdd < 2400 || yearToAdd > 2700) {
      addNotification('ปีการศึกษาไม่ถูกต้อง', 'กรุณาระบุปี พ.ศ. ระหว่าง 2400 - 2700 เช่น 2570', 'warning');
      return;
    }
    if (academicYears.includes(yearToAdd)) {
      setSelectedAcademicYear(yearToAdd);
      addNotification('เลือกปีการศึกษาแล้ว', `สลับไปยังปีการศึกษา ${yearToAdd} เรียบร้อยแล้ว`, 'info');
      return;
    }
    const updated = [yearToAdd, ...academicYears];
    saveAcademicYears(updated);
    setSelectedAcademicYear(yearToAdd);
    setNewYearInput('');
    addNotification('เพิ่มปีการศึกษาสำเร็จ', `เพิ่มปีการศึกษา ${yearToAdd} และเลือกใช้งานแล้ว`, 'success');
  };

  // Save edited academic year
  const handleSaveEditYear = (originalYear: number, newYearVal: number) => {
    if (isNaN(newYearVal) || newYearVal < 2400 || newYearVal > 2700) {
      addNotification('ปีการศึกษาไม่ถูกต้อง', 'กรุณาระบุปี พ.ศ. ระหว่าง 2400 - 2700 เช่น 2570', 'warning');
      return;
    }
    if (newYearVal !== originalYear && academicYears.includes(newYearVal)) {
      addNotification('มีปีนี้อยู่แล้ว', `ปีการศึกษา ${newYearVal} มีอยู่ในรายการแล้ว`, 'warning');
      return;
    }
    const updated = academicYears.map(y => y === originalYear ? newYearVal : y);
    saveAcademicYears(updated);
    if (selectedAcademicYear === originalYear) {
      setSelectedAcademicYear(newYearVal);
    }
    setEditingYear(null);
    addNotification('แก้ไขปีการศึกษาสำเร็จ', `แก้ไขเป็นปีการศึกษา ${newYearVal} เรียบร้อยแล้ว`, 'success');
  };

  // Delete academic year
  const handleDeleteAcademicYear = (yearToDelete: number) => {
    if (academicYears.length <= 1) {
      addNotification('ไม่สามารถลบได้', 'ต้องมีปีการศึกษาในระบบอย่างน้อย 1 ปี', 'warning');
      return;
    }
    const updated = academicYears.filter(y => y !== yearToDelete);
    saveAcademicYears(updated);
    if (selectedAcademicYear === yearToDelete) {
      setSelectedAcademicYear(updated[0]);
    }
    addNotification('ลบปีการศึกษาแล้ว', `ลบปีการศึกษา ${yearToDelete} ออกจากระบบเรียบร้อยแล้ว`, 'info');
  };
  // Term filter: '1' (เทอม 1), '2' (เทอม 2), 'all' (รวม 1 ปีการศึกษา), 'compare' (เปรียบเทียบ เทอม 1 vs เทอม 2 vs ปี), 'custom'
  const [termFilter, setTermFilter] = useState<'1' | '2' | 'all' | 'compare' | 'custom'>('1');
  
  // Custom Date Range fallback
  const defaultTerm1Range = useMemo(() => getAcademicYearDateRange(currentBeYear, '1'), [currentBeYear]);
  const [customStartDate, setCustomStartDate] = useState(defaultTerm1Range.startDate);
  const [customEndDate, setCustomEndDate] = useState(defaultTerm1Range.endDate);

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedStudentForDetail, setSelectedStudentForDetail] = useState<Student | null>(null);
  const [copiedStudentId, setCopiedStudentId] = useState<string | null>(null);
  const [teacherName, setTeacherName] = useState('ครูผู้สอนวิชาศิลปะ');
  const [principalName, setPrincipalName] = useState('หัวหน้าฝ่ายวิชาการ / ผู้อำนวยการ');
  const [compactColumnWidth, setCompactColumnWidth] = useState(true);
  // View mode: 'only-dates' (เน้นเฉพาะวันที่เข้าเรียนตามที่ผู้ใช้ต้องการ) vs 'full' (แสดงสรุปผลด้วย)
  const [viewMode, setViewMode] = useState<'only-dates' | 'full'>('only-dates');
  const [showStudentCode, setShowStudentCode] = useState<boolean>(false);

  // Compute effective date range based on term selection
  const effectiveRange = useMemo(() => {
    if (termFilter === '1') {
      return getAcademicYearDateRange(selectedAcademicYear, '1');
    } else if (termFilter === '2') {
      return getAcademicYearDateRange(selectedAcademicYear, '2');
    } else if (termFilter === 'all' || termFilter === 'compare') {
      return getAcademicYearDateRange(selectedAcademicYear, 'all');
    } else {
      return { startDate: customStartDate, endDate: customEndDate };
    }
  }, [termFilter, selectedAcademicYear, customStartDate, customEndDate]);

  // Current School & Class
  const currentSchool = schools.find(s => s.id === selectedSchoolId);
  const currentClass = classRooms.find(c => c.id === selectedClassId);
  const currentSchoolClasses = classRooms.filter(c => c.schoolId === selectedSchoolId);

  // Students in selected class
  const classStudents = useMemo(() => {
    return students
      .filter(s => s.classId === selectedClassId)
      .sort((a, b) => (parseInt(a.studentNumber) || 0) - (parseInt(b.studentNumber) || 0));
  }, [students, selectedClassId]);

  // Attendance records in effective range
  const rangeRecords = useMemo(() => {
    return attendanceRecords.filter(r =>
      r.classId === selectedClassId &&
      r.date >= effectiveRange.startDate &&
      r.date <= effectiveRange.endDate
    );
  }, [attendanceRecords, selectedClassId, effectiveRange]);

  // Distinct dates in range sorted chronologically
  const datesInRange = useMemo(() => {
    const set = new Set(rangeRecords.map(r => r.date));
    return Array.from(set).sort();
  }, [rangeRecords]);

  // Term 1 & Term 2 distinct ranges for comparison mode
  const term1Range = useMemo(() => getAcademicYearDateRange(selectedAcademicYear, '1'), [selectedAcademicYear]);
  const term2Range = useMemo(() => getAcademicYearDateRange(selectedAcademicYear, '2'), [selectedAcademicYear]);

  // Aggregated data per student
  const studentData = useMemo(() => {
    return classStudents.map(student => {
      const studentRangeRecords = rangeRecords.filter(r => r.studentId === student.id);
      
      const countsByStatus: Record<string, number> = {};
      statuses.forEach(st => {
        countsByStatus[st.code] = 0;
      });

      const recordsByDate: Record<string, typeof rangeRecords[0]> = {};
      studentRangeRecords.forEach(r => {
        countsByStatus[r.status] = (countsByStatus[r.status] || 0) + 1;
        recordsByDate[r.date] = r;
      });

      // Attended records (มา, ซ้อม, On Hand)
      const attendedRecords = studentRangeRecords
        .filter(r => r.status === 'มา' || r.status === 'ซ้อม' || r.status === 'On Hand')
        .sort((a, b) => (a.date > b.date ? 1 : -1));

      const attendedDates = attendedRecords.map(r => r.date);
      const attendedDatesFormatted = attendedRecords.map(r => formatThaiSlashDate(r.date));

      const presentCount = (countsByStatus['มา'] || 0) + (countsByStatus['ซ้อม'] || 0) + (countsByStatus['On Hand'] || 0);
      const absentCount = (countsByStatus['ขาด'] || 0) + (countsByStatus['หลบ'] || 0);
      const lateCount = countsByStatus['สาย'] || 0;
      const leaveCount = (countsByStatus['ลา'] || 0) + (countsByStatus['ฝาก'] || 0);
      const totalRecorded = studentRangeRecords.length;
      const attendancePct = totalRecorded > 0 ? Math.round((presentCount / totalRecorded) * 100) : 0;

      // Stats specifically for Term 1
      const t1Records = attendanceRecords.filter(
        r => r.classId === selectedClassId && r.studentId === student.id && r.date >= term1Range.startDate && r.date <= term1Range.endDate
      );
      const t1Present = t1Records.filter(r => r.status === 'มา' || r.status === 'ซ้อม' || r.status === 'On Hand').length;
      const t1Total = t1Records.length;
      const t1Pct = t1Total > 0 ? Math.round((t1Present / t1Total) * 100) : 0;

      // Stats specifically for Term 2
      const t2Records = attendanceRecords.filter(
        r => r.classId === selectedClassId && r.studentId === student.id && r.date >= term2Range.startDate && r.date <= term2Range.endDate
      );
      const t2Present = t2Records.filter(r => r.status === 'มา' || r.status === 'ซ้อม' || r.status === 'On Hand').length;
      const t2Total = t2Records.length;
      const t2Pct = t2Total > 0 ? Math.round((t2Present / t2Total) * 100) : 0;

      // Full Academic Year stats (1 ปีการศึกษา)
      const yearRecords = attendanceRecords.filter(
        r => r.classId === selectedClassId && r.studentId === student.id && r.date >= term1Range.startDate && r.date <= term2Range.endDate
      );
      const yearPresent = yearRecords.filter(r => r.status === 'มา' || r.status === 'ซ้อม' || r.status === 'On Hand').length;
      const yearTotal = yearRecords.length;
      const yearPct = yearTotal > 0 ? Math.round((yearPresent / yearTotal) * 100) : 0;

      return {
        student,
        countsByStatus,
        recordsByDate,
        attendedDates,
        attendedDatesFormatted,
        presentCount,
        absentCount,
        lateCount,
        leaveCount,
        totalRecorded,
        attendancePct,
        // Term-specific metrics
        t1Present,
        t1Total,
        t1Pct,
        t2Present,
        t2Total,
        t2Pct,
        yearPresent,
        yearTotal,
        yearPct
      };
    });
  }, [classStudents, rangeRecords, statuses, attendanceRecords, selectedClassId, term1Range, term2Range]);

  // Filtered by Search Term
  const filteredStudents = useMemo(() => {
    if (!searchTerm.trim()) return studentData;
    const term = searchTerm.toLowerCase();
    return studentData.filter(d =>
      (d.student.name && d.student.name.toLowerCase().includes(term)) ||
      (d.student.studentNumber && String(d.student.studentNumber).includes(term)) ||
      (d.student.studentCode && String(d.student.studentCode).includes(term))
    );
  }, [studentData, searchTerm]);

  // CLASSROOM-LEVEL SUMMARY (ดูรวมเป็นห้องได้)
  const classroomSummary = useMemo(() => {
    const totalStudents = classStudents.length;
    const totalDates = datesInRange.length;
    const totalCheckIns = rangeRecords.length;

    let totalPresent = 0;
    let totalAbsent = 0;
    let totalLate = 0;
    let totalLeave = 0;
    let passedCriteriaCount = 0;

    studentData.forEach(d => {
      totalPresent += d.presentCount;
      totalAbsent += d.absentCount;
      totalLate += d.lateCount;
      totalLeave += d.leaveCount;
      if (d.attendancePct >= 80) {
        passedCriteriaCount++;
      }
    });

    const overallPct = totalCheckIns > 0 ? Math.round((totalPresent / totalCheckIns) * 100) : 0;

    // Daily count of present students for each date
    const presentByDate: Record<string, number> = {};
    datesInRange.forEach(dt => {
      const count = studentData.filter(d => {
        const rec = d.recordsByDate[dt];
        return rec && (rec.status === 'มา' || rec.status === 'ซ้อม' || rec.status === 'On Hand');
      }).length;
      presentByDate[dt] = count;
    });

    return {
      totalStudents,
      totalDates,
      totalCheckIns,
      totalPresent,
      totalAbsent,
      totalLate,
      totalLeave,
      passedCriteriaCount,
      overallPct,
      presentByDate
    };
  }, [classStudents, datesInRange, rangeRecords, studentData]);

  // Copy student's attended dates to clipboard
  const handleCopyAttendedDates = (studentId: string, dates: string[]) => {
    if (dates.length === 0) return;
    const text = dates.join(', ');
    navigator.clipboard.writeText(text);
    setCopiedStudentId(studentId);
    setTimeout(() => setCopiedStudentId(null), 2500);
  };

  // Export to Excel with vertical-compatible structure and Term / Year summary
  const handleExportExcel = () => {
    const termLabel =
      termFilter === '1'
        ? `ภาคเรียนที่ 1 ปีการศึกษา ${selectedAcademicYear}`
        : termFilter === '2'
        ? `ภาคเรียนที่ 2 ปีการศึกษา ${selectedAcademicYear}`
        : termFilter === 'all'
        ? `รวม 1 ปีการศึกษา ${selectedAcademicYear} (เทอม 1 + เทอม 2)`
        : termFilter === 'compare'
        ? `เปรียบเทียบเทอม 1-2 และรวมทั้งปีการศึกษา ${selectedAcademicYear}`
        : `ช่วงวันที่ ${formatThaiSlashDate(effectiveRange.startDate)} ถึง ${formatThaiSlashDate(effectiveRange.endDate)}`;

    const exportRows = studentData.map(d => {
      const row: Record<string, any> = {
        'เลขที่': d.student.studentNumber,
        'รหัสประจำตัว': d.student.studentCode || '-',
        'ชื่อ-นามสกุล': d.student.name,
        'วันที่เข้าเรียน (วัน/ด./ป.)': d.attendedDatesFormatted.join(', ') || 'ไม่มีข้อมูล',
        'มา (ครั้ง)': d.presentCount,
        'ขาด (ครั้ง)': d.absentCount,
        'ลา (ครั้ง)': d.leaveCount,
        'สาย (ครั้ง)': d.lateCount,
        'เช็กทั้งหมด (วัน)': d.totalRecorded,
        'อัตราเข้าเรียน (%)': `${d.attendancePct}%`,
        'เกณฑ์ 80%': d.attendancePct >= 80 ? 'ผ่าน' : 'ไม่ผ่าน (เวลาเรียนไม่พอ)',
      };

      // Add Term 1, Term 2, and 1 Year summary columns
      row[`เทอม 1 เข้าเรียน (วัน)`] = `${d.t1Present}/${d.t1Total}`;
      row[`เทอม 1 (%)`] = `${d.t1Pct}%`;
      row[`เทอม 2 เข้าเรียน (วัน)`] = `${d.t2Present}/${d.t2Total}`;
      row[`เทอม 2 (%)`] = `${d.t2Pct}%`;
      row[`รวม 1 ปีการศึกษา เข้าเรียน (วัน)`] = `${d.yearPresent}/${d.yearTotal}`;
      row[`รวม 1 ปีการศึกษา (%)`] = `${d.yearPct}%`;

      // Dynamic daily columns in Thai slash date format (e.g., 15/ก.ย./69)
      datesInRange.forEach(dt => {
        const header = `${formatThaiSlashDate(dt)}`;
        const rec = d.recordsByDate[dt];
        row[header] = rec ? rec.status : '-';
      });

      return row;
    });

    const worksheet = XLSX.utils.json_to_sheet(exportRows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'สถิติเวลาเรียนรายวันและเทอม');

    const fileName = `ArtRoll_DailyAttendance_${currentClass?.name || 'Class'}_${selectedAcademicYear}_${termFilter}.xlsx`;
    XLSX.writeFile(workbook, fileName);
    addNotification('ส่งออก Excel สำเร็จ', `ดาวน์โหลดไฟล์ ${fileName} เรียบร้อยแล้ว`, 'success');
  };

  // Direct PDF Export using html2canvas & jsPDF
  const handleExportPdf = async () => {
    const element = printTableRef.current;
    if (!element) return;

    try {
      setIsExportingPdf(true);
      addNotification('กำลังสร้าง PDF', 'กำลังประมวลผลสมุดบันทึกเวลาเรียนสำหรับดาวน์โหลด...', 'info');

      const fileName = `ArtRoll_สมุดบันทึกเวลาเรียน_${currentClass?.name || 'Class'}_${selectedAcademicYear}_${termFilter}.pdf`;

      await exportElementToPdf(element, {
        orientation: 'landscape',
        filename: fileName,
        title: `สมุดบันทึกเวลาเรียนรายวัน - ${currentSchool?.name || ''} - ${currentClass?.name || ''}`
      });

      addNotification('ส่งออก PDF สำเร็จ', `ดาวน์โหลดไฟล์ PDF ${fileName} เรียบร้อยแล้ว`, 'success');
    } catch (err) {
      console.error('PDF export failed:', err);
      addNotification('ไม่สามารถสร้าง PDF ได้โดยตรง', 'กำลังเปิดหน้าต่างพิมพ์สำหรับบันทึกเป็น PDF...', 'warning');
      window.print();
    } finally {
      setIsExportingPdf(false);
    }
  };

  // Browser Print
  const handlePrint = () => {
    try {
      window.print();
    } catch (e) {
      console.warn('Print error:', e);
    }
  };

  const getTermNameThai = () => {
    switch (termFilter) {
      case '1':
        return `ภาคเรียนที่ 1 ปีการศึกษา ${selectedAcademicYear}`;
      case '2':
        return `ภาคเรียนที่ 2 ปีการศึกษา ${selectedAcademicYear}`;
      case 'all':
        return `สรุปรวม 1 ปีการศึกษา ${selectedAcademicYear} (ภาคเรียนที่ 1 และ 2)`;
      case 'compare':
        return `สรุปเปรียบเทียบภาคเรียนที่ 1, 2 และรวมทั้งปีการศึกษา ${selectedAcademicYear}`;
      default:
        return `ช่วงวันที่ ${formatThaiSlashDate(effectiveRange.startDate)} ถึง ${formatThaiSlashDate(effectiveRange.endDate)}`;
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* SECTION 1: TOP MAIN HEADER & SELECTION PANEL */}
      <div className="no-print starry-canvas-card rounded-3xl p-4 sm:p-6 border border-[#d4af37]/25 shadow-2xl space-y-4">
        {/* Title and Badge */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[#d4af37]/20">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-2xl bg-gradient-to-br from-[#021810] to-[#0a3826] border border-[#d4af37]/45 text-[#d4af37] shadow-[0_0_15px_rgba(212,175,55,0.25)]">
              <CalendarDays className="w-6 h-6 text-[#f3d375]" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg sm:text-xl font-black text-white tracking-wide">
                  สมุดบันทึกเวลาเรียนรายวัน & รวมเทอม / 1 ปีการศึกษา
                </h2>
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#d4af37]/20 border border-[#d4af37]/40 text-[#f3d375] flex items-center gap-1">
                  <Sparkles className="w-3 h-3" /> สถิติ ปพ.5 สมบูรณ์
                </span>
              </div>
              <p className="text-xs text-gray-300 mt-1">
                ระบุวันที่เข้าเรียนรูปแบบทับ (15/ก.ย./69) หัวตารางแนวตั้งประหยัดพื้นที่ สรุปรวมรายเทอม 1, เทอม 2, 1 ปีการศึกษา และดูรวมเป็นห้องได้ครบถ้วน
              </p>
            </div>
          </div>

          {/* School & Class Selectors */}
          <div className="flex items-center flex-wrap gap-2">
            {/* School Selector */}
            <div className="flex items-center gap-1.5 bg-[#031810] border border-[#d4af37]/40 rounded-xl px-3 py-2 shadow-inner">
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
              >
                {schools.map(s => (
                  <option key={s.id} value={s.id} className="bg-[#031810] text-white">
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Class Selector */}
            <div className="flex items-center gap-1.5 bg-[#031810] border border-[#d4af37]/40 rounded-xl px-3 py-2 shadow-inner">
              <span className="text-xs text-[#d4af37] font-semibold">ห้อง:</span>
              <select
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className="bg-transparent text-[#f3d375] font-bold text-xs outline-none cursor-pointer max-w-[130px] sm:max-w-[170px] truncate"
              >
                {currentSchoolClasses.map(c => (
                  <option key={c.id} value={c.id} className="bg-[#031810] text-white">
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* SECTION 2: MAJOR CONTROLS - ACADEMIC YEAR & TERM TOGGLE */}
        <div className="bg-[#02140d] border border-[#d4af37]/25 rounded-2xl p-3 sm:p-4 space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            {/* Academic Year Selector with Add / Edit / Direct Input */}
            <div className="flex items-center flex-wrap gap-2">
              <span className="text-xs font-bold text-[#d4af37] flex items-center gap-1 shrink-0">
                <Calendar className="w-3.5 h-3.5" /> ปีการศึกษา:
              </span>
              
              {/* Year Pills from Dynamic State */}
              <div className="flex items-center flex-wrap gap-1">
                {academicYears.slice(0, 5).map(yr => (
                  <button
                    key={yr}
                    type="button"
                    onClick={() => setSelectedAcademicYear(yr)}
                    className={`px-2.5 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      selectedAcademicYear === yr
                        ? 'bg-gradient-to-r from-[#d4af37] via-[#f3d375] to-[#c5a059] text-[#02130c] shadow-md font-black scale-105'
                        : 'bg-[#032014] text-gray-300 hover:text-white border border-[#d4af37]/25'
                    }`}
                  >
                    {yr}
                  </button>
                ))}
              </div>

              {/* Direct Year Input */}
              <div className="flex items-center gap-1 bg-[#02140d] border border-[#d4af37]/35 rounded-xl px-2 py-0.5 shadow-inner">
                <span className="text-[10.5px] text-gray-400">พ.ศ.</span>
                <input
                  type="number"
                  placeholder="พิมพ์ปี..."
                  value={directYearInput}
                  onChange={(e) => setDirectYearInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && directYearInput) {
                      const yr = parseInt(directYearInput, 10);
                      if (yr >= 2400 && yr <= 2700) {
                        handleAddAcademicYear(yr);
                        setDirectYearInput('');
                      }
                    }
                  }}
                  className="w-16 bg-transparent text-xs font-bold text-[#f3d375] outline-none text-center"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (directYearInput) {
                      const yr = parseInt(directYearInput, 10);
                      if (yr >= 2400 && yr <= 2700) {
                        handleAddAcademicYear(yr);
                        setDirectYearInput('');
                      } else {
                        addNotification('ปีไม่ถูกต้อง', 'กรุณาระบุปี พ.ศ. เช่น 2570', 'warning');
                      }
                    }
                  }}
                  className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-[#d4af37] text-[#02130c] hover:brightness-110 cursor-pointer shadow active:scale-95"
                  title="พิมพ์และเลือกใช้ปีการศึกษานี้"
                >
                  เลือก
                </button>
              </div>

              {/* Manage / Add / Delete Years Button */}
              <button
                type="button"
                onClick={() => setShowYearManageModal(true)}
                className="px-2.5 py-1 bg-[#032417] hover:bg-[#053824] text-[#d4af37] hover:text-[#f3d375] border border-[#d4af37]/30 text-xs font-bold rounded-xl transition-all flex items-center gap-1 cursor-pointer active:scale-95 shadow-sm"
                title="จัดการปีการศึกษา: เพิ่ม พิมพ์ ลบ และแก้ไข"
              >
                <Settings2 className="w-3.5 h-3.5" />
                <span>จัดการ / เพิ่ม / ลบปี</span>
              </button>
            </div>

            {/* Quick Actions (Excel / PDF / Print) */}
            <div className="flex items-center flex-wrap gap-2">
              <button
                type="button"
                onClick={handleExportExcel}
                className="px-3 py-1.5 bg-[#04281a] hover:bg-[#073d28] text-white border border-emerald-500/40 text-xs font-bold rounded-xl shadow transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
                title="ดาวน์โหลดไฟล์ Excel พร้อมคอลัมน์วันที่เข้าเรียนและสรุปรายวัน"
              >
                <Download className="w-3.5 h-3.5 text-emerald-400" /> ส่งออก Excel
              </button>
              <button
                type="button"
                onClick={handleExportPdf}
                disabled={isExportingPdf}
                className="px-3 py-1.5 bg-[#04281a] hover:bg-[#073d28] text-[#f3d375] border border-[#d4af37]/40 text-xs font-bold rounded-xl shadow transition-all flex items-center gap-1.5 cursor-pointer active:scale-95 disabled:opacity-50"
                title="สร้างและดาวน์โหลดไฟล์เอกสาร PDF (.pdf) โดยตรง"
              >
                <FileText className="w-3.5 h-3.5 text-[#f3d375]" /> {isExportingPdf ? 'กำลังสร้าง PDF...' : 'ส่งออก PDF'}
              </button>
              <button
                type="button"
                onClick={handlePrint}
                className="px-3 py-1.5 bg-gradient-to-r from-[#d4af37] via-[#f3d375] to-[#c5a059] text-[#02130c] text-xs font-black rounded-xl shadow-md transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
                title="พิมพ์รายงาน A4 บันทึกเวลาเรียนทางการ"
              >
                <Printer className="w-3.5 h-3.5" /> พิมพ์ A4
              </button>
            </div>
          </div>

          {/* Big Term Navigation Buttons */}
          <div className="flex items-center flex-wrap gap-2 pt-1 border-t border-white/5">
            <span className="text-xs font-bold text-gray-300 mr-1">เลือกช่วงเวลาสรุป:</span>

            <button
              type="button"
              onClick={() => setTermFilter('1')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                termFilter === '1'
                  ? 'bg-gradient-to-r from-[#10b981] to-[#047857] text-white shadow-lg font-black border border-emerald-400'
                  : 'bg-[#031d13] text-gray-300 hover:text-white border border-[#d4af37]/20'
              }`}
            >
              <span>🌱 ภาคเรียนที่ 1</span>
              <span className="text-[10px] opacity-80">(1 พ.ค. - 31 ต.ค.)</span>
            </button>

            <button
              type="button"
              onClick={() => setTermFilter('2')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                termFilter === '2'
                  ? 'bg-gradient-to-r from-[#10b981] to-[#047857] text-white shadow-lg font-black border border-emerald-400'
                  : 'bg-[#031d13] text-gray-300 hover:text-white border border-[#d4af37]/20'
              }`}
            >
              <span>🍁 ภาคเรียนที่ 2</span>
              <span className="text-[10px] opacity-80">(1 พ.ย. - 30 เม.ย.)</span>
            </button>

            <button
              type="button"
              onClick={() => setTermFilter('all')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                termFilter === 'all'
                  ? 'bg-gradient-to-r from-[#d4af37] via-[#e5c158] to-[#c5a059] text-[#02130c] shadow-lg font-black border border-amber-300'
                  : 'bg-[#031d13] text-gray-300 hover:text-white border border-[#d4af37]/20'
              }`}
            >
              <Award className="w-3.5 h-3.5" />
              <span>👑 รวม 1 ปีการศึกษา (เทอม 1 + เทอม 2)</span>
            </button>

            <button
              type="button"
              onClick={() => setTermFilter('compare')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                termFilter === 'compare'
                  ? 'bg-gradient-to-r from-[#3b82f6] to-[#1d4ed8] text-white shadow-lg font-black border border-blue-400'
                  : 'bg-[#031d13] text-gray-300 hover:text-white border border-[#d4af37]/20'
              }`}
            >
              <ArrowUpDown className="w-3.5 h-3.5" />
              <span>📊 ตารางเปรียบเทียบ เทอม 1 vs 2 vs ทั้งปี</span>
            </button>

            <button
              type="button"
              onClick={() => setTermFilter('custom')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                termFilter === 'custom'
                  ? 'bg-white text-gray-900 font-bold shadow'
                  : 'text-gray-400 hover:text-gray-200'
              }`}
            >
              กำหนดวันที่เอง
            </button>
          </div>

          {/* Custom Date Range if active */}
          {termFilter === 'custom' && (
            <div className="flex items-center gap-3 pt-2 border-t border-white/10 flex-wrap">
              <div className="flex items-center gap-2">
                <span className="text-xs text-[#d4af37]">ตั้งแต่วันที่:</span>
                <input
                  type="date"
                  value={customStartDate}
                  onChange={(e) => setCustomStartDate(e.target.value)}
                  className="bg-[#031d13] border border-[#d4af37]/30 rounded-lg px-2.5 py-1 text-xs text-white outline-none"
                />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-[#d4af37]">ถึงวันที่:</span>
                <input
                  type="date"
                  value={customEndDate}
                  onChange={(e) => setCustomEndDate(e.target.value)}
                  className="bg-[#031d13] border border-[#d4af37]/30 rounded-lg px-2.5 py-1 text-xs text-white outline-none"
                />
              </div>
            </div>
          )}
        </div>

        {/* SECTION 3: CLASSROOM OVERVIEW STATS CARDS (ดูรวมเป็นห้องได้) */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {/* Card 1: Students */}
          <div className="p-3 rounded-2xl bg-[#021a11] border border-[#d4af37]/25 shadow flex flex-col justify-between">
            <span className="text-[11px] font-bold text-gray-300 flex items-center gap-1">
              <Users className="w-3.5 h-3.5 text-[#d4af37]" /> นักเรียนทั้งห้อง
            </span>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="text-xl font-black text-white">{classroomSummary.totalStudents}</span>
              <span className="text-[10px] text-[#f3d375]">คน</span>
            </div>
          </div>

          {/* Card 2: Teaching Days */}
          <div className="p-3 rounded-2xl bg-[#021a11] border border-[#d4af37]/25 shadow flex flex-col justify-between">
            <span className="text-[11px] font-bold text-gray-300 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-emerald-400" /> วันที่จัดการเรียนรู้
            </span>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="text-xl font-black text-emerald-400">{classroomSummary.totalDates}</span>
              <span className="text-[10px] text-emerald-300">วัน/คาบ</span>
            </div>
          </div>

          {/* Card 3: Overall Attendance % */}
          <div className="p-3 rounded-2xl bg-[#021a11] border border-[#d4af37]/25 shadow flex flex-col justify-between">
            <span className="text-[11px] font-bold text-gray-300 flex items-center gap-1">
              <Award className="w-3.5 h-3.5 text-[#f3d375]" /> อัตราเข้าเรียนทั้งห้อง
            </span>
            <div className="mt-1 flex items-baseline justify-between">
              <span className={`text-xl font-black ${classroomSummary.overallPct >= 80 ? 'text-emerald-400' : 'text-rose-400'}`}>
                {classroomSummary.overallPct}%
              </span>
              <span className="text-[10px] text-gray-400">เกณฑ์ 80%</span>
            </div>
          </div>

          {/* Card 4: Passed Students */}
          <div className="p-3 rounded-2xl bg-[#021a11] border border-[#d4af37]/25 shadow flex flex-col justify-between">
            <span className="text-[11px] font-bold text-gray-300 flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> เวลาเรียนผ่านเกณฑ์
            </span>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="text-xl font-black text-emerald-300">{classroomSummary.passedCriteriaCount}</span>
              <span className="text-[10px] text-gray-400">/{classroomSummary.totalStudents} คน</span>
            </div>
          </div>

          {/* Card 5: Total Present instances */}
          <div className="p-3 rounded-2xl bg-[#021a11] border border-[#d4af37]/25 shadow flex flex-col justify-between">
            <span className="text-[11px] font-bold text-gray-300">รวมมาเรียนทั้งห้อง</span>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="text-xl font-black text-emerald-400">{classroomSummary.totalPresent}</span>
              <span className="text-[10px] text-gray-400">ครั้ง</span>
            </div>
          </div>

          {/* Card 6: Total Absent instances */}
          <div className="p-3 rounded-2xl bg-[#021a11] border border-[#d4af37]/25 shadow flex flex-col justify-between">
            <span className="text-[11px] font-bold text-gray-300">ขาด / หลบ ทั้งห้อง</span>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="text-xl font-black text-rose-400">{classroomSummary.totalAbsent}</span>
              <span className="text-[10px] text-gray-400">ครั้ง</span>
            </div>
          </div>
        </div>

        {/* SECTION 4: TABLE CONTROLS BAR (Search & Toggles) */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
          {/* Toggles & View Mode */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center bg-[#02140d] p-1 rounded-xl border border-[#d4af37]/30">
              <button
                type="button"
                onClick={() => setViewMode('only-dates')}
                className={`px-3 py-1 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                  viewMode === 'only-dates'
                    ? 'bg-[#d4af37] text-gray-950 shadow'
                    : 'text-gray-300 hover:text-white'
                }`}
                title="แสดงเฉพาะวันที่เข้าเรียนตามที่ต้องการ"
              >
                📌 เฉพาะวันที่เข้าเรียน
              </button>
              <button
                type="button"
                onClick={() => setViewMode('full')}
                className={`px-3 py-1 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                  viewMode === 'full'
                    ? 'bg-[#d4af37] text-gray-950 shadow'
                    : 'text-gray-300 hover:text-white'
                }`}
                title="แสดงครบทุกช่องพร้อมสรุปแนวตั้ง"
              >
                📊 แสดงครบทุกช่อง
              </button>
            </div>

            <label className="flex items-center gap-1.5 text-xs text-gray-300 cursor-pointer select-none ml-2">
              <input
                type="checkbox"
                checked={showStudentCode}
                onChange={(e) => setShowStudentCode(e.target.checked)}
                className="rounded accent-[#d4af37]"
              />
              <span>แสดงรหัสประจำตัว</span>
            </label>

            <label className="flex items-center gap-1.5 text-xs text-gray-300 cursor-pointer select-none ml-1">
              <input
                type="checkbox"
                checked={compactColumnWidth}
                onChange={(e) => setCompactColumnWidth(e.target.checked)}
                className="rounded accent-[#d4af37]"
              />
              <span>ช่องกะทัดรัด (34px)</span>
            </label>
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

      {/* SECTION 5: MAIN A4 OFFICIAL TABLE (Both Screen & Printable) */}
      <div ref={printTableRef} className="bg-white text-gray-900 rounded-3xl p-3 sm:p-6 shadow-2xl border border-gray-200 print-a4-page">
        {/* Quick Table Toolbar (Hidden in print) */}
        <div className="no-print flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-gray-200">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-gray-700 flex items-center gap-1">
              <BookOpen className="w-3.5 h-3.5 text-emerald-800" />
              สมุดบันทึกเวลาเรียนรายวัน (แนวตั้ง):
            </span>
            <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold border border-emerald-200">
              {viewMode === 'only-dates' ? '📌 โหมดเฉพาะวันที่เข้าเรียน' : '📊 โหมดแสดงสรุปครบทุกช่อง'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportExcel}
              className="px-3 py-1.5 bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold rounded-xl shadow transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
              title="ส่งออกเป็น Excel"
            >
              <Download className="w-3.5 h-3.5 text-emerald-300" /> ส่งออก Excel
            </button>
            <button
              type="button"
              onClick={handleExportPdf}
              disabled={isExportingPdf}
              className="px-3.5 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-xl shadow-md transition-all flex items-center gap-1.5 cursor-pointer active:scale-95 disabled:opacity-50"
              title="ดาวน์โหลดไฟล์ PDF โดยตรงลงเครื่องทันที"
            >
              <FileText className="w-3.5 h-3.5 text-amber-100" /> {isExportingPdf ? 'กำลังสร้าง PDF...' : '📄 ดาวน์โหลด PDF โดยตรง'}
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="px-3 py-1.5 bg-gray-900 hover:bg-black text-white text-xs font-bold rounded-xl shadow transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
              title="สั่งพิมพ์ A4 แนวนอน หรือบันทึก PDF ผ่านเบราว์เซอร์"
            >
              <Printer className="w-3.5 h-3.5 text-yellow-400" /> พิมพ์ A4 แนวนอน
            </button>
          </div>
        </div>

        {/* Printable Official Document Header */}
        <div className="text-center pb-4 border-b-2 border-gray-800">
          <div className="flex items-center justify-center gap-2 mb-1">
            <span className="text-xs font-bold px-2.5 py-0.5 rounded bg-gray-100 text-gray-700 border border-gray-300">
              แบบ ปพ.5 / บันทึกเวลาเรียนรายวัน
            </span>
          </div>
          <h1 className="text-base sm:text-xl font-black text-gray-900">
            สมุดบันทึกเวลาเรียนรายวัน (Attendance Record)
          </h1>
          <p className="text-xs sm:text-sm font-bold text-gray-800 mt-0.5">
            โรงเรียน {currentSchool?.name || '-'} | ห้องเรียน {currentClass?.name || '-'} | {getTermNameThai()}
          </p>
          <p className="text-[11px] text-gray-600 mt-0.5">
            ช่วงเวลา: <span className="font-bold text-gray-900">{formatThaiSlashDate(effectiveRange.startDate)}</span> ถึง{' '}
            <span className="font-bold text-gray-900">{formatThaiSlashDate(effectiveRange.endDate)}</span> | วันที่เข้าเรียน{' '}
            <strong className="text-emerald-900">{datesInRange.length}</strong> วัน | นักเรียน {classStudents.length} คน
          </p>
        </div>

        {/* VIEW A: STANDARD DAILY MATRIX VIEW WITH VERTICAL DATE HEADERS */}
        {termFilter !== 'compare' && (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse" style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr className="bg-emerald-950 text-white font-bold" style={{ backgroundColor: '#022c22', color: '#ffffff' }}>
                  {/* เลขที่ */}
                  <th
                    className="py-1 px-1 border border-emerald-900 text-center whitespace-nowrap w-8 align-middle"
                    style={{ backgroundColor: '#022c22', color: '#ffffff', borderColor: '#064e3b', width: '32px' }}
                  >
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', fontSize: '9px', fontWeight: 800, lineHeight: 1.1 }}>
                      <span>เล</span>
                      <span>ข</span>
                      <span>ที่</span>
                    </div>
                  </th>

                  {/* รหัสประจำตัว (แสดงเมื่อเปิด) */}
                  {showStudentCode && (
                    <th
                      className="py-1 px-1 border border-emerald-900 text-center whitespace-nowrap w-9 align-middle"
                      style={{ backgroundColor: '#022c22', color: '#ffffff', borderColor: '#064e3b', width: '36px' }}
                    >
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', fontSize: '9px', fontWeight: 800, lineHeight: 1.1 }}>
                        <span>ร</span>
                        <span>หั</span>
                        <span>ส</span>
                      </div>
                    </th>
                  )}

                  {/* ชื่อ - นามสกุล */}
                  <th
                    className="py-2 px-3 border border-emerald-900 whitespace-nowrap min-w-[130px] align-middle"
                    style={{ backgroundColor: '#022c22', color: '#ffffff', borderColor: '#064e3b' }}
                  >
                    ชื่อ - นามสกุล
                  </th>

                  {/* Daily Date Columns with 100% PURE VERTICAL STACK (Zero rotation, never upside-down) */}
                  {datesInRange.length > 0 ? (
                    datesInRange.map((dt) => {
                      const comp = getThaiDateComponents(dt);
                      return (
                        <th
                          key={dt}
                          className={`border border-emerald-900 text-center whitespace-nowrap p-0 align-middle ${
                            compactColumnWidth ? 'w-8 min-w-[32px] max-w-[36px]' : 'w-10 min-w-[36px] max-w-[42px]'
                          }`}
                          style={{
                            height: '82px',
                            backgroundColor: '#064e3b',
                            borderColor: '#042f24',
                            color: '#ffffff',
                            padding: 0
                          }}
                          title={`วันที่ ${formatThaiFullDate(dt)} (${dt})`}
                        >
                          <div
                            style={{
                              display: 'flex',
                              flexDirection: 'column',
                              alignItems: 'center',
                              justifyContent: 'center',
                              height: '82px',
                              width: '100%',
                              padding: '3px 1px',
                              lineHeight: 1.12,
                              userSelect: 'none'
                            }}
                          >
                            <span style={{ fontSize: '9.5px', fontWeight: 800, color: '#6ee7b7' }}>
                              {comp.dayOfWeek}
                            </span>
                            <span style={{ fontSize: '13px', fontWeight: 900, color: '#ffffff', letterSpacing: '-0.3px', margin: '2px 0 1px 0' }}>
                              {comp.dayNumber}
                            </span>
                            <span style={{ fontSize: '9.5px', fontWeight: 700, color: '#fde68a' }}>
                              {comp.monthShort}
                            </span>
                            <span style={{ fontSize: '8px', fontWeight: 600, color: '#d1fae5' }}>
                              '{comp.yearShort}
                            </span>
                          </div>
                        </th>
                      );
                    })
                  ) : (
                    <th className="py-2 px-3 border border-emerald-900 text-center text-gray-300 italic" style={{ backgroundColor: '#064e3b', borderColor: '#064e3b' }}>
                      ไม่มีข้อมูลเช็กชื่อในช่วงเวลานี้
                    </th>
                  )}

                  {/* Summary Totals Columns - Shown only when NOT in only-dates mode */}
                  {viewMode === 'full' && (
                    <>
                      {/* มา */}
                      <th
                        className="py-1 px-1 border border-emerald-900 text-center whitespace-nowrap bg-emerald-800 text-white w-8 min-w-[30px] align-middle"
                        style={{ backgroundColor: '#065f46', color: '#ffffff', borderColor: '#064e3b', width: '32px' }}
                        title="จำนวนครั้งที่มา"
                      >
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', fontSize: '10px', fontWeight: 800, lineHeight: 1.1 }}>
                          <span>ม</span>
                          <span>า</span>
                        </div>
                      </th>

                      {/* ขาด */}
                      <th
                        className="py-1 px-1 border border-emerald-900 text-center whitespace-nowrap bg-rose-900 text-white w-8 min-w-[30px] align-middle"
                        style={{ backgroundColor: '#881337', color: '#ffffff', borderColor: '#064e3b', width: '32px' }}
                        title="จำนวนครั้งที่ขาด"
                      >
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', fontSize: '10px', fontWeight: 800, lineHeight: 1.1 }}>
                          <span>ข</span>
                          <span>า</span>
                          <span>ด</span>
                        </div>
                      </th>

                      {/* ลา/สาย */}
                      <th
                        className="py-1 px-1 border border-emerald-900 text-center whitespace-nowrap bg-amber-900 text-white w-8 min-w-[30px] align-middle"
                        style={{ backgroundColor: '#78350f', color: '#ffffff', borderColor: '#064e3b', width: '32px' }}
                        title="จำนวนครั้งที่ลาหรือสาย"
                      >
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', fontSize: '9px', fontWeight: 800, lineHeight: 1.1 }}>
                          <span>ล</span>
                          <span>า</span>
                          <span style={{ fontSize: '8px', color: '#fde68a' }}>/</span>
                          <span>ส</span>
                          <span>า</span>
                          <span>ย</span>
                        </div>
                      </th>

                      {/* % มา */}
                      <th
                        className="py-1 px-1 border border-emerald-900 text-center whitespace-nowrap bg-emerald-950 text-amber-300 w-8 min-w-[30px] align-middle"
                        style={{ backgroundColor: '#022c22', color: '#fef08a', borderColor: '#064e3b', width: '32px' }}
                        title="คิดเป็นร้อยละของการเข้าเรียน"
                      >
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', fontSize: '9.5px', fontWeight: 800, lineHeight: 1.1 }}>
                          <span style={{ color: '#fef08a' }}>%</span>
                          <span>ม</span>
                          <span>า</span>
                        </div>
                      </th>

                      {/* ผลประเมิน */}
                      <th
                        className="py-1 px-1 border border-emerald-900 text-center whitespace-nowrap bg-gray-800 text-white w-8 min-w-[30px] align-middle"
                        style={{ backgroundColor: '#1f2937', color: '#ffffff', borderColor: '#064e3b', width: '32px' }}
                        title="เกณฑ์ผ่านเวลาเรียน 80%"
                      >
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', fontSize: '9px', fontWeight: 800, lineHeight: 1.1 }}>
                          <span>ผ</span>
                          <span>ล</span>
                        </div>
                      </th>

                      <th className="no-print py-2 px-2 border border-emerald-900 text-center whitespace-nowrap w-12 align-middle" style={{ backgroundColor: '#022c22', color: '#ffffff', borderColor: '#064e3b' }}>
                        จัดการ
                      </th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody>
                {filteredStudents.map((d, idx) => (
                  <tr
                    key={d.student.id}
                    className={idx % 2 === 0 ? 'bg-gray-50' : 'bg-white hover:bg-emerald-50/40'}
                    style={{ backgroundColor: idx % 2 === 0 ? '#f9fafb' : '#ffffff' }}
                  >
                    <td className="py-2 px-1 border border-gray-300 text-center font-bold text-gray-800" style={{ border: '1px solid #d1d5db', textAlign: 'center' }}>
                      {d.student.studentNumber}
                    </td>

                    {showStudentCode && (
                      <td className="py-2 px-1 border border-gray-300 font-mono text-gray-600 text-[10.5px] text-center" style={{ border: '1px solid #d1d5db', textAlign: 'center' }}>
                        {d.student.studentCode || '-'}
                      </td>
                    )}

                    <td className="py-2 px-3 border border-gray-300 font-medium text-gray-900 whitespace-nowrap" style={{ border: '1px solid #d1d5db' }}>
                      {d.student.name}
                    </td>

                    {/* Dynamic Daily Attendance Status Badges */}
                    {datesInRange.length > 0 ? (
                      datesInRange.map((dt) => {
                        const rec = d.recordsByDate[dt];
                        const st = rec ? statuses.find(s => s.code === rec.status) : null;
                        const statusText = rec?.status || '-';
                        
                        let badgeBg = '#f3f4f6';
                        let badgeColor = '#4b5563';
                        let badgeBorder = '#e5e7eb';
                        if (statusText === 'มา' || statusText === 'ซ้อม' || statusText === 'On Hand') {
                          badgeBg = '#d1fae5';
                          badgeColor = '#065f46';
                          badgeBorder = '#a7f3d0';
                        } else if (statusText === 'ขาด' || statusText === 'หลบ') {
                          badgeBg = '#ffe4e6';
                          badgeColor = '#9f1239';
                          badgeBorder = '#fecdd3';
                        } else if (statusText === 'ลา' || statusText === 'ป่วย') {
                          badgeBg = '#fef3c7';
                          badgeColor = '#92400e';
                          badgeBorder = '#fde68a';
                        } else if (statusText === 'สาย') {
                          badgeBg = '#ffedd5';
                          badgeColor = '#c2410c';
                          badgeBorder = '#fed7aa';
                        }

                        return (
                          <td
                            key={dt}
                            className="py-1 px-0.5 border border-gray-300 text-center"
                            style={{ border: '1px solid #d1d5db', textAlign: 'center' }}
                          >
                            {rec ? (
                              <span
                                style={{
                                  display: 'inline-block',
                                  padding: '2px 3px',
                                  borderRadius: '4px',
                                  fontSize: '10px',
                                  fontWeight: 800,
                                  backgroundColor: badgeBg,
                                  color: badgeColor,
                                  border: `1px solid ${badgeBorder}`,
                                  lineHeight: 1
                                }}
                                title={`${formatThaiSlashDate(dt)} (${dt}): ${st?.label || statusText}${rec.note ? ` (${rec.note})` : ''}`}
                              >
                                {statusText}
                              </span>
                            ) : (
                              <span style={{ color: '#d1d5db', fontSize: '10px' }}>-</span>
                            )}
                          </td>
                        );
                      })
                    ) : (
                      <td className="py-2 px-2 border border-gray-300 text-center text-gray-400 italic text-[11px]" style={{ border: '1px solid #d1d5db' }}>
                        -
                      </td>
                    )}

                    {/* Summary Counts - Rendered only when viewMode === 'full' */}
                    {viewMode === 'full' && (
                      <>
                        <td className="py-2 px-1 border border-gray-300 text-center font-bold text-emerald-700 text-xs" style={{ border: '1px solid #d1d5db', color: '#047857' }}>
                          {d.presentCount}
                        </td>
                        <td className="py-2 px-1 border border-gray-300 text-center font-bold text-rose-600 text-xs" style={{ border: '1px solid #d1d5db', color: '#e11d48' }}>
                          {d.absentCount}
                        </td>
                        <td className="py-2 px-1 border border-gray-300 text-center font-bold text-amber-700 text-xs" style={{ border: '1px solid #d1d5db', color: '#b45309' }}>
                          {d.leaveCount + d.lateCount}
                        </td>
                        <td className="py-2 px-1 border border-gray-300 text-center font-bold text-xs" style={{ border: '1px solid #d1d5db' }}>
                          <span className={d.attendancePct >= 80 ? 'text-emerald-700 font-black' : 'text-rose-600 font-black'} style={{ color: d.attendancePct >= 80 ? '#047857' : '#e11d48' }}>
                            {d.attendancePct}%
                          </span>
                        </td>
                        <td className="py-2 px-1 border border-gray-300 text-center text-[10px] font-bold" style={{ border: '1px solid #d1d5db' }}>
                          {d.attendancePct >= 80 ? (
                            <span style={{ display: 'inline-block', padding: '2px 4px', borderRadius: '4px', fontSize: '9px', fontWeight: 700, backgroundColor: '#ecfdf5', color: '#047857', border: '1px solid #a7f3d0' }}>
                              ผ่าน
                            </span>
                          ) : (
                            <span style={{ display: 'inline-block', padding: '2px 4px', borderRadius: '4px', fontSize: '9px', fontWeight: 700, backgroundColor: '#fff1f2', color: '#e11d48', border: '1px solid #fecdd3' }}>
                              ไม่ผ่าน
                            </span>
                          )}
                        </td>
                        <td className="no-print py-2 px-1 border border-gray-300 text-center" style={{ border: '1px solid #d1d5db' }}>
                          <button
                            type="button"
                            onClick={() => setSelectedStudentForDetail(d.student)}
                            className="px-1.5 py-0.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded text-[10px] font-bold transition-all flex items-center gap-0.5 mx-auto cursor-pointer"
                            title="ดูรายละเอียดการเข้าเรียนรายคน"
                          >
                            <Eye className="w-3 h-3" /> รายคน
                          </button>
                        </td>
                      </>
                    )}
                  </tr>
                ))}

                {/* ROW: DAILY CLASS TOTALS (สรุปจำนวนนักเรียนที่มาในแต่ละวัน) */}
                {datesInRange.length > 0 && (
                  <tr className="bg-gray-100 font-bold border-t-2 border-gray-800" style={{ backgroundColor: '#f3f4f6', borderTop: '2px solid #1f2937' }}>
                    <td
                      colSpan={showStudentCode ? 3 : 2}
                      className="py-2 px-3 border border-gray-300 text-right text-xs font-black text-gray-900"
                      style={{ border: '1px solid #d1d5db', textAlign: 'right', color: '#111827' }}
                    >
                      รวมนักเรียนเข้าเรียนในแต่ละวัน (มา/ซ้อม/On Hand):
                    </td>
                    {datesInRange.map((dt) => {
                      const presentToday = classroomSummary.presentByDate[dt] || 0;
                      return (
                        <td
                          key={dt}
                          className="py-1 px-0.5 border border-gray-300 text-center font-black text-emerald-800 text-[10.5px]"
                          style={{ border: '1px solid #d1d5db', textAlign: 'center', color: '#065f46' }}
                          title={`วันที่ ${formatThaiSlashDate(dt)}: เข้าเรียน ${presentToday}/${classroomSummary.totalStudents} คน`}
                        >
                          {presentToday}
                        </td>
                      );
                    })}
                    {viewMode === 'full' && (
                      <>
                        <td className="py-2 px-1 border border-gray-300 text-center font-black text-emerald-800 text-xs" style={{ border: '1px solid #d1d5db', textAlign: 'center', color: '#047857' }}>
                          {classroomSummary.totalPresent}
                        </td>
                        <td className="py-2 px-1 border border-gray-300 text-center font-black text-rose-700 text-xs" style={{ border: '1px solid #d1d5db', textAlign: 'center', color: '#e11d48' }}>
                          {classroomSummary.totalAbsent}
                        </td>
                        <td className="py-2 px-1 border border-gray-300 text-center font-black text-amber-800 text-xs" style={{ border: '1px solid #d1d5db', textAlign: 'center', color: '#b45309' }}>
                          {classroomSummary.totalLeave + classroomSummary.totalLate}
                        </td>
                        <td className="py-2 px-1 border border-gray-300 text-center font-black text-gray-900 text-xs" style={{ border: '1px solid #d1d5db', textAlign: 'center', color: '#111827' }}>
                          {classroomSummary.overallPct}%
                        </td>
                        <td colSpan={2} className="py-2 px-1 border border-gray-300 text-center text-[10px] text-gray-500" style={{ border: '1px solid #d1d5db', textAlign: 'center' }}>
                          เฉลี่ยทั้งห้อง
                        </td>
                      </>
                    )}
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* VIEW B: TERM COMPARISON MATRIX (ตารางเปรียบเทียบ เทอม 1 vs 2 vs รวม 1 ปีการศึกษา) */}
        {termFilter === 'compare' && (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-emerald-950 text-white font-bold">
                  <th rowSpan={2} className="py-2 px-2 border border-emerald-900 text-center whitespace-nowrap w-8">เลขที่</th>
                  <th rowSpan={2} className="py-2 px-2 border border-emerald-900 whitespace-nowrap w-14">รหัส</th>
                  <th rowSpan={2} className="py-2 px-3 border border-emerald-900 whitespace-nowrap min-w-[140px]">ชื่อ - นามสกุล</th>
                  
                  {/* Term 1 Group */}
                  <th colSpan={3} className="py-1.5 px-2 border border-emerald-900 text-center bg-emerald-900 text-amber-200">
                    ภาคเรียนที่ 1 ({selectedAcademicYear})
                  </th>

                  {/* Term 2 Group */}
                  <th colSpan={3} className="py-1.5 px-2 border border-emerald-900 text-center bg-teal-900 text-amber-200">
                    ภาคเรียนที่ 2 ({selectedAcademicYear})
                  </th>

                  {/* 1 Academic Year Combined Group */}
                  <th colSpan={4} className="py-1.5 px-2 border border-emerald-900 text-center bg-amber-900 text-white">
                    รวม 1 ปีการศึกษา ({selectedAcademicYear})
                  </th>

                  <th rowSpan={2} className="no-print py-2 px-2 border border-emerald-900 text-center whitespace-nowrap">
                    ดูประวัติ
                  </th>
                </tr>
                <tr className="bg-emerald-900 text-white text-[11px] font-bold">
                  {/* Term 1 Subheaders */}
                  <th className="py-1 px-2 border border-emerald-800 text-center w-16">มา (วัน)</th>
                  <th className="py-1 px-2 border border-emerald-800 text-center w-14">เช็ก (วัน)</th>
                  <th className="py-1 px-2 border border-emerald-800 text-center w-14">% มา</th>

                  {/* Term 2 Subheaders */}
                  <th className="py-1 px-2 border border-teal-800 text-center w-16">มา (วัน)</th>
                  <th className="py-1 px-2 border border-teal-800 text-center w-14">เช็ก (วัน)</th>
                  <th className="py-1 px-2 border border-teal-800 text-center w-14">% มา</th>

                  {/* 1 Academic Year Subheaders */}
                  <th className="py-1 px-2 border border-amber-800 text-center w-16 bg-amber-950">รวมมา</th>
                  <th className="py-1 px-2 border border-amber-800 text-center w-14 bg-amber-950">รวมเช็ก</th>
                  <th className="py-1 px-2 border border-amber-800 text-center w-14 bg-amber-950">% ทั้งปี</th>
                  <th className="py-1 px-2 border border-amber-800 text-center w-16 bg-amber-950">เกณฑ์ 80%</th>
                </tr>
              </thead>
              <tbody>
                {filteredStudents.map((d, idx) => (
                  <tr
                    key={d.student.id}
                    className={idx % 2 === 0 ? 'bg-gray-50' : 'bg-white hover:bg-emerald-50/40'}
                  >
                    <td className="py-2 px-2 border border-gray-300 text-center font-bold text-gray-800">
                      {d.student.studentNumber}
                    </td>
                    <td className="py-2 px-2 border border-gray-300 font-mono text-gray-600 text-[11px]">
                      {d.student.studentCode || '-'}
                    </td>
                    <td className="py-2 px-3 border border-gray-300 font-medium text-gray-900">
                      {d.student.name}
                    </td>

                    {/* Term 1 Stats */}
                    <td className="py-2 px-2 border border-gray-300 text-center font-bold text-emerald-700">
                      {d.t1Present}
                    </td>
                    <td className="py-2 px-2 border border-gray-300 text-center text-gray-600">
                      {d.t1Total}
                    </td>
                    <td className="py-2 px-2 border border-gray-300 text-center font-bold">
                      <span className={d.t1Pct >= 80 ? 'text-emerald-700' : 'text-rose-600'}>
                        {d.t1Total > 0 ? `${d.t1Pct}%` : '-'}
                      </span>
                    </td>

                    {/* Term 2 Stats */}
                    <td className="py-2 px-2 border border-gray-300 text-center font-bold text-teal-700">
                      {d.t2Present}
                    </td>
                    <td className="py-2 px-2 border border-gray-300 text-center text-gray-600">
                      {d.t2Total}
                    </td>
                    <td className="py-2 px-2 border border-gray-300 text-center font-bold">
                      <span className={d.t2Pct >= 80 ? 'text-emerald-700' : 'text-rose-600'}>
                        {d.t2Total > 0 ? `${d.t2Pct}%` : '-'}
                      </span>
                    </td>

                    {/* 1 Year Stats */}
                    <td className="py-2 px-2 border border-gray-300 text-center font-black text-amber-900 bg-amber-50/40">
                      {d.yearPresent}
                    </td>
                    <td className="py-2 px-2 border border-gray-300 text-center text-gray-700 bg-amber-50/40">
                      {d.yearTotal}
                    </td>
                    <td className="py-2 px-2 border border-gray-300 text-center font-black bg-amber-50/40">
                      <span className={d.yearPct >= 80 ? 'text-emerald-700 font-black' : 'text-rose-600 font-black'}>
                        {d.yearTotal > 0 ? `${d.yearPct}%` : '-'}
                      </span>
                    </td>
                    <td className="py-2 px-2 border border-gray-300 text-center text-[10.5px] font-bold bg-amber-50/40">
                      {d.yearTotal > 0 ? (
                        d.yearPct >= 80 ? (
                          <span className="text-emerald-700 font-bold">ผ่าน</span>
                        ) : (
                          <span className="text-rose-600 font-bold">มส. (ไม่พอ)</span>
                        )
                      ) : (
                        <span className="text-gray-400">-</span>
                      )}
                    </td>

                    <td className="no-print py-2 px-2 border border-gray-300 text-center">
                      <button
                        type="button"
                        onClick={() => setSelectedStudentForDetail(d.student)}
                        className="px-2 py-1 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-[10px] font-bold transition-all flex items-center gap-1 mx-auto cursor-pointer"
                      >
                        <Eye className="w-3 h-3" /> รายคน
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Official Signatures footer (แบบฟอร์มลงนามทางการ ปพ.5) */}
        <div
          className="mt-8 pt-5 text-center text-xs text-gray-700 border-t border-gray-300"
          style={{
            marginTop: '2rem',
            paddingTop: '1.25rem',
            borderTop: '1px solid #d1d5db',
            display: 'flex',
            justifyContent: 'space-around',
            alignItems: 'flex-start',
            width: '100%',
            pageBreakInside: 'avoid'
          }}
        >
          <div style={{ textAlign: 'center', minWidth: '220px' }}>
            <div style={{ width: '190px', borderBottom: '1px solid #9ca3af', margin: '0 auto 8px auto', height: '24px' }} />
            <p style={{ fontWeight: 700, color: '#111827', margin: 0 }}>({teacherName})</p>
            <p style={{ color: '#4b5563', margin: '2px 0 0 0', fontSize: '11px' }}>ครูผู้สอน / ครูประจำวิชาศิลปะ</p>
          </div>

          <div style={{ textAlign: 'center', minWidth: '220px' }}>
            <div style={{ width: '190px', borderBottom: '1px solid #9ca3af', margin: '0 auto 8px auto', height: '24px' }} />
            <p style={{ fontWeight: 700, color: '#111827', margin: 0 }}>({principalName})</p>
            <p style={{ color: '#4b5563', margin: '2px 0 0 0', fontSize: '11px' }}>หัวหน้าฝ่ายวิชาการ / ผู้อำนวยการโรงเรียน</p>
          </div>
        </div>
      </div>

      {/* Detail Modal for specific student when clicked */}
      {selectedStudentForDetail && (
        <StudentAttendanceDetailModal
          isOpen={true}
          onClose={() => setSelectedStudentForDetail(null)}
          student={selectedStudentForDetail}
          records={attendanceRecords}
          statuses={statuses}
          schoolName={currentSchool?.name || ''}
          className={currentClass?.name || ''}
          startDate={effectiveRange.startDate}
          endDate={effectiveRange.endDate}
        />
      )}

      {/* Academic Year Management Modal (พิมพ์ เพิ่ม แก้ไข ลบ ปีการศึกษา) */}
      {showYearManageModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
          <div className="bg-[#021810] border border-[#d4af37]/40 rounded-3xl w-full max-w-lg shadow-[0_0_50px_rgba(0,0,0,0.8)] overflow-hidden text-gray-100 flex flex-col max-h-[90vh]">
            {/* Header */}
            <div className="p-4 sm:p-5 border-b border-[#d4af37]/20 flex items-center justify-between bg-gradient-to-r from-[#032417] to-[#021810]">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-[#d4af37]/20 text-[#f3d375] border border-[#d4af37]/40">
                  <Calendar className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
                    จัดการปีการศึกษา
                  </h3>
                  <p className="text-xs text-gray-300">
                    เพิ่ม พิมพ์ ลบ และแก้ไขปีการศึกษาสำหรับสมุดบันทึกเวลาเรียน
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowYearManageModal(false);
                  setEditingYear(null);
                }}
                className="p-1.5 rounded-xl hover:bg-white/10 text-gray-400 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Content */}
            <div className="p-4 sm:p-6 space-y-5 overflow-y-auto">
              {/* Section 1: Add New Year */}
              <div className="p-3.5 bg-[#032014] border border-[#d4af37]/30 rounded-2xl space-y-2.5">
                <span className="text-xs font-bold text-[#f3d375] flex items-center gap-1.5">
                  <Plus className="w-4 h-4" /> เพิ่มปีการศึกษาใหม่
                </span>
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-gray-400">พ.ศ.</span>
                    <input
                      type="number"
                      placeholder="เช่น 2571"
                      value={newYearInput}
                      onChange={(e) => setNewYearInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && newYearInput) {
                          handleAddAcademicYear(parseInt(newYearInput, 10));
                        }
                      }}
                      className="w-full bg-[#02120a] border border-[#d4af37]/30 focus:border-[#d4af37] rounded-xl pl-12 pr-3 py-2 text-sm text-white font-bold outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (newYearInput) {
                        handleAddAcademicYear(parseInt(newYearInput, 10));
                      } else {
                        addNotification('กรุณาระบุปี', 'พิมพ์ปี พ.ศ. เช่น 2571', 'warning');
                      }
                    }}
                    className="px-4 py-2 bg-gradient-to-r from-[#d4af37] to-[#e5c158] text-[#02130c] text-xs font-black rounded-xl shadow transition-all cursor-pointer hover:brightness-110 active:scale-95 shrink-0 flex items-center gap-1"
                  >
                    <Plus className="w-4 h-4" /> เพิ่มปี
                  </button>
                </div>
              </div>

              {/* Section 2: Existing Years List */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-gray-300">
                    รายการปีการศึกษาทั้งหมด ({academicYears.length} ปี)
                  </span>
                  <span className="text-[11px] text-[#f3d375]">
                    ปีปัจจุบัน: พ.ศ. {currentBeYear}
                  </span>
                </div>

                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {academicYears.map((yr) => {
                    const isSelected = selectedAcademicYear === yr;
                    const isEditing = editingYear?.original === yr;

                    return (
                      <div
                        key={yr}
                        className={`p-3 rounded-2xl border transition-all flex items-center justify-between gap-2 ${
                          isSelected
                            ? 'bg-[#052b1b] border-[#d4af37]/60 shadow-[0_0_15px_rgba(212,175,55,0.15)]'
                            : 'bg-[#02140d] border-white/10 hover:border-white/20'
                        }`}
                      >
                        {isEditing ? (
                          <div className="flex items-center gap-2 flex-1">
                            <span className="text-xs font-bold text-gray-400">พ.ศ.</span>
                            <input
                              type="number"
                              value={editingYear.value}
                              onChange={(e) =>
                                setEditingYear({ original: yr, value: e.target.value })
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  handleSaveEditYear(yr, parseInt(editingYear.value, 10));
                                }
                              }}
                              className="w-28 bg-[#021008] border border-[#d4af37] rounded-xl px-2.5 py-1 text-xs text-[#f3d375] font-bold outline-none"
                              autoFocus
                            />
                            <button
                              type="button"
                              onClick={() =>
                                handleSaveEditYear(yr, parseInt(editingYear.value, 10))
                              }
                              className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold cursor-pointer"
                            >
                              บันทึก
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingYear(null)}
                              className="px-2 py-1 bg-gray-700 hover:bg-gray-600 text-gray-200 rounded-lg text-xs cursor-pointer"
                            >
                              ยกเลิก
                            </button>
                          </div>
                        ) : (
                          <>
                            <div className="flex items-center gap-2.5">
                              <span className="text-sm font-black text-white">
                                ปีการศึกษา {yr}
                              </span>
                              {isSelected && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#d4af37] text-[#02130c] shadow-sm">
                                  กำลังใช้งาน
                                </span>
                              )}
                              {yr === currentBeYear && !isSelected && (
                                <span className="px-1.5 py-0.5 rounded text-[10px] bg-white/10 text-gray-300">
                                  ปีปัจจุบัน
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5">
                              {!isSelected && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedAcademicYear(yr);
                                    addNotification('เลือกปีการศึกษาแล้ว', `เลือกปีการศึกษา ${yr} สำหรับรายงานแล้ว`, 'info');
                                  }}
                                  className="px-2.5 py-1 bg-[#04281a] hover:bg-[#073d28] text-[#f3d375] border border-[#d4af37]/30 text-xs font-bold rounded-lg cursor-pointer transition-colors"
                                >
                                  เลือกใช้
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => setEditingYear({ original: yr, value: yr.toString() })}
                                className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-gray-300 hover:text-white transition-colors cursor-pointer"
                                title="แก้ไขปีการศึกษา"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>

                              <button
                                type="button"
                                onClick={() => handleDeleteAcademicYear(yr)}
                                className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 hover:text-rose-200 transition-colors cursor-pointer"
                                title="ลบปีการศึกษานี้"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-[#d4af37]/20 flex items-center justify-end bg-[#02140d]">
              <button
                type="button"
                onClick={() => {
                  setShowYearManageModal(false);
                  setEditingYear(null);
                }}
                className="px-5 py-2 bg-gradient-to-r from-[#d4af37] to-[#c5a059] text-[#02130c] text-xs font-black rounded-xl shadow hover:brightness-110 cursor-pointer active:scale-95"
              >
                เสร็จสิ้น
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
