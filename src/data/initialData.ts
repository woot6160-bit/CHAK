import { AttendanceStatusConfig, School, ClassRoom, Student, Subject } from '../types';

export const DEFAULT_STATUSES: AttendanceStatusConfig[] = [
  { id: 'status-1', code: 'มา', label: 'มาเรียน', color: '#059669', bgColor: 'bg-emerald-50 text-emerald-800 border-emerald-300', borderColor: 'border-emerald-500' },
  { id: 'status-2', code: 'ขาด', label: 'ขาดเรียน', color: '#dc2626', bgColor: 'bg-rose-50 text-rose-800 border-rose-300', borderColor: 'border-rose-500' },
  { id: 'status-3', code: 'ลา', label: 'ลาป่วย/กิจ', color: '#2563eb', bgColor: 'bg-blue-50 text-blue-800 border-blue-300', borderColor: 'border-blue-500' },
  { id: 'status-4', code: 'สาย', label: 'มาสาย', color: '#d97706', bgColor: 'bg-amber-50 text-amber-800 border-amber-300', borderColor: 'border-amber-500' },
  { id: 'status-5', code: 'ซ้อม', label: 'ไปซ้อมกิจกรรม', color: '#7c3aed', bgColor: 'bg-purple-50 text-purple-800 border-purple-300', borderColor: 'border-purple-500' },
  { id: 'status-6', code: 'ฝาก', label: 'ฝากงานไว้', color: '#0891b2', bgColor: 'bg-cyan-50 text-cyan-800 border-cyan-300', borderColor: 'border-cyan-500' },
  { id: 'status-7', code: 'หลบ', label: 'หลบ/โดดเรียน', color: '#db2777', bgColor: 'bg-pink-50 text-pink-800 border-pink-300', borderColor: 'border-pink-500' },
  { id: 'status-8', code: 'On Hand', label: 'On Hand (ทำงานส่ง)', color: '#ea580c', bgColor: 'bg-orange-50 text-orange-800 border-orange-300', borderColor: 'border-orange-500' },
];

export const INITIAL_SCHOOLS: School[] = [
  { id: 'sch-1', name: 'โรงเรียนสาธิตศิลปศึกษา', code: 'ST-ART' },
  { id: 'sch-2', name: 'โรงเรียนวิจิตรศิลป์วิทยาการ', code: 'VJT-01' }
];

export const DEFAULT_SUBJECTS: Subject[] = [
  { id: 'subj-1', code: 'ศ31101', name: 'ศิลปะ (ทัศนศิลป์)', color: '#047857' },
  { id: 'subj-2', code: 'ศ31201', name: 'วาดเส้นและจิตรกรรม', color: '#b08826' },
  { id: 'subj-3', code: 'ศ31202', name: 'ออกแบบและคอมพิวเตอร์กราฟิก', color: '#0369a1' }
];

export const INITIAL_CLASSES: ClassRoom[] = [
  { id: 'cls-1', name: 'ม.4/1 (ห้องศิลป์-คำนวณ)', schoolId: 'sch-1', gradeLevel: 'ม.4', academicYear: '2569', term: '1' },
  { id: 'cls-2', name: 'ม.4/2 (ห้องวิจิตรศิลป์)', schoolId: 'sch-1', gradeLevel: 'ม.4', academicYear: '2569', term: '1' },
  { id: 'cls-3', name: 'ม.5/1 (ห้องศิลปะดิจิทัล)', schoolId: 'sch-2', gradeLevel: 'ม.5', academicYear: '2569', term: '1' }
];

export const INITIAL_STUDENTS: Student[] = [
  { id: 'std-1', studentNumber: '01', studentCode: '50101', name: 'นายภูวดล รัตนศิลป์', schoolId: 'sch-1', classId: 'cls-1', isLocked: false },
  { id: 'std-2', studentNumber: '02', studentCode: '50102', name: 'นางสาวกานต์พิชชา แสงจันทร์', schoolId: 'sch-1', classId: 'cls-1', isLocked: false },
  { id: 'std-3', studentNumber: '03', studentCode: '50103', name: 'นายธนกฤต วิจิตรตระการ', schoolId: 'sch-1', classId: 'cls-1', isLocked: false },
  { id: 'std-4', studentNumber: '04', studentCode: '50104', name: 'นางสาวนลินดา สุวรรณคีรี', schoolId: 'sch-1', classId: 'cls-1', isLocked: false },
  { id: 'std-5', studentNumber: '05', studentCode: '50105', name: 'นายปภังกร พุทธรักษา', schoolId: 'sch-1', classId: 'cls-1', isLocked: false },
  { id: 'std-6', studentNumber: '06', studentCode: '50106', name: 'นางสาวพิมลภัส อมรโสภณ', schoolId: 'sch-1', classId: 'cls-1', isLocked: false },
  { id: 'std-7', studentNumber: '07', studentCode: '50107', name: 'นายวรเมธ พงษ์ศิริ', schoolId: 'sch-1', classId: 'cls-1', isLocked: false },
  { id: 'std-8', studentNumber: '08', studentCode: '50108', name: 'นางสาวอภิชญา ทัศนศิลป์', schoolId: 'sch-1', classId: 'cls-1', isLocked: false },

  // class 2
  { id: 'std-9', studentNumber: '01', studentCode: '50201', name: 'นายคณิน มหาสมุทร', schoolId: 'sch-1', classId: 'cls-2', isLocked: false },
  { id: 'std-10', studentNumber: '02', studentCode: '50202', name: 'นางสาวดวงกมล สีคราม', schoolId: 'sch-1', classId: 'cls-2', isLocked: false },
  { id: 'std-11', studentNumber: '03', studentCode: '50203', name: 'นายธีรภัทร ช่างแกะสลัก', schoolId: 'sch-1', classId: 'cls-2', isLocked: false }
];
