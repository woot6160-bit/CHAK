import React, { useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useApp, getLocalDateString, isRecordForSubject } from '../context/AppContext';
import { ArtAssignment, SubmissionGrade } from '../types';
import { GradeSummaryModal } from './GradeSummaryModal';
import { ScoreInput } from './ScoreInput';
import { StudentMascotBadges } from './StudentMascotBadges';
import { SubmissionStatusPicker } from './SubmissionStatusPicker';
import {
  AssignmentGradeRankControls,
  computeAssignmentLetterRank
} from './AssignmentGradeRank';
import { getStudentBadges } from '../data/studentBadges';
import * as XLSX from 'xlsx';
import {
  Palette,
  Plus,
  Trash2,
  Edit2,
  Upload,
  Download,
  X,
  FileSpreadsheet,
  Sparkles,
  AlertTriangle,
  Search
} from 'lucide-react';

export const AssignmentsTab: React.FC = () => {
  const {
    assignments,
    grades,
    students,
    classRooms,
    subjects,
    selectedSchoolId,
    selectedClassId,
    selectedSubjectId,
    setSelectedClassId,
    addAssignment,
    updateAssignment,
    deleteAssignment,
    saveGrade,
    addNotification
  } = useApp();

  const currentSubject = useMemo(() => {
    return subjects.find(s => s.id === selectedSubjectId) || subjects[0];
  }, [subjects, selectedSubjectId]);

  const currentSubjectLabel = currentSubject
    ? (currentSubject.code ? `${currentSubject.code} ${currentSubject.name}` : currentSubject.name)
    : '';

  const [activeAssignmentId, setActiveAssignmentId] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [rankFilter, setRankFilter] = useState<'all' | 'S' | 'A' | 'B' | 'C' | 'D' | 'F'>('all');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showGradeSummaryModal, setShowGradeSummaryModal] = useState(false);
  const [editingAssignment, setEditingAssignment] = useState<ArtAssignment | null>(null);
  const [assignmentToDelete, setAssignmentToDelete] = useState<ArtAssignment | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Form states
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('วาดเส้น');
  const [maxScore, setMaxScore] = useState<number>(20);
  const [dueDate, setDueDate] = useState('');
  const [description, setDescription] = useState('');

  // Image Preview Modal
  const [previewImage, setPreviewImage] = useState<{ url: string; studentName: string; assignmentTitle: string } | null>(null);

  // Filter assignments for current classroom & subject
  const classAssignments = useMemo(() => {
    return assignments.filter(
      a => a.classId === selectedClassId && isRecordForSubject(a.subjectId, selectedSubjectId, subjects)
    );
  }, [assignments, selectedClassId, selectedSubjectId, subjects]);

  // Set default active assignment
  React.useEffect(() => {
    if (classAssignments.length > 0 && (!activeAssignmentId || !classAssignments.some(a => a.id === activeAssignmentId))) {
      setActiveAssignmentId(classAssignments[0].id);
    } else if (classAssignments.length === 0) {
      setActiveAssignmentId('');
    }
  }, [classAssignments, activeAssignmentId]);

  // Reset rank filter when switching classroom or subject so rows are not unexpectedly hidden
  React.useEffect(() => {
    setRankFilter('all');
  }, [selectedClassId, selectedSubjectId]);

  const activeAssignment = classAssignments.find(a => a.id === activeAssignmentId);

  // Filter students for current class
  const classStudents = useMemo(() => {
    return students
      .filter(s => s.classId === selectedClassId)
      .sort((a, b) => (parseInt(a.studentNumber) || 0) - (parseInt(b.studentNumber) || 0));
  }, [students, selectedClassId]);

  // Grades map for active assignment
  const assignmentGradesMap = useMemo(() => {
    const map = new Map<string, SubmissionGrade>();
    if (!activeAssignmentId) return map;
    grades
      .filter(g => g.assignmentId === activeAssignmentId)
      .forEach(g => map.set(g.studentId, g));
    return map;
  }, [grades, activeAssignmentId]);

  // Game-style English rank distribution for active assignment
  const rankCounts = useMemo(() => {
    const counts = { S: 0, A: 0, B: 0, C: 0, D: 0, F: 0 };
    if (!activeAssignment) return counts;
    classStudents.forEach(student => {
      const g = assignmentGradesMap.get(student.id);
      const r = computeAssignmentLetterRank({
        score: g?.score,
        maxScore: activeAssignment.maxScore,
        status: g?.status,
        isAngelCard: g?.isAngelCard
      });
      if (r === 'S') counts.S++;
      else if (r === 'A') counts.A++;
      else if (r === 'B+' || r === 'B') counts.B++;
      else if (r === 'C+' || r === 'C') counts.C++;
      else if (r === 'D+' || r === 'D') counts.D++;
      else counts.F++;
    });
    return counts;
  }, [classStudents, assignmentGradesMap, activeAssignment]);

  // Search & rank filtered students for quick score & assignment entry
  const filteredStudents = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return classStudents.filter(s => {
      if (query) {
        const badgeLabels = getStudentBadges(s.representativeBadges)
          .map(b => `${b.label} ${b.shortLabel}`.toLowerCase())
          .join(' ');
        const matchQuery =
          s.name.toLowerCase().includes(query) ||
          String(s.studentNumber).toLowerCase().includes(query) ||
          (s.studentCode && s.studentCode.toLowerCase().includes(query)) ||
          badgeLabels.includes(query) ||
          (s.representativeNote && s.representativeNote.toLowerCase().includes(query));
        if (!matchQuery) return false;
      }

      if (rankFilter !== 'all' && activeAssignment) {
        const g = assignmentGradesMap.get(s.id);
        const r = computeAssignmentLetterRank({
          score: g?.score,
          maxScore: activeAssignment.maxScore,
          status: g?.status,
          isAngelCard: g?.isAngelCard
        });
        if (rankFilter === 'S' && r !== 'S') return false;
        if (rankFilter === 'A' && r !== 'A') return false;
        if (rankFilter === 'B' && r !== 'B+' && r !== 'B') return false;
        if (rankFilter === 'C' && r !== 'C+' && r !== 'C') return false;
        if (rankFilter === 'D' && r !== 'D+' && r !== 'D') return false;
        if (rankFilter === 'F' && r !== 'F') return false;
      }

      return true;
    });
  }, [classStudents, searchTerm, rankFilter, activeAssignment, assignmentGradesMap]);

  // Handle Create / Edit Assignment
  const handleSaveAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    if (editingAssignment) {
      await updateAssignment(editingAssignment.id, {
        title,
        category,
        maxScore: Number(maxScore) || 10,
        dueDate,
        description
      });
    } else {
      await addAssignment({
        schoolId: selectedSchoolId,
        classId: selectedClassId,
        subjectId: currentSubject?.id || selectedSubjectId,
        subjectName: currentSubjectLabel,
        title,
        category,
        maxScore: Number(maxScore) || 10,
        dueDate,
        description
      });
    }

    setShowCreateModal(false);
    setEditingAssignment(null);
    setTitle('');
    setDescription('');
    setMaxScore(20);
    setDueDate('');
  };

  const openEditModal = (asgn: ArtAssignment) => {
    setEditingAssignment(asgn);
    setTitle(asgn.title);
    setCategory(asgn.category || 'วาดเส้น');
    setMaxScore(asgn.maxScore);
    setDueDate(asgn.dueDate || '');
    setDescription(asgn.description || '');
    setShowCreateModal(true);
  };

  const handleExportAssignmentExcel = () => {
    if (!activeAssignment) return;
    const rows = classStudents.map(student => {
      const grade = assignmentGradesMap.get(student.id);
      const score = grade ? grade.score : 0;
      const status = grade ? grade.status : 'pending';
      const statusThai =
        status === 'submitted' ? 'ส่งแล้ว (รอตรวจ)' :
        status === 'graded' ? 'ตรวจแล้ว' :
        status === 'late' ? 'ส่งช้า' :
        status === 'missing' ? 'ไม่ส่ง' : 'ยังไม่ส่ง';

      const letterRank = computeAssignmentLetterRank({
        score,
        maxScore: activeAssignment.maxScore,
        status,
        isAngelCard: grade?.isAngelCard
      });

      return {
        'เลขที่': student.studentNumber,
        'รหัสประจำตัว': student.studentCode || '-',
        'ชื่อ-นามสกุล': student.name,
        'รายวิชา': currentSubjectLabel || '-',
        'ชิ้นงาน': activeAssignment.title,
        'หมวดหมู่': activeAssignment.category,
        'สถานะการส่ง': statusThai,
        'คะแนนที่ได้': score,
        'คะแนนเต็ม': activeAssignment.maxScore,
        'เกรด (S/A-F)': letterRank === 'S' ? 'S (การ์ดนางฟ้า)' : letterRank,
        'ร้อยละ (%)': activeAssignment.maxScore > 0 ? `${((score / activeAssignment.maxScore) * 100).toFixed(1)}%` : '0%',
        'ข้อเสนอแนะ': grade?.feedback || '-'
      };
    });

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'คะแนนชิ้นงาน');

    const cleanTitle = activeAssignment.title.replace(/[\/\\?%*:|"<>]/g, '_');
    const fileName = `ArtRoll_คะแนน_${cleanTitle}_${getLocalDateString()}.xlsx`;
    XLSX.writeFile(wb, fileName);
    addNotification('ส่งออก Excel สำเร็จ', `ดาวน์โหลดไฟล์ ${fileName} เรียบร้อยแล้ว`, 'success');
  };

  // Score change handler (silent save while typing to avoid notification spam)
  const handleScoreChange = async (studentId: string, newScore: number, notify = false) => {
    if (!activeAssignment) return;
    const currentGrade = assignmentGradesMap.get(studentId);
    const clampedScore = Math.min(Math.max(0, newScore), activeAssignment.maxScore);
    const nextStatus: SubmissionGrade['status'] =
      clampedScore > 0
        ? (currentGrade?.status === 'late' ? 'late' : 'graded')
        : (currentGrade?.status || 'pending');
    await saveGrade({
      assignmentId: activeAssignment.id,
      studentId,
      score: clampedScore,
      status: nextStatus,
      isAngelCard: currentGrade?.isAngelCard,
      artworkImage: currentGrade?.artworkImage,
      feedback: currentGrade?.feedback,
      submittedAt: currentGrade?.submittedAt || new Date().toISOString()
    }, !notify);
  };

  // Toggle Rank S (การ์ดนางฟ้า) for the best standout artwork
  const handleToggleAngelCard = async (studentId: string, studentName: string) => {
    if (!activeAssignment) return;
    const currentGrade = assignmentGradesMap.get(studentId);
    const nextAngel = !currentGrade?.isAngelCard;
    const currentStatus = currentGrade?.status || 'pending';
    const nextStatus: SubmissionGrade['status'] =
      nextAngel && (currentStatus === 'pending' || currentStatus === 'missing')
        ? 'graded'
        : currentStatus;

    await saveGrade({
      assignmentId: activeAssignment.id,
      studentId,
      score: currentGrade?.score || 0,
      status: nextStatus,
      isAngelCard: nextAngel,
      artworkImage: currentGrade?.artworkImage,
      feedback: currentGrade?.feedback,
      submittedAt: currentGrade?.submittedAt || new Date().toISOString()
    }, true);

    if (nextAngel) {
      addNotification('มอบการ์ดนางฟ้า (Rank S)', `มอบการ์ดนางฟ้าให้ ${studentName} เรียบร้อยแล้ว`, 'success');
    } else {
      addNotification('ยกเลิกการ์ดนางฟ้า', `ปรับระดับเกรดของ ${studentName} กลับเป็นคำนวณจากคะแนนแล้ว`, 'info');
    }
  };

  // Status submission toggle
  const handleStatusChange = async (studentId: string, status: SubmissionGrade['status']) => {
    if (!activeAssignment) return;
    const currentGrade = assignmentGradesMap.get(studentId);
    await saveGrade({
      assignmentId: activeAssignment.id,
      studentId,
      score: currentGrade?.score || 0,
      status,
      isAngelCard: status === 'missing' ? false : currentGrade?.isAngelCard,
      artworkImage: currentGrade?.artworkImage,
      feedback: currentGrade?.feedback,
      submittedAt: currentGrade?.submittedAt || new Date().toISOString()
    });
  };

  // Compress large photos safely under Firestore 1 MiB document limit
  const compressImageToDataUrl = (file: File, maxDimension = 1200, quality = 0.78): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('ไม่สามารถอ่านไฟล์รูปภาพได้'));
      reader.onload = (event) => {
        const rawDataUrl = event.target?.result as string;
        if (!rawDataUrl) {
          reject(new Error('ไม่พบข้อมูลรูปภาพ'));
          return;
        }
        const img = new Image();
        img.onerror = () => resolve(rawDataUrl);
        img.onload = () => {
          try {
            let { width, height } = img;
            if (width > maxDimension || height > maxDimension) {
              const scale = Math.min(maxDimension / width, maxDimension / height);
              width = Math.max(1, Math.round(width * scale));
              height = Math.max(1, Math.round(height * scale));
            }
            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            if (!ctx) {
              resolve(rawDataUrl);
              return;
            }
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, width, height);
            ctx.drawImage(img, 0, 0, width, height);
            const compressed = canvas.toDataURL('image/jpeg', quality);
            resolve(compressed.length < rawDataUrl.length ? compressed : rawDataUrl);
          } catch {
            resolve(rawDataUrl);
          }
        };
        img.src = rawDataUrl;
      };
      reader.readAsDataURL(file);
    });
  };

  // Image Upload handler
  const handleImageUpload = async (studentId: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Reset input immediately so the same file can be re-selected if needed
    e.target.value = '';
    if (!file || !activeAssignment) return;

    try {
      const base64Url = await compressImageToDataUrl(file);
      const currentGrade = assignmentGradesMap.get(studentId);
      const nextStatus: SubmissionGrade['status'] =
        currentGrade?.status === 'graded' || currentGrade?.status === 'late'
          ? currentGrade.status
          : 'submitted';
      await saveGrade({
        assignmentId: activeAssignment.id,
        studentId,
        score: currentGrade?.score || 0,
        status: nextStatus,
        isAngelCard: currentGrade?.isAngelCard,
        artworkImage: base64Url,
        feedback: currentGrade?.feedback,
        submittedAt: currentGrade?.submittedAt || new Date().toISOString()
      });
    } catch (err) {
      console.error('Image upload error:', err);
      addNotification('อัปโหลดรูปไม่สำเร็จ', 'กรุณาลองเลือกไฟล์รูปภาพใหม่อีกครั้ง', 'error');
    }
  };

  // Download image file
  const handleDownloadImage = (dataUrl: string, fileName: string) => {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Top Assignment selector & creation header */}
      <div className="starry-canvas-card rounded-3xl p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#efeae0]">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-[#064e3b] border border-[#c9a227]/60 text-[#e6c568] shadow-sm">
              <Palette className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[#0f291e] flex items-center gap-2">
                รายการชิ้นงาน & ผลงานศิลปะ
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 tabular-nums">
                  {classAssignments.length} ชิ้นงาน
                </span>
              </h2>
              <p className="text-xs text-[#5c6860]">สร้างโจทย์ชิ้นงาน กรอกคะแนน และจัดเก็บรูปผลงานของนักเรียน</p>
            </div>
          </div>

          <div className="flex items-center flex-wrap gap-2">
            {/* Classroom Selector */}
            <div className="flex items-center gap-1.5 bg-[#faf9f5] px-3 py-2 rounded-2xl border border-[#e2dccb] text-xs shadow-xs">
              <span className="text-[#8f6d18] font-bold">ห้องเรียน:</span>
              <select
                id="assignments-class-select"
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className="bg-transparent text-[#14201b] font-bold outline-none cursor-pointer text-xs"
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

            <button
              id="btn-open-grade-summary-modal"
              onClick={() => setShowGradeSummaryModal(true)}
              className="px-4 py-2.5 bg-gradient-to-r from-[#065f46] to-[#047857] text-white text-xs sm:text-sm font-bold rounded-2xl shadow-sm hover:brightness-105 transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
            >
              <FileSpreadsheet className="w-4 h-4 text-[#f3d375]" /> สรุปคะแนน & การส่งงาน
            </button>

            <button
              onClick={() => {
                setEditingAssignment(null);
                setTitle('');
                setDescription('');
                setMaxScore(20);
                setDueDate('');
                setShowCreateModal(true);
              }}
              className="px-4 py-2.5 luxury-btn-gold text-xs sm:text-sm rounded-2xl flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> สร้างชิ้นงานใหม่
            </button>
          </div>
        </div>

        {/* Assignment Pills Tabs */}
        {classAssignments.length === 0 ? (
          <div className="py-8 text-center text-[#6b7770]">
            <p className="text-sm font-medium text-[#374151]">ยังไม่มีการสร้างชิ้นงานในห้องเรียนนี้</p>
            <p className="text-xs text-[#7a857e] mt-1">คลิกปุ่ม "+ สร้างชิ้นงานใหม่" เพื่อเริ่มบันทึกคะแนนศิลปะ</p>
          </div>
        ) : (
          <div className="mt-4 flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
            {classAssignments.map(asgn => {
              const isActive = asgn.id === activeAssignmentId;
              return (
                <button
                  key={asgn.id}
                  onClick={() => setActiveAssignmentId(asgn.id)}
                  className={`px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-bold transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap active:scale-95 ${
                    isActive
                      ? 'bg-[#065f46] text-white shadow-sm ring-2 ring-[#c9a227]/40'
                      : 'bg-[#faf9f5] text-[#4b5851] hover:text-[#0f291e] hover:bg-[#f3f0e6] border border-[#e5dfd0]'
                  }`}
                >
                  <span>{asgn.title}</span>
                  <span className={`text-[11px] px-2 py-0.5 rounded-full tabular-nums ${
                    isActive ? 'bg-white/20 text-white' : 'bg-white text-[#7c5d12] border border-[#e5decb]'
                  }`}>
                    เต็ม {asgn.maxScore}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Active Assignment Details & Student Grading Table */}
      {activeAssignment && (
        <div className="starry-canvas-card rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#efeae0]">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base sm:text-lg font-bold text-[#0f291e]">{activeAssignment.title}</h3>
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#faf5e6] border border-[#dec98b] text-[#8f6d18] font-semibold">
                  {activeAssignment.category}
                </span>
              </div>
              {activeAssignment.description && (
                <p className="text-xs text-[#5c6860] mt-1">{activeAssignment.description}</p>
              )}
            </div>

            <div className="flex items-center flex-wrap gap-2">
              <button
                type="button"
                onClick={handleExportAssignmentExcel}
                className="px-3 py-1.5 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-xs text-emerald-800 font-semibold transition-all flex items-center gap-1.5 cursor-pointer active:scale-95 shadow-xs"
                title="ส่งออกคะแนนชิ้นงานนี้เป็น Excel"
              >
                <Download className="w-3.5 h-3.5 text-emerald-700" /> ส่งออก Excel
              </button>
              <button
                onClick={() => openEditModal(activeAssignment)}
                className="px-3 py-1.5 rounded-xl border border-[#e2dccb] bg-[#faf9f5] text-xs text-[#374151] font-semibold hover:text-[#0f291e] hover:border-[#c9a227] transition-all flex items-center gap-1 cursor-pointer active:scale-95"
              >
                <Edit2 className="w-3.5 h-3.5 text-[#9a7418]" /> แก้ไขชิ้นงาน
              </button>
              <button
                type="button"
                onClick={() => setAssignmentToDelete(activeAssignment)}
                className="px-3 py-1.5 rounded-xl border border-rose-200 bg-rose-50 text-xs text-rose-700 font-semibold hover:bg-rose-100 transition-all flex items-center gap-1.5 cursor-pointer active:scale-95 shadow-xs"
              >
                <Trash2 className="w-3.5 h-3.5 text-rose-600" /> ลบชิ้นงาน
              </button>
            </div>
          </div>

          {/* Student Name Search Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-[#9a7418] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                id="assignments-student-search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="ค้นหาชื่อ-นามสกุล, เลขที่, รหัสนักเรียน..."
                className="w-full bg-[#faf9f5] border border-[#ddd6c5] focus:border-[#b08826] focus:bg-white focus:ring-2 focus:ring-[#d4af37]/20 rounded-2xl pl-10 pr-9 py-2 text-xs sm:text-sm text-[#14201b] placeholder-[#8c9690] outline-none transition-all shadow-xs"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-[#ebe5d6] hover:bg-[#ded5c0] text-[#5c6860] hover:text-[#14201b] flex items-center justify-center transition-colors cursor-pointer"
                  title="ล้างคำค้นหา"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            <div className="flex items-center flex-wrap gap-1.5 text-xs text-[#5c6860] tabular-nums">
              {searchTerm.trim() || rankFilter !== 'all' ? (
                <span className="px-2.5 py-1 rounded-xl bg-[#faf5e6] border border-[#e6d7ad] text-[#8f6d18] font-semibold">
                  พบ {filteredStudents.length} จาก {classStudents.length} คน
                </span>
              ) : (
                <span className="px-2.5 py-1 rounded-xl bg-[#faf9f5] border border-[#ece6d8] text-[#5c6860] font-medium">
                  ทั้งหมด {classStudents.length} คน
                </span>
              )}
            </div>
          </div>

          {/* Game-Style English Rank Counter & Filter Bar (S การ์ดนางฟ้า & A–F) */}
          <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[11px] tabular-nums">
            <span className="text-[#6b7770] font-semibold mr-1">ระดับเกรด:</span>
            {([
              {
                key: 'S' as const,
                label: 'S การ์ดนางฟ้า',
                count: rankCounts.S,
                activeCls: 'bg-gradient-to-r from-[#fffbeb] via-[#fef08a] to-[#fce7f3] border-[#d4af37] text-[#92400e] ring-2 ring-[#d4af37]/30',
                idleCls: 'bg-[#fffdf6] border-[#e8d59a] text-[#92400e] hover:bg-[#fef9e7]'
              },
              {
                key: 'A' as const,
                label: 'A',
                count: rankCounts.A,
                activeCls: 'bg-[#065f46] border-[#d4af37] text-[#fef08a] ring-2 ring-emerald-500/25',
                idleCls: 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100'
              },
              {
                key: 'B' as const,
                label: 'B+ / B',
                count: rankCounts.B,
                activeCls: 'bg-sky-600 border-sky-600 text-white',
                idleCls: 'bg-sky-50 border-sky-200 text-sky-800 hover:bg-sky-100'
              },
              {
                key: 'C' as const,
                label: 'C+ / C',
                count: rankCounts.C,
                activeCls: 'bg-amber-500 border-amber-500 text-white',
                idleCls: 'bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100'
              },
              {
                key: 'D' as const,
                label: 'D+ / D',
                count: rankCounts.D,
                activeCls: 'bg-orange-500 border-orange-500 text-white',
                idleCls: 'bg-orange-50 border-orange-200 text-orange-800 hover:bg-orange-100'
              },
              {
                key: 'F' as const,
                label: 'F ไม่ส่ง',
                count: rankCounts.F,
                activeCls: 'bg-rose-600 border-rose-600 text-white',
                idleCls: 'bg-rose-50 border-rose-200 text-rose-700 hover:bg-rose-100'
              }
            ]).map(item => {
              const isSelected = rankFilter === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setRankFilter(prev => (prev === item.key ? 'all' : item.key))}
                  className={`px-2.5 py-1 rounded-xl border font-bold transition-all cursor-pointer active:scale-95 flex items-center gap-1.5 ${
                    isSelected ? item.activeCls : item.idleCls
                  }`}
                  title={isSelected ? 'คลิกเพื่อแสดงทุกระดับเกรด' : `กรองเฉพาะระดับ ${item.label}`}
                >
                  <span>{item.label}</span>
                  <span className="px-1.5 py-0.2 rounded-full bg-black/5 text-[10px] font-black">
                    {item.count}
                  </span>
                </button>
              );
            })}
            {rankFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setRankFilter('all')}
                className="px-2 py-1 rounded-xl text-[11px] font-bold text-[#7c5d12] hover:underline cursor-pointer"
              >
                แสดงทั้งหมด
              </button>
            )}
          </div>

          {/* Student Grading List */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-[#e8e1d1] bg-[#faf8f3] text-[#7c5d12] font-bold">
                  <th className="py-2.5 px-3 rounded-tl-xl">เลขที่</th>
                  <th className="py-2.5 px-3">ชื่อ-นามสกุล</th>
                  <th className="py-2.5 px-3">สถานะส่งงาน</th>
                  <th className="py-2.5 px-3">คะแนน & เกรด (เต็ม {activeAssignment.maxScore})</th>
                  <th className="py-2.5 px-3 text-center rounded-tr-xl">รูปถ่ายผลงาน</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f0ece1]">
                {filteredStudents.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-[#6b7770]">
                      <p className="text-sm font-semibold text-[#374151]">
                        {searchTerm.trim() || rankFilter !== 'all'
                          ? 'ไม่พบรายชื่อนักเรียนที่ตรงกับเงื่อนไขที่เลือก'
                          : 'ยังไม่มีรายชื่อนักเรียนในห้องเรียนนี้'}
                      </p>
                      {(searchTerm.trim() || rankFilter !== 'all') && (
                        <button
                          type="button"
                          onClick={() => {
                            setSearchTerm('');
                            setRankFilter('all');
                          }}
                          className="mt-2.5 px-3 py-1 rounded-xl bg-[#faf5e6] hover:bg-[#f2e8cc] border border-[#dec98b] text-[#8f6d18] text-xs font-bold transition-all cursor-pointer"
                        >
                          แสดงรายชื่อทั้งหมด
                        </button>
                      )}
                    </td>
                  </tr>
                ) : (
                  filteredStudents.map(student => {
                  const grade = assignmentGradesMap.get(student.id);
                  const currentScore = grade ? grade.score : undefined;
                  const currentStatus = grade ? grade.status : 'pending';
                  const isAngel = Boolean(grade?.isAngelCard);

                  return (
                    <tr
                      key={student.id}
                      className={`transition-colors ${
                        isAngel
                          ? 'bg-gradient-to-r from-[#fffdf4] via-[#fef9e7]/75 to-[#fdf4ff]/55 hover:from-[#fffbeb] hover:to-[#fce7f3]/65'
                          : 'hover:bg-[#faf9f5]'
                      }`}
                    >
                      <td className="py-3 px-3 font-mono font-bold text-[#8f6d18] tabular-nums">{student.studentNumber}</td>
                      <td className="py-3 px-3 font-semibold text-[#111827]">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span>{student.name}</span>
                          <StudentMascotBadges
                            badgeIds={student.representativeBadges}
                            note={student.representativeNote}
                            compact
                          />
                          {student.studentCode && <span className="text-[11px] text-[#7a857e] font-normal">({student.studentCode})</span>}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <SubmissionStatusPicker
                          value={currentStatus}
                          onChange={(nextStatus) => handleStatusChange(student.id, nextStatus)}
                        />
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center flex-wrap gap-2">
                          <div className="flex items-center gap-1.5">
                            <ScoreInput
                              value={currentScore}
                              min={0}
                              max={activeAssignment.maxScore}
                              blankWhenZero={true}
                              placeholder="-"
                              onChange={(val) => handleScoreChange(student.id, val, false)}
                              className="w-20 bg-white border border-[#d9d1be] focus:border-[#b08826] focus:ring-2 focus:ring-[#d4af37]/20 rounded-xl px-2.5 py-1.5 text-xs sm:text-sm text-[#0f291e] font-bold text-center outline-none shadow-xs placeholder:text-[#b4aea0]"
                            />
                            <span className="text-xs text-[#6b7770] tabular-nums">/ {activeAssignment.maxScore}</span>
                          </div>

                          <AssignmentGradeRankControls
                            score={currentScore}
                            maxScore={activeAssignment.maxScore}
                            status={currentStatus}
                            isAngelCard={isAngel}
                            onToggleAngelCard={() => handleToggleAngelCard(student.id, student.name)}
                          />
                        </div>
                      </td>
                      <td className="py-3 px-3 text-center">
                        <div className="flex items-center justify-center gap-2">
                          {grade?.artworkImage ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                onClick={() => setPreviewImage({
                                  url: grade.artworkImage!,
                                  studentName: student.name,
                                  assignmentTitle: activeAssignment.title
                                })}
                                className="w-8 h-8 rounded-lg overflow-hidden border border-[#dec98b] shadow-xs hover:scale-105 transition-transform cursor-pointer"
                              >
                                <img src={grade.artworkImage} alt="Artwork" className="w-full h-full object-cover" />
                              </button>
                              <label className="p-1.5 rounded-lg bg-[#faf5e6] hover:bg-[#f2e8cc] text-[#8f6d18] border border-[#e3d3a5] cursor-pointer transition-all active:scale-90" title="เปลี่ยนรูป">
                                <Upload className="w-3.5 h-3.5" />
                                <input
                                  type="file"
                                  accept="image/*"
                                  onChange={(e) => handleImageUpload(student.id, e)}
                                  className="hidden"
                                />
                              </label>
                            </div>
                          ) : (
                            <label className="px-2.5 py-1 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-semibold flex items-center gap-1 cursor-pointer transition-all active:scale-95">
                              <Upload className="w-3 h-3" /> อัปรูปผลงาน
                              <input
                                type="file"
                                accept="image/*"
                                onChange={(e) => handleImageUpload(student.id, e)}
                                className="hidden"
                              />
                            </label>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                }))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* CREATE / EDIT ASSIGNMENT MODAL */}
      {showCreateModal && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 backdrop-blur-sm overflow-hidden transition-all animate-in fade-in duration-150"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setShowCreateModal(false);
            }
          }}
        >
          <div className="relative w-full max-w-lg max-h-[92vh] sm:max-h-[88vh] flex flex-col rounded-3xl overflow-hidden border border-[#dec98b] shadow-[0_25px_60px_-15px_rgba(20,32,27,0.3)] bg-white text-[#14201b] transition-all animate-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="relative z-10 px-4 sm:px-5 py-3.5 border-b border-[#ece6d8] bg-[#faf8f2] flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#064e3b] border border-[#c9a227]/60 text-[#e6c568] shadow-xs flex items-center justify-center shrink-0">
                  <Palette className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-extrabold text-sm sm:text-base text-[#0f291e] tracking-tight leading-tight">
                    {editingAssignment ? 'แก้ไขชิ้นงานศิลปะ' : 'เพิ่มชิ้นงานศิลปะใหม่'}
                  </h3>
                  <p className="text-[10px] text-[#5e6a61] font-medium flex items-center gap-1">
                    <Sparkles className="w-2.5 h-2.5 text-[#b08826]" />
                    กำหนดชื่อ หมวดหมู่ และเกณฑ์คะแนน
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="w-7 h-7 rounded-full bg-white hover:bg-stone-100 text-[#5c6860] hover:text-[#14201b] flex items-center justify-center transition-all cursor-pointer active:scale-90 border border-[#e5decb]"
                title="ปิด"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Modal Form Content */}
            <form onSubmit={handleSaveAssignment} className="relative z-10 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5 space-y-3 flex flex-col justify-between bg-white">
              <div className="space-y-3">
                {/* Row 1: Assignment Title */}
                <div>
                  <label className="block text-xs font-bold text-[#0f291e] mb-1 flex items-center justify-between">
                    <span className="flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#b08826]" />
                      ชื่อชิ้นงาน / หัวข้อศิลปะ: <span className="text-rose-600">*</span>
                    </span>
                    <span className="text-[10px] text-[#717e74]">เช่น ภาพวาดสีน้ำ, หุ่นนิ่ง</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="เช่น การวาดเส้นแสงเงาหุ่นนิ่ง (Still Life)"
                    className="w-full bg-white border border-[#ddd6c5] focus:border-[#b08826] focus:ring-2 focus:ring-[#d4af37]/20 rounded-xl px-3 py-1.5 sm:py-2 text-xs sm:text-sm text-[#14201b] font-semibold placeholder-[#9ca3af] outline-none shadow-xs transition-all"
                  />
                </div>

                {/* Row 2: Category with Quick Chips */}
                <div>
                  <div className="flex items-center justify-between mb-1 flex-wrap gap-1">
                    <label className="text-xs font-bold text-[#0f291e] flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#047857]" />
                      หมวดหมู่งานศิลปะ:
                    </label>
                    <div className="flex items-center gap-1 flex-wrap">
                      {['วาดเส้น', 'สีน้ำ', 'สีโปสเตอร์', 'ปั้น', 'พิมพ์ภาพ', 'ออกแบบ'].map((catLabel) => {
                        const isSelected = category === catLabel;
                        return (
                          <button
                            type="button"
                            key={catLabel}
                            onClick={() => setCategory(catLabel)}
                            className={`px-2 py-0.5 rounded-md text-[10px] font-semibold transition-all cursor-pointer border ${
                              isSelected
                                ? 'bg-[#064e3b] text-white border-[#064e3b]'
                                : 'bg-[#faf9f5] text-[#374151] hover:bg-[#f2ede0] border-[#e2dccb]'
                            }`}
                          >
                            {catLabel}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <input
                    type="text"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    placeholder="พิมพ์หมวดหมู่ หรือเลือกจากปุ่มด้านบน"
                    className="w-full bg-white border border-[#ddd6c5] focus:border-[#b08826] focus:ring-2 focus:ring-[#d4af37]/20 rounded-xl px-3 py-1.5 text-xs text-[#14201b] placeholder-[#9ca3af] outline-none shadow-xs transition-all"
                  />
                </div>

                {/* Row 3: Max Score & Due Date */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-bold text-[#0f291e] flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#b08826]" />
                        คะแนนเต็ม: <span className="text-rose-600">*</span>
                      </label>
                      <div className="flex items-center gap-0.5">
                        {[10, 20, 50, 100].map(sc => (
                          <button
                            type="button"
                            key={sc}
                            onClick={() => setMaxScore(sc)}
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold border transition-all cursor-pointer ${
                              maxScore === sc
                                ? 'bg-[#b08826] text-white border-[#b08826]'
                                : 'bg-[#faf9f5] text-[#374151] hover:bg-[#f2ede0] border-[#e2dccb]'
                            }`}
                          >
                            {sc}
                          </button>
                        ))}
                      </div>
                    </div>
                    <ScoreInput
                      value={maxScore}
                      min={1}
                      max={1000}
                      allowDecimal={false}
                      blankWhenZero={false}
                      emptyValue={10}
                      placeholder="เช่น 20"
                      onChange={(val) => setMaxScore(val)}
                      className="w-full bg-white border border-[#ddd6c5] focus:border-[#b08826] focus:ring-2 focus:ring-[#d4af37]/20 rounded-xl px-3 py-1.5 text-xs sm:text-sm text-[#14201b] font-bold outline-none shadow-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#0f291e] mb-1 flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#047857]" />
                      กำหนดส่ง (ถ้ามี):
                    </label>
                    <input
                      type="date"
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      className="w-full bg-white border border-[#ddd6c5] focus:border-[#b08826] focus:ring-2 focus:ring-[#d4af37]/20 rounded-xl px-3 py-1.5 text-xs text-[#14201b] outline-none shadow-xs cursor-pointer"
                    />
                  </div>
                </div>

                {/* Row 4: Description */}
                <div>
                  <label className="block text-xs font-bold text-[#0f291e] mb-1 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#b08826]" />
                    เกณฑ์การให้คะแนน / คำอธิบาย:
                  </label>
                  <input
                    type="text"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="เช่น สัดส่วน 5 คะแนน, แสงเงา 5 คะแนน, ความประณีต 10 คะแนน"
                    className="w-full bg-white border border-[#ddd6c5] focus:border-[#b08826] focus:ring-2 focus:ring-[#d4af37]/20 rounded-xl px-3 py-1.5 text-xs text-[#14201b] placeholder-[#9ca3af] outline-none shadow-xs transition-all"
                  />
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-3 mt-1 flex items-center justify-end gap-2 border-t border-[#efeae0] shrink-0">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-3.5 py-1.5 rounded-xl text-xs font-semibold text-[#4b5563] hover:text-[#111827] bg-[#f6f4ee] hover:bg-[#ece7db] border border-[#e2dccb] transition-all cursor-pointer active:scale-95"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="px-5 py-1.5 rounded-xl text-xs font-bold bg-gradient-to-r from-[#065f46] to-[#047857] text-white shadow-sm hover:brightness-105 active:scale-95 transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#f3d375]" />
                  {editingAssignment ? 'บันทึกแก้ไข' : 'บันทึกชิ้นงาน'}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* DELETE ASSIGNMENT CONFIRMATION MODAL */}
      {assignmentToDelete && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[10000] flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 backdrop-blur-sm transition-all animate-in fade-in duration-150"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isDeleting) {
              setAssignmentToDelete(null);
            }
          }}
        >
          <div className="relative w-full max-w-md rounded-3xl overflow-hidden border border-rose-200 shadow-[0_25px_60px_-15px_rgba(20,32,27,0.3)] bg-white text-[#14201b] p-5 sm:p-6 transition-all animate-in zoom-in-95 duration-150">
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-6 h-6 text-rose-600" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-extrabold text-base sm:text-lg text-[#0f291e] tracking-tight">
                  ยืนยันการลบชิ้นงานศิลปะ
                </h3>
                <p className="text-xs text-[#5c685f] mt-0.5">
                  การลบนี้จะไม่สามารถย้อนกลับได้
                </p>
              </div>
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setAssignmentToDelete(null)}
                className="w-7 h-7 rounded-full bg-[#f6f4ee] hover:bg-[#ece7db] text-[#4a554d] hover:text-[#112419] flex items-center justify-center transition-all cursor-pointer disabled:opacity-50"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="mt-4 p-3.5 rounded-2xl bg-[#faf9f5] border border-[#e6e0d0]">
              <p className="text-xs sm:text-sm text-[#0f291e] font-semibold">
                คุณต้องการลบชิ้นงาน <span className="text-rose-700 font-extrabold underline">"{assignmentToDelete.title}"</span> ใช่หรือไม่?
              </p>
              <p className="text-[11px] text-[#6b7770] mt-1.5 flex items-center gap-1">
                <span>⚠️</span> คะแนนและรูปภาพผลงานทั้งหมดที่ส่งในชิ้นงานนี้จะถูกลบออกจากระบบ
              </p>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setAssignmentToDelete(null)}
                className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-[#4b5563] hover:text-[#111827] bg-[#f6f4ee] hover:bg-[#ece7db] border border-[#e2dccb] transition-all cursor-pointer active:scale-95 disabled:opacity-50"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={async () => {
                  try {
                    setIsDeleting(true);
                    await deleteAssignment(assignmentToDelete.id);
                    setAssignmentToDelete(null);
                  } catch (err) {
                    console.error('Failed to delete assignment:', err);
                  } finally {
                    setIsDeleting(false);
                  }
                }}
                className="px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-gradient-to-r from-rose-600 to-red-600 text-white shadow-sm hover:brightness-105 active:scale-95 transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {isDeleting ? 'กำลังลบ...' : 'ยืนยันลบชิ้นงาน'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ARTWORK IMAGE PREVIEW LIGHTBOX */}
      {previewImage && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[10000] flex items-center justify-center p-3 sm:p-6 bg-slate-900/65 backdrop-blur-md overflow-y-auto overscroll-contain"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setPreviewImage(null);
            }
          }}
        >
          <div className="relative max-w-3xl w-full my-auto bg-white border border-[#dec98b] rounded-3xl p-5 text-[#14201b] shadow-[0_25px_60px_-15px_rgba(20,32,27,0.35)] overflow-hidden">
            <div className="flex items-center justify-between pb-3 border-b border-[#efeae0]">
              <div>
                <h4 className="font-bold text-sm sm:text-base text-[#0f291e]">{previewImage.studentName}</h4>
                <p className="text-xs text-[#8f6d18] font-medium">{previewImage.assignmentTitle}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleDownloadImage(previewImage.url, `${previewImage.studentName}_${previewImage.assignmentTitle}.png`)}
                  className="px-3.5 py-1.5 rounded-xl luxury-btn-gold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> บันทึกรูปภาพ
                </button>
                <button
                  onClick={() => setPreviewImage(null)}
                  className="p-1.5 rounded-xl bg-[#f6f4ee] hover:bg-[#ece7db] text-[#4b5851] hover:text-[#14201b] cursor-pointer active:scale-90"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-center max-h-[70vh] overflow-hidden rounded-2xl bg-[#faf9f5] border border-[#e6e0d0] p-2">
              <img
                src={previewImage.url}
                alt="Artwork Preview"
                className="max-h-[65vh] max-w-full object-contain rounded-xl shadow-md"
              />
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* GRADE & SUBMISSION SUMMARY MODAL */}
      <GradeSummaryModal
        isOpen={showGradeSummaryModal}
        onClose={() => setShowGradeSummaryModal(false)}
      />
    </div>
  );
};
