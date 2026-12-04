import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useApp, isRecordForSubject, buildSubjectScopedId, getSubjectStorageSuffix } from '../context/AppContext';
import { Student, ExamRecord } from '../types';
import { exportElementToPdf } from '../utils/pdfExport';
import { ScoreInput } from './ScoreInput';
import * as XLSX from 'xlsx';
import {
  Award,
  BookOpen,
  School as SchoolIcon,
  Edit3,
  Check,
  X,
  FileSpreadsheet,
  Download,
  Printer,
  Search,
  Sliders,
  ShieldCheck
} from 'lucide-react';

interface CourseInfoConfig {
  courseCode: string;
  courseName: string;
  subjectGroup: string;
  gradeLevel: string;
  credits: string;
  totalHours: string;
  term: string;
  academicYear: string;
  schoolName: string;
  affiliation: string;
  teacherName: string;
  headOfDepartment: string;
  headOfAcademic: string;
  directorName: string;
  enforceAttendanceRule: boolean; // ตรวจสอบเกณฑ์เวลาเรียน 80% (ถ้าไม่ถึง ได้ มส.)
  minimumAttendancePct: number;
}

export const PP5CourseGradeReport: React.FC = () => {
  const {
    students,
    assignments,
    grades,
    examRecords,
    examConfigs,
    attendanceRecords,
    selectedSchoolId,
    selectedClassId,
    selectedSubjectId,
    setSelectedSchoolId,
    setSelectedClassId,
    schools,
    classRooms,
    subjects,
    saveExamRecord,
    saveExamConfig,
    addNotification
  } = useApp();

  const printRef = useRef<HTMLDivElement>(null);

  // Active School, Classroom & Subject
  const currentSchool = useMemo(() => {
    return schools.find(s => s.id === selectedSchoolId) || schools[0];
  }, [schools, selectedSchoolId]);

  const currentSchoolClassrooms = useMemo(() => {
    if (!selectedSchoolId) return classRooms;
    const filtered = classRooms.filter(c => c.schoolId === selectedSchoolId);
    return filtered.length > 0 ? filtered : classRooms;
  }, [classRooms, selectedSchoolId]);

  const currentClass = useMemo(() => {
    return classRooms.find(c => c.id === selectedClassId) || currentSchoolClassrooms[0] || classRooms[0];
  }, [classRooms, currentSchoolClassrooms, selectedClassId]);

  const currentSubject = useMemo(() => {
    return subjects.find(s => s.id === selectedSubjectId) || subjects[0];
  }, [subjects, selectedSubjectId]);

  const activeSubjectId = currentSubject?.id || selectedSubjectId;
  const currentSubjectLabel = currentSubject
    ? (currentSubject.code ? `${currentSubject.code} ${currentSubject.name}` : currentSubject.name)
    : '';

  // Assignments for current class & subject
  const classAssignments = useMemo(() => {
    if (!currentClass?.id) return [];
    return assignments
      .filter(a => a.classId === currentClass.id && isRecordForSubject(a.subjectId, activeSubjectId, subjects))
      .sort((a, b) => a.createdAt - b.createdAt);
  }, [assignments, currentClass?.id, activeSubjectId, subjects]);

  // Total Max Assignment Score directly from class assignments (e.g. 40 if assignments sum to 40)
  const totalAssignmentMax = useMemo(() => {
    return classAssignments.reduce((acc, a) => acc + (a.maxScore || 0), 0);
  }, [classAssignments]);

  // Sync Exam Max Scores with GradeSummaryModal from localStorage (scoped per class & subject)
  const [midtermMax, setMidtermMax] = useState<number>(20);
  const [finalMax, setFinalMax] = useState<number>(30);
  const [affectiveMax, setAffectiveMax] = useState<number>(10);

  useEffect(() => {
    if (currentClass?.id) {
      const cfgKey = getSubjectStorageSuffix(currentClass.id, activeSubjectId);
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
  }, [currentClass?.id, activeSubjectId, examConfigs]);

  // Formative & Grand Total Max
  const formativeMax = totalAssignmentMax + midtermMax + affectiveMax;
  const grandTotalMax = formativeMax + finalMax;

  // Course Information Configuration
  const defaultInfo: CourseInfoConfig = useMemo(() => ({
    courseCode: 'ศ21101',
    courseName: 'ทัศนศิลป์ 1 (ศิลปะ)',
    subjectGroup: 'กลุ่มสาระการเรียนรู้ศิลปะ',
    gradeLevel: currentClass?.name || 'มัธยมศึกษาปีที่ 1',
    credits: '1.0 หน่วยกิต',
    totalHours: '40 ชั่วโมง/ภาคเรียน (2 คาบ/สัปดาห์)',
    term: currentClass?.term || '1',
    academicYear: currentClass?.academicYear || '2569',
    schoolName: currentSchool?.name || 'โรงเรียนสาธิตการศึกษาขั้นพื้นฐาน',
    affiliation: 'สำนักงานเขตพื้นที่การศึกษามัธยมศึกษา (สพม.)',
    teacherName: 'ครูผู้สอนวิชาศิลปะ',
    headOfDepartment: 'หัวหน้ากลุ่มสาระการเรียนรู้ศิลปะ',
    headOfAcademic: 'หัวหน้างานวัดและประเมินผลการศึกษา',
    directorName: 'ผู้อำนวยการสถานศึกษา',
    enforceAttendanceRule: true,
    minimumAttendancePct: 80
  }), [currentClass, currentSchool]);

  const [courseInfo, setCourseInfo] = useState<CourseInfoConfig>(defaultInfo);
  const [showConfigModal, setShowConfigModal] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [gradeFilter, setGradeFilter] = useState<'all' | 'pass' | 'fail' | 'honor' | 'problem'>('all');
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  // Quick Inline Score Edit
  const [quickEditStudentId, setQuickEditStudentId] = useState<string | null>(null);
  const [quickScores, setQuickScores] = useState<{ midterm: number | undefined; final: number | undefined; affective: number | undefined }>({
    midterm: undefined,
    final: undefined,
    affective: undefined
  });

  // Load saved config for current classroom & subject
  useEffect(() => {
    if (!currentClass?.id) return;
    try {
      const cfgKey = getSubjectStorageSuffix(currentClass.id, activeSubjectId);
      const saved = localStorage.getItem(`artroll_pp5_cfg_${cfgKey}`);
      if (saved) {
        const parsed = JSON.parse(saved);
        setCourseInfo(prev => ({
          ...prev,
          ...parsed,
          schoolName: currentSchool?.name || parsed.schoolName || prev.schoolName,
          gradeLevel: currentClass.name || parsed.gradeLevel || prev.gradeLevel
        }));
      } else {
        setCourseInfo(prev => ({
          ...prev,
          courseCode: currentSubject?.code || 'ศ21101',
          courseName: currentSubject?.name || 'ทัศนศิลป์ 1 (ศิลปะ)',
          schoolName: currentSchool?.name || prev.schoolName,
          gradeLevel: currentClass.name || prev.gradeLevel
        }));
      }
    } catch (e) {
      console.warn('Error loading pp5 config:', e);
    }
  }, [currentClass?.id, currentSchool?.name, activeSubjectId, currentSubject?.code, currentSubject?.name]);

  const handleSaveConfig = (newConfig: CourseInfoConfig, newMid: number, newFin: number, newAff: number) => {
    setCourseInfo(newConfig);
    setMidtermMax(newMid);
    setFinalMax(newFin);
    setAffectiveMax(newAff);

    if (currentClass?.id) {
      try {
        const cfgKey = getSubjectStorageSuffix(currentClass.id, activeSubjectId);
        localStorage.setItem(`artroll_pp5_cfg_${cfgKey}`, JSON.stringify(newConfig));
        void saveExamConfig(currentClass.id, activeSubjectId, {
          midtermMax: newMid,
          finalMax: newFin,
          affectiveMax: newAff
        });
      } catch (e) {
        console.warn('Error saving pp5 config:', e);
      }
    }
    setShowConfigModal(false);
    addNotification('บันทึกข้อมูล ปพ.5 สำเร็จ', 'อัปเดตข้อมูลรายวิชาและสัดส่วนคะแนนเรียบร้อยแล้ว', 'success');
  };

  // Filter students belonging to this classroom
  const classStudents = useMemo(() => {
    if (!currentClass?.id) return [];
    return students
      .filter(s => s.classId === currentClass.id)
      .sort((a, b) => (parseInt(a.studentNumber) || 0) - (parseInt(b.studentNumber) || 0));
  }, [students, currentClass?.id]);

  // Exam records map for quick lookup (scoped per class & subject)
  const examRecordsMap = useMemo(() => {
    const map = new Map<string, ExamRecord>();
    examRecords
      .filter(r => r.classId === currentClass?.id && isRecordForSubject(r.subjectId, activeSubjectId, subjects))
      .forEach(r => map.set(r.studentId, r));
    return map;
  }, [examRecords, currentClass?.id, activeSubjectId, subjects]);

  // Attendance stats map: total days, present days, percentage (scoped per class & subject)
  const attendanceStatsMap = useMemo(() => {
    const map = new Map<string, { totalDays: number; presentDays: number; pct: number }>();
    if (!currentClass?.id) return map;

    const classRecords = attendanceRecords.filter(
      r => r.classId === currentClass.id && isRecordForSubject(r.subjectId, activeSubjectId, subjects)
    );
    const uniqueDates = Array.from(new Set(classRecords.map(r => r.date)));
    const totalRecordedDays = Math.max(uniqueDates.length, 1);

    classStudents.forEach(st => {
      const studentRecs = classRecords.filter(r => r.studentId === st.id);
      const presentCount = studentRecs.filter(r =>
        r.status === 'มา' || r.status === 'ซ้อม' || r.status === 'On Hand'
      ).length;
      const pct = Math.round((presentCount / totalRecordedDays) * 100);
      map.set(st.id, {
        totalDays: totalRecordedDays,
        presentDays: presentCount,
        pct: isNaN(pct) ? 100 : pct
      });
    });

    return map;
  }, [attendanceRecords, currentClass?.id, activeSubjectId, subjects, classStudents]);

  /**
   * Helper function: Calculate grade (0-4) according to Ministry of Education (สพฐ.) criteria
   */
  const calculateMoEGrade = (
    scorePct: number,
    isAttendanceEligible: boolean
  ): {
    grade: string;
    gradeText: string;
    isPassed: boolean;
    badgeClass: string;
    reason: string;
  } => {
    if (courseInfo.enforceAttendanceRule && !isAttendanceEligible) {
      return {
        grade: 'มส.',
        gradeText: 'ไม่มีสิทธิ์สอบ (เวลาเรียนไม่ถึง 80%)',
        isPassed: false,
        badgeClass: 'text-rose-900 bg-rose-100 font-bold border border-rose-300',
        reason: 'เวลาเรียนไม่ถึง 80%'
      };
    }

    if (scorePct >= 80) {
      return { grade: '4', gradeText: 'ดีเยี่ยม (4.0)', isPassed: true, badgeClass: 'text-emerald-900 bg-emerald-100 font-extrabold border border-emerald-300', reason: 'ผ่านเกณฑ์ดีเยี่ยม' };
    } else if (scorePct >= 75) {
      return { grade: '3.5', gradeText: 'ดีมาก (3.5)', isPassed: true, badgeClass: 'text-teal-900 bg-teal-100 font-bold border border-teal-300', reason: 'ผ่านเกณฑ์ดีมาก' };
    } else if (scorePct >= 70) {
      return { grade: '3', gradeText: 'ดี (3.0)', isPassed: true, badgeClass: 'text-teal-800 bg-teal-50 font-bold border border-teal-200', reason: 'ผ่านเกณฑ์ดี' };
    } else if (scorePct >= 65) {
      return { grade: '2.5', gradeText: 'ค่อนข้างดี (2.5)', isPassed: true, badgeClass: 'text-sky-800 bg-sky-50 font-bold border border-sky-200', reason: 'ผ่านเกณฑ์ค่อนข้างดี' };
    } else if (scorePct >= 60) {
      return { grade: '2', gradeText: 'ปานกลาง (2.0)', isPassed: true, badgeClass: 'text-amber-800 bg-amber-50 font-bold border border-amber-200', reason: 'ผ่านเกณฑ์ปานกลาง' };
    } else if (scorePct >= 55) {
      return { grade: '1.5', gradeText: 'พอใช้ (1.5)', isPassed: true, badgeClass: 'text-orange-800 bg-orange-50 font-bold border border-orange-200', reason: 'ผ่านเกณฑ์พอใช้' };
    } else if (scorePct >= 50) {
      return { grade: '1', gradeText: 'ผ่านเกณฑ์ขั้นต่ำ (1.0)', isPassed: true, badgeClass: 'text-amber-900 bg-amber-100 font-bold border border-amber-300', reason: 'ผ่านเกณฑ์ขั้นต่ำ' };
    } else {
      return { grade: '0', gradeText: 'ต่ำกว่าเกณฑ์ (0.0)', isPassed: false, badgeClass: 'text-rose-900 bg-rose-100 font-bold border border-rose-300', reason: 'ต่ำกว่าเกณฑ์ (ต้องซ่อมเสริม)' };
    }
  };

  /**
   * Detailed student evaluation rows
   * Uses EXACT direct assignment scores from the assignment score system (no arbitrary scaling!),
   * so total classwork matches "สรุปคะแนนและการส่งงานวิชาศิลปะ" 100%!
   */
  const studentRows = useMemo(() => {
    return classStudents.map(student => {
      const studentGrades = grades.filter(
        g => g.studentId === student.id && classAssignments.some(a => a.id === g.assignmentId)
      );

      // Raw assignment scores for each assignment
      const assignmentScores: Record<string, number> = {};
      let totalAssignmentScore = 0;
      classAssignments.forEach(a => {
        const found = studentGrades.find(g => g.assignmentId === a.id);
        const score = found ? (found.score || 0) : 0;
        assignmentScores[a.id] = score;
        totalAssignmentScore += score;
      });

      // Exam record scores (consistent with GradeSummaryModal: default 0 when not yet entered)
      const examRec = examRecordsMap.get(student.id);
      const midtermScore = examRec?.midtermScore !== undefined ? examRec.midtermScore : 0;
      const affectiveScore = examRec?.affectiveScore !== undefined ? examRec.affectiveScore : 0;
      const finalScore = examRec?.finalScore !== undefined ? examRec.finalScore : 0;
      const bonusScore = examRec?.bonusScore !== undefined ? examRec.bonusScore : 0;

      // Attendance check
      const attInfo = attendanceStatsMap.get(student.id) || { totalDays: 0, presentDays: 0, pct: 100 };
      const isAttendanceEligible = attInfo.pct >= courseInfo.minimumAttendancePct;

      // Total Formative = Assignments + Midterm + Affective
      const totalFormative = totalAssignmentScore + midtermScore + affectiveScore;

      // Grand Total = Formative + Final + Bonus (consistent with GradeSummaryModal)
      const grandTotalRaw = Number((totalFormative + finalScore + bonusScore).toFixed(2));

      // Percentage out of grandTotalMax (capped at 100%)
      const scorePct =
        grandTotalMax > 0
          ? Math.min(100, Math.round((grandTotalRaw / grandTotalMax) * 1000) / 10)
          : 0;

      // If grandTotalMax is 100, grandTotal100 is grandTotalRaw (capped at 100); otherwise scale to 100
      const grandTotal100 = Math.min(100, grandTotalMax === 100 ? grandTotalRaw : scorePct);

      // Auto Grade calculation (0-4) based on MoE rules
      const gradeResult = calculateMoEGrade(scorePct, isAttendanceEligible);

      return {
        student,
        assignmentScores,
        totalAssignmentScore,
        midtermScore,
        affectiveScore,
        bonusScore,
        totalFormative,
        finalScore,
        grandTotalRaw,
        grandTotal100,
        scorePct,
        grade: gradeResult.grade,
        gradeText: gradeResult.gradeText,
        isPassed: gradeResult.isPassed,
        badgeClass: gradeResult.badgeClass,
        problemReason: gradeResult.reason,
        isAttendanceEligible,
        attendancePct: attInfo.pct,
        note: examRec?.note || ''
      };
    });
  }, [
    classStudents,
    classAssignments,
    grades,
    examRecordsMap,
    courseInfo,
    attendanceStatsMap,
    affectiveMax,
    grandTotalMax
  ]);

  // Filtered rows for search & filter
  const filteredRows = useMemo(() => {
    return studentRows.filter(r => {
      const term = searchTerm.trim().toLowerCase();
      const matchSearch =
        !term ||
        (r.student.name && r.student.name.toLowerCase().includes(term)) ||
        String(r.student.studentNumber || '').toLowerCase().includes(term) ||
        (r.student.studentCode && String(r.student.studentCode).toLowerCase().includes(term));

      if (!matchSearch) return false;

      if (gradeFilter === 'pass') return r.isPassed;
      if (gradeFilter === 'fail') return !r.isPassed;
      if (gradeFilter === 'honor') return r.grade === '4' || r.grade === '3.5';
      if (gradeFilter === 'problem') return r.grade === '0' || r.grade === 'มส.' || r.grade === 'ร.';

      return true;
    });
  }, [studentRows, searchTerm, gradeFilter]);

  // Grade Distribution & Statistics Calculation (ตารางสถิติผลการเรียน สพฐ.)
  const statistics = useMemo(() => {
    const totalCount = studentRows.length;
    const gradeCounts: Record<string, number> = {
      '4': 0,
      '3.5': 0,
      '3': 0,
      '2.5': 0,
      '2': 0,
      '1.5': 0,
      '1': 0,
      '0': 0,
      'มส.': 0,
      'ร.': 0
    };

    let totalScoreSum = 0;
    let maxScore = 0;
    let minScore = totalCount > 0 ? 100 : 0;
    let passedCount = 0;
    let grade3UpCount = 0;

    studentRows.forEach(r => {
      if (gradeCounts[r.grade] !== undefined) {
        gradeCounts[r.grade]++;
      } else {
        gradeCounts['0']++;
      }

      totalScoreSum += r.grandTotal100;
      if (r.grandTotal100 > maxScore) maxScore = r.grandTotal100;
      if (r.grandTotal100 < minScore) minScore = r.grandTotal100;

      if (r.isPassed) passedCount++;
      if (['4', '3.5', '3'].includes(r.grade)) grade3UpCount++;
    });

    const averageScore = totalCount > 0 ? Math.round((totalScoreSum / totalCount) * 10) / 10 : 0;
    const passPct = totalCount > 0 ? Math.round((passedCount / totalCount) * 100) : 0;
    const grade3UpPct = totalCount > 0 ? Math.round((grade3UpCount / totalCount) * 100) : 0;

    let varianceSum = 0;
    studentRows.forEach(r => {
      varianceSum += Math.pow(r.grandTotal100 - averageScore, 2);
    });
    const sd = totalCount > 1 ? Math.round(Math.sqrt(varianceSum / (totalCount - 1)) * 100) / 100 : 0;

    return {
      totalCount,
      gradeCounts,
      averageScore,
      maxScore,
      minScore: totalCount > 0 ? minScore : 0,
      passedCount,
      failedCount: totalCount - passedCount,
      passPct,
      grade3UpCount,
      grade3UpPct,
      sd
    };
  }, [studentRows]);

  // Quick Score Edit Handlers
  const handleOpenQuickScore = (student: Student) => {
    const rec = examRecordsMap.get(student.id);
    setQuickEditStudentId(student.id);
    setQuickScores({
      midterm: rec?.midtermScore,
      final: rec?.finalScore,
      affective: rec?.affectiveScore
    });
  };

  const handleSaveQuickScore = async () => {
    if (!quickEditStudentId || !currentClass?.id || !currentSchool?.id) return;
    const mid = quickScores.midterm === undefined ? 0 : Math.min(midtermMax, Math.max(0, quickScores.midterm));
    const fin = quickScores.final === undefined ? 0 : Math.min(finalMax, Math.max(0, quickScores.final));
    const aff = quickScores.affective === undefined ? 0 : Math.min(affectiveMax, Math.max(0, quickScores.affective));

    await saveExamRecord({
      id: buildSubjectScopedId('exam', currentClass.id, quickEditStudentId, activeSubjectId),
      studentId: quickEditStudentId,
      classId: currentClass.id,
      schoolId: currentSchool.id,
      subjectId: activeSubjectId,
      subjectName: currentSubjectLabel,
      midtermScore: mid,
      finalScore: fin,
      affectiveScore: aff
    });

    setQuickEditStudentId(null);
    addNotification('บันทึกคะแนนสอบสำเร็จ', 'อัปเดตคะแนนสอบของนักเรียนเรียบร้อยแล้ว', 'success');
  };

  // Export to Excel
  const handleExportExcel = () => {
    const headers = [
      'เลขที่',
      'รหัสประจำตัว',
      'ชื่อ-นามสกุล',
      'เวลาเรียน (%)',
      ...classAssignments.map(a => `${a.title} (เต็ม ${a.maxScore})`),
      `รวมคะแนนเก็บ (เต็ม ${totalAssignmentMax})`,
      `สอบกลางภาค (เต็ม ${midtermMax})`,
      `จิตพิสัย (เต็ม ${affectiveMax})`,
      `รวมระหว่างภาค (เต็ม ${formativeMax})`,
      `สอบปลายภาค (เต็ม ${finalMax})`,
      `รวมทั้งสิ้น (เต็ม ${grandTotalMax})`,
      'เกรด (0-4)',
      'ผลการตัดสิน',
      'หมายเหตุ'
    ];

    const data = studentRows.map(r => {
      const row: (string | number)[] = [
        r.student.studentNumber,
        r.student.studentCode || '-',
        r.student.name,
        `${r.attendancePct}%`,
        ...classAssignments.map(a => r.assignmentScores[a.id] ?? 0),
        r.totalAssignmentScore,
        r.midtermScore,
        r.affectiveScore,
        r.totalFormative,
        r.finalScore,
        r.grandTotalRaw,
        r.grade,
        r.isPassed ? 'ผ่าน' : 'ไม่ผ่าน',
        r.grade === 'มส.' ? 'เวลาเรียนไม่ถึง 80%' : (r.note || '')
      ];
      return row;
    });

    const wb = XLSX.utils.book_new();

    const titleRows = [
      [`แบบบันทึกผลการเรียนรายวิชา (ปพ.5) - ${courseInfo.schoolName}`],
      [`กลุ่มสาระการเรียนรู้: ${courseInfo.subjectGroup} รายวิชา: ${courseInfo.courseName} รหัสวิชา: ${courseInfo.courseCode}`],
      [`ชั้น: ${courseInfo.gradeLevel} ภาคเรียนที่: ${courseInfo.term} ปีการศึกษา: ${courseInfo.academicYear} (${courseInfo.credits})`],
      [`สัดส่วนคะแนน: คะแนนเก็บ ${totalAssignmentMax} + กลางภาค ${midtermMax} + จิตพิสัย ${affectiveMax} + ปลายภาค ${finalMax} = รวม ${grandTotalMax} คะแนน`],
      []
    ];

    const wsData = [...titleRows, headers, ...data];
    const ws = XLSX.utils.aoa_to_sheet(wsData);
    XLSX.utils.book_append_sheet(wb, ws, 'คะแนนผลการเรียนรายวิชา');

    // Statistics Sheet
    const statsData = [
      ['ตารางสรุปผลการประเมินและการแจกแจงระดับผลการเรียน (ปพ.5)'],
      [`รายวิชา: ${courseInfo.courseName} (${courseInfo.courseCode}) ชั้น ${courseInfo.gradeLevel}`],
      [],
      ['ระดับผลการเรียน', 'เกรด 4', 'เกรด 3.5', 'เกรด 3', 'เกรด 2.5', 'เกรด 2', 'เกรด 1.5', 'เกรด 1', 'เกรด 0', 'ร.', 'มส.', 'รวมทั้งหมด'],
      [
        'จำนวน (คน)',
        statistics.gradeCounts['4'],
        statistics.gradeCounts['3.5'],
        statistics.gradeCounts['3'],
        statistics.gradeCounts['2.5'],
        statistics.gradeCounts['2'],
        statistics.gradeCounts['1.5'],
        statistics.gradeCounts['1'],
        statistics.gradeCounts['0'],
        statistics.gradeCounts['ร.'],
        statistics.gradeCounts['มส.'],
        statistics.totalCount
      ],
      [
        'คิดเป็นร้อยละ (%)',
        statistics.totalCount > 0 ? `${Math.round((statistics.gradeCounts['4'] / statistics.totalCount) * 100)}%` : '0%',
        statistics.totalCount > 0 ? `${Math.round((statistics.gradeCounts['3.5'] / statistics.totalCount) * 100)}%` : '0%',
        statistics.totalCount > 0 ? `${Math.round((statistics.gradeCounts['3'] / statistics.totalCount) * 100)}%` : '0%',
        statistics.totalCount > 0 ? `${Math.round((statistics.gradeCounts['2.5'] / statistics.totalCount) * 100)}%` : '0%',
        statistics.totalCount > 0 ? `${Math.round((statistics.gradeCounts['2'] / statistics.totalCount) * 100)}%` : '0%',
        statistics.totalCount > 0 ? `${Math.round((statistics.gradeCounts['1.5'] / statistics.totalCount) * 100)}%` : '0%',
        statistics.totalCount > 0 ? `${Math.round((statistics.gradeCounts['1'] / statistics.totalCount) * 100)}%` : '0%',
        statistics.totalCount > 0 ? `${Math.round((statistics.gradeCounts['0'] / statistics.totalCount) * 100)}%` : '0%',
        statistics.totalCount > 0 ? `${Math.round((statistics.gradeCounts['ร.'] / statistics.totalCount) * 100)}%` : '0%',
        statistics.totalCount > 0 ? `${Math.round((statistics.gradeCounts['มส.'] / statistics.totalCount) * 100)}%` : '0%',
        '100%'
      ],
      [],
      ['สถิติสรุปภาพรวม:', ''],
      ['คะแนนเฉลี่ย (Mean):', statistics.averageScore],
      ['คะแนนสูงสุด (Max):', statistics.maxScore],
      ['คะแนนต่ำสุด (Min):', statistics.minScore],
      ['ส่วนเบี่ยงเบนมาตรฐาน (S.D.):', statistics.sd],
      ['จำนวนนักเรียนที่ผ่านเกณฑ์ (เกรด 1 ขึ้นไป):', `${statistics.passedCount} คน (${statistics.passPct}%)`],
      ['จำนวนนักเรียนที่ได้ระดับ 3 ขึ้นไป:', `${statistics.grade3UpCount} คน (${statistics.grade3UpPct}%)`]
    ];
    const statsWs = XLSX.utils.aoa_to_sheet(statsData);
    XLSX.utils.book_append_sheet(wb, statsWs, 'สรุปสถิติผลการเรียน');

    const fileName = `ปพ5_ตารางคะแนน_${courseInfo.courseCode}_${currentClass?.name || 'Class'}_${courseInfo.academicYear}.xlsx`;
    XLSX.writeFile(wb, fileName);
    addNotification('ส่งออก Excel สำเร็จ', `ดาวน์โหลดไฟล์ ${fileName} เรียบร้อยแล้ว`, 'success');
  };

  // Direct PDF Export using safe exportElementToPdf
  const handleExportPdf = async () => {
    const element = printRef.current;
    if (!element) return;

    try {
      setIsExportingPdf(true);
      addNotification('กำลังสร้าง PDF', 'กำลังประมวลผลตารางคะแนน ปพ.5 คุณภาพสูงตามแบบหน้าเว็บ...', 'info');

      const fileName = `ปพ5_ตารางคะแนน_${courseInfo.courseCode}_${currentClass?.name || 'Class'}_เทอม${courseInfo.term}_${courseInfo.academicYear}.pdf`;

      await exportElementToPdf(element, {
        orientation: 'landscape',
        filename: fileName,
        title: `แบบบันทึกผลการเรียนรายวิชา (ปพ.5) - ${courseInfo.courseName} - ${courseInfo.gradeLevel}`
      });

      addNotification('ส่งออก PDF สำเร็จ', `ดาวน์โหลดไฟล์ PDF ${fileName} เรียบร้อยแล้ว`, 'success');
    } catch (err) {
      console.error('PDF export error:', err);
      addNotification('เปิดหน้าพิมพ์สำรอง', 'กำลังเปิดหน้าต่างพิมพ์เบราว์เซอร์สำหรับบันทึกเป็น PDF...', 'warning');
      window.print();
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* TOP CONTROLS & NAVIGATOR (Hidden in print) */}
      <div className="no-print starry-canvas-card rounded-3xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[#efeae0]">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-2xl bg-[#064e3b] border border-[#c9a227]/60 text-[#e6c568] shadow-sm">
              <Award className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg sm:text-xl font-black text-[#0f291e] tracking-wide">
                  แบบบันทึกผลการเรียนรายวิชา (ปพ.๕)
                </h2>
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" /> ตัดเกรดอัตโนมัติ (๐-๔) สพฐ.
                </span>
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#faf5e6] border border-[#dec98b] text-[#8f6d18]">
                  {courseInfo.courseCode} {courseInfo.courseName}
                </span>
              </div>
              <p className="text-xs text-[#5c6860] mt-1">
                ดึงคะแนนงานจากระบบโดยตรง คำนวณตัดเกรด 0-4 ทันที พร้อมตารางแจกแจงสถิติ และแบบฟอร์มลงนามตามระเบียบโรงเรียน
              </p>
            </div>
          </div>

          {/* School & Class Selectors */}
          <div className="flex items-center flex-wrap gap-2">
            <div className="flex items-center gap-1.5 bg-[#faf9f5] border border-[#e2dccb] rounded-xl px-3 py-2 shadow-xs">
              <SchoolIcon className="w-4 h-4 text-[#9a7418] shrink-0" />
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
                className="bg-transparent text-xs text-[#14201b] font-semibold focus:outline-none cursor-pointer max-w-[140px] truncate"
              >
                {schools.map(s => (
                  <option key={s.id} value={s.id} className="bg-white text-[#14201b]">
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1.5 bg-[#faf9f5] border border-[#d6e4dd] rounded-xl px-3 py-2 shadow-xs">
              <BookOpen className="w-4 h-4 text-[#047857] shrink-0" />
              <select
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className="bg-transparent text-xs text-[#14201b] font-semibold focus:outline-none cursor-pointer max-w-[130px] truncate"
              >
                {currentSchoolClassrooms.map(c => (
                  <option key={c.id} value={c.id} className="bg-white text-[#14201b]">
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => setShowConfigModal(true)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#faf5e6] hover:bg-[#f2e8cc] border border-[#dec98b] text-[#7c5d12] text-xs font-bold transition-all shadow-xs active:scale-95 cursor-pointer"
            >
              <Sliders className="w-4 h-4 text-[#9a7418]" />
              <span>ตั้งค่ารายวิชา & คะแนน</span>
            </button>
          </div>
        </div>

        {/* Toolbar */}
        <div className="flex flex-col md:flex-row items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-2 w-full md:w-auto flex-wrap">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-[#9a7418] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="ค้นหาชื่อ, เลขที่ หรือรหัสประจำตัว..."
                className="w-full pl-9 pr-3 py-1.5 bg-white border border-[#dfd8c8] focus:border-[#b08826] focus:ring-2 focus:ring-[#d4af37]/20 rounded-xl text-xs text-[#14201b] placeholder-[#9ca3af] focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-1 bg-[#faf9f5] p-1 rounded-xl border border-[#e5dfd0] text-xs flex-wrap">
              <button
                onClick={() => setGradeFilter('all')}
                className={`px-2.5 py-1 rounded-lg transition-colors font-medium cursor-pointer ${
                  gradeFilter === 'all' ? 'bg-[#065f46] text-white font-bold' : 'text-[#5c6860] hover:text-[#14201b]'
                }`}
              >
                ทั้งหมด ({studentRows.length})
              </button>
              <button
                onClick={() => setGradeFilter('pass')}
                className={`px-2.5 py-1 rounded-lg transition-colors font-medium cursor-pointer ${
                  gradeFilter === 'pass' ? 'bg-emerald-600 text-white font-bold' : 'text-[#5c6860] hover:text-[#14201b]'
                }`}
              >
                ผ่าน ({statistics.passedCount})
              </button>
              <button
                onClick={() => setGradeFilter('honor')}
                className={`px-2.5 py-1 rounded-lg transition-colors font-medium cursor-pointer ${
                  gradeFilter === 'honor' ? 'bg-[#b08826] text-white font-bold' : 'text-[#5c6860] hover:text-[#14201b]'
                }`}
              >
                เกรด 3 - 4 ({statistics.grade3UpCount})
              </button>
              <button
                onClick={() => setGradeFilter('problem')}
                className={`px-2.5 py-1 rounded-lg transition-colors font-medium cursor-pointer ${
                  gradeFilter === 'problem' ? 'bg-rose-600 text-white font-bold' : 'text-[#5c6860] hover:text-[#14201b]'
                }`}
              >
                ต้องติดตาม ({statistics.failedCount})
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full md:w-auto justify-end flex-wrap">
            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-stone-100 text-[#14201b] rounded-xl text-xs font-semibold border border-[#ddd6c5] shadow-xs transition-all active:scale-95 cursor-pointer"
            >
              <Printer className="w-4 h-4 text-[#5c6860]" />
              <span>พิมพ์ (A4)</span>
            </button>

            <button
              onClick={handleExportExcel}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-gradient-to-r from-[#065f46] to-[#047857] hover:brightness-105 text-white rounded-xl text-xs font-bold shadow-sm transition-all active:scale-95 cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-200" />
              <span>ส่งออก Excel</span>
            </button>

            <button
              onClick={handleExportPdf}
              disabled={isExportingPdf}
              className="flex items-center gap-1.5 px-4 py-2 luxury-btn-gold rounded-xl text-xs cursor-pointer disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              <span>{isExportingPdf ? 'กำลังสร้าง PDF...' : 'ดาวน์โหลด PDF (ปพ.5)'}</span>
            </button>
          </div>
        </div>

        {/* Real-time Grade & Quality Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-2 text-xs tabular-nums">
          <div className="bg-[#faf9f5] p-2.5 rounded-xl border border-[#e6e0d0] flex items-center justify-between">
            <span className="text-[#5c6860]">คะแนนเต็มรวม:</span>
            <span className="font-bold text-[#8f6d18]">
              {totalAssignmentMax} + {midtermMax} + {affectiveMax} + {finalMax} = {grandTotalMax}
            </span>
          </div>
          <div className="bg-[#faf9f5] p-2.5 rounded-xl border border-[#e6e0d0] flex items-center justify-between">
            <span className="text-[#5c6860]">คะแนนเฉลี่ยห้อง:</span>
            <span className="font-bold text-emerald-700">{statistics.averageScore} / 100</span>
          </div>
          <div className="bg-[#faf9f5] p-2.5 rounded-xl border border-[#e6e0d0] flex items-center justify-between">
            <span className="text-[#5c6860]">ผ่านเกณฑ์ประเมิน:</span>
            <span className="font-bold text-[#0f291e]">{statistics.passPct}% ({statistics.passedCount}/{statistics.totalCount})</span>
          </div>
          <div className="bg-[#faf9f5] p-2.5 rounded-xl border border-[#e6e0d0] flex items-center justify-between">
            <span className="text-[#5c6860]">เกรด 3 ขึ้นไป:</span>
            <span className="font-bold text-[#9a7418]">{statistics.grade3UpPct}% ({statistics.grade3UpCount} คน)</span>
          </div>
          <div className="bg-[#faf9f5] p-2.5 rounded-xl border border-[#e6e0d0] flex items-center justify-between col-span-2 sm:col-span-1">
            <span className="text-[#5c6860]">ต้องติดตาม (0/มส):</span>
            <span className="font-bold text-rose-600">{statistics.failedCount} คน</span>
          </div>
        </div>
      </div>

      {/* MAIN OFFICIAL ปพ.5 DOCUMENT (A4 Landscape Print Sheet) */}
      <div
        ref={printRef}
        className="bg-white text-gray-900 rounded-3xl p-4 sm:p-8 shadow-2xl border border-gray-200 print-a4-page transition-all"
        style={{ colorScheme: 'light' }}
      >
        {/* OFFICIAL HEADER SECTION */}
        <div className="border-b-2 border-emerald-950 pb-4 mb-4">
          <div className="flex items-start justify-between gap-4">
            {/* Left: Document Identity */}
            <div className="flex items-center gap-3">
              <div className="w-14 h-14 rounded-2xl bg-emerald-950 text-amber-400 border border-emerald-800 flex flex-col items-center justify-center p-1 shadow-sm shrink-0">
                <Award className="w-7 h-7 text-amber-400" />
                <span className="text-[8px] font-black text-white leading-tight">ปพ.๕</span>
              </div>
              <div>
                <span className="text-[10px] font-bold tracking-widest text-emerald-900 uppercase">
                  เอกสารประเมินผลการเรียนตามหลักสูตรแกนกลางการศึกษาขั้นพื้นฐาน
                </span>
                <h1 className="text-base sm:text-xl font-black text-gray-950 leading-tight">
                  แบบบันทึกผลการพัฒนาคุณภาพผู้เรียน (ปพ.๕)
                </h1>
                <p className="text-xs font-bold text-emerald-800">
                  ส่วนที่ ๒ : แบบบันทึกผลการเรียนรายวิชา (Course Learning Assessment)
                </p>
              </div>
            </div>

            {/* Right: Academic Year and Term Box */}
            <div className="text-right text-xs">
              <div className="inline-block bg-emerald-50 border border-emerald-300 rounded-xl px-3 py-1.5 font-bold text-emerald-950">
                ภาคเรียนที่ {courseInfo.term} ปีการศึกษา {courseInfo.academicYear}
              </div>
              <div className="text-[10px] text-gray-600 mt-1">
                ชั้น {courseInfo.gradeLevel} | {courseInfo.schoolName}
              </div>
            </div>
          </div>

          {/* Curriculum Course Details Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-3 pt-3 border-t border-gray-200 text-xs text-gray-800 bg-gray-50/70 p-2.5 rounded-xl">
            <div>
              <span className="text-gray-500 block text-[10px]">กลุ่มสาระการเรียนรู้:</span>
              <strong className="font-bold text-gray-900">{courseInfo.subjectGroup}</strong>
            </div>
            <div>
              <span className="text-gray-500 block text-[10px]">รายวิชา / รหัสวิชา:</span>
              <strong className="font-bold text-emerald-900">{courseInfo.courseName} ({courseInfo.courseCode})</strong>
            </div>
            <div>
              <span className="text-gray-500 block text-[10px]">จำนวนหน่วยกิต / เวลาเรียน:</span>
              <strong className="font-bold text-gray-900">{courseInfo.credits} ({courseInfo.totalHours})</strong>
            </div>
            <div>
              <span className="text-gray-500 block text-[10px]">สัดส่วนคะแนน (เก็บ : กลาง : จิต : ปลาย):</span>
              <strong className="font-bold text-emerald-950">
                {totalAssignmentMax} : {midtermMax} : {affectiveMax} : {finalMax} (รวม {grandTotalMax})
              </strong>
            </div>
          </div>
        </div>

        {/* SCORE TABLE: Clean, Concise, Professional Labels (No "ช่องใหญ่" wording) */}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-xs text-gray-900">
            <thead>
              {/* TIER 1: GROUPED HEADERS */}
              <tr className="bg-emerald-950 text-white text-[11px] font-bold">
                <th rowSpan={2} className="border border-emerald-900 px-2 py-2 text-center w-10">
                  เลขที่
                </th>
                <th rowSpan={2} className="border border-emerald-900 px-2 py-2 text-center w-24">
                  รหัสประจำตัว
                </th>
                <th rowSpan={2} className="border border-emerald-900 px-3 py-2 text-left min-w-[170px]">
                  ชื่อ - นามสกุล
                </th>
                <th rowSpan={2} className="border border-emerald-900 px-1.5 py-2 text-center w-14 text-[10px]">
                  เวลาเรียน<br/>(%)
                </th>

                {/* คะแนนเก็บระหว่างเรียน (ตรงกับสรุปคะแนนส่งงาน) */}
                <th
                  colSpan={Math.max(classAssignments.length, 1) + 1}
                  className="border border-emerald-900 px-2 py-1.5 text-center bg-emerald-900 text-amber-300 font-bold"
                >
                  คะแนนเก็บระหว่างเรียน
                  <span className="block text-[9.5px] font-normal text-emerald-100">
                    (เต็ม {totalAssignmentMax} คะแนน)
                  </span>
                </th>

                {/* สอบกลางภาค */}
                <th className="border border-emerald-900 px-2 py-1.5 text-center bg-teal-900 text-teal-200 w-16 font-bold">
                  สอบกลางภาค
                  <span className="block text-[9.5px] font-normal text-teal-100">({midtermMax})</span>
                </th>

                {/* จิตพิสัย */}
                <th className="border border-emerald-900 px-2 py-1.5 text-center bg-teal-950 text-teal-200 w-16 font-bold">
                  จิตพิสัย
                  <span className="block text-[9.5px] font-normal text-teal-100">({affectiveMax})</span>
                </th>

                {/* รวมระหว่างภาค */}
                <th className="border border-emerald-900 px-2 py-1.5 text-center bg-emerald-900 text-amber-200 w-16 font-bold">
                  รวมระหว่างภาค
                  <span className="block text-[9.5px] font-normal text-amber-100">({formativeMax})</span>
                </th>

                {/* สอบปลายภาค */}
                <th className="border border-emerald-900 px-2 py-1.5 text-center bg-sky-950 text-sky-200 w-16 font-bold">
                  สอบปลายภาค
                  <span className="block text-[9.5px] font-normal text-sky-100">({finalMax})</span>
                </th>

                {/* สรุปผลการเรียน */}
                <th colSpan={3} className="border border-emerald-900 px-2 py-1.5 text-center bg-amber-950 text-amber-300 font-bold">
                  สรุปผลการเรียน
                </th>

                <th rowSpan={2} className="border border-emerald-900 px-2 py-2 text-center w-20 text-[10px]">
                  หมายเหตุ
                </th>

                <th rowSpan={2} className="no-print border border-emerald-900 px-2 py-2 text-center w-14 text-[10px]">
                  จัดการ
                </th>
              </tr>

              {/* TIER 2: SUB-HEADERS (ชิ้นงานย่อย & ช่องรวม) */}
              <tr className="bg-emerald-900 text-white text-[10px]">
                {classAssignments.length > 0 ? (
                  classAssignments.map((a, idx) => (
                    <th
                      key={a.id}
                      className="border border-emerald-800 px-1 py-1.5 text-center font-medium max-w-[70px] truncate"
                      title={`${a.title} (เต็ม ${a.maxScore})`}
                    >
                      <span className="block truncate font-bold">ชิ้นที่ {idx + 1}</span>
                      <span className="text-[9px] text-amber-300 block">({a.maxScore})</span>
                    </th>
                  ))
                ) : (
                  <th className="border border-emerald-800 px-2 py-1.5 text-center text-gray-300 font-normal">
                    ไม่มีชิ้นงาน
                  </th>
                )}

                {/* รวมคะแนนเก็บ (ตรงกับผลรวมงานในระบบ) */}
                <th className="border border-emerald-800 px-1.5 py-1.5 text-center bg-emerald-800 text-amber-300 font-bold w-14">
                  รวมเก็บ<br/>({totalAssignmentMax})
                </th>

                <th className="border border-emerald-800 px-1 py-1.5 text-center bg-teal-800 font-bold text-teal-100">
                  คะแนน
                </th>
                <th className="border border-emerald-800 px-1 py-1.5 text-center bg-teal-900 font-bold text-teal-100">
                  คะแนน
                </th>
                <th className="border border-emerald-800 px-1 py-1.5 text-center bg-emerald-800 font-bold text-amber-200">
                  รวม
                </th>
                <th className="border border-emerald-800 px-1 py-1.5 text-center bg-sky-900 font-bold text-sky-100">
                  คะแนน
                </th>

                {/* สรุปคะแนน & เกรด */}
                <th className="border border-emerald-800 px-1.5 py-1.5 text-center bg-amber-900 text-amber-100 font-black w-14">
                  รวม {grandTotalMax}
                </th>
                <th className="border border-emerald-800 px-1.5 py-1.5 text-center bg-amber-900 text-white font-black w-14">
                  เกรด (0-4)
                </th>
                <th className="border border-emerald-800 px-1.5 py-1.5 text-center bg-amber-900 text-amber-200 font-bold w-14">
                  ผลตัดสิน
                </th>
              </tr>
            </thead>

            <tbody>
              {filteredRows.length > 0 ? (
                filteredRows.map((r, rowIdx) => {
                  const isQuickEditing = quickEditStudentId === r.student.id;
                  const rowBg = rowIdx % 2 === 0 ? 'bg-white' : 'bg-gray-50/70';

                  return (
                    <tr
                      key={r.student.id}
                      className={`${rowBg} hover:bg-emerald-50/60 transition-colors text-center text-xs`}
                    >
                      {/* เลขที่ */}
                      <td className="border border-gray-300 px-2 py-1.5 font-bold text-gray-800">
                        {r.student.studentNumber}
                      </td>

                      {/* รหัสประจำตัว */}
                      <td className="border border-gray-300 px-2 py-1.5 font-mono text-[11px] text-gray-600">
                        {r.student.studentCode || '-'}
                      </td>

                      {/* ชื่อ - นามสกุล */}
                      <td className="border border-gray-300 px-3 py-1.5 text-left font-medium text-gray-900">
                        <span className="font-semibold">{r.student.name}</span>
                        {r.grade === 'มส.' && (
                          <span className="ml-1.5 inline-block text-[9px] font-bold text-rose-700 bg-rose-100 px-1.5 py-0.2 rounded">
                            มส. (เวลาไม่ถึง 80%)
                          </span>
                        )}
                      </td>

                      {/* เวลาเรียน (%) */}
                      <td className={`border border-gray-300 px-1 py-1.5 text-[11px] font-semibold ${
                        r.isAttendanceEligible ? 'text-emerald-800' : 'text-rose-700 bg-rose-50 font-bold'
                      }`}>
                        {r.attendancePct}%
                      </td>

                      {/* คะแนนแต่ละชิ้นงาน (ตรงกับระบบงาน) */}
                      {classAssignments.length > 0 ? (
                        classAssignments.map(a => {
                          const sc = r.assignmentScores[a.id];
                          const isFull = sc !== undefined && sc === a.maxScore;
                          return (
                            <td
                              key={a.id}
                              className={`border border-gray-300 px-1 py-1.5 text-center font-mono ${
                                isFull ? 'font-bold text-emerald-700' : sc === 0 ? 'text-gray-400' : 'text-gray-800'
                              }`}
                            >
                              {sc ?? '-'}
                            </td>
                          );
                        })
                      ) : (
                        <td className="border border-gray-300 px-2 py-1.5 text-gray-400 text-center">-</td>
                      )}

                      {/* รวมคะแนนเก็บ (ตรงกับผลรวมชิ้นงานจริง เช่น 40 จาก 40) */}
                      <td className="border border-gray-300 px-1.5 py-1.5 font-black text-emerald-950 bg-emerald-50/70">
                        {r.totalAssignmentScore}
                      </td>

                      {/* สอบกลางภาค */}
                      <td className="border border-gray-300 px-1 py-1.5 font-mono text-gray-900 bg-teal-50/30">
                        {isQuickEditing ? (
                          <ScoreInput
                            value={quickScores.midterm}
                            min={0}
                            max={midtermMax}
                            blankWhenZero={true}
                            placeholder="-"
                            onChange={(val) => setQuickScores(prev => ({ ...prev, midterm: val }))}
                            className="w-12 text-center text-xs border border-teal-500 rounded p-0.5 bg-white font-bold text-gray-900 outline-none"
                          />
                        ) : (
                          <span>{r.midtermScore}</span>
                        )}
                      </td>

                      {/* จิตพิสัย */}
                      <td className="border border-gray-300 px-1 py-1.5 font-mono text-gray-900 bg-teal-50/30">
                        {isQuickEditing ? (
                          <ScoreInput
                            value={quickScores.affective}
                            min={0}
                            max={affectiveMax}
                            blankWhenZero={true}
                            placeholder="-"
                            onChange={(val) => setQuickScores(prev => ({ ...prev, affective: val }))}
                            className="w-12 text-center text-xs border border-teal-500 rounded p-0.5 bg-white font-bold text-gray-900 outline-none"
                          />
                        ) : (
                          <span>{r.affectiveScore}</span>
                        )}
                      </td>

                      {/* รวมระหว่างภาค */}
                      <td className="border border-gray-300 px-1.5 py-1.5 font-bold text-emerald-950 bg-emerald-100/50">
                        {r.totalFormative}
                      </td>

                      {/* สอบปลายภาค */}
                      <td className="border border-gray-300 px-1 py-1.5 font-mono text-gray-900 bg-sky-50/30">
                        {isQuickEditing ? (
                          <ScoreInput
                            value={quickScores.final}
                            min={0}
                            max={finalMax}
                            blankWhenZero={true}
                            placeholder="-"
                            onChange={(val) => setQuickScores(prev => ({ ...prev, final: val }))}
                            className="w-12 text-center text-xs border border-sky-500 rounded p-0.5 bg-white font-bold text-gray-900 outline-none"
                          />
                        ) : (
                          <span>{r.finalScore}</span>
                        )}
                      </td>

                      {/* รวมทั้งสิ้น */}
                      <td className="border border-gray-300 px-1.5 py-1.5 font-black text-xs text-gray-950 bg-amber-50">
                        {r.grandTotalRaw}
                      </td>

                      {/* เกรดอัตโนมัติ (0-4 สพฐ.) */}
                      <td className="border border-gray-300 px-1.5 py-1.5 text-center font-black text-sm">
                        <span
                          className={`inline-block px-2 py-0.5 rounded shadow-xs ${r.badgeClass}`}
                          title={r.gradeText}
                        >
                          {r.grade}
                        </span>
                      </td>

                      {/* ผลการตัดสิน */}
                      <td className="border border-gray-300 px-1.5 py-1.5 text-center text-[11px] font-bold">
                        {r.isPassed ? (
                          <span className="text-emerald-800">ผ่าน</span>
                        ) : (
                          <span className="text-rose-700 font-bold">ไม่ผ่าน</span>
                        )}
                      </td>

                      {/* หมายเหตุ */}
                      <td className="border border-gray-300 px-2 py-1.5 text-[10px] text-gray-600 text-left">
                        {r.grade === 'มส.' ? 'เวลาเรียนไม่ถึง 80%' : r.note}
                      </td>

                      {/* จัดการ (Quick Edit) */}
                      <td className="no-print border border-gray-300 px-1 py-1.5 text-center">
                        {isQuickEditing ? (
                          <div className="flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={handleSaveQuickScore}
                              className="p-1 bg-emerald-700 hover:bg-emerald-600 text-white rounded shadow cursor-pointer"
                              title="บันทึกคะแนน"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setQuickEditStudentId(null)}
                              className="p-1 bg-gray-400 hover:bg-gray-500 text-white rounded cursor-pointer"
                              title="ยกเลิก"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleOpenQuickScore(r.student)}
                            className="p-1 hover:bg-emerald-100 text-emerald-900 rounded transition-colors cursor-pointer"
                            title="แก้ไขคะแนนสอบกลางภาค / ปลายภาค / จิตพิสัย"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={14 + classAssignments.length} className="border border-gray-300 p-8 text-center text-gray-500">
                    ไม่พบข้อมูลนักเรียนตามเงื่อนไขที่ค้นหา
                  </td>
                </tr>
              )}
            </tbody>

            {/* SUMMARY FOOTER ROW */}
            <tfoot>
              <tr className="bg-emerald-950 text-white font-bold text-xs">
                <td colSpan={3} className="border border-emerald-900 px-3 py-2 text-right">
                  คะแนนเฉลี่ยทั้งห้อง (จำนวน {statistics.totalCount} คน) :
                </td>
                <td className="border border-emerald-900 px-1 py-2 text-center text-[10px] text-emerald-200">
                  {Math.round(studentRows.reduce((acc, r) => acc + r.attendancePct, 0) / Math.max(1, studentRows.length))}%
                </td>

                {/* Assignment averages */}
                {classAssignments.length > 0 ? (
                  classAssignments.map(a => {
                    const avg = studentRows.length > 0
                      ? Math.round((studentRows.reduce((acc, r) => acc + (r.assignmentScores[a.id] || 0), 0) / studentRows.length) * 10) / 10
                      : 0;
                    return (
                      <td key={a.id} className="border border-emerald-900 px-1 py-2 text-center text-[10px] text-amber-200">
                        {avg}
                      </td>
                    );
                  })
                ) : (
                  <td className="border border-emerald-900 px-1 py-2 text-center text-[10px] text-gray-300">
                    -
                  </td>
                )}

                {/* Classwork avg */}
                <td className="border border-emerald-900 px-1 py-2 text-center text-amber-300 font-black">
                  {studentRows.length > 0
                    ? Math.round((studentRows.reduce((acc, r) => acc + r.totalAssignmentScore, 0) / studentRows.length) * 10) / 10
                    : 0}
                </td>

                {/* Midterm avg */}
                <td className="border border-emerald-900 px-1 py-2 text-center text-teal-200">
                  {studentRows.length > 0
                    ? Math.round((studentRows.reduce((acc, r) => acc + r.midtermScore, 0) / studentRows.length) * 10) / 10
                    : 0}
                </td>

                {/* Affective avg */}
                <td className="border border-emerald-900 px-1 py-2 text-center text-teal-200">
                  {studentRows.length > 0
                    ? Math.round((studentRows.reduce((acc, r) => acc + r.affectiveScore, 0) / studentRows.length) * 10) / 10
                    : 0}
                </td>

                {/* Formative avg */}
                <td className="border border-emerald-900 px-1 py-2 text-center text-amber-200 font-extrabold">
                  {studentRows.length > 0
                    ? Math.round((studentRows.reduce((acc, r) => acc + r.totalFormative, 0) / studentRows.length) * 10) / 10
                    : 0}
                </td>

                {/* Final avg */}
                <td className="border border-emerald-900 px-1 py-2 text-center text-sky-200">
                  {studentRows.length > 0
                    ? Math.round((studentRows.reduce((acc, r) => acc + r.finalScore, 0) / studentRows.length) * 10) / 10
                    : 0}
                </td>

                {/* Grand Total avg */}
                <td className="border border-emerald-900 px-1.5 py-2 text-center text-amber-400 font-black">
                  {statistics.averageScore}
                </td>

                {/* Pass info */}
                <td colSpan={2} className="border border-emerald-900 px-2 py-2 text-center text-emerald-200 text-[11px]">
                  ผ่าน {statistics.passPct}% ({statistics.passedCount} คน)
                </td>

                <td className="border border-emerald-900 px-2 py-2 text-center text-[10px] text-gray-300">
                  S.D. = {statistics.sd}
                </td>

                <td className="no-print border border-emerald-900"></td>
              </tr>
            </tfoot>
          </table>
        </div>

        {/* OFFICIAL SUMMARY & GRADE DISTRIBUTION BOX (สพฐ.) */}
        <div className="mt-6 pt-4 border-t-2 border-emerald-950 space-y-4">
          <h3 className="text-xs font-black text-gray-900 flex items-center gap-1.5 uppercase tracking-wide">
            <Award className="w-4 h-4 text-emerald-900" />
            ตารางสรุปการประเมินผลและการแจกแจงระดับผลการเรียน (Grade Distribution & Quality Indicators)
          </h3>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Grade Frequency Table */}
            <div className="lg:col-span-8 overflow-x-auto">
              <table className="w-full border-collapse text-center text-xs">
                <thead>
                  <tr className="bg-emerald-950 text-white font-bold text-[10.5px]">
                    <th className="border border-emerald-900 p-1.5">ระดับผลการเรียน</th>
                    <th className="border border-emerald-900 p-1.5 bg-emerald-900 text-amber-300">๔</th>
                    <th className="border border-emerald-900 p-1.5">๓.๕</th>
                    <th className="border border-emerald-900 p-1.5">๓</th>
                    <th className="border border-emerald-900 p-1.5">๒.๕</th>
                    <th className="border border-emerald-900 p-1.5">๒</th>
                    <th className="border border-emerald-900 p-1.5">๑.๕</th>
                    <th className="border border-emerald-900 p-1.5">๑</th>
                    <th className="border border-emerald-900 p-1.5 bg-rose-950 text-rose-200">๐</th>
                    <th className="border border-emerald-900 p-1.5 bg-rose-950 text-rose-200">ร.</th>
                    <th className="border border-emerald-900 p-1.5 bg-rose-950 text-rose-200">มส.</th>
                    <th className="border border-emerald-900 p-1.5 bg-emerald-900 text-white font-black">รวมทั้งสิ้น</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="font-bold text-gray-900 bg-white">
                    <td className="border border-gray-300 p-1.5 bg-gray-50 text-left font-semibold">จำนวน (คน)</td>
                    <td className="border border-gray-300 p-1.5 text-emerald-950 bg-emerald-50/50 font-black">{statistics.gradeCounts['4']}</td>
                    <td className="border border-gray-300 p-1.5">{statistics.gradeCounts['3.5']}</td>
                    <td className="border border-gray-300 p-1.5">{statistics.gradeCounts['3']}</td>
                    <td className="border border-gray-300 p-1.5">{statistics.gradeCounts['2.5']}</td>
                    <td className="border border-gray-300 p-1.5">{statistics.gradeCounts['2']}</td>
                    <td className="border border-gray-300 p-1.5">{statistics.gradeCounts['1.5']}</td>
                    <td className="border border-gray-300 p-1.5">{statistics.gradeCounts['1']}</td>
                    <td className="border border-gray-300 p-1.5 text-rose-700 bg-rose-50/50">{statistics.gradeCounts['0']}</td>
                    <td className="border border-gray-300 p-1.5 text-rose-700 bg-rose-50/50">{statistics.gradeCounts['ร.']}</td>
                    <td className="border border-gray-300 p-1.5 text-rose-700 bg-rose-50/50">{statistics.gradeCounts['มส.']}</td>
                    <td className="border border-gray-300 p-1.5 font-black bg-emerald-100 text-emerald-950">{statistics.totalCount}</td>
                  </tr>
                  <tr className="text-gray-700 bg-gray-50/60 font-semibold text-[11px]">
                    <td className="border border-gray-300 p-1.5 text-left font-semibold">คิดเป็นร้อยละ (%)</td>
                    <td className="border border-gray-300 p-1.5 text-emerald-900">
                      {statistics.totalCount > 0 ? Math.round((statistics.gradeCounts['4'] / statistics.totalCount) * 100) : 0}%
                    </td>
                    <td className="border border-gray-300 p-1.5">
                      {statistics.totalCount > 0 ? Math.round((statistics.gradeCounts['3.5'] / statistics.totalCount) * 100) : 0}%
                    </td>
                    <td className="border border-gray-300 p-1.5">
                      {statistics.totalCount > 0 ? Math.round((statistics.gradeCounts['3'] / statistics.totalCount) * 100) : 0}%
                    </td>
                    <td className="border border-gray-300 p-1.5">
                      {statistics.totalCount > 0 ? Math.round((statistics.gradeCounts['2.5'] / statistics.totalCount) * 100) : 0}%
                    </td>
                    <td className="border border-gray-300 p-1.5">
                      {statistics.totalCount > 0 ? Math.round((statistics.gradeCounts['2'] / statistics.totalCount) * 100) : 0}%
                    </td>
                    <td className="border border-gray-300 p-1.5">
                      {statistics.totalCount > 0 ? Math.round((statistics.gradeCounts['1.5'] / statistics.totalCount) * 100) : 0}%
                    </td>
                    <td className="border border-gray-300 p-1.5">
                      {statistics.totalCount > 0 ? Math.round((statistics.gradeCounts['1'] / statistics.totalCount) * 100) : 0}%
                    </td>
                    <td className="border border-gray-300 p-1.5 text-rose-700">
                      {statistics.totalCount > 0 ? Math.round((statistics.gradeCounts['0'] / statistics.totalCount) * 100) : 0}%
                    </td>
                    <td className="border border-gray-300 p-1.5 text-rose-700">
                      {statistics.totalCount > 0 ? Math.round((statistics.gradeCounts['ร.'] / statistics.totalCount) * 100) : 0}%
                    </td>
                    <td className="border border-gray-300 p-1.5 text-rose-700">
                      {statistics.totalCount > 0 ? Math.round((statistics.gradeCounts['มส.'] / statistics.totalCount) * 100) : 0}%
                    </td>
                    <td className="border border-gray-300 p-1.5 font-bold">100%</td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Quality Summary Box */}
            <div className="lg:col-span-4 bg-emerald-50/70 border border-emerald-300 rounded-xl p-3 text-xs space-y-1.5 text-gray-800">
              <div className="font-bold text-emerald-950 pb-1 border-b border-emerald-200 flex items-center justify-between">
                <span>สรุปดัชนีคุณภาพห้องเรียน:</span>
                <span className="text-[10px] text-emerald-800 font-semibold">{courseInfo.gradeLevel}</span>
              </div>
              <div className="flex justify-between">
                <span>คะแนนสูงสุด (Max):</span>
                <strong className="text-emerald-900">{statistics.maxScore}</strong>
              </div>
              <div className="flex justify-between">
                <span>คะแนนต่ำสุด (Min):</span>
                <strong className="text-gray-900">{statistics.minScore}</strong>
              </div>
              <div className="flex justify-between">
                <span>คะแนนเฉลี่ย (Mean):</span>
                <strong className="text-emerald-900">{statistics.averageScore} / 100</strong>
              </div>
              <div className="flex justify-between">
                <span>ส่วนเบี่ยงเบนมาตรฐาน (S.D.):</span>
                <strong>{statistics.sd}</strong>
              </div>
              <div className="flex justify-between pt-1 border-t border-emerald-200">
                <span>นักเรียนได้ระดับ ๓ ขึ้นไป:</span>
                <strong className="text-emerald-950 font-black">{statistics.grade3UpCount} คน ({statistics.grade3UpPct}%)</strong>
              </div>
              <div className="flex justify-between">
                <span>นักเรียนผ่านเกณฑ์ (เกรด ๑ ขึ้นไป):</span>
                <strong className="text-emerald-950 font-black">{statistics.passedCount} คน ({statistics.passPct}%)</strong>
              </div>
            </div>
          </div>

          {/* OFFICIAL 4-TIER SIGNATURES ACCORDING TO SCHOOL REGULATIONS */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-6 text-center text-xs text-gray-800">
            {/* Signature 1: Teacher */}
            <div className="p-3 border border-gray-200 rounded-xl bg-gray-50/50 space-y-2">
              <div className="font-bold text-gray-900">๑. ครูผู้สอนประจำวิชา</div>
              <div className="pt-6 border-b border-gray-400 mx-4"></div>
              <div className="font-medium">({courseInfo.teacherName})</div>
              <div className="text-[10px] text-gray-500">วันที่ ......../......../............</div>
              <div className="text-[10px] text-emerald-800 font-semibold">ผู้ประเมินและบันทึกคะแนน</div>
            </div>

            {/* Signature 2: Department Head */}
            <div className="p-3 border border-gray-200 rounded-xl bg-gray-50/50 space-y-2">
              <div className="font-bold text-gray-900">๒. หัวหน้ากลุ่มสาระการเรียนรู้</div>
              <div className="pt-6 border-b border-gray-400 mx-4"></div>
              <div className="font-medium">({courseInfo.headOfDepartment})</div>
              <div className="text-[10px] text-gray-500">วันที่ ......../......../............</div>
              <div className="text-[10px] text-emerald-800 font-semibold">ตรวจสอบความถูกต้อง</div>
            </div>

            {/* Signature 3: Academic Evaluation Head */}
            <div className="p-3 border border-gray-200 rounded-xl bg-gray-50/50 space-y-2">
              <div className="font-bold text-gray-900">๓. งานวัดและประเมินผล / ทะเบียน</div>
              <div className="pt-6 border-b border-gray-400 mx-4"></div>
              <div className="font-medium">({courseInfo.headOfAcademic})</div>
              <div className="text-[10px] text-gray-500">วันที่ ......../......../............</div>
              <div className="text-[10px] text-emerald-800 font-semibold">ตรวจสอบเกณฑ์การประเมิน</div>
            </div>

            {/* Signature 4: School Director */}
            <div className="p-3 border border-gray-200 rounded-xl bg-emerald-50/60 border-emerald-300 space-y-2">
              <div className="font-bold text-emerald-950">๔. อนุมัติผลการเรียน</div>
              <div className="pt-6 border-b border-emerald-500 mx-4"></div>
              <div className="font-medium">({courseInfo.directorName})</div>
              <div className="text-[10px] text-gray-600">ผู้อำนวยการ{courseInfo.schoolName}</div>
              <div className="text-[10px] text-emerald-900 font-bold">อนุมัติผลการประเมิน ปพ.๕</div>
            </div>
          </div>
        </div>
      </div>

      {/* CONFIGURATION MODAL */}
      {showConfigModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-[#dec98b] text-[#14201b] rounded-3xl p-6 max-w-2xl w-full shadow-2xl space-y-5 my-8">
            <div className="flex items-center justify-between pb-3 border-b border-[#ece6d8]">
              <div className="flex items-center gap-2">
                <Sliders className="w-5 h-5 text-[#9a7418]" />
                <h3 className="text-lg font-black text-[#0f291e]">ตั้งค่าแบบบันทึกผลการเรียนรายวิชา (ปพ.๕)</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowConfigModal(false)}
                className="p-1.5 rounded-full text-[#5c6860] hover:text-[#14201b] hover:bg-stone-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Course Information Form */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block text-[#374151] mb-1 font-semibold">รหัสวิชา:</label>
                <input
                  type="text"
                  value={courseInfo.courseCode}
                  onChange={(e) => setCourseInfo(prev => ({ ...prev, courseCode: e.target.value }))}
                  className="w-full bg-white border border-[#ddd6c5] rounded-xl px-3 py-2 text-[#14201b] font-mono focus:border-[#b08826] outline-none"
                />
              </div>

              <div>
                <label className="block text-[#374151] mb-1 font-semibold">ชื่อรายวิชา:</label>
                <input
                  type="text"
                  value={courseInfo.courseName}
                  onChange={(e) => setCourseInfo(prev => ({ ...prev, courseName: e.target.value }))}
                  className="w-full bg-white border border-[#ddd6c5] rounded-xl px-3 py-2 text-[#14201b] focus:border-[#b08826] outline-none"
                />
              </div>

              <div>
                <label className="block text-[#374151] mb-1 font-semibold">กลุ่มสาระการเรียนรู้:</label>
                <input
                  type="text"
                  value={courseInfo.subjectGroup}
                  onChange={(e) => setCourseInfo(prev => ({ ...prev, subjectGroup: e.target.value }))}
                  className="w-full bg-white border border-[#ddd6c5] rounded-xl px-3 py-2 text-[#14201b] focus:border-[#b08826] outline-none"
                />
              </div>

              <div>
                <label className="block text-[#374151] mb-1 font-semibold">จำนวนหน่วยกิต / เวลาเรียน:</label>
                <input
                  type="text"
                  value={courseInfo.credits}
                  onChange={(e) => setCourseInfo(prev => ({ ...prev, credits: e.target.value }))}
                  className="w-full bg-white border border-[#ddd6c5] rounded-xl px-3 py-2 text-[#14201b] focus:border-[#b08826] outline-none"
                />
              </div>

              <div>
                <label className="block text-[#374151] mb-1 font-semibold">ภาคเรียนที่:</label>
                <select
                  value={courseInfo.term}
                  onChange={(e) => setCourseInfo(prev => ({ ...prev, term: e.target.value }))}
                  className="w-full bg-white border border-[#ddd6c5] rounded-xl px-3 py-2 text-[#14201b] focus:border-[#b08826] outline-none"
                >
                  <option value="1" className="bg-white text-[#14201b]">ภาคเรียนที่ 1</option>
                  <option value="2" className="bg-white text-[#14201b]">ภาคเรียนที่ 2</option>
                </select>
              </div>

              <div>
                <label className="block text-[#374151] mb-1 font-semibold">ปีการศึกษา:</label>
                <input
                  type="text"
                  value={courseInfo.academicYear}
                  onChange={(e) => setCourseInfo(prev => ({ ...prev, academicYear: e.target.value }))}
                  className="w-full bg-white border border-[#ddd6c5] rounded-xl px-3 py-2 text-[#14201b] focus:border-[#b08826] outline-none"
                />
              </div>

              <div>
                <label className="block text-[#374151] mb-1 font-semibold">ชื่อครูผู้สอน:</label>
                <input
                  type="text"
                  value={courseInfo.teacherName}
                  onChange={(e) => setCourseInfo(prev => ({ ...prev, teacherName: e.target.value }))}
                  className="w-full bg-white border border-[#ddd6c5] rounded-xl px-3 py-2 text-[#14201b] focus:border-[#b08826] outline-none"
                />
              </div>

              <div>
                <label className="block text-[#374151] mb-1 font-semibold">หัวหน้ากลุ่มสาระการเรียนรู้:</label>
                <input
                  type="text"
                  value={courseInfo.headOfDepartment}
                  onChange={(e) => setCourseInfo(prev => ({ ...prev, headOfDepartment: e.target.value }))}
                  className="w-full bg-white border border-[#ddd6c5] rounded-xl px-3 py-2 text-[#14201b] focus:border-[#b08826] outline-none"
                />
              </div>

              <div>
                <label className="block text-[#374151] mb-1 font-semibold">หัวหน้างานวัดผล / วิชาการ:</label>
                <input
                  type="text"
                  value={courseInfo.headOfAcademic}
                  onChange={(e) => setCourseInfo(prev => ({ ...prev, headOfAcademic: e.target.value }))}
                  className="w-full bg-white border border-[#ddd6c5] rounded-xl px-3 py-2 text-[#14201b] focus:border-[#b08826] outline-none"
                />
              </div>

              <div>
                <label className="block text-[#374151] mb-1 font-semibold">ผู้อำนวยการสถานศึกษา:</label>
                <input
                  type="text"
                  value={courseInfo.directorName}
                  onChange={(e) => setCourseInfo(prev => ({ ...prev, directorName: e.target.value }))}
                  className="w-full bg-white border border-[#ddd6c5] rounded-xl px-3 py-2 text-[#14201b] focus:border-[#b08826] outline-none"
                />
              </div>
            </div>

            {/* Score Weights Configuration */}
            <div className="pt-3 border-t border-[#efeae0] space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h4 className="text-xs font-bold text-[#8f6d18] uppercase">
                  กำหนดคะแนนเต็ม (เชื่อมตรงกับระบบงาน & สรุปส่งงาน)
                </h4>
                <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full tabular-nums ${
                  grandTotalMax === 100
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    : 'bg-amber-50 text-amber-800 border border-amber-200'
                }`}>
                  คะแนนเต็มรวม = {totalAssignmentMax} + {midtermMax} + {affectiveMax} + {finalMax} = {grandTotalMax}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="bg-[#faf9f5] p-2 rounded-xl border border-[#e5dfd0]">
                  <label className="block text-[#5c6860] mb-1 text-[11px]">คะแนนงานในระบบ (เต็ม):</label>
                  <div className="text-center font-black text-emerald-700 text-sm py-1 tabular-nums">
                    {totalAssignmentMax} คะแนน
                  </div>
                  <span className="text-[10px] text-[#7a857e] block text-center">({classAssignments.length} ชิ้นงาน)</span>
                </div>
                <div>
                  <label className="block text-[#374151] mb-1 text-[11px] font-semibold">สอบกลางภาค (เต็ม):</label>
                  <ScoreInput
                    value={midtermMax}
                    min={0}
                    max={100}
                    allowDecimal={false}
                    blankWhenZero={false}
                    placeholder="20"
                    onChange={(val) => setMidtermMax(val)}
                    className="w-full bg-white border border-[#ddd6c5] focus:border-[#b08826] rounded-xl p-2 text-center text-[#0f291e] font-bold outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[#374151] mb-1 text-[11px] font-semibold">จิตพิสัย/คุณลักษณะ (เต็ม):</label>
                  <ScoreInput
                    value={affectiveMax}
                    min={0}
                    max={100}
                    allowDecimal={false}
                    blankWhenZero={false}
                    placeholder="10"
                    onChange={(val) => setAffectiveMax(val)}
                    className="w-full bg-white border border-[#ddd6c5] focus:border-[#b08826] rounded-xl p-2 text-center text-[#0f291e] font-bold outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[#374151] mb-1 text-[11px] font-semibold">สอบปลายภาค (เต็ม):</label>
                  <ScoreInput
                    value={finalMax}
                    min={0}
                    max={100}
                    allowDecimal={false}
                    blankWhenZero={false}
                    placeholder="30"
                    onChange={(val) => setFinalMax(val)}
                    className="w-full bg-white border border-[#ddd6c5] focus:border-[#b08826] rounded-xl p-2 text-center text-[#0f291e] font-bold outline-none"
                  />
                </div>
              </div>

              {/* Attendance Enforcement Toggle */}
              <div className="pt-2 flex items-center justify-between bg-[#faf9f5] p-3 rounded-xl border border-[#e5dfd0]">
                <div>
                  <span className="text-xs font-bold text-[#0f291e] block">ตรวจสอบเกณฑ์เวลาเรียน 80% (สพฐ.)</span>
                  <span className="text-[11px] text-[#5c6860]">หากนักเรียนมีเวลาเรียนไม่ถึง 80% จะตัดสินเป็น "มส." (ไม่มีสิทธิ์สอบ)</span>
                </div>
                <input
                  type="checkbox"
                  checked={courseInfo.enforceAttendanceRule}
                  onChange={(e) => setCourseInfo(prev => ({ ...prev, enforceAttendanceRule: e.target.checked }))}
                  className="w-5 h-5 accent-[#065f46] rounded cursor-pointer"
                />
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#efeae0]">
              <button
                type="button"
                onClick={() => setShowConfigModal(false)}
                className="px-4 py-2 bg-[#f6f4ee] hover:bg-[#ece7db] text-[#4b5563] border border-[#e2dccb] rounded-xl text-xs font-semibold cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={() => handleSaveConfig(courseInfo, midtermMax, finalMax, affectiveMax)}
                className="px-5 py-2 luxury-btn-emerald rounded-xl text-xs cursor-pointer"
              >
                บันทึกการตั้งค่า ปพ.5
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
