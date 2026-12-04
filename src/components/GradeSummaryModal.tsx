import React, { useState, useMemo, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  useApp,
  getLocalDateString,
  isRecordForSubject,
  buildSubjectScopedId,
  getSubjectStorageSuffix
} from '../context/AppContext';
import { Student, SubmissionGrade, ExamRecord } from '../types';
import {
  FileSpreadsheet,
  Download,
  Printer,
  X,
  Search,
  CheckCircle2,
  AlertCircle,
  Sliders,
  Award,
  Eye,
  TrendingUp,
  FileText,
  Users,
  UserCheck,
  School as SchoolIcon,
  BookOpen,
  Maximize2,
  Minimize2
} from 'lucide-react';
import { playSuccessChime, triggerSaveConfetti } from '../utils/soundEffects';
import * as XLSX from 'xlsx';
import { exportElementToPdf } from '../utils/pdfExport';
import { ScoreInput } from './ScoreInput';
import { CompactLetterRankBadge } from './AssignmentGradeRank';

interface GradeSummaryModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const GradeSummaryModal: React.FC<GradeSummaryModalProps> = ({ isOpen, onClose }) => {
  const {
    students,
    assignments,
    grades,
    examRecords,
    examConfigs,
    selectedSchoolId,
    selectedClassId,
    selectedSubjectId,
    setSelectedSchoolId,
    setSelectedClassId,
    setSelectedSubjectId,
    schools,
    classRooms,
    subjects,
    saveExamRecord,
    batchSaveExamRecords,
    saveExamConfig,
    addNotification
  } = useApp();

  // Local active class selection inside modal (defaults to selectedClassId)
  const [activeSchoolId, setActiveSchoolId] = useState<string>(selectedSchoolId || (schools[0]?.id ?? ''));
  const [activeClassId, setActiveClassId] = useState<string>(selectedClassId || (classRooms[0]?.id ?? ''));

  const currentSubject = useMemo(() => {
    return subjects.find(s => s.id === selectedSubjectId) || subjects[0];
  }, [subjects, selectedSubjectId]);
  const activeSubjectId = currentSubject?.id || selectedSubjectId;
  const currentSubjectLabel = currentSubject
    ? (currentSubject.code ? `${currentSubject.code} ${currentSubject.name}` : currentSubject.name)
    : '';
  const [viewMode, setViewMode] = useState<'table' | 'student-check'>('table');
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'complete' | 'incomplete' | 'passed' | 'failed'>('all');
  const [showConfig, setShowConfig] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [isMaximized, setIsMaximized] = useState(false);

  const printRef = useRef<HTMLDivElement>(null);

  // Sync initial state only when modal opens
  useEffect(() => {
    if (isOpen) {
      if (selectedSchoolId) setActiveSchoolId(selectedSchoolId);
      if (selectedClassId) setActiveClassId(selectedClassId);
    }
  }, [isOpen]);

  // Classes filtered by the active school
  const currentSchoolClassrooms = useMemo(() => {
    const currentSchool = activeSchoolId || selectedSchoolId;
    if (!currentSchool) return classRooms;
    const filtered = classRooms.filter(c => c.schoolId === currentSchool);
    return filtered.length > 0 ? filtered : classRooms;
  }, [classRooms, activeSchoolId, selectedSchoolId]);

  // Robust Handlers for changing school and classroom
  const handleSchoolChange = (newSchoolId: string) => {
    setActiveSchoolId(newSchoolId);
    setSelectedSchoolId(newSchoolId);
    const newClasses = classRooms.filter(c => c.schoolId === newSchoolId);
    if (newClasses.length > 0) {
      setActiveClassId(newClasses[0].id);
      setSelectedClassId(newClasses[0].id);
    } else {
      setActiveClassId('');
      setSelectedClassId('');
    }
  };

  const handleClassChange = (newClassId: string) => {
    setActiveClassId(newClassId);
    setSelectedClassId(newClassId);
    const targetClass = classRooms.find(c => c.id === newClassId);
    if (targetClass && targetClass.schoolId && targetClass.schoolId !== activeSchoolId) {
      setActiveSchoolId(targetClass.schoolId);
      setSelectedSchoolId(targetClass.schoolId);
    }
  };

  const currentClass = useMemo(() => {
    return classRooms.find(c => c.id === activeClassId) || currentSchoolClassrooms[0] || classRooms[0];
  }, [classRooms, currentSchoolClassrooms, activeClassId]);

  const currentSchool = useMemo(() => {
    return schools.find(s => s.id === (activeSchoolId || currentClass?.schoolId || selectedSchoolId)) || schools[0];
  }, [schools, activeSchoolId, currentClass, selectedSchoolId]);

  // Exam Max score configurations (Stored in localStorage per classroom)
  const [midtermMax, setMidtermMax] = useState<number>(20);
  const [finalMax, setFinalMax] = useState<number>(30);
  const [affectiveMax, setAffectiveMax] = useState<number>(10);

  useEffect(() => {
    if (activeClassId) {
      const cfgKey = getSubjectStorageSuffix(activeClassId, activeSubjectId);
      const firestoreCfg = examConfigs.find(c => c.id === `cfg_${cfgKey}`);
      if (firestoreCfg) {
        setMidtermMax(firestoreCfg.midtermMax ?? 20);
        setFinalMax(firestoreCfg.finalMax ?? 30);
        setAffectiveMax(firestoreCfg.affectiveMax ?? 10);
      } else {
        const savedMid = localStorage.getItem(`artroll_exam_cfg_${cfgKey}_midterm`);
        const savedFin = localStorage.getItem(`artroll_exam_cfg_${cfgKey}_final`);
        const savedAff = localStorage.getItem(`artroll_exam_cfg_${cfgKey}_affective`);
        setMidtermMax(savedMid ? Number(savedMid) : 20);
        setFinalMax(savedFin ? Number(savedFin) : 30);
        setAffectiveMax(savedAff ? Number(savedAff) : 10);
      }
    }
  }, [activeClassId, activeSubjectId, examConfigs]);

  const [teacherName, setTeacherName] = useState('ครูผู้สอนวิชาศิลปะ');
  const [reportTitle, setReportTitle] = useState('สรุปคะแนนและการส่งงานวิชาศิลปะ');

  // Preview Image state for artwork thumbnails
  const [previewImage, setPreviewImage] = useState<{ url: string; studentName: string; assignmentTitle: string } | null>(null);

  // Save exam max config to Firestore (real-time for student portal) & localStorage
  const handleSaveConfig = (mid: number, fin: number, aff: number) => {
    setMidtermMax(mid);
    setFinalMax(fin);
    setAffectiveMax(aff);
    if (activeClassId) {
      void saveExamConfig(activeClassId, activeSubjectId, {
        midtermMax: mid,
        finalMax: fin,
        affectiveMax: aff
      });
    }
  };

  // Filter students for current active class (robust filter by classId)
  const classStudents = useMemo(() => {
    if (!activeClassId) return [];
    return students
      .filter(s => s.classId === activeClassId)
      .sort((a, b) => (parseInt(a.studentNumber) || 0) - (parseInt(b.studentNumber) || 0));
  }, [students, activeClassId]);

  // Assignments for current class & subject
  const classAssignments = useMemo(() => {
    if (!activeClassId) return [];
    return assignments.filter(
      a => a.classId === activeClassId && isRecordForSubject(a.subjectId, activeSubjectId, subjects)
    );
  }, [assignments, activeClassId, activeSubjectId, subjects]);

  // Total Max Assignment Score
  const totalAssignmentMax = useMemo(() => {
    return classAssignments.reduce((sum, a) => sum + (a.maxScore || 0), 0);
  }, [classAssignments]);

  // Grand Total Max Score (Assignments + Midterm + Final + Affective)
  const grandTotalMax = useMemo(() => {
    return totalAssignmentMax + midtermMax + finalMax + affectiveMax;
  }, [totalAssignmentMax, midtermMax, finalMax, affectiveMax]);

