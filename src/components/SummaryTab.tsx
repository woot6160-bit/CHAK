import React, { useMemo, useState } from 'react';
import { useApp, getLocalDateString, isRecordForSubject } from '../context/AppContext';
import { GradeSummaryModal } from './GradeSummaryModal';
import * as XLSX from 'xlsx';
import {
  BarChart3,
  TrendingUp,
  Award,
  Clock,
  Search,
  Users,
  Star,
  ArrowUpDown,
  FileSpreadsheet,
  Download
} from 'lucide-react';

export const SummaryTab: React.FC = () => {
  const {
    students,
    attendanceRecords,
    assignments,
    grades,
    selectedSchoolId,
    selectedClassId,
    selectedSubjectId,
    setSelectedClassId,
    classRooms,
    schools,
    subjects,
    addNotification
  } = useApp();

  const [searchTerm, setSearchTerm] = useState('');
  const [showGradeSummaryModal, setShowGradeSummaryModal] = useState(false);
  const [sortField, setSortField] = useState<'studentNumber' | 'attendancePct' | 'totalScore' | 'lateCount'>('studentNumber');
  const [sortAsc, setSortAsc] = useState<boolean>(true);

  const currentClass = classRooms.find(c => c.id === selectedClassId);
  const currentSchool = schools.find(s => s.id === selectedSchoolId);

  const classStudents = useMemo(() => {
    return students
      .filter(s => s.classId === selectedClassId)
      .sort((a, b) => (parseInt(a.studentNumber) || 0) - (parseInt(b.studentNumber) || 0));
  }, [students, selectedClassId]);

  const classAssignments = useMemo(() => {
    return assignments.filter(
      a => a.classId === selectedClassId && isRecordForSubject(a.subjectId, selectedSubjectId, subjects)
    );
  }, [assignments, selectedClassId, selectedSubjectId, subjects]);

  const totalMaxScore = useMemo(() => {
    return classAssignments.reduce((sum, a) => sum + (a.maxScore || 0), 0);
  }, [classAssignments]);

  const totalRecordedDays = useMemo(() => {
    const dates = new Set(
      attendanceRecords
        .filter(r => r.classId === selectedClassId && isRecordForSubject(r.subjectId, selectedSubjectId, subjects))
        .map(r => r.date)
    );
    return Math.max(1, dates.size);
  }, [attendanceRecords, selectedClassId, selectedSubjectId, subjects]);

  const studentMetrics = useMemo(() => {
    return classStudents.map(student => {
      const studentAttendance = attendanceRecords.filter(
        r =>
          r.classId === selectedClassId &&
          isRecordForSubject(r.subjectId, selectedSubjectId, subjects) &&
          r.studentId === student.id
      );

      const presentCount = studentAttendance.filter(r => r.status === 'มา' || r.status === 'ซ้อม' || r.status === 'On Hand').length;
      const lateCount = studentAttendance.filter(r => r.status === 'สาย').length;
      const absentCount = studentAttendance.filter(r => r.status === 'ขาด' || r.status === 'หลบ').length;
      const leaveCount = studentAttendance.filter(r => r.status === 'ลา' || r.status === 'ฝาก').length;

      const totalRecorded = studentAttendance.length || 1;
      const attendancePct = Math.round((presentCount / Math.max(totalRecorded, 1)) * 100);

      const studentGrades = grades.filter(
        g => g.studentId === student.id && classAssignments.some(a => a.id === g.assignmentId)
      );

      const totalScore = studentGrades.reduce((sum, g) => sum + (g.score || 0), 0);
      const scorePct = totalMaxScore > 0 ? Math.round((totalScore / totalMaxScore) * 100) : 0;
      const completedAssignments = studentGrades.filter(
        g => g.status === 'graded' || g.status === 'submitted' || g.status === 'late'
      ).length;

      return {
        student,
        presentCount,
        lateCount,
        absentCount,
        leaveCount,
        attendancePct,
        totalScore,
        scorePct,
        completedAssignments
      };
    });
  }, [classStudents, attendanceRecords, grades, classAssignments, selectedClassId, selectedSubjectId, subjects, totalMaxScore]);

  const sortedAndFiltered = useMemo(() => {
    const list = studentMetrics.filter(m => {
      if (!searchTerm.trim()) return true;
      const t = searchTerm.toLowerCase();
      return (
        (m.student.name && m.student.name.toLowerCase().includes(t)) ||
        (m.student.studentNumber && String(m.student.studentNumber).includes(t)) ||
        (m.student.studentCode && String(m.student.studentCode).includes(t))
      );
    });

    list.sort((a, b) => {
      let valA: number = 0;
      let valB: number = 0;

      if (sortField === 'studentNumber') {
        valA = parseInt(a.student.studentNumber) || 0;
        valB = parseInt(b.student.studentNumber) || 0;
      } else if (sortField === 'attendancePct') {
        valA = a.attendancePct;
        valB = b.attendancePct;
      } else if (sortField === 'totalScore') {
        valA = a.totalScore;
        valB = b.totalScore;
      } else if (sortField === 'lateCount') {
        valA = a.lateCount;
        valB = b.lateCount;
      }

      return sortAsc ? valA - valB : valB - valA;
    });

    return list;
  }, [studentMetrics, searchTerm, sortField, sortAsc]);

  const classAvgAttendance = useMemo(() => {
    if (studentMetrics.length === 0) return 0;
    const sum = studentMetrics.reduce((s, m) => s + m.attendancePct, 0);
    return Math.round(sum / studentMetrics.length);
  }, [studentMetrics]);

  const classAvgScore = useMemo(() => {
    if (studentMetrics.length === 0 || totalMaxScore === 0) return 0;
    const sum = studentMetrics.reduce((s, m) => s + m.totalScore, 0);
    return (sum / studentMetrics.length).toFixed(1);
  }, [studentMetrics, totalMaxScore]);

  const toggleSort = (field: typeof sortField) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(false);
    }
  };

  const handleExportSummaryExcel = () => {
    if (studentMetrics.length === 0) {
      addNotification('ไม่มีข้อมูล', 'ไม่มีข้อมูลนักเรียนสำหรับส่งออก', 'warning');
      return;
    }

    const rows = sortedAndFiltered.map(m => ({
      'เลขที่': m.student.studentNumber,
      'รหัสประจำตัว': m.student.studentCode || '-',
      'ชื่อ-นามสกุล': m.student.name,
      'อัตราการเข้าเรียน (%)': `${m.attendancePct}%`,
      'มา (วัน)': m.presentCount,
      'สาย (วัน)': m.lateCount,
      'ขาด (วัน)': m.absentCount,
      'ลา (วัน)': m.leaveCount,
      'ส่งงานแล้ว (ชิ้น)': `${m.completedAssignments}/${classAssignments.length}`,
      'คะแนนสะสม': m.totalScore,
      'คะแนนเต็ม': totalMaxScore,
      'ร้อยละคะแนน (%)': `${m.scorePct}%`,
      'ผลการประเมิน': m.attendancePct >= 80 ? 'เวลาเรียนผ่านเกณฑ์' : 'เวลาเรียนไม่พอ'
    }));

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'สรุปภาพรวมรายบุคคล');

    const fileName = `ArtRoll_ภาพรวมนักเรียน_${currentClass?.name || 'Class'}_${getLocalDateString()}.xlsx`;
    XLSX.writeFile(wb, fileName);
    addNotification('ส่งออก Excel สำเร็จ', `ดาวน์โหลดไฟล์ ${fileName} เรียบร้อยแล้ว`, 'success');
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Overview Metric Banner */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        <div className="starry-canvas-card rounded-3xl p-4 sm:p-5 flex items-center gap-3.5">
          <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-[#065f46]">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] text-[#5c6860] font-semibold">นักเรียนทั้งหมด</p>
            <p className="text-xl sm:text-2xl font-black text-[#0f291e] mt-0.5 tabular-nums">
              {classStudents.length} <span className="text-xs font-medium text-[#6b7770]">คน</span>
            </p>
          </div>
        </div>

        <div className="starry-canvas-card rounded-3xl p-4 sm:p-5 flex items-center gap-3.5">
          <div className="p-3 rounded-2xl bg-[#faf5e6] border border-[#dec98b] text-[#9a7418]">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] text-[#5c6860] font-semibold">อัตราเข้าเรียนเฉลี่ย</p>
            <p className="text-xl sm:text-2xl font-black text-[#047857] mt-0.5 tabular-nums">{classAvgAttendance}%</p>
          </div>
        </div>

        <div className="starry-canvas-card rounded-3xl p-4 sm:p-5 flex items-center gap-3.5">
          <div className="p-3 rounded-2xl bg-[#faf5e6] border border-[#dec98b] text-[#9a7418]">
            <Award className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] text-[#5c6860] font-semibold">คะแนนเฉลี่ย</p>
            <p className="text-xl sm:text-2xl font-black text-[#8f6d18] mt-0.5 tabular-nums">
              {classAvgScore} <span className="text-xs font-medium text-[#6b7770]">/ {totalMaxScore}</span>
            </p>
          </div>
        </div>

        <div className="starry-canvas-card rounded-3xl p-4 sm:p-5 flex items-center gap-3.5">
          <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-[#065f46]">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] text-[#5c6860] font-semibold">วันที่เช็กชื่อแล้ว</p>
            <p className="text-xl sm:text-2xl font-black text-[#0f291e] mt-0.5 tabular-nums">
              {totalRecordedDays} <span className="text-xs font-medium text-[#6b7770]">วัน</span>
            </p>
          </div>
        </div>
      </div>

      {/* Main Aggregated Table */}
      <div className="starry-canvas-card rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#e8e2d2]">
          <div>
            <h3 className="text-base sm:text-lg font-extrabold text-[#0f291e] flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-[#9a7418]" />
              สรุปภาพรวมรายบุคคล (ประจำภาคเรียน)
            </h3>
            <p className="text-xs text-[#5c6860] mt-0.5">
              ห้องเรียน: <strong className="text-[#065f46]">{currentClass?.name || '-'}</strong> | โรงเรียน: <strong className="text-[#8f6d18]">{currentSchool?.name || '-'}</strong>
            </p>
          </div>

          <div className="flex items-center flex-wrap gap-2">
            <div className="flex items-center gap-1.5 bg-[#faf9f5] px-3 py-2 rounded-2xl border border-[#dec98b] text-xs">
              <span className="text-[#8f6d18] font-bold">ห้องเรียน:</span>
              <select
                id="summary-class-select"
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className="bg-transparent text-[#0f291e] font-bold outline-none cursor-pointer text-xs"
              >
                {classRooms
                  .filter(c => !selectedSchoolId || c.schoolId === selectedSchoolId)
                  .map(c => (
                    <option key={c.id} value={c.id} className="bg-white text-[#0f291e]">
                      {c.name}
                    </option>
                  ))}
              </select>
            </div>

            <button
              id="btn-open-summary-grades-modal"
              onClick={() => setShowGradeSummaryModal(true)}
              className="luxury-btn-emerald px-3.5 py-2 text-xs sm:text-sm font-bold rounded-2xl transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
            >
              <FileSpreadsheet className="w-4 h-4 text-[#f3d375]" /> ตารางสรุปคะแนน & สอบ
            </button>

            <button
              type="button"
              id="btn-export-summary-excel"
              onClick={handleExportSummaryExcel}
              className="px-3 py-2 bg-[#faf9f5] hover:bg-[#f2ede0] text-[#0f291e] border border-[#dfd7c2] text-xs font-bold rounded-2xl transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
              title="ส่งออกสรุปภาพรวมรายบุคคลเป็น Excel"
            >
              <Download className="w-3.5 h-3.5 text-[#059669]" /> ส่งออก Excel
            </button>

            <div className="relative">
              <Search className="w-4 h-4 text-[#9a7418] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="ค้นหาชื่อ หรือเลขที่..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="frosted-input rounded-xl pl-9 pr-3 py-2 text-xs sm:text-sm outline-none transition-all"
              />
            </div>
          </div>
        </div>

        {/* Student Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm tabular-nums">
            <thead>
              <tr className="border-b border-[#e6e0d0] bg-[#faf9f5] text-[#8f6d18] font-bold">
                <th
                  onClick={() => toggleSort('studentNumber')}
                  className="py-3 px-3 cursor-pointer hover:text-[#0f291e] transition-colors rounded-tl-xl"
                >
                  <div className="flex items-center gap-1">
                    <span>เลขที่</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </div>
                </th>
                <th className="py-3 px-3">ชื่อ-นามสกุล</th>
                <th className="py-3 px-3 text-center">มา / ปกติ</th>
                <th className="py-3 px-3 text-center">สาย</th>
                <th className="py-3 px-3 text-center">ขาด</th>
                <th className="py-3 px-3 text-center">ลา</th>
                <th
                  onClick={() => toggleSort('attendancePct')}
                  className="py-3 px-3 text-center cursor-pointer hover:text-[#0f291e] transition-colors"
                >
                  <div className="flex items-center justify-center gap-1">
                    <span>% เข้าเรียน</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </div>
                </th>
                <th
                  onClick={() => toggleSort('totalScore')}
                  className="py-3 px-3 text-right cursor-pointer hover:text-[#0f291e] transition-colors"
                >
                  <div className="flex items-center justify-end gap-1">
                    <span>คะแนนสะสม</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </div>
                </th>
                <th className="py-3 px-3 text-center rounded-tr-xl">ผลการประเมิน</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#efeadd]">
              {sortedAndFiltered.map(({ student, presentCount, lateCount, absentCount, leaveCount, attendancePct, totalScore }) => {
                const isGoodAttendance = attendancePct >= 80;

                return (
                  <tr key={student.id} className="hover:bg-[#faf9f5] transition-colors">
                    <td className="py-3.5 px-3 font-mono font-bold text-[#8f6d18]">{student.studentNumber}</td>
                    <td className="py-3.5 px-3 font-semibold text-[#0f291e]">
                      {student.name}
                      {student.studentCode && <span className="text-[11px] text-[#6b7770] font-normal ml-2 font-mono">({student.studentCode})</span>}
                    </td>
                    <td className="py-3.5 px-3 text-center font-bold text-emerald-700">{presentCount}</td>
                    <td className="py-3.5 px-3 text-center font-bold text-amber-600">{lateCount}</td>
                    <td className="py-3.5 px-3 text-center font-bold text-rose-600">{absentCount}</td>
                    <td className="py-3.5 px-3 text-center font-bold text-blue-600">{leaveCount}</td>
                    <td className="py-3.5 px-3 text-center">
                      <span className={`px-2.5 py-1 rounded-xl text-xs font-bold border ${
                        isGoodAttendance
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                          : 'bg-rose-50 border-rose-200 text-rose-700'
                      }`}>
                        {attendancePct}%
                      </span>
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono font-bold text-[#8f6d18]">
                      {totalScore} <span className="text-[11px] font-normal text-[#6b7770]">/ {totalMaxScore}</span>
                    </td>
                    <td className="py-3.5 px-3 text-center">
                      {attendancePct >= 80 && totalMaxScore > 0 && totalScore >= totalMaxScore * 0.8 ? (
                        <span className="px-2.5 py-1 rounded-xl text-xs font-bold bg-[#faf5e6] text-[#8f6d18] border border-[#dec98b] inline-flex items-center justify-center gap-1">
                          <Star className="w-3 h-3 text-[#b08826]" /> ดีเยี่ยม (เกรด 4)
                        </span>
                      ) : attendancePct >= 80 ? (
                        <span className="px-2.5 py-1 rounded-xl text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                          ผ่านเกณฑ์ปกติ
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-xl text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200">
                          ⚠️ เวลาเรียนไม่พอ
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* GRADE & EXAM SUMMARY MODAL */}
      <GradeSummaryModal
        isOpen={showGradeSummaryModal}
        onClose={() => setShowGradeSummaryModal(false)}
      />
    </div>
  );
};
