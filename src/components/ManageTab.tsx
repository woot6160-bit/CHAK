import React, { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useApp } from '../context/AppContext';
import { School, ClassRoom, Student } from '../types';
import { StatusModal } from './StatusModal';
import { SchoolModal } from './SchoolModal';
import { StudentMascotBadges, MascotEmblemSvg } from './StudentMascotBadges';
import { STUDENT_REPRESENTATIVE_BADGES } from '../data/studentBadges';
import {
  School as SchoolIcon,
  BookOpen,
  Users,
  Plus,
  Edit2,
  Trash2,
  Upload,
  Download,
  CheckCircle2,
  AlertTriangle,
  FileSpreadsheet,
  X,
  Lock,
  Palette,
  RotateCcw,
  Award,
  Check
} from 'lucide-react';
import * as XLSX from 'xlsx';

export const ManageTab: React.FC = () => {
  const {
    schools,
    classRooms,
    students,
    statuses,
    selectedSchoolId,
    selectedClassId,
    deleteSchool,
    addClassRoom,
    updateClassRoom,
    deleteClassRoom,
    addStudent,
    updateStudent,
    deleteStudent,
    batchAddStudents,
    deleteStatus,
    resetStatusesToDefault,
    addNotification
  } = useApp();

  const [activeSubTab, setActiveSubTab] = useState<'students' | 'statuses' | 'classes' | 'schools' | 'import'>('students');
  const [showStatusModal, setShowStatusModal] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<{
    type: 'student' | 'class' | 'school' | 'status';
    id: string;
    title: string;
    description?: string;
  } | null>(null);

  // School modal states
  const [showSchoolModal, setShowSchoolModal] = useState(false);
  const [editingSchool, setEditingSchool] = useState<School | null>(null);

  // Classroom modal states
  const [showClassModal, setShowClassModal] = useState(false);
  const [editingClass, setEditingClass] = useState<ClassRoom | null>(null);
  const [className, setClassName] = useState('');
  const [classGrade, setClassGrade] = useState('ม.4');
  const [classSchoolTargetId, setClassSchoolTargetId] = useState(selectedSchoolId);

  // Student modal states
  const [showStudentModal, setShowStudentModal] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [studentNum, setStudentNum] = useState('');
  const [studentCode, setStudentCode] = useState('');
  const [studentFullName, setStudentFullName] = useState('');
  const [studentTargetClassId, setStudentTargetClassId] = useState(selectedClassId);
  const [studentIsLocked, setStudentIsLocked] = useState(false);
  const [studentRepBadges, setStudentRepBadges] = useState<string[]>([]);
  const [studentRepNote, setStudentRepNote] = useState('');

  // Excel / CSV Import states
  const [importSchoolId, setImportSchoolId] = useState(selectedSchoolId);
  const [importClassId, setImportClassId] = useState(selectedClassId);
  const [importConflictMode, setImportConflictMode] = useState<'skip' | 'replace' | 'duplicate'>('skip');
  const [importedPreviewData, setImportedPreviewData] = useState<{
    items: Omit<Student, 'id'>[];
    warnings: string[];
    duplicates: number;
    invalid: number;
  } | null>(null);
  const [isImporting, setIsImporting] = useState(false);

  // Sync import target school/class once context finishes loading
  useEffect(() => {
    if (!importSchoolId && selectedSchoolId) {
      setImportSchoolId(selectedSchoolId);
    }
  }, [selectedSchoolId, importSchoolId]);

  useEffect(() => {
    if (!importClassId && selectedClassId) {
      setImportClassId(selectedClassId);
    }
  }, [selectedClassId, importClassId]);

  const classStudents = useMemo(() => {
    return students
      .filter(s => s.classId === selectedClassId)
      .sort((a, b) => (parseInt(a.studentNumber) || 0) - (parseInt(b.studentNumber) || 0));
  }, [students, selectedClassId]);

  const handleSaveClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!className.trim()) return;

    const targetSchoolId = classSchoolTargetId || selectedSchoolId;
    if (editingClass) {
      await updateClassRoom(editingClass.id, className.trim(), targetSchoolId, classGrade.trim());
    } else {
      await addClassRoom(targetSchoolId, className.trim(), classGrade.trim());
    }

    setShowClassModal(false);
  };

  const handleSaveStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentFullName.trim()) return;

    const targetClass = classRooms.find(c => c.id === studentTargetClassId);
    const targetSchoolId = targetClass?.schoolId || selectedSchoolId;

    const trimmedRepNote = studentRepNote.trim();

    if (editingStudent) {
      await updateStudent(editingStudent.id, {
        studentNumber: studentNum.trim() || '01',
        studentCode: studentCode.trim(),
        name: studentFullName.trim(),
        schoolId: targetSchoolId,
        classId: studentTargetClassId || selectedClassId,
        isLocked: studentIsLocked,
        representativeBadges: studentRepBadges,
        representativeNote: trimmedRepNote ? trimmedRepNote : undefined
      });
    } else {
      await addStudent({
        studentNumber: studentNum.trim() || '01',
        studentCode: studentCode.trim(),
        name: studentFullName.trim(),
        schoolId: targetSchoolId,
        classId: studentTargetClassId || selectedClassId,
        isLocked: studentIsLocked,
        representativeBadges: studentRepBadges,
        ...(trimmedRepNote ? { representativeNote: trimmedRepNote } : {})
      });
    }

    setShowStudentModal(false);
  };

  const handleDownloadTemplate = () => {
    const templateData = [
      { 'เลขที่': '01', 'รหัสประจำตัว': '50101', 'ชื่อ-นามสกุล': 'นายธนกฤต วิจิตรศิลป์' },
      { 'เลขที่': '02', 'รหัสประจำตัว': '50102', 'ชื่อ-นามสกุล': 'นางสาวนลินดา สุวรรณคีรี' },
      { 'เลขที่': '03', 'รหัสประจำตัว': '50103', 'ชื่อ-นามสกุล': 'นายปภังกร พุทธรักษา' },
      { 'เลขที่': '04', 'รหัสประจำตัว': '50104', 'ชื่อ-นามสกุล': 'นางสาวกานต์พิชชา แสงจันทร์' }
    ];

    const worksheet = XLSX.utils.json_to_sheet(templateData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'รายชื่อนักเรียน');
    XLSX.writeFile(workbook, 'ArtRoll_Student_Template.xlsx');
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const targetSchoolId = importSchoolId || selectedSchoolId;
    const targetClassId = importClassId || selectedClassId;

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const bstr = evt.target?.result;
        const wb = XLSX.read(bstr, { type: 'binary' });
        const wsname = wb.SheetNames[0];
        const ws = wb.Sheets[wsname];
        const data: any[] = XLSX.utils.sheet_to_json(ws, { header: 1 });

        if (data.length < 2) {
          addNotification('ไฟล์ไม่มีข้อมูล', 'ไฟล์ที่อัปโหลดไม่มีข้อมูลแถวรายชื่อนักเรียน', 'warning');
          return;
        }

        const headers: string[] = (data[0] || []).map((h: any) => String(h ?? '').trim());

        let numColIdx = headers.findIndex(h => typeof h === 'string' && (h.includes('เลขที่') || h.toLowerCase() === 'no' || h.toLowerCase() === 'number' || h.toLowerCase() === '#'));
        let codeColIdx = headers.findIndex(h => typeof h === 'string' && (h.includes('รหัส') || h.includes('ประจำตัว') || h.toLowerCase() === 'id' || h.toLowerCase() === 'code'));
        let nameColIdx = headers.findIndex(h => typeof h === 'string' && (h.includes('ชื่อ') || h.includes('นามสกุล') || h.toLowerCase() === 'name'));

        if (nameColIdx === -1 && headers.length > 0) {
          nameColIdx = headers.length > 2 ? 2 : 1;
        }
        if (numColIdx === -1 && headers.length > 0) numColIdx = 0;
        if (codeColIdx === -1 && headers.length > 1) codeColIdx = 1;

        const parsedStudents: Omit<Student, 'id'>[] = [];
        const warnings: string[] = [];
        let duplicatesCount = 0;
        let invalidCount = 0;

        const existingClassStudents = students.filter(s => s.schoolId === targetSchoolId && s.classId === targetClassId);

        for (let i = 1; i < data.length; i++) {
          const row = data[i];
          if (!row || row.length === 0) continue;

          const rawName = row[nameColIdx] ? String(row[nameColIdx]).trim() : '';
          const rawNum = row[numColIdx] ? String(row[numColIdx]).trim() : String(i).padStart(2, '0');
          const rawCode = row[codeColIdx] ? String(row[codeColIdx]).trim() : '';

          if (!rawName) {
            invalidCount++;
            continue;
          }

          const isDuplicate = existingClassStudents.some(
            s => s.name.trim() === rawName || (rawNum && s.studentNumber === rawNum)
          );

          if (isDuplicate) {
            duplicatesCount++;
          }

          parsedStudents.push({
            studentNumber: rawNum || String(i).padStart(2, '0'),
            studentCode: rawCode,
            name: rawName,
            schoolId: targetSchoolId,
            classId: targetClassId,
            isLocked: false
          });
        }

        setImportedPreviewData({
          items: parsedStudents,
          warnings,
          duplicates: duplicatesCount,
          invalid: invalidCount
        });
      } catch (err) {
        console.error('File parsing error:', err);
        addNotification('เกิดข้อผิดพลาดในการอ่านไฟล์', 'กรุณาตรวจสอบว่าเป็นไฟล์ Excel (.xlsx, .xls) หรือ CSV ที่ถูกต้อง', 'error');
      }
    };
    reader.readAsBinaryString(file);
  };

  const handleConfirmImport = async () => {
    if (!importedPreviewData || importedPreviewData.items.length === 0) return;
    setIsImporting(true);

    const targetSchoolId = importSchoolId || selectedSchoolId;
    const targetClassId = importClassId || selectedClassId;
    const existingClassStudents = students.filter(s => s.schoolId === targetSchoolId && s.classId === targetClassId);

    await batchAddStudents(importedPreviewData.items, importConflictMode, existingClassStudents);

    setIsImporting(false);
    setImportedPreviewData(null);
    setActiveSubTab('students');
  };

  const currentSchoolClasses = classRooms.filter(c => c.schoolId === selectedSchoolId);
  const importSchoolClasses = classRooms.filter(c => c.schoolId === (importSchoolId || selectedSchoolId));

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Sub Navigation Bar */}
      <div className="starry-canvas-card rounded-3xl p-2 sm:p-2.5 flex items-center gap-2 overflow-x-auto scrollbar-none">
        <button
          onClick={() => setActiveSubTab('students')}
          className={`px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-bold transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap active:scale-95 ${
            activeSubTab === 'students'
              ? 'bg-[#064e3b] text-white shadow-sm'
              : 'text-[#5c6860] hover:bg-[#faf9f5] hover:text-[#0f291e]'
          }`}
        >
          <Users className="w-4 h-4" /> จัดการนักเรียน ({classStudents.length})
        </button>

        <button
          onClick={() => setActiveSubTab('statuses')}
          className={`px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-bold transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap active:scale-95 ${
            activeSubTab === 'statuses'
              ? 'luxury-btn-gold'
              : 'text-[#5c6860] hover:bg-[#faf9f5] hover:text-[#0f291e]'
          }`}
        >
          <Palette className="w-4 h-4" /> สถานะเช็กชื่อ ({statuses.length})
        </button>

        <button
          onClick={() => setActiveSubTab('import')}
          className={`px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-bold transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap active:scale-95 ${
            activeSubTab === 'import'
              ? 'bg-[#064e3b] text-white shadow-sm'
              : 'text-[#5c6860] hover:bg-[#faf9f5] hover:text-[#0f291e]'
          }`}
        >
          <Upload className="w-4 h-4" /> นำเข้ารายชื่อ (Excel/CSV)
        </button>

        <button
          onClick={() => setActiveSubTab('classes')}
          className={`px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-bold transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap active:scale-95 ${
            activeSubTab === 'classes'
              ? 'bg-[#064e3b] text-white shadow-sm'
              : 'text-[#5c6860] hover:bg-[#faf9f5] hover:text-[#0f291e]'
          }`}
        >
          <BookOpen className="w-4 h-4" /> ห้องเรียน ({classRooms.length})
        </button>

        <button
          onClick={() => setActiveSubTab('schools')}
          className={`px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-bold transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap active:scale-95 ${
            activeSubTab === 'schools'
              ? 'bg-[#064e3b] text-white shadow-sm'
              : 'text-[#5c6860] hover:bg-[#faf9f5] hover:text-[#0f291e]'
          }`}
        >
          <SchoolIcon className="w-4 h-4" /> โรงเรียน ({schools.length})
        </button>
      </div>

      {/* 1. STUDENTS MANAGEMENT */}
      {activeSubTab === 'students' && (
        <div className="starry-canvas-card rounded-3xl p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#e8e2d2]">
            <div>
              <h3 className="text-base sm:text-lg font-extrabold text-[#0f291e] flex items-center gap-2">
                <Users className="w-5 h-5 text-[#9a7418]" />
                รายชื่อนักเรียนในห้องเรียนปัจจุบัน
              </h3>
              <p className="text-xs text-[#5c6860] mt-0.5">
                แก้ไขเลขที่, ชื่อ, รหัสประจำตัว, ย้ายห้องเรียน หรือเปิด-ปิดสถานะล็อกรายบุคคล
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  setEditingStudent(null);
                  setStudentFullName('');
                  setStudentNum(String(classStudents.length + 1).padStart(2, '0'));
                  setStudentCode('');
                  setStudentTargetClassId(selectedClassId);
                  setStudentIsLocked(false);
                  setStudentRepBadges([]);
                  setStudentRepNote('');
                  setShowStudentModal(true);
                }}
                className="luxury-btn-gold px-4 py-2.5 text-xs sm:text-sm font-bold rounded-2xl transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
              >
                <Plus className="w-4 h-4" /> เพิ่มนักเรียน
              </button>
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <div className="min-w-[600px] space-y-2.5">
              {classStudents.length === 0 ? (
                <div className="py-10 text-center text-[#6b7770]">
                  <p className="text-sm font-semibold text-[#0f291e]">ยังไม่มีรายชื่อนักเรียนในห้องนี้</p>
                  <p className="text-xs mt-1">คลิก "+ เพิ่มนักเรียน" หรือไปที่แท็บ "นำเข้ารายชื่อ"</p>
                </div>
              ) : (
                classStudents.map((st) => (
                  <div
                    key={st.id}
                    className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#faf9f5] border border-[#e6e0d0] hover:border-[#c9a227] hover:bg-white transition-all"
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-9 h-9 rounded-xl bg-white text-xs font-bold text-[#8f6d18] flex items-center justify-center border border-[#dec98b] tabular-nums">
                        {st.studentNumber}
                      </span>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-bold text-[#0f291e]">{st.name}</span>
                          <StudentMascotBadges
                            badgeIds={st.representativeBadges}
                            note={st.representativeNote}
                          />
                          {st.isLocked && (
                            <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-[#faf5e6] text-[#8f6d18] border border-[#dec98b] flex items-center gap-0.5">
                              <Lock className="w-2.5 h-2.5" /> ล็อกสถานะ
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-3 text-xs text-[#5c6860] mt-0.5">
                          {st.studentCode && <span>รหัส: <strong className="text-[#0f291e] font-mono">{st.studentCode}</strong></span>}
                          <span>ห้อง: <strong className="text-[#065f46]">{classRooms.find(c => c.id === st.classId)?.name || '-'}</strong></span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => {
                          setEditingStudent(st);
                          setStudentFullName(st.name);
                          setStudentNum(st.studentNumber);
                          setStudentCode(st.studentCode || '');
                          setStudentTargetClassId(st.classId);
                          setStudentIsLocked(!!st.isLocked);
                          setStudentRepBadges(st.representativeBadges || []);
                          setStudentRepNote(st.representativeNote || '');
                          setShowStudentModal(true);
                        }}
                        className="p-2 rounded-xl bg-white hover:bg-[#faf5e6] text-[#9a7418] border border-[#e6e0d0] hover:border-[#c9a227] transition-all cursor-pointer active:scale-90"
                        title="แก้ไขข้อมูลนักเรียน"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>

                      <button
                        onClick={() => {
                          setDeleteTarget({
                            type: 'student',
                            id: st.id,
                            title: st.name,
                            description: `เลขที่ ${st.studentNumber} (ข้อมูลการเช็กชื่อและคะแนนของนักเรียนคนนี้จะถูกลบออก)`
                          });
                        }}
                        className="p-2 rounded-xl bg-white hover:bg-rose-50 text-rose-600 border border-[#e6e0d0] hover:border-rose-300 transition-all cursor-pointer active:scale-90"
                        title="ลบนักเรียน"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* 2. ATTENDANCE STATUSES MANAGEMENT */}
      {activeSubTab === 'statuses' && (
        <div className="starry-canvas-card rounded-3xl p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#e8e2d2]">
            <div>
              <h3 className="text-base sm:text-lg font-extrabold text-[#0f291e] flex items-center gap-2">
                <Palette className="w-5 h-5 text-[#9a7418]" />
                จัดการสถานะเช็กชื่อ (Attendance Statuses)
              </h3>
              <p className="text-xs text-[#5c6860] mt-0.5">
                แก้ไขชื่อย่อ, คำอธิบายเต็ม, โทนสี หรือลบ/เพิ่มสถานะการเช็กชื่อของห้องเรียน
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={resetStatusesToDefault}
                className="px-3.5 py-2 rounded-2xl border border-[#dfd7c2] text-xs font-semibold text-[#4a574f] hover:text-[#0f291e] bg-[#faf9f5] hover:bg-[#f2ede0] transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
                title="คืนค่าสถานะมาตรฐานเริ่มต้น"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#9a7418]" /> คืนค่าเริ่มต้น
              </button>
              <button
                onClick={() => setShowStatusModal(true)}
                className="luxury-btn-gold px-4 py-2 text-xs sm:text-sm font-bold rounded-2xl transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
              >
                <Plus className="w-4 h-4" /> เพิ่ม/แก้ไขสถานะ
              </button>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {statuses.map((st) => (
              <div
                key={st.id}
                className="p-4 rounded-2xl bg-[#faf9f5] border border-[#e6e0d0] hover:border-[#c9a227] transition-all flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-2 shrink-0 border"
                    style={{
                      backgroundColor: `${st.color}16`,
                      borderColor: `${st.color}48`,
                      color: st.color
                    }}
                  >
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: st.color }} />
                    <span>{st.code}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-[#0f291e] truncate">{st.label}</p>
                    <p className="text-[11px] text-[#6b7770] font-mono">{st.color}</p>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setShowStatusModal(true)}
                    className="p-1.5 rounded-xl bg-white hover:bg-[#faf5e6] text-[#9a7418] border border-[#e6e0d0] transition-all cursor-pointer active:scale-90"
                    title="แก้ไข"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => {
                      if (statuses.length <= 1) {
                        addNotification('ไม่สามารถลบได้', 'ต้องมีสถานะเช็กชื่ออย่างน้อย 1 รายการในระบบ', 'warning');
                        return;
                      }
                      setDeleteTarget({
                        type: 'status',
                        id: st.id,
                        title: st.label || st.code,
                        description: `รหัสสถานะ: ${st.code} (สี ${st.color})`
                      });
                    }}
                    disabled={statuses.length <= 1}
                    className="p-1.5 rounded-xl bg-white hover:bg-rose-50 text-rose-600 border border-[#e6e0d0] transition-all cursor-pointer active:scale-90 disabled:opacity-30"
                    title="ลบ"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. EXCEL / CSV IMPORT */}
      {activeSubTab === 'import' && (
        <div className="starry-canvas-card rounded-3xl p-5 sm:p-6 space-y-5">
          <div>
            <h3 className="text-base sm:text-lg font-extrabold text-[#0f291e] flex items-center gap-2">
              <Upload className="w-5 h-5 text-[#059669]" />
              นำเข้ารายชื่อนักเรียนจากไฟล์ Excel / CSV
            </h3>
            <p className="text-xs text-[#5c6860] mt-0.5">
              รองรับไฟล์ .xlsx, .xls และ .csv โดยมีหัวคอลัมน์ "เลขที่", "รหัสประจำตัว", "ชื่อ-นามสกุล"
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-2xl bg-[#faf9f5] border border-[#e6e0d0]">
            <div>
              <label className="block text-xs font-bold text-[#8f6d18] mb-1">เลือกโรงเรียนปลายทาง:</label>
              <select
                value={importSchoolId || selectedSchoolId}
                onChange={(e) => {
                  setImportSchoolId(e.target.value);
                  const firstClass = classRooms.find(c => c.schoolId === e.target.value);
                  if (firstClass) setImportClassId(firstClass.id);
                }}
                className="w-full frosted-input rounded-xl px-3 py-2 text-sm outline-none cursor-pointer"
              >
                {schools.map(s => (
                  <option key={s.id} value={s.id} className="bg-white text-[#0f291e]">{s.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#065f46] mb-1">เลือกห้องเรียนปลายทาง:</label>
              <select
                value={importClassId || selectedClassId}
                onChange={(e) => setImportClassId(e.target.value)}
                className="w-full frosted-input rounded-xl px-3 py-2 text-sm outline-none cursor-pointer"
              >
                {importSchoolClasses.map(c => (
                  <option key={c.id} value={c.id} className="bg-white text-[#0f291e]">{c.name}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Upload Dropzone */}
          <div className="p-8 border-2 border-dashed border-[#dec98b] rounded-3xl text-center bg-[#faf9f5] hover:bg-[#faf5e6]/70 transition-all">
            <FileSpreadsheet className="w-12 h-12 text-[#9a7418] mx-auto mb-3" />
            <p className="text-sm font-bold text-[#0f291e]">ลากไฟล์ Excel / CSV มาวางที่นี่ หรือคลิกเพื่อเลือกไฟล์</p>
            <p className="text-xs text-[#6b7770] mt-1">ไฟล์ตัวอย่างมีหัวคอลัมน์มาตรฐาน เลขที่, รหัสประจำตัว, ชื่อ-นามสกุล</p>

            <div className="flex flex-wrap items-center justify-center gap-3 mt-4">
              <label className="luxury-btn-gold px-5 py-2.5 text-xs sm:text-sm font-bold rounded-2xl cursor-pointer transition-all active:scale-95">
                เลือกไฟล์เพื่อนำเข้า
                <input
                  type="file"
                  accept=".xlsx, .xls, .csv"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>

              <button
                type="button"
                onClick={handleDownloadTemplate}
                className="px-4 py-2.5 rounded-2xl bg-white hover:bg-[#f5f2ea] border border-[#dfd7c2] text-xs sm:text-sm font-semibold text-[#0f291e] transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
              >
                <Download className="w-4 h-4 text-[#9a7418]" /> ดาวน์โหลดไฟล์แม่แบบตัวอย่าง (.xlsx)
              </button>
            </div>
          </div>

          {/* Preview imported items */}
          {importedPreviewData && (
            <div className="p-5 rounded-3xl bg-[#faf9f5] border border-emerald-200 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#e6e0d0]">
                <div>
                  <h4 className="font-bold text-sm text-[#065f46] flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#059669]" />
                    พบข้อมูลนักเรียนพร้อมนำเข้า: {importedPreviewData.items.length} คน
                  </h4>
                  {importedPreviewData.duplicates > 0 && (
                    <p className="text-xs text-amber-700 mt-0.5">
                      ⚠️ มีรายชื่อซ้ำกับในระบบปัจจุบัน {importedPreviewData.duplicates} คน
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 text-xs">
                  <span className="text-[#5c6860] font-medium">หากพบข้อมูลซ้ำ:</span>
                  <select
                    value={importConflictMode}
                    onChange={(e: any) => setImportConflictMode(e.target.value)}
                    className="frosted-input rounded-xl px-2.5 py-1 text-xs outline-none"
                  >
                    <option value="skip" className="bg-white text-[#0f291e]">ข้ามรายการที่ซ้ำ</option>
                    <option value="replace" className="bg-white text-[#0f291e]">อัปเดตทับข้อมูลเดิม</option>
                    <option value="duplicate" className="bg-white text-[#0f291e]">เพิ่มซ้ำเป็นคนใหม่</option>
                  </select>
                </div>
              </div>

              <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1">
                {importedPreviewData.items.map((it, idx) => (
                  <div key={idx} className="flex items-center justify-between p-2.5 rounded-xl bg-white border border-[#ece6d8] text-xs">
                    <div className="flex items-center gap-2.5">
                      <span className="w-6 text-center font-bold text-[#8f6d18] tabular-nums">{it.studentNumber}</span>
                      <span className="text-[#0f291e] font-semibold">{it.name}</span>
                      {it.studentCode && <span className="text-[#6b7770] font-mono">({it.studentCode})</span>}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#e6e0d0]">
                <button
                  type="button"
                  onClick={() => setImportedPreviewData(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-[#5c6860] hover:bg-[#efeadd] cursor-pointer active:scale-95"
                >
                  ยกเลิก
                </button>
                <button
                  type="button"
                  disabled={isImporting}
                  onClick={handleConfirmImport}
                  className="luxury-btn-emerald px-6 py-2.5 text-xs sm:text-sm font-bold rounded-2xl transition-all cursor-pointer active:scale-95 disabled:opacity-50"
                >
                  {isImporting ? 'กำลังบันทึกลงระบบ...' : 'ยืนยันการนำเข้าทั้งหมด'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 4. CLASSROOMS MANAGEMENT */}
      {activeSubTab === 'classes' && (
        <div className="starry-canvas-card rounded-3xl p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#e8e2d2]">
            <div>
              <h3 className="text-base sm:text-lg font-extrabold text-[#0f291e] flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-[#065f46]" />
                รายชื่อห้องเรียนทั้งหมด ({classRooms.length} ห้อง)
              </h3>
              <p className="text-xs text-[#5c6860] mt-0.5">เพิ่ม, แก้ไข หรือจัดการห้องเรียนในแต่ละโรงเรียน</p>
            </div>

            <button
              onClick={() => {
                setEditingClass(null);
                setClassName('');
                setClassGrade('ม.4');
                setClassSchoolTargetId(selectedSchoolId);
                setShowClassModal(true);
              }}
              className="luxury-btn-emerald px-4 py-2 text-xs sm:text-sm font-bold rounded-2xl transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
            >
              <Plus className="w-4 h-4" /> เพิ่มห้องเรียน
            </button>
          </div>

          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {classRooms.map((c) => {
              const count = students.filter(s => s.classId === c.id).length;
              const school = schools.find(s => s.id === c.schoolId);
              return (
                <div key={c.id} className="p-4 rounded-2xl bg-[#faf9f5] border border-[#e6e0d0] hover:border-[#059669] transition-all flex items-center justify-between gap-3">
                  <div>
                    <h4 className="text-sm font-bold text-[#0f291e]">{c.name}</h4>
                    <p className="text-xs text-[#8f6d18] font-medium">{school?.name || '-'}</p>
                    <p className="text-[11px] text-[#5c6860] mt-0.5 tabular-nums">นักเรียน: <strong className="text-[#0f291e]">{count}</strong> คน</p>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => {
                        setEditingClass(c);
                        setClassName(c.name);
                        setClassGrade(c.gradeLevel || 'ม.4');
                        setClassSchoolTargetId(c.schoolId);
                        setShowClassModal(true);
                      }}
                      className="p-1.5 rounded-xl bg-white hover:bg-emerald-50 text-[#059669] border border-[#e6e0d0] transition-all cursor-pointer active:scale-90"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => {
                        setDeleteTarget({
                          type: 'class',
                          id: c.id,
                          title: c.name,
                          description: `ห้องเรียน ${c.name} (${count} คน)`
                        });
                      }}
                      className="p-1.5 rounded-xl bg-white hover:bg-rose-50 text-rose-600 border border-[#e6e0d0] transition-all cursor-pointer active:scale-90"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 5. SCHOOLS MANAGEMENT */}
      {activeSubTab === 'schools' && (
        <div className="starry-canvas-card rounded-3xl p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#e8e2d2]">
            <div>
              <h3 className="text-base sm:text-lg font-extrabold text-[#0f291e] flex items-center gap-2">
                <SchoolIcon className="w-5 h-5 text-[#9a7418]" />
                รายชื่อโรงเรียน / สถาบันการศึกษา ({schools.length} แห่ง)
              </h3>
              <p className="text-xs text-[#5c6860] mt-0.5">จัดการข้อมูลโรงเรียนและรหัสคำย่อ</p>
            </div>

            <button
              onClick={() => {
                setEditingSchool(null);
                setShowSchoolModal(true);
              }}
              className="luxury-btn-gold px-4 py-2 text-xs sm:text-sm font-bold rounded-2xl transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
            >
              <Plus className="w-4 h-4" /> เพิ่มโรงเรียน
            </button>
          </div>

          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {schools.map((s) => {
              const countClasses = classRooms.filter(c => c.schoolId === s.id).length;
              return (
                <div key={s.id} className="p-4 rounded-2xl bg-[#faf9f5] border border-[#e6e0d0] hover:border-[#c9a227] transition-all flex items-center justify-between gap-3">
                  <div>
                    <h4 className="text-sm font-bold text-[#0f291e]">{s.name}</h4>
                    {s.code && <p className="text-xs text-[#8f6d18] font-mono">รหัส: {s.code}</p>}
                    <p className="text-[11px] text-[#5c6860] mt-0.5 tabular-nums">จำนวนห้องเรียน: <strong className="text-[#0f291e]">{countClasses}</strong> ห้อง</p>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => {
                        setEditingSchool(s);
                        setShowSchoolModal(true);
                      }}
                      className="p-1.5 rounded-xl bg-white hover:bg-[#faf5e6] text-[#9a7418] border border-[#e6e0d0] transition-all cursor-pointer active:scale-90"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => {
                        if (schools.length <= 1) {
                          return;
                        }
                        setDeleteTarget({
                          type: 'school',
                          id: s.id,
                          title: s.name,
                          description: `โรงเรียน ${s.name} (ห้องเรียนและข้อมูลที่เกี่ยวข้อง)`
                        });
                      }}
                      disabled={schools.length <= 1}
                      className="p-1.5 rounded-xl bg-white hover:bg-rose-50 text-rose-600 border border-[#e6e0d0] transition-all cursor-pointer active:scale-90 disabled:opacity-30"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* STUDENT MODAL */}
      {showStudentModal && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 backdrop-blur-sm overflow-hidden transition-all animate-in fade-in duration-150"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowStudentModal(false);
          }}
        >
          <div className="relative bg-white rounded-3xl w-full max-w-md max-h-[90vh] flex flex-col border border-[#dec98b] text-[#14201b] shadow-[0_24px_70px_rgba(15,41,30,0.22)] overflow-hidden animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between p-4 border-b border-[#e8e2d2] bg-[#faf9f5] shrink-0">
              <h3 className="font-extrabold text-sm sm:text-base text-[#0f291e]">
                {editingStudent ? '✏️ แก้ไขข้อมูลนักเรียน' : '➕ เพิ่มนักเรียนใหม่'}
              </h3>
              <button
                type="button"
                onClick={() => setShowStudentModal(false)}
                className="w-7 h-7 rounded-full bg-white hover:bg-[#efeadd] text-[#5c6860] hover:text-[#0f291e] border border-[#e6e0d0] flex items-center justify-center transition-all cursor-pointer active:scale-90"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveStudent} className="flex-1 overflow-y-auto overscroll-contain p-4 space-y-3">
              <div className="grid grid-cols-3 gap-2.5">
                <div className="col-span-1">
                  <label className="block text-[11px] text-[#8f6d18] font-bold mb-1">เลขที่: *</label>
                  <input
                    type="text"
                    required
                    value={studentNum}
                    onChange={(e) => setStudentNum(e.target.value)}
                    placeholder="01"
                    className="w-full frosted-input rounded-xl px-3 py-2 text-xs sm:text-sm outline-none"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-[11px] text-[#5c6860] font-bold mb-1">รหัสประจำตัว:</label>
                  <input
                    type="text"
                    value={studentCode}
                    onChange={(e) => setStudentCode(e.target.value)}
                    placeholder="เช่น 50101"
                    className="w-full frosted-input rounded-xl px-3 py-2 text-xs sm:text-sm outline-none font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-[#8f6d18] font-bold mb-1">ชื่อ-นามสกุล: *</label>
                <input
                  type="text"
                  required
                  value={studentFullName}
                  onChange={(e) => setStudentFullName(e.target.value)}
                  placeholder="เช่น นายธนกฤต วิจิตรศิลป์"
                  className="w-full frosted-input rounded-xl px-3 py-2 text-xs sm:text-sm outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] text-[#5c6860] font-bold mb-1">ห้องเรียน:</label>
                <select
                  value={studentTargetClassId}
                  onChange={(e) => setStudentTargetClassId(e.target.value)}
                  className="w-full frosted-input rounded-xl px-3 py-2 text-xs sm:text-sm outline-none cursor-pointer"
                >
                  {currentSchoolClasses.map(c => (
                    <option key={c.id} value={c.id} className="bg-white text-[#0f291e]">{c.name}</option>
                  ))}
                </select>
              </div>

              {/* School Representative / Mascot Badges Selector */}
              <div className="pt-1 border-t border-[#efeae0] space-y-2">
                <label className="block text-[11px] text-[#8f6d18] font-bold flex items-center gap-1.5">
                  <Award className="w-3.5 h-3.5 text-[#b08826]" />
                  สัญลักษณ์ตัวแทน / มาสคอตโรงเรียน (เลือกได้หลายบทบาท):
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {STUDENT_REPRESENTATIVE_BADGES.map((badge) => {
                    const isSelected = studentRepBadges.includes(badge.id);
                    return (
                      <button
                        key={badge.id}
                        type="button"
                        onClick={() =>
                          setStudentRepBadges(prev =>
                            prev.includes(badge.id)
                              ? prev.filter(id => id !== badge.id)
                              : [...prev, badge.id]
                          )
                        }
                        className={`px-2 py-1.5 rounded-xl border text-left transition-all flex items-center gap-2 cursor-pointer active:scale-[0.98] ${
                          isSelected
                            ? 'shadow-xs font-bold'
                            : 'bg-[#faf9f5] border-[#e6e0d0] hover:border-[#c9a227] text-[#3f4d45]'
                        }`}
                        style={
                          isSelected
                            ? {
                                backgroundColor: badge.bgTint,
                                borderColor: badge.accentColor,
                                color: badge.accentColor
                              }
                            : undefined
                        }
                      >
                        <MascotEmblemSvg badgeId={badge.id} className="w-5 h-5 shrink-0" />
                        <span className="text-[11px] truncate flex-1">{badge.shortLabel}</span>
                        {isSelected && <Check className="w-3 h-3 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
                <input
                  type="text"
                  maxLength={60}
                  value={studentRepNote}
                  onChange={(e) => setStudentRepNote(e.target.value)}
                  placeholder="รายละเอียดเพิ่มเติม เช่น นักวิ่ง 100 ม., นักร้องวงสตริง"
                  className="w-full frosted-input rounded-xl px-3 py-1.5 text-xs outline-none"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="lockCheck"
                  checked={studentIsLocked}
                  onChange={(e) => setStudentIsLocked(e.target.checked)}
                  className="w-4 h-4 rounded accent-[#065f46] cursor-pointer"
                />
                <label htmlFor="lockCheck" className="text-xs text-[#3f4d45] cursor-pointer select-none">
                  ล็อกสถานะเช็กชื่อของนักเรียนคนนี้
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#e8e2d2]">
                <button
                  type="button"
                  onClick={() => setShowStudentModal(false)}
                  className="px-3.5 py-1.5 rounded-xl text-xs font-semibold text-[#5c6860] hover:bg-[#faf9f5] cursor-pointer active:scale-95"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="luxury-btn-gold px-4 py-2 rounded-xl text-xs sm:text-sm font-bold cursor-pointer active:scale-95"
                >
                  บันทึก
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CLASSROOM MODAL */}
      {showClassModal && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 backdrop-blur-sm overflow-hidden transition-all animate-in fade-in duration-150"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowClassModal(false);
          }}
        >
          <div className="relative bg-white rounded-3xl w-full max-w-md max-h-[90vh] flex flex-col border border-[#dec98b] text-[#14201b] shadow-[0_24px_70px_rgba(15,41,30,0.22)] overflow-hidden animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between p-4 border-b border-[#e8e2d2] bg-[#faf9f5] shrink-0">
              <h3 className="font-extrabold text-sm sm:text-base text-[#0f291e]">
                {editingClass ? '✏️ แก้ไขห้องเรียน' : '➕ เพิ่มห้องเรียนใหม่'}
              </h3>
              <button
                type="button"
                onClick={() => setShowClassModal(false)}
                className="w-7 h-7 rounded-full bg-white hover:bg-[#efeadd] text-[#5c6860] hover:text-[#0f291e] border border-[#e6e0d0] flex items-center justify-center transition-all cursor-pointer active:scale-90"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveClass} className="flex-1 overflow-y-auto overscroll-contain p-4 space-y-3">
              <div>
                <label className="block text-[11px] text-[#065f46] font-bold mb-1">ชื่อห้องเรียน: *</label>
                <input
                  type="text"
                  required
                  value={className}
                  onChange={(e) => setClassName(e.target.value)}
                  placeholder="เช่น ม.4/1 (ห้องศิลป์-คำนวณ)"
                  className="w-full frosted-input rounded-xl px-3 py-2 text-xs sm:text-sm outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] text-[#5c6860] font-bold mb-1">สังกัดโรงเรียน:</label>
                <select
                  value={classSchoolTargetId}
                  onChange={(e) => setClassSchoolTargetId(e.target.value)}
                  className="w-full frosted-input rounded-xl px-3 py-2 text-xs sm:text-sm outline-none cursor-pointer"
                >
                  {schools.map(s => (
                    <option key={s.id} value={s.id} className="bg-white text-[#0f291e]">{s.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] text-[#5c6860] font-bold mb-1">ระดับชั้น:</label>
                <input
                  type="text"
                  value={classGrade}
                  onChange={(e) => setClassGrade(e.target.value)}
                  placeholder="เช่น ม.4, ม.5, ป.6"
                  className="w-full frosted-input rounded-xl px-3 py-2 text-xs sm:text-sm outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#e8e2d2]">
                <button
                  type="button"
                  onClick={() => setShowClassModal(false)}
                  className="px-3.5 py-1.5 rounded-xl text-xs font-semibold text-[#5c6860] hover:bg-[#faf9f5] cursor-pointer active:scale-95"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="luxury-btn-emerald px-4 py-2 rounded-xl text-xs sm:text-sm font-bold cursor-pointer active:scale-95"
                >
                  บันทึก
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SCHOOL MODAL */}
      {showSchoolModal && (
        <SchoolModal
          isOpen={showSchoolModal}
          onClose={() => setShowSchoolModal(false)}
          initialEditingSchool={editingSchool}
        />
      )}

      {/* STATUS MANAGER MODAL */}
      <StatusModal
        isOpen={showStatusModal}
        onClose={() => setShowStatusModal(false)}
      />

      {/* IN-APP DELETE CONFIRMATION MODAL */}
      {deleteTarget && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 backdrop-blur-sm transition-all animate-in fade-in duration-150"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setDeleteTarget(null);
            }
          }}
        >
          <div className="relative w-full max-w-md rounded-3xl overflow-hidden border border-rose-200 shadow-[0_24px_70px_rgba(15,41,30,0.22)] bg-white text-[#14201b] p-5 sm:p-6 transition-all animate-in zoom-in-95 duration-150">
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 text-rose-600" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-extrabold text-base sm:text-lg text-[#0f291e] tracking-tight">
                  ยืนยันการลบ
                  {deleteTarget.type === 'student'
                    ? 'นักเรียน'
                    : deleteTarget.type === 'class'
                    ? 'ห้องเรียน'
                    : deleteTarget.type === 'status'
                    ? 'สถานะเช็กชื่อ'
                    : 'โรงเรียน'}
                </h3>
                <p className="text-xs text-[#5c6860] mt-0.5">
                  การลบนี้จะมีผลทันทีและไม่สามารถย้อนกลับได้
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="w-7 h-7 rounded-full bg-[#faf9f5] hover:bg-[#efeadd] text-[#5c6860] hover:text-[#0f291e] border border-[#e6e0d0] flex items-center justify-center transition-all cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="mt-4 p-3.5 rounded-2xl bg-[#faf9f5] border border-[#e6e0d0]">
              <p className="text-xs sm:text-sm text-[#0f291e] font-semibold">
                คุณต้องการลบ <span className="text-rose-700 font-extrabold underline">"{deleteTarget.title}"</span> ใช่หรือไม่?
              </p>
              {deleteTarget.description && (
                <p className="text-[11px] text-[#5c6860] mt-1.5 flex items-center gap-1">
                  <span>⚠️</span> {deleteTarget.description}
                </p>
              )}
            </div>

            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-[#5c6860] hover:text-[#0f291e] bg-[#faf9f5] hover:bg-[#efeadd] border border-[#dfd7c2] transition-all cursor-pointer active:scale-95"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={async () => {
                  const target = deleteTarget;
                  setDeleteTarget(null);
                  if (target.type === 'student') {
                    await deleteStudent(target.id);
                  } else if (target.type === 'class') {
                    await deleteClassRoom(target.id);
                  } else if (target.type === 'school') {
                    await deleteSchool(target.id);
                  } else if (target.type === 'status') {
                    await deleteStatus(target.id);
                  }
                }}
                className="px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-rose-600 hover:bg-rose-700 text-white shadow-sm active:scale-95 transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                ยืนยันการลบ
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};