  // Grades Map: key = `${assignmentId}_${studentId}`
  const gradesMap = useMemo(() => {
    const map = new Map<string, SubmissionGrade>();
    grades.forEach(g => {
      map.set(`${g.assignmentId}_${g.studentId}`, g);
    });
    return map;
  }, [grades]);

  // Exam Records Map: key = studentId (scoped by class & subject)
  const examMap = useMemo(() => {
    const map = new Map<string, ExamRecord>();
    examRecords
      .filter(r => r.classId === activeClassId && isRecordForSubject(r.subjectId, activeSubjectId, subjects))
      .forEach(r => {
        map.set(r.studentId, r);
      });
    return map;
  }, [examRecords, activeClassId, activeSubjectId, subjects]);

  // Calculate detailed student summary row
  const studentRows = useMemo(() => {
    return classStudents.map(student => {
      const studentGrades = classAssignments.map(asgn => {
        const grade = gradesMap.get(`${asgn.id}_${student.id}`);
        return {
          assignment: asgn,
          grade,
          score: grade?.score ?? 0,
          status: grade?.status ?? 'missing',
          isSubmitted: grade?.status === 'submitted' || grade?.status === 'graded' || grade?.status === 'late'
        };
      });

      const submittedCount = studentGrades.filter(g => g.isSubmitted).length;
      const totalAssignmentScore = studentGrades.reduce((sum, g) => sum + g.score, 0);

      const examRecord = examMap.get(student.id);
      const midtermScore = examRecord?.midtermScore ?? 0;
      const finalScore = examRecord?.finalScore ?? 0;
      const affectiveScore = examRecord?.affectiveScore ?? 0;
      const bonusScore = examRecord?.bonusScore ?? 0;

      const grandTotalScore = totalAssignmentScore + midtermScore + finalScore + affectiveScore + bonusScore;
      const percentage = grandTotalMax > 0 ? Math.min(100, (grandTotalScore / grandTotalMax) * 100) : 0;

      // Grade calculation based on standard Thai 8-level scale
      let grade = '0';
      let gradeColor = 'text-rose-600 bg-rose-50 border-rose-200';
      if (percentage >= 80) {
        grade = '4';
        gradeColor = 'text-emerald-700 bg-emerald-50 border-emerald-300 font-bold';
      } else if (percentage >= 75) {
        grade = '3.5';
        gradeColor = 'text-emerald-600 bg-emerald-50 border-emerald-200 font-bold';
      } else if (percentage >= 70) {
        grade = '3';
        gradeColor = 'text-teal-700 bg-teal-50 border-teal-200';
      } else if (percentage >= 65) {
        grade = '2.5';
        gradeColor = 'text-cyan-700 bg-cyan-50 border-cyan-200';
      } else if (percentage >= 60) {
        grade = '2';
        gradeColor = 'text-amber-700 bg-amber-50 border-amber-200';
      } else if (percentage >= 55) {
        grade = '1.5';
        gradeColor = 'text-orange-700 bg-orange-50 border-orange-200';
      } else if (percentage >= 50) {
        grade = '1';
        gradeColor = 'text-yellow-800 bg-yellow-50 border-yellow-200';
      } else {
        grade = '0';
        gradeColor = 'text-rose-700 bg-rose-100 border-rose-300 font-bold';
      }

      const isAllSubmitted = classAssignments.length === 0 || submittedCount >= classAssignments.length;
      const isPassed = percentage >= 50;

      return {
        student,
        studentGrades,
        submittedCount,
        totalAssignmentScore,
        midtermScore,
        finalScore,
        affectiveScore,
        bonusScore,
        grandTotalScore,
        percentage,
        grade,
        gradeColor,
        isAllSubmitted,
        isPassed
      };
    });
  }, [classStudents, classAssignments, gradesMap, examMap, grandTotalMax]);

  // Filter and search
  const filteredRows = useMemo(() => {
    return studentRows.filter(row => {
      // Search
      const t = searchTerm.toLowerCase();
      const matchSearch =
        !searchTerm.trim() ||
        (row.student.name && row.student.name.toLowerCase().includes(t)) ||
        (row.student.studentNumber && String(row.student.studentNumber).includes(t)) ||
        (row.student.studentCode && String(row.student.studentCode).includes(t));

      if (!matchSearch) return false;

      // Status filter
      if (filterStatus === 'complete') return row.isAllSubmitted;
      if (filterStatus === 'incomplete') return !row.isAllSubmitted;
      if (filterStatus === 'passed') return row.isPassed;
      if (filterStatus === 'failed') return !row.isPassed;

      return true;
    });
  }, [studentRows, searchTerm, filterStatus]);

  // Summary Statistics
  const stats = useMemo(() => {
    if (studentRows.length === 0) {
      return { total: 0, complete: 0, incomplete: 0, avgScore: '0.0', avgPct: 0, passCount: 0, grade4Count: 0 };
    }
    const total = studentRows.length;
    const complete = studentRows.filter(r => r.isAllSubmitted).length;
    const incomplete = total - complete;
    const totalScoreSum = studentRows.reduce((sum, r) => sum + r.grandTotalScore, 0);
    const avgScore = (totalScoreSum / total).toFixed(1);
    const avgPct = grandTotalMax > 0 ? Math.round(((totalScoreSum / total) / grandTotalMax) * 100) : 0;
    const passCount = studentRows.filter(r => r.isPassed).length;
    const grade4Count = studentRows.filter(r => r.grade === '4').length;

    return { total, complete, incomplete, avgScore, avgPct, passCount, grade4Count };
  }, [studentRows, grandTotalMax]);

  // Quick fill affective score for all students
  const handleQuickFillAffective = async (score: number) => {
    playSuccessChime();
    triggerSaveConfetti();
    const records = classStudents.map(st => {
      const existing = examMap.get(st.id);
      return {
        id: buildSubjectScopedId('exam', activeClassId, st.id, activeSubjectId),
        studentId: st.id,
        classId: activeClassId,
        schoolId: currentClass?.schoolId || selectedSchoolId,
        subjectId: activeSubjectId,
        subjectName: currentSubjectLabel,
        midtermScore: existing?.midtermScore ?? 0,
        finalScore: existing?.finalScore ?? 0,
        affectiveScore: score,
        bonusScore: existing?.bonusScore ?? 0
      };
    });
    await batchSaveExamRecords(records);
    addNotification('บันทึกจิตพิสัย', `กรอกคะแนนจิตพิสัยเต็ม ${score} ให้กับนักเรียนทุกคนสำเร็จ`, 'success');
  };

  // Handle single exam or bonus score edit
  const handleExamScoreChange = async (
    studentId: string,
    field: 'midtermScore' | 'finalScore' | 'affectiveScore' | 'bonusScore',
    val: number
  ) => {
    const existing = examMap.get(studentId);
    const record: ExamRecord = {
      id: buildSubjectScopedId('exam', activeClassId, studentId, activeSubjectId),
      studentId,
      classId: activeClassId,
      schoolId: currentClass?.schoolId || selectedSchoolId,
      subjectId: activeSubjectId,
      subjectName: currentSubjectLabel,
      midtermScore: existing?.midtermScore ?? 0,
      finalScore: existing?.finalScore ?? 0,
      affectiveScore: existing?.affectiveScore ?? 0,
      bonusScore: existing?.bonusScore ?? 0,
      [field]: val
    };
    await saveExamRecord(record);
  };

  // Export to Excel (.xlsx) with styled columns
  const handleExportExcel = () => {
    if (studentRows.length === 0) {
      addNotification('ไม่มีข้อมูล', 'ไม่มีข้อมูลนักเรียนสำหรับส่งออกไฟล์ Excel', 'warning');
      return;
    }

    const exportData = studentRows.map(r => {
      const rowObj: Record<string, any> = {
        'เลขที่': r.student.studentNumber,
        'รหัสประจำตัว': r.student.studentCode || '-',
        'ชื่อ-นามสกุล': r.student.name,
      };

      // Individual assignment scores
      r.studentGrades.forEach((g, idx) => {
        const colTitle = `งาน ${idx + 1}: ${g.assignment.title} (เต็ม ${g.assignment.maxScore})`;
        rowObj[colTitle] = g.isSubmitted ? g.score : 'ขาดส่ง';
      });

      rowObj['รวมงานส่ง (ชิ้น)'] = `${r.submittedCount}/${classAssignments.length}`;
      rowObj[`รวมคะแนนงานเก็บ (${totalAssignmentMax})`] = r.totalAssignmentScore;
      rowObj[`สอบกลางภาค (${midtermMax})`] = r.midtermScore;
      rowObj[`สอบปลายภาค (${finalMax})`] = r.finalScore;
      rowObj[`จิตพิสัย (${affectiveMax})`] = r.affectiveScore;
      rowObj['คะแนนช่วยพิเศษ'] = r.bonusScore;
      rowObj[`คะแนนรวมสุทธิ (${grandTotalMax})`] = r.grandTotalScore;
      rowObj['ร้อยละ (%)'] = `${r.percentage.toFixed(1)}%`;
      rowObj['เกรด'] = r.grade;
      rowObj['ผลการประเมิน'] = r.isPassed ? 'ผ่าน' : 'ไม่ผ่าน';
      rowObj['สถานะการส่งงาน'] = r.isAllSubmitted ? 'ส่งครบ' : `ขาด ${classAssignments.length - r.submittedCount} งาน`;

      return rowObj;
    });

    const worksheet = XLSX.utils.json_to_sheet(exportData);
    
    // Set column auto width approximation
    const colWidths = Object.keys(exportData[0] || {}).map(key => ({
      wch: Math.max(key.length * 2, 12)
    }));
    worksheet['!cols'] = colWidths;

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'สรุปคะแนนและการส่งงาน');

    const classNameClean = (currentClass?.name || 'Class').replace(/[\/\\?%*:|"<>]/g, '_');
    const fileName = `ArtRoll_ตารางคะแนน_${classNameClean}_${getLocalDateString()}.xlsx`;
    XLSX.writeFile(workbook, fileName);
    addNotification('ส่งออก Excel สำเร็จ', `ดาวน์โหลดไฟล์ ${fileName} เรียบร้อยแล้ว`, 'success');
  };

  // Export Direct PDF (.pdf) using exportElementToPdf with sanitized CSS
  const handleExportPdf = async () => {
    const printElement = printRef.current;
    if (!printElement) return;

    try {
      setIsExportingPdf(true);
      addNotification('กำลังสร้าง PDF', 'กำลังประมวลผลเอกสารสรุปคะแนนสำหรับดาวน์โหลด...', 'info');

      // Temporarily reveal the print element
      printElement.classList.remove('hidden');
      printElement.style.display = 'block';

      const classNameClean = (currentClass?.name || 'Class').replace(/[\/\\?%*:|"<>]/g, '_');
      const fileName = `ArtRoll_รายงานคะแนน_${classNameClean}_${getLocalDateString()}.pdf`;

      await exportElementToPdf(printElement, {
        orientation: 'landscape',
        filename: fileName,
        title: reportTitle
      });

      // Restore hidden state
      printElement.style.display = '';
      printElement.classList.add('hidden');

      addNotification('ส่งออก PDF สำเร็จ', `ดาวน์โหลดไฟล์ PDF ${fileName} เรียบร้อยแล้ว`, 'success');
    } catch (error) {
      console.error('PDF export error:', error);
      // Restore hidden state in case of error
      printElement.style.display = '';
      printElement.classList.add('hidden');
      addNotification('เกิดข้อผิดพลาดในการสร้าง PDF', 'กำลังเปิดหน้าพิมพ์เอกสาร A4 สำหรับบันทึกเป็น PDF...', 'error');
      // Fallback to native print dialog
      setTimeout(() => {
        window.print();
      }, 500);
    } finally {
      setIsExportingPdf(false);
    }
  };

  // Handle Print A4
  const handlePrint = () => {
    window.print();
  };

  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal(
    <div className={`fixed inset-0 z-[9999] flex items-center justify-center ${isMaximized ? 'p-0' : 'p-1 sm:p-2 md:p-3'} bg-slate-900/50 backdrop-blur-sm transition-all animate-in fade-in duration-200`}>
      <div className={`relative w-full ${isMaximized ? 'max-w-none h-full rounded-none border-0' : 'max-w-[99vw] xl:max-w-[98rem] h-[96vh] rounded-2xl sm:rounded-3xl border border-[#dec98b]'} overflow-hidden shadow-[0_25px_60px_-15px_rgba(20,32,27,0.3)] bg-white text-[#14201b] flex flex-col transition-all animate-in zoom-in-95 duration-200`}>

        {/* MODAL HEADER (Hidden in Print) */}
        <div className="no-print px-2.5 sm:px-4 py-2.5 border-b border-[#e8e1d1] bg-[#faf8f3] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <div className="p-1.5 rounded-xl bg-[#064e3b] border border-[#c9a227]/60 text-[#e6c568] shadow-xs shrink-0">
              <FileSpreadsheet className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="flex items-center flex-wrap gap-1.5 min-w-0">
              <h2 className="text-sm sm:text-base font-black text-[#0f291e] tracking-tight whitespace-nowrap">
                สรุปคะแนน & การส่งงาน
              </h2>

              {/* School Selector Dropdown */}
              <div className="flex items-center gap-1 bg-white border border-[#dfd8c8] rounded-lg px-2 py-0.5 shadow-xs">
                <SchoolIcon className="w-3 h-3 text-[#9a7418] shrink-0" />
                <select
                  id="grade-summary-school-select"
                  value={activeSchoolId}
                  onChange={(e) => handleSchoolChange(e.target.value)}
                  className="bg-transparent text-[#0f291e] font-bold text-[11px] sm:text-xs outline-none cursor-pointer max-w-[120px] sm:max-w-[160px] truncate"
                  title="เลือกโรงเรียน"
                >
                  {schools.map(s => (
                    <option key={s.id} value={s.id} className="bg-white text-[#14201b]">
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Classroom Selector Dropdown */}
              <div className="flex items-center gap-1 bg-white border border-[#d6e4dd] rounded-lg px-2 py-0.5 shadow-xs">
                <span className="text-[11px] sm:text-xs text-[#047857] font-semibold">ห้อง:</span>
                <select
                  id="grade-summary-class-select"
                  value={activeClassId}
                  onChange={(e) => handleClassChange(e.target.value)}
                  className="bg-transparent text-[#0f291e] font-bold text-[11px] sm:text-xs outline-none cursor-pointer max-w-[90px] sm:max-w-[120px] truncate"
                  title="เลือกห้องเรียน"
                >
                  {currentSchoolClassrooms.map(c => (
                    <option key={c.id} value={c.id} className="bg-white text-[#14201b]">
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Subject Selector Dropdown */}
              <div className="flex items-center gap-1 bg-white border border-[#dec98b] rounded-lg px-2 py-0.5 shadow-xs">
                <BookOpen className="w-3 h-3 shrink-0" style={{ color: currentSubject?.color || '#9a7418' }} />
                <select
                  id="grade-summary-subject-select"
                  value={activeSubjectId}
                  onChange={(e) => setSelectedSubjectId(e.target.value)}
                  className="bg-transparent text-[#0f291e] font-bold text-[11px] sm:text-xs outline-none cursor-pointer max-w-[120px] sm:max-w-[165px] truncate"
                  title="เลือกรายวิชา"
                >
                  {subjects.map(subj => (
                    <option key={subj.id} value={subj.id} className="bg-white text-[#14201b]">
                      {subj.code ? `${subj.code} ${subj.name}` : subj.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Summary info tag */}
              <span className="hidden lg:inline-block text-[11px] text-[#7c5d12] font-semibold px-2 py-0.5 rounded-md bg-[#faf5e6] border border-[#e6d7ad] truncate tabular-nums">
                นักเรียน {classStudents.length} คน | งาน {classAssignments.length} ชิ้น | รวม {grandTotalMax} คะแนน
              </span>
            </div>
          </div>

          <div className="flex items-center flex-wrap gap-1 sm:gap-1.5 ml-auto">
            {/* View Mode Toggle */}
            <div className="flex items-center p-0.5 bg-white rounded-lg border border-[#e2dccb] text-xs shadow-xs">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`px-2 py-1 rounded-md font-bold transition-all cursor-pointer flex items-center gap-1 text-xs ${
                  viewMode === 'table'
                    ? 'bg-[#065f46] text-white shadow-xs'
                    : 'text-[#5c6860] hover:text-[#14201b]'
                }`}
              >
                <FileSpreadsheet className="w-3 h-3" />
                <span>ตาราง</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('student-check')}
                className={`px-2 py-1 rounded-md font-bold transition-all cursor-pointer flex items-center gap-1 text-xs ${
                  viewMode === 'student-check'
                    ? 'bg-[#b08826] text-white shadow-xs'
                    : 'text-[#5c6860] hover:text-[#14201b]'
                }`}
              >
                <UserCheck className="w-3 h-3" />
                <span>รายคน</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowConfig(!showConfig)}
              className={`p-1.5 sm:px-2 sm:py-1 rounded-lg text-xs font-bold border transition-all flex items-center gap-1 cursor-pointer active:scale-95 ${
                showConfig
                  ? 'bg-[#b08826] text-white border-[#b08826] shadow-xs'
                  : 'bg-white text-[#374151] border-[#e2dccb] hover:border-[#c9a227]'
              }`}
              title="ปรับสัดส่วนคะแนน"
            >
              <Sliders className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{showConfig ? 'ซ่อนเกณฑ์' : 'ปรับเกณฑ์'}</span>
            </button>

            <button
              type="button"
              onClick={handleExportExcel}
              className="p-1.5 sm:px-2.5 sm:py-1 bg-gradient-to-r from-[#065f46] to-[#047857] text-white text-xs font-bold rounded-lg shadow-xs hover:brightness-105 transition-all flex items-center gap-1 cursor-pointer active:scale-95"
              title="ดาวน์โหลดไฟล์ Excel (.xlsx)"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Excel</span>
            </button>

            <button
              type="button"
              onClick={handleExportPdf}
              disabled={isExportingPdf}
              className="p-1.5 sm:px-2.5 sm:py-1 luxury-btn-gold text-xs rounded-lg flex items-center gap-1 cursor-pointer disabled:opacity-50"
              title="ดาวน์โหลดเป็นไฟล์ PDF (.pdf)"
            >
              <FileText className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{isExportingPdf ? 'สร้าง...' : 'PDF'}</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="p-1.5 sm:px-2.5 sm:py-1 bg-white hover:bg-stone-100 text-[#14201b] border border-[#ddd6c5] text-xs font-bold rounded-lg transition-all flex items-center gap-1 cursor-pointer active:scale-95"
              title="พิมพ์เอกสาร A4 หรือบันทึกผ่านหน้าต่างเบราว์เซอร์"
            >
              <Printer className="w-3.5 h-3.5 text-[#5c6860]" />
              <span className="hidden sm:inline">พิมพ์ A4</span>
            </button>

            <button
              type="button"
              onClick={() => setIsMaximized(!isMaximized)}
              className="p-1.5 sm:px-2 sm:py-1 bg-[#faf5e6] hover:bg-[#f2e8cc] text-[#8f6d18] border border-[#dec98b] text-xs font-bold rounded-lg transition-all flex items-center gap-1 cursor-pointer active:scale-95"
              title={isMaximized ? "ย่อหน้าต่างกลับ" : "ขยายเต็มหน้าจอเพื่อดูรายชื่อนักเรียนชัดเจน"}
            >
              {isMaximized ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              <span className="hidden md:inline">{isMaximized ? "ย่อ" : "เต็มจอ"}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="w-7 h-7 rounded-lg bg-white hover:bg-stone-100 text-[#5c6860] hover:text-[#14201b] border border-[#e5dfd0] flex items-center justify-center transition-all cursor-pointer active:scale-90 ml-0.5"
              title="ปิดหน้าต่าง"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* EXAM SCORE CRITERIA & CONFIG BAR */}
        {showConfig && (
          <div className="no-print p-4 bg-[#fcfbf8] border-b border-[#e8e1d1] animate-in slide-in-from-top-2 duration-150">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h4 className="text-xs font-bold text-[#8f6d18] flex items-center gap-1.5">
                  <Sliders className="w-3.5 h-3.5 text-[#b08826]" />
                  กำหนดสัดส่วนคะแนนเต็ม (เพื่อคำนวณเกรดและร้อยละ)
                </h4>
                <p className="text-[11px] text-[#5c6860] mt-0.5">
                  ชิ้นงานศิลปะรวม {totalAssignmentMax} คะแนน + ปรับคะแนนสอบกลางภาค ปลายภาค และจิตพิสัย
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="bg-white p-2 rounded-xl border border-[#e5dfd0]">
                  <label className="block text-[10px] text-[#6b7770] font-semibold">งานศิลปะทั้งหมด</label>
                  <div className="text-sm font-black text-[#047857] mt-0.5 tabular-nums">
                    {totalAssignmentMax} <span className="text-[10px] font-normal text-[#6b7770]">({classAssignments.length} งาน)</span>
                  </div>
                </div>

                <div className="bg-white p-2 rounded-xl border border-[#e5dfd0]">
                  <label className="block text-[10px] text-[#8f6d18] font-semibold">สอบกลางภาค</label>
                  <ScoreInput
                    value={midtermMax}
                    min={0}
                    max={100}
                    allowDecimal={false}
                    blankWhenZero={false}
                    placeholder="20"
                    onChange={(val) => handleSaveConfig(val, finalMax, affectiveMax)}
                    className="w-full bg-[#faf9f5] border border-[#ddd6c5] focus:border-[#b08826] rounded-lg px-2 py-0.5 text-xs text-[#0f291e] font-bold outline-none mt-0.5"
                  />
                </div>

                <div className="bg-white p-2 rounded-xl border border-[#e5dfd0]">
                  <label className="block text-[10px] text-[#8f6d18] font-semibold">สอบปลายภาค</label>
                  <ScoreInput
                    value={finalMax}
                    min={0}
                    max={100}
                    allowDecimal={false}
                    blankWhenZero={false}
                    placeholder="30"
                    onChange={(val) => handleSaveConfig(midtermMax, val, affectiveMax)}
                    className="w-full bg-[#faf9f5] border border-[#ddd6c5] focus:border-[#b08826] rounded-lg px-2 py-0.5 text-xs text-[#0f291e] font-bold outline-none mt-0.5"
                  />
                </div>

                <div className="bg-white p-2 rounded-xl border border-[#e5dfd0]">
                  <label className="block text-[10px] text-[#047857] font-semibold">จิตพิสัย/เวลาเรียน</label>
                  <ScoreInput
                    value={affectiveMax}
                    min={0}
                    max={100}
                    allowDecimal={false}
                    blankWhenZero={false}
                    placeholder="10"
                    onChange={(val) => handleSaveConfig(midtermMax, finalMax, val)}
                    className="w-full bg-[#faf9f5] border border-[#cfe0d7] focus:border-[#047857] rounded-lg px-2 py-0.5 text-xs text-[#0f291e] font-bold outline-none mt-0.5"
                  />
                </div>
              </div>
            </div>

            <div className="mt-3 pt-2.5 border-t border-[#efeae0] flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-[#374151] flex items-center gap-2 flex-wrap">
                <span>คะแนนเต็มรวมทั้งหมด:</span>
                <span className="px-2.5 py-0.5 rounded-lg bg-[#faf5e6] border border-[#dec98b] font-black text-[#8f6d18] tabular-nums">
                  {grandTotalMax} คะแนน
                </span>
                <span className="text-[11px] text-[#6b7770]">
                  (เกณฑ์ตัดเกรด: 80%=4, 75%=3.5, 70%=3, 65%=2.5, 60%=2, 55%=1.5, 50%=1)
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleQuickFillAffective(affectiveMax)}
                  className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-[11px] font-semibold transition-all cursor-pointer active:scale-95"
                >
                  ⚡ ให้จิตพิสัยเต็ม {affectiveMax} ทุกคน
                </button>
              </div>
            </div>
          </div>
        )}

        {/* FILTER & STATS BAR */}
        <div className="no-print px-2.5 sm:px-4 py-2 bg-white border-b border-[#ece6d8] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center flex-wrap gap-1.5">
            <div className="relative w-40 sm:w-56">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[#9a7418]" />
              <input
                type="text"
                placeholder="ค้นหาชื่อ, เลขที่, รหัส..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-[#faf9f5] border border-[#ddd6c5] focus:border-[#b08826] rounded-lg pl-7 pr-2 py-1 text-xs text-[#14201b] placeholder-[#9ca3af] outline-none"
              />
            </div>

            {viewMode === 'table' && (
              <div className="flex items-center gap-0.5 bg-[#faf9f5] p-0.5 rounded-lg border border-[#e5dfd0] text-xs">
                <button
                  type="button"
                  onClick={() => setFilterStatus('all')}
                  className={`px-2 py-0.5 rounded-md font-medium transition-all text-xs cursor-pointer ${
                    filterStatus === 'all' ? 'bg-[#065f46] text-white font-bold' : 'text-[#5c6860] hover:text-[#14201b]'
                  }`}
                >
                  ทั้งหมด ({studentRows.length})
                </button>
                <button
                  type="button"
                  onClick={() => setFilterStatus('complete')}
                  className={`px-2 py-0.5 rounded-md font-medium transition-all text-xs cursor-pointer ${
                    filterStatus === 'complete' ? 'bg-emerald-600 text-white font-bold' : 'text-[#5c6860] hover:text-[#14201b]'
                  }`}
                >
                  ส่งครบ ({stats.complete})
                </button>
                <button
                  type="button"
                  onClick={() => setFilterStatus('incomplete')}
                  className={`px-2 py-0.5 rounded-md font-medium transition-all text-xs cursor-pointer ${
                    filterStatus === 'incomplete' ? 'bg-rose-600 text-white font-bold' : 'text-[#5c6860] hover:text-[#14201b]'
                  }`}
                >
                  ค้างส่ง ({stats.incomplete})
                </button>
                <button
                  type="button"
                  onClick={() => setFilterStatus('passed')}
                  className={`px-2 py-0.5 rounded-md font-medium transition-all text-xs cursor-pointer ${
                    filterStatus === 'passed' ? 'bg-teal-600 text-white font-bold' : 'text-[#5c6860] hover:text-[#14201b]'
                  }`}
                >
                  ผ่าน ({stats.passCount})
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5 text-xs">
            <div className="px-2.5 py-0.5 rounded-lg bg-[#faf5e6] border border-[#e6d7ad] flex items-center gap-1 whitespace-nowrap text-[11px] tabular-nums">
              <TrendingUp className="w-3 h-3 text-[#9a7418]" />
              <span className="text-[#6b7770]">เฉลี่ยรวม:</span>
              <span className="font-bold text-[#8f6d18]">{stats.avgScore}</span>
              <span className="text-[10px] text-[#6b7770]">({stats.avgPct}%)</span>
            </div>

            <div className="px-2.5 py-0.5 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center gap-1 whitespace-nowrap text-[11px] tabular-nums">
              <Award className="w-3 h-3 text-emerald-700" />
              <span className="text-[#5c6860]">เกรด 4:</span>
              <span className="font-bold text-emerald-800">{stats.grade4Count} คน</span>
            </div>
          </div>
        </div>

        {/* MAIN DATA CONTAINER */}
        <div
          className={`flex-1 min-h-0 p-2 sm:p-3 bg-[#faf9f6] ${
            classStudents.length > 0 && viewMode === 'table'
              ? 'overflow-hidden flex flex-col'
              : 'overflow-auto'
          }`}
        >

          {classStudents.length === 0 ? (
            <div className="py-16 text-center text-[#5c6860] space-y-3">
              <Users className="w-12 h-12 text-[#b08826] mx-auto" />
              <h3 className="text-base font-bold text-[#0f291e]">
                ยังไม่มีข้อมูลนักเรียนในห้อง {currentClass?.name || 'นี้'}
              </h3>
              <p className="text-xs text-[#6b7770] max-w-md mx-auto">
                กรุณาเลือกห้องเรียนที่มีนักเรียนจากเมนูด้านบน หรือเพิ่มรายชื่อนักเรียนในแท็บ "จัดการข้อมูล"
              </p>
              <div className="pt-2 flex justify-center gap-2 flex-wrap">
                {classRooms.map(c => (
                  <button
                    key={c.id}
                    onClick={() => setActiveClassId(c.id)}
                    className="px-3 py-1.5 rounded-xl bg-white hover:bg-[#faf5e6] border border-[#dec98b] text-[#8f6d18] text-xs font-bold cursor-pointer shadow-xs"
                  >
                    ดูห้อง {c.name}
                  </button>
                ))}
              </div>
            </div>
          ) : viewMode === 'student-check' ? (
            /* STUDENT CHECK VIEW MODE */
            <div className="space-y-4">
              <div className="p-3.5 bg-white rounded-2xl border border-[#e5decb] flex items-center justify-between shadow-xs">
                <div>
                  <h4 className="text-sm font-bold text-[#0f291e] flex items-center gap-1.5">
                    <UserCheck className="w-4 h-4 text-[#047857]" />
                    โหมดตรวจสอบคะแนนสำหรับนักเรียน (Student Grade Check)
                  </h4>
                  <p className="text-xs text-[#5c6860]">
                    นักเรียนสามารถค้นหาชื่อหรือเลขที่เพื่อดูผลการประเมิน รายการงานที่ส่งแล้ว และคะแนนสอบรายวิชา
                  </p>
                </div>
                <span className="text-xs font-bold text-[#6b7770]">
                  แสดง {filteredRows.length} คน
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {filteredRows.map(row => (
                  <div
                    key={row.student.id}
                    className="bg-white border border-[#e6e0d0] rounded-2xl p-4 shadow-sm hover:border-[#c9a227] transition-all relative overflow-hidden group"
                  >
                    <div className="flex items-start justify-between pb-3 border-b border-[#f0ece1]">
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-xl bg-[#064e3b] text-[#e6c568] flex items-center justify-center font-mono font-bold text-xs shadow-xs">
                          {row.student.studentNumber}
                        </div>
                        <div>
                          <h4 className="text-sm font-bold text-[#0f291e] group-hover:text-[#047857] transition-colors">
                            {row.student.name}
                          </h4>
                          <p className="text-[11px] text-[#6b7770] font-mono">
                            รหัส: {row.student.studentCode || '-'} | ห้อง {currentClass?.name}
                          </p>
                        </div>
                      </div>

                      <div className="text-right">
                        <span className={`inline-block px-2.5 py-1 rounded-xl text-xs font-black ${
                          row.grade === '4' ? 'bg-emerald-600 text-white' :
                          row.grade === '3.5' || row.grade === '3' ? 'bg-teal-600 text-white' :
                          row.grade === '2.5' || row.grade === '2' ? 'bg-amber-500 text-white' :
                          row.grade === '1.5' || row.grade === '1' ? 'bg-orange-500 text-white' :
                          'bg-rose-600 text-white'
                        }`}>
                          เกรด {row.grade}
                        </span>
                        <div className="text-[10px] text-[#6b7770] mt-0.5 tabular-nums">
                          {row.percentage.toFixed(1)}%
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-4 gap-2 my-3 text-center tabular-nums">
                      <div className="bg-[#faf9f5] p-1.5 rounded-xl border border-[#ece8dc]">
                        <span className="block text-[9px] text-[#6b7770]">งานเก็บ ({totalAssignmentMax})</span>
                        <span className="text-xs font-bold text-emerald-700">{row.totalAssignmentScore}</span>
                      </div>
                      <div className="bg-[#faf9f5] p-1.5 rounded-xl border border-[#ece8dc]">
                        <span className="block text-[9px] text-[#6b7770]">กลางภาค ({midtermMax})</span>
                        <span className="text-xs font-bold text-[#8f6d18]">{row.midtermScore}</span>
                      </div>
                      <div className="bg-[#faf9f5] p-1.5 rounded-xl border border-[#ece8dc]">
                        <span className="block text-[9px] text-[#6b7770]">ปลายภาค ({finalMax})</span>
                        <span className="text-xs font-bold text-[#8f6d18]">{row.finalScore}</span>
                      </div>
                      <div className="bg-[#faf9f5] p-1.5 rounded-xl border border-[#ece8dc]">
                        <span className="block text-[9px] text-[#6b7770]">จิตพิสัย ({affectiveMax})</span>
                        <span className="text-xs font-bold text-teal-700">{row.affectiveScore}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-emerald-50/75 border border-emerald-200 mb-2 text-xs tabular-nums">
                      <span className="text-emerald-800 font-semibold">คะแนนช่วยพิเศษ:</span>
                      <div className="flex items-center gap-1.5">
                        <span className="font-extrabold text-emerald-700">
                          {row.bonusScore > 0 ? `+${row.bonusScore}` : '0'}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleExamScoreChange(row.student.id, 'bonusScore', Number((row.bonusScore + 1).toFixed(2)))}
                          className="bonus-plus-btn inline-flex items-center gap-0.5 px-2 py-0.5 rounded-lg text-[11px] font-extrabold cursor-pointer select-none"
                          title="เพิ่มคะแนนช่วยพิเศษ +1"
                        >
                          <svg
                            viewBox="0 0 16 16"
                            fill="currentColor"
                            className="w-2.5 h-2.5 text-[#fef08a] bonus-sparkle-twinkle relative z-10 shrink-0"
                            aria-hidden="true"
                          >
                            <path d="M8 0.8L9.6 5.4L14.2 7L9.6 8.6L8 13.2L6.4 8.6L1.8 7L6.4 5.4L8 0.8Z" />
                          </svg>
                          <span className="relative z-10 leading-none">+1</span>
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-[#faf5e6] border border-[#e6d7ad] mb-3 text-xs tabular-nums">
                      <span className="text-[#5c6860] font-medium">คะแนนรวมสุทธิ:</span>
                      <span className="font-black text-[#0f291e] text-sm">
                        {row.grandTotalScore} / {grandTotalMax} คะแนน
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] text-[#6b7770] pb-1">
                        <span>รายการชิ้นงาน ({row.submittedCount}/{classAssignments.length})</span>
                        <span className={row.isAllSubmitted ? 'text-emerald-700 font-bold' : 'text-rose-600 font-bold'}>
                          {row.isAllSubmitted ? '✓ ส่งครบถ้วน' : `ค้างส่ง ${classAssignments.length - row.submittedCount} งาน`}
                        </span>
                      </div>

                      <div className="max-h-32 overflow-y-auto space-y-1 pr-1">
                        {row.studentGrades.map((g, idx) => (
                          <div
                            key={g.assignment.id}
                            className={`flex items-center justify-between p-1.5 rounded-lg text-xs border ${
                              g.grade?.isAngelCard
                                ? 'bg-gradient-to-r from-[#fffbeb] to-[#fdf2f8] border-[#e2c265]'
                                : g.isSubmitted
                                  ? 'bg-emerald-50 border-emerald-200'
                                  : 'bg-rose-50 border-rose-200'
                            }`}
                          >
                            <span className="truncate max-w-[140px] text-[#1f2937]">
                              {idx + 1}. {g.assignment.title}
                            </span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <CompactLetterRankBadge
                                score={g.score}
                                maxScore={g.assignment.maxScore}
                                status={g.status}
                                isAngelCard={g.grade?.isAngelCard}
                              />
                              {g.isSubmitted ? (
                                <>
                                  <span className="font-bold text-emerald-700 tabular-nums">{g.score}/{g.assignment.maxScore}</span>
                                  {g.grade?.artworkImage && (
                                    <button
                                      type="button"
                                      onClick={() => setPreviewImage({
                                        url: g.grade!.artworkImage!,
                                        studentName: row.student.name,
                                        assignmentTitle: g.assignment.title
                                      })}
                                      className="text-[#9a7418] hover:text-[#0f291e] cursor-pointer"
                                      title="ดูภาพผลงาน"
                                    >
                                      <Eye className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </>
                              ) : (
                                <span className="text-[10px] text-rose-600 font-bold">ค้างส่ง</span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            /* FULL CLASS SCREEN TABLE */
            <div className="no-print flex-1 min-h-0 overflow-auto rounded-2xl border border-[#e5decb] shadow-sm bg-white">
              <table className="w-full text-left text-xs border-separate border-spacing-0">
                <thead className="sticky top-0 z-20 shadow-[0_2px_8px_rgba(6,78,59,0.16)]">
                  <tr className="bg-[#064e3b] text-white font-bold">
                    <th className="py-3 px-3 text-center w-12 border-r border-b border-white/15 bg-[#064e3b]">เลขที่</th>
                    <th className="py-3 px-3 w-20 border-r border-b border-white/15 bg-[#064e3b]">รหัส</th>
                    <th className="py-3 px-4 min-w-[140px] border-r border-b border-white/15 bg-[#064e3b]">ชื่อ-นามสกุล</th>

                    {classAssignments.map((asgn, idx) => (
                      <th
                        key={asgn.id}
                        className="py-3 px-2 text-center min-w-[95px] max-w-[130px] border-r border-white/15 bg-[#065f46]"
                        title={`${asgn.title} (เต็ม ${asgn.maxScore} คะแนน)`}
                      >
                        <div className="truncate font-semibold text-white text-[11px]">
                          งาน {idx + 1}: {asgn.title}
                        </div>
                        <div className="text-[10px] text-[#f3d375] font-mono">
                          (เต็ม {asgn.maxScore})
                        </div>
                      </th>
                    ))}

                    <th className="py-3 px-2.5 text-center min-w-[85px] border-r border-white/15 bg-[#054a37]">
                      <div>รวมงานส่ง</div>
                      <div className="text-[10px] text-emerald-200">({classAssignments.length} ชิ้น)</div>
                    </th>

                    <th className="py-3 px-2.5 text-center min-w-[85px] border-r border-white/15 bg-[#047857] text-white">
                      <div>คะแนนงาน</div>
                      <div className="text-[10px] text-emerald-100">(เต็ม {totalAssignmentMax})</div>
                    </th>

                    <th className="py-3 px-2.5 text-center min-w-[80px] border-r border-white/15 bg-[#785a14] text-[#fef3c7]">
                      <div>สอบกลางภาค</div>
                      <div className="text-[10px] text-amber-200">(เต็ม {midtermMax})</div>
                    </th>

                    <th className="py-3 px-2.5 text-center min-w-[80px] border-r border-white/15 bg-[#785a14] text-[#fef3c7]">
                      <div>สอบปลายภาค</div>
                      <div className="text-[10px] text-amber-200">(เต็ม {finalMax})</div>
                    </th>

                    <th className="py-3 px-2.5 text-center min-w-[80px] border-r border-white/15 bg-[#0f5c4d] text-teal-100">
                      <div>จิตพิสัย</div>
                      <div className="text-[10px] text-teal-200">(เต็ม {affectiveMax})</div>
                    </th>

                    <th className="py-3 px-2.5 text-center min-w-[138px] border-r border-white/15 bg-[#15803d] text-white">
                      <div>คะแนนช่วยพิเศษ</div>
                      <div className="text-[10px] text-emerald-100">(กด +1 เพิ่มทันที)</div>
                    </th>

                    <th className="py-3 px-3 text-center min-w-[85px] border-r border-white/15 bg-[#8f6d18] text-white">
                      <div>รวมสุทธิ</div>
                      <div className="text-[10px] text-amber-100">(เต็ม {grandTotalMax})</div>
                    </th>

                    <th className="py-3 px-2 text-center w-14 border-r border-white/15 bg-[#065f46] text-emerald-100">
                      %
                    </th>

                    <th className="py-3 px-3 text-center w-16 border-r border-white/15 bg-[#785a14] text-amber-100">
                      เกรด
                    </th>

                    <th className="py-3 px-3 text-center min-w-[80px] border-b border-white/15 bg-[#064e3b]">
                      สถานะ
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#efeae0]">
                  {filteredRows.length === 0 ? (
                    <tr>
                      <td colSpan={13 + classAssignments.length} className="py-12 text-center text-[#6b7770]">
                        ไม่พบข้อมูลนักเรียนตามเงื่อนไขที่เลือก
                      </td>
                    </tr>
                  ) : (
                    filteredRows.map((row, idx) => (
                      <tr
                        key={row.student.id}
                        className={`hover:bg-[#faf6ea]/60 transition-colors ${
                          idx % 2 === 0 ? 'bg-white' : 'bg-[#fcfbf8]'
                        }`}
                      >
                        <td className="py-2.5 px-3 text-center font-bold text-[#8f6d18] border-r border-[#efeae0] tabular-nums">
                          {row.student.studentNumber}
                        </td>

                        <td className="py-2.5 px-3 font-mono text-[#6b7770] text-[11px] border-r border-[#efeae0]">
                          {row.student.studentCode || '-'}
                        </td>

                        <td className="py-2.5 px-4 font-semibold text-[#111827] border-r border-[#efeae0] whitespace-nowrap">
                          {row.student.name}
                        </td>

                        {row.studentGrades.map((g) => (
                          <td
                            key={g.assignment.id}
                            className="py-2 px-2 text-center border-r border-[#efeae0]"
                          >
                            {g.isSubmitted ? (
                              <div className="flex items-center justify-center gap-1">
                                <span className="font-bold text-emerald-700 tabular-nums">
                                  {g.score}
                                </span>
                                <CompactLetterRankBadge
                                  score={g.score}
                                  maxScore={g.assignment.maxScore}
                                  status={g.status}
                                  isAngelCard={g.grade?.isAngelCard}
                                />
                                {g.grade?.artworkImage && (
                                  <button
                                    type="button"
                                    onClick={() => setPreviewImage({
                                      url: g.grade!.artworkImage!,
                                      studentName: row.student.name,
                                      assignmentTitle: g.assignment.title
                                    })}
                                    className="w-4 h-4 rounded text-[#7a857e] hover:text-[#9a7418] transition-colors cursor-pointer"
                                    title="ดูรูปภาพผลงาน"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            ) : (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-50 text-rose-600 border border-rose-200 font-semibold">
                                ค้างส่ง
                              </span>
                            )}
                          </td>
                        ))}

                        <td className="py-2.5 px-2.5 text-center border-r border-[#efeae0] tabular-nums">
                          <span className={`font-bold ${row.isAllSubmitted ? 'text-emerald-700' : 'text-amber-700'}`}>
                            {row.submittedCount}/{classAssignments.length}
                          </span>
                        </td>

                        <td className="py-2.5 px-2.5 text-center font-bold text-emerald-800 border-r border-[#efeae0] bg-emerald-50/50 tabular-nums">
                          {row.totalAssignmentScore}
                        </td>

                        {/* EXAM: สอบกลางภาค (Editable via ScoreInput) */}
                        <td className="py-1.5 px-1.5 text-center border-r border-[#efeae0] bg-amber-50/30">
                          <ScoreInput
                            value={row.midtermScore}
                            min={0}
                            max={midtermMax}
                            blankWhenZero={true}
                            placeholder="-"
                            onChange={(val) => handleExamScoreChange(row.student.id, 'midtermScore', val)}
                            className="w-16 text-center bg-white border border-[#dfd2ae] focus:border-[#b08826] focus:ring-2 focus:ring-[#d4af37]/20 rounded-lg py-1 text-xs font-bold text-[#0f291e] outline-none placeholder:text-[#b8b09c]"
                          />
                        </td>

                        {/* EXAM: สอบปลายภาค (Editable via ScoreInput) */}
                        <td className="py-1.5 px-1.5 text-center border-r border-[#efeae0] bg-amber-50/30">
                          <ScoreInput
                            value={row.finalScore}
                            min={0}
                            max={finalMax}
                            blankWhenZero={true}
                            placeholder="-"
                            onChange={(val) => handleExamScoreChange(row.student.id, 'finalScore', val)}
                            className="w-16 text-center bg-white border border-[#dfd2ae] focus:border-[#b08826] focus:ring-2 focus:ring-[#d4af37]/20 rounded-lg py-1 text-xs font-bold text-[#0f291e] outline-none placeholder:text-[#b8b09c]"
                          />
                        </td>

                        {/* EXAM: จิตพิสัย (Editable via ScoreInput) */}
                        <td className="py-1.5 px-1.5 text-center border-r border-[#efeae0] bg-emerald-50/25">
                          <ScoreInput
                            value={row.affectiveScore}
                            min={0}
                            max={affectiveMax}
                            blankWhenZero={true}
                            placeholder="-"
                            onChange={(val) => handleExamScoreChange(row.student.id, 'affectiveScore', val)}
                            className="w-16 text-center bg-white border border-emerald-300 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 rounded-lg py-1 text-xs font-bold text-emerald-900 outline-none placeholder:text-[#b8b09c]"
                          />
                        </td>

                        {/* BONUS: คะแนนช่วยพิเศษ (+1 Quick Button & Editable Input) */}
                        <td className="py-1.5 px-2 text-center border-r border-[#efeae0] bg-emerald-50/35">
                          <div className="inline-flex items-center justify-center gap-1">
                            <button
                              type="button"
                              disabled={row.bonusScore <= 0}
                              onClick={() => {
                                const next = Math.max(0, Number((row.bonusScore - 1).toFixed(2)));
                                handleExamScoreChange(row.student.id, 'bonusScore', next);
                              }}
                              title="ลดคะแนนช่วยพิเศษ -1"
                              className="w-6 h-7 rounded-lg bg-white hover:bg-rose-50 text-[#6b7770] hover:text-rose-600 border border-emerald-200/80 text-xs font-bold transition-all cursor-pointer active:scale-90 disabled:opacity-35 disabled:cursor-not-allowed select-none"
                            >
                              -
                            </button>
                            <ScoreInput
                              value={row.bonusScore}
                              min={0}
                              max={100}
                              blankWhenZero={true}
                              placeholder="0"
                              onChange={(val) => handleExamScoreChange(row.student.id, 'bonusScore', val)}
                              className="w-12 text-center bg-white border border-emerald-300 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-400/25 rounded-lg py-1 text-xs font-extrabold text-emerald-800 outline-none placeholder:text-[#9fb3a8]"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const next = Number((row.bonusScore + 1).toFixed(2));
                                handleExamScoreChange(row.student.id, 'bonusScore', next);
                              }}
                              title="กด 1 ครั้ง เพิ่มคะแนนช่วยพิเศษ +1"
                              className="bonus-plus-btn inline-flex items-center gap-0.5 h-7 px-2 rounded-lg text-xs font-extrabold tabular-nums cursor-pointer select-none"
                            >
                              <svg
                                viewBox="0 0 16 16"
                                fill="currentColor"
                                className="w-2.5 h-2.5 text-[#fef08a] bonus-sparkle-twinkle relative z-10 shrink-0"
                                aria-hidden="true"
                              >
                                <path d="M8 0.8L9.6 5.4L14.2 7L9.6 8.6L8 13.2L6.4 8.6L1.8 7L6.4 5.4L8 0.8Z" />
                              </svg>
                              <span className="relative z-10 leading-none">+1</span>
                            </button>
                          </div>
                        </td>

                        {/* คะแนนรวมสุทธิ */}
                        <td className="py-2.5 px-3 text-center font-black text-[#8f6d18] text-sm border-r border-[#efeae0] bg-[#faf5e6] tabular-nums">
                          {row.grandTotalScore}
                        </td>

                        {/* ร้อยละ % */}
                        <td className="py-2.5 px-2 text-center font-semibold text-emerald-800 border-r border-[#efeae0] tabular-nums">
                          {row.percentage.toFixed(0)}%
                        </td>

                        {/* เกรด */}
                        <td className="py-2 px-2 text-center border-r border-[#efeae0]">
                          <span className={`inline-block px-2 py-0.5 rounded-lg text-xs font-black ${
                            row.grade === '4' ? 'bg-emerald-600 text-white' :
                            row.grade === '3.5' || row.grade === '3' ? 'bg-teal-600 text-white' :
                            row.grade === '2.5' || row.grade === '2' ? 'bg-amber-500 text-white' :
                            row.grade === '1.5' || row.grade === '1' ? 'bg-orange-500 text-white' :
                            'bg-rose-600 text-white'
                          }`}>
                            {row.grade}
                          </span>
                        </td>

                        {/* สถานะ */}
                        <td className="py-2 px-3 text-center">
                          {row.isAllSubmitted ? (
                            <span className="text-[11px] font-semibold text-emerald-700 flex items-center justify-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5" /> ครบถ้วน
                            </span>
                          ) : (
                            <span className="text-[11px] font-semibold text-rose-600 flex items-center justify-center gap-1">
                              <AlertCircle className="w-3.5 h-3.5" /> ค้างส่ง
                            </span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* OFFICIAL A4 PRINT TEMPLATE (Hidden on screen, Used by window.print() & PDF Generator) */}
          <div ref={printRef} className="hidden print:block bg-white text-gray-900 p-6 sm:p-10 font-sans print-a4-page">
            {/* Header */}
            <div className="text-center pb-4 border-b-2 border-gray-900">
              <h1 className="text-xl font-black text-gray-900">{reportTitle}</h1>
              <p className="text-sm font-bold text-gray-800 mt-1">
                โรงเรียน {currentSchool?.name || '-'} | ห้องเรียน {currentClass?.name || '-'}
              </p>
              <p className="text-xs text-gray-600 mt-0.5">
                คะแนนรวมทั้งหมด {grandTotalMax} คะแนน (ชิ้นงานศิลปะ {totalAssignmentMax} + สอบกลางภาค {midtermMax} + สอบปลายภาค {finalMax} + จิตพิสัย {affectiveMax})
              </p>
            </div>

            {/* Print Table */}
            <div className="mt-4">
              <table className="w-full text-left text-[10px] border-collapse border border-gray-400">
                <thead>
                  <tr className="bg-gray-100 text-gray-900 font-bold border-b border-gray-400">
                    <th className="py-1.5 px-2 border border-gray-400 text-center w-8">ที่</th>
                    <th className="py-1.5 px-2 border border-gray-400 w-16">รหัส</th>
                    <th className="py-1.5 px-2 border border-gray-400 min-w-[120px]">ชื่อ-นามสกุล</th>
                    {classAssignments.map((a, i) => (
                      <th key={a.id} className="py-1.5 px-1 border border-gray-400 text-center">
                        <div>งาน {i + 1}</div>
                        <div className="text-[9px] font-normal">({a.maxScore})</div>
                      </th>
                    ))}
                    <th className="py-1.5 px-1 border border-gray-400 text-center">รวมงาน ({totalAssignmentMax})</th>
                    <th className="py-1.5 px-1 border border-gray-400 text-center">กลางภาค ({midtermMax})</th>
                    <th className="py-1.5 px-1 border border-gray-400 text-center">ปลายภาค ({finalMax})</th>
                    <th className="py-1.5 px-1 border border-gray-400 text-center">จิตพิสัย ({affectiveMax})</th>
                    <th className="py-1.5 px-1 border border-gray-400 text-center">ช่วยพิเศษ</th>
                    <th className="py-1.5 px-1.5 border border-gray-400 text-center font-black">รวม ({grandTotalMax})</th>
                    <th className="py-1.5 px-1 border border-gray-400 text-center">%</th>
                    <th className="py-1.5 px-1 border border-gray-400 text-center font-black">เกรด</th>
                    <th className="py-1.5 px-1 border border-gray-400 text-center">ผล</th>
                  </tr>
                </thead>
                <tbody>
                  {studentRows.map((r, i) => (
                    <tr key={r.student.id} className={i % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                      <td className="py-1 px-1.5 border border-gray-300 text-center font-bold">{r.student.studentNumber}</td>
                      <td className="py-1 px-1.5 border border-gray-300 font-mono text-gray-700">{r.student.studentCode || '-'}</td>
                      <td className="py-1 px-2 border border-gray-300 font-medium">{r.student.name}</td>
                      {r.studentGrades.map(g => (
                        <td key={g.assignment.id} className="py-1 px-1 border border-gray-300 text-center">
                          {g.isSubmitted ? g.score : '-'}
                        </td>
                      ))}
                      <td className="py-1 px-1 border border-gray-300 text-center font-bold text-gray-900">{r.totalAssignmentScore}</td>
                      <td className="py-1 px-1 border border-gray-300 text-center">{r.midtermScore}</td>
                      <td className="py-1 px-1 border border-gray-300 text-center">{r.finalScore}</td>
                      <td className="py-1 px-1 border border-gray-300 text-center">{r.affectiveScore}</td>
                      <td className="py-1 px-1 border border-gray-300 text-center font-semibold">
                        {r.bonusScore > 0 ? `+${r.bonusScore}` : '-'}
                      </td>
                      <td className="py-1 px-1.5 border border-gray-300 text-center font-black text-black">{r.grandTotalScore}</td>
                      <td className="py-1 px-1 border border-gray-300 text-center">{r.percentage.toFixed(0)}%</td>
                      <td className="py-1 px-1 border border-gray-300 text-center font-bold">{r.grade}</td>
                      <td className="py-1 px-1 border border-gray-300 text-center font-semibold text-gray-800">
                        {r.isPassed ? 'ผ่าน' : 'ไม่ผ่าน'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Official Signatures */}
            <div className="mt-8 pt-4 grid grid-cols-2 gap-8 text-center text-xs text-gray-800">
              <div>
                <div className="w-48 border-b border-gray-400 mx-auto mb-2" />
                <p className="font-semibold">({teacherName})</p>
                <p className="text-gray-500">ครูผู้สอนวิชาศิลปะ</p>
              </div>
              <div>
                <div className="w-48 border-b border-gray-400 mx-auto mb-2" />
                <p className="font-semibold">(..........................................................)</p>
                <p className="text-gray-500">หัวหน้าฝ่ายวิชาการ / นายทะเบียน</p>
              </div>
            </div>
          </div>
        </div>

        {/* FOOTER (Hidden on Print) */}
        <div className="no-print px-3 sm:px-4 py-2 border-t border-[#e8e1d1] bg-[#faf8f3] flex items-center justify-between gap-2 shrink-0">
          <div className="text-[11px] sm:text-xs text-[#5c6860] flex items-center gap-1.5 truncate">
            <span>💡 กรอกคะแนนสอบ จิตพิสัย หรือกด +1 เพิ่มคะแนนช่วยพิเศษในตารางได้โดยตรง ระบบจะคำนวณเกรดและบันทึกอัตโนมัติ</span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded-lg text-xs font-bold bg-white hover:bg-stone-100 text-[#14201b] border border-[#ddd6c5] transition-all cursor-pointer active:scale-95"
            >
              ปิดหน้าต่าง
            </button>
          </div>
        </div>
      </div>

      {/* ARTWORK LIGHTBOX MODAL */}
      {previewImage && (
        <div
          className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-slate-900/65 backdrop-blur-md"
          onClick={() => setPreviewImage(null)}
        >
          <div
            className="relative max-w-2xl w-full bg-white border border-[#dec98b] rounded-3xl p-4 sm:p-6 shadow-2xl text-[#14201b]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#efeae0] mb-4">
              <div>
                <h4 className="font-bold text-[#0f291e] text-sm sm:text-base">{previewImage.studentName}</h4>
                <p className="text-xs text-[#8f6d18]">{previewImage.assignmentTitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewImage(null)}
                className="w-7 h-7 rounded-full bg-[#f6f4ee] hover:bg-[#ece7db] text-[#5c6860] flex items-center justify-center cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="flex items-center justify-center bg-[#faf9f5] border border-[#e6e0d0] rounded-2xl overflow-hidden max-h-[60vh]">
              <img
                src={previewImage.url}
                alt="Artwork"
                className="max-h-[60vh] w-auto object-contain rounded-xl"
              />
            </div>
          </div>
        </div>
      )}
    </div>,
    document.body
  );
};
