import React, { createContext, useContext, useEffect, useState, useMemo, useRef } from 'react';
import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  onSnapshot,
  writeBatch,
  deleteField
} from 'firebase/firestore';
import { db, OperationType, handleFirestoreError } from '../firebase';
import {
  School,
  ClassRoom,
  Subject,
  Student,
  AttendanceStatusConfig,
  AttendanceRecord,
  ArtAssignment,
  SubmissionGrade,
  ExamRecord,
  ExamConfig,
  ExamConfigRecord,
  NotificationItem
} from '../types';
import {
  DEFAULT_STATUSES,
  DEFAULT_SUBJECTS,
  INITIAL_SCHOOLS,
  INITIAL_CLASSES,
  INITIAL_STUDENTS
} from '../data/initialData';

export const DEFAULT_SUBJECT_ID = DEFAULT_SUBJECTS[0].id;

export function isRecordForSubject(
  recordSubjectId: string | undefined,
  activeSubjectId: string,
  subjects: Subject[]
): boolean {
  if (!activeSubjectId) return true;
  if (recordSubjectId) return recordSubjectId === activeSubjectId;
  const isPrimarySubject =
    activeSubjectId === DEFAULT_SUBJECT_ID ||
    (!subjects.some(s => s.id === DEFAULT_SUBJECT_ID) && activeSubjectId === subjects[0]?.id);
  return isPrimarySubject;
}

export function buildSubjectScopedId(
  prefix: string,
  scopeId: string,
  studentId: string,
  subjectId?: string
): string {
  if (subjectId && subjectId !== DEFAULT_SUBJECT_ID) {
    return `${prefix}_${scopeId}_${subjectId}_${studentId}`;
  }
  return `${prefix}_${scopeId}_${studentId}`;
}

export function getSubjectStorageSuffix(classId: string, subjectId?: string): string {
  if (subjectId && subjectId !== DEFAULT_SUBJECT_ID) {
    return `${classId}_${subjectId}`;
  }
  return classId;
}

// Helper to sanitize payload for Firestore (Firestore strictly rejects `undefined` values)
export function sanitizeForFirestore<T extends Record<string, any>>(data: T, isUpdate = false): Record<string, any> {
  const clean: Record<string, any> = {};
  for (const [key, val] of Object.entries(data)) {
    if (val === undefined) {
      if (isUpdate) {
        clean[key] = deleteField();
      }
      // If creating (not update), omit the key entirely so undefined is not sent
    } else if (val !== null && typeof val === 'object' && !Array.isArray(val) && !(val instanceof Date)) {
      clean[key] = sanitizeForFirestore(val, isUpdate);
    } else {
      clean[key] = val;
    }
  }
  return clean;
}

// Local YYYY-MM-DD formatter (avoids UTC off-by-one bug in Thailand UTC+7 early mornings)
export function getLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function safeReadLocalStorage<T>(key: string, fallback: T): T {
  try {
    const saved = localStorage.getItem(key);
    return saved ? (JSON.parse(saved) as T) : fallback;
  } catch {
    return fallback;
  }
}

interface AppContextType {
  schools: School[];
  classRooms: ClassRoom[];
  subjects: Subject[];
  students: Student[];
  statuses: AttendanceStatusConfig[];
  attendanceRecords: AttendanceRecord[];
  assignments: ArtAssignment[];
  grades: SubmissionGrade[];
  isOnline: boolean;
  isSyncing: boolean;
  lastSyncedAt: number | null;
  selectedSchoolId: string;
  selectedClassId: string;
  selectedSubjectId: string;
  selectedDate: string;
  setSelectedSchoolId: (id: string) => void;
  setSelectedClassId: (id: string) => void;
  setSelectedSubjectId: (id: string) => void;
  setSelectedDate: (date: string) => void;

  // School actions
  addSchool: (name: string, code?: string) => Promise<void>;
  updateSchool: (id: string, name: string, code?: string) => Promise<void>;
  deleteSchool: (id: string) => Promise<void>;

  // Subject actions
  addSubject: (name: string, code?: string, color?: string) => Promise<string>;
  updateSubject: (id: string, data: Partial<Subject>) => Promise<void>;
  deleteSubject: (id: string) => Promise<void>;

  // Classroom actions
  addClassRoom: (schoolId: string, name: string, gradeLevel?: string, term?: string) => Promise<void>;
  updateClassRoom: (id: string, name: string, schoolId: string, gradeLevel?: string) => Promise<void>;
  deleteClassRoom: (id: string) => Promise<void>;

  // Student actions
  addStudent: (student: Omit<Student, 'id'>) => Promise<void>;
  updateStudent: (id: string, student: Partial<Student>) => Promise<void>;
  deleteStudent: (id: string) => Promise<void>;
  batchAddStudents: (students: Omit<Student, 'id'>[], mode: 'skip' | 'replace' | 'duplicate', existingStudents: Student[]) => Promise<{ added: number; skipped: number; replaced: number }>;

  // Status actions
  addStatus: (status: Omit<AttendanceStatusConfig, 'id'>) => Promise<void>;
  updateStatus: (id: string, status: Partial<AttendanceStatusConfig>) => Promise<void>;
  deleteStatus: (id: string) => Promise<void>;
  resetStatusesToDefault: () => Promise<void>;

  // Attendance actions
  recordAttendance: (record: Omit<AttendanceRecord, 'id'>) => Promise<void>;
  batchRecordAttendance: (records: Omit<AttendanceRecord, 'id'>[]) => Promise<void>;
  deleteAttendanceRecord: (id: string) => Promise<void>;

  // Assignment & Grades actions
  addAssignment: (assignment: Omit<ArtAssignment, 'id'>) => Promise<void>;
  updateAssignment: (id: string, assignment: Partial<ArtAssignment>) => Promise<void>;
  deleteAssignment: (id: string) => Promise<void>;
  saveGrade: (grade: Omit<SubmissionGrade, 'id'>, silent?: boolean) => Promise<void>;

  // Exam actions
  examRecords: ExamRecord[];
  examConfigs: ExamConfigRecord[];
  saveExamRecord: (record: Omit<ExamRecord, 'id'> & { id?: string }) => Promise<void>;
  batchSaveExamRecords: (records: (Omit<ExamRecord, 'id'> & { id?: string })[]) => Promise<void>;
  saveExamConfig: (classId: string, subjectId: string | undefined, config: ExamConfig) => Promise<void>;

  // Notifications
  notifications: NotificationItem[];
  isNotificationModalOpen: boolean;
  setIsNotificationModalOpen: (open: boolean) => void;
  openNotificationModal: () => void;
  closeNotificationModal: () => void;
  addNotification: (title: string, message: string, type?: 'info' | 'success' | 'warning' | 'update' | 'error') => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  deleteNotification: (id: string) => void;
  clearNotifications: () => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const LOCAL_STORAGE_KEY = 'ART_ROLL_LOCAL_DATA_V1';
const DEMO_SCHOOL_IDS = new Set(['sch-1', 'sch-2']);

interface WorkspaceSettings {
  defaultSchoolId?: string;
  defaultClassId?: string;
  defaultSubjectId?: string;
  updatedAt?: number;
}

function sortClassRoomsNaturally(list: ClassRoom[]): ClassRoom[] {
  return [...list].sort((a, b) => {
    const byName = (a.name || '').localeCompare(b.name || '', 'th', { numeric: true });
    if (byName !== 0) return byName;
    return a.id.localeCompare(b.id);
  });
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Initialize from localStorage cache if present; on a fresh device start empty
  // so it never latches onto hardcoded demo data before live Firestore data arrives.
  const [schools, setSchools] = useState<School[]>(() =>
    safeReadLocalStorage(`${LOCAL_STORAGE_KEY}_schools`, [])
  );

  const [classRooms, setClassRooms] = useState<ClassRoom[]>(() =>
    safeReadLocalStorage(`${LOCAL_STORAGE_KEY}_classes`, [])
  );

  const [subjects, setSubjects] = useState<Subject[]>(() =>
    safeReadLocalStorage(`${LOCAL_STORAGE_KEY}_subjects`, DEFAULT_SUBJECTS)
  );

  const [students, setStudents] = useState<Student[]>(() =>
    safeReadLocalStorage(`${LOCAL_STORAGE_KEY}_students`, [])
  );

  const [statuses, setStatuses] = useState<AttendanceStatusConfig[]>(() =>
    safeReadLocalStorage(`${LOCAL_STORAGE_KEY}_statuses`, DEFAULT_STATUSES)
  );

  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>(() =>
    safeReadLocalStorage(`${LOCAL_STORAGE_KEY}_records`, [])
  );

  const [assignments, setAssignments] = useState<ArtAssignment[]>(() =>
    safeReadLocalStorage(`${LOCAL_STORAGE_KEY}_assignments`, [])
  );

  const [grades, setGrades] = useState<SubmissionGrade[]>(() =>
    safeReadLocalStorage(`${LOCAL_STORAGE_KEY}_grades`, [])
  );

  const [examRecords, setExamRecords] = useState<ExamRecord[]>(() =>
    safeReadLocalStorage(`${LOCAL_STORAGE_KEY}_exams`, [])
  );

  const [examConfigs, setExamConfigs] = useState<ExamConfigRecord[]>(() =>
    safeReadLocalStorage(`${LOCAL_STORAGE_KEY}_exam_configs`, [])
  );

  const [notifications, setNotifications] = useState<NotificationItem[]>(() =>
    safeReadLocalStorage(`${LOCAL_STORAGE_KEY}_notifications`, [])
  );
  const [workspaceSettings, setWorkspaceSettings] = useState<WorkspaceSettings | null>(null);
  const [isNotificationModalOpen, setIsNotificationModalOpen] = useState<boolean>(false);
  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);
  const [isSyncing, setIsSyncing] = useState<boolean>(true);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);

  // Selected filters
  const [selectedSchoolId, setSelectedSchoolId] = useState<string>('');
  const [selectedClassId, setSelectedClassId] = useState<string>('');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(() =>
    safeReadLocalStorage(`${LOCAL_STORAGE_KEY}_selected_subject`, DEFAULT_SUBJECT_ID)
  );
  const [selectedDate, setSelectedDate] = useState<string>(() => getLocalDateString());

  // Tracks whether the user explicitly changed school/class/subject in this browser session
  const userSelectedManuallyRef = useRef<boolean>(false);

  // Deterministic ordering across all devices: real user schools with students first, demo schools last
  const orderedClassRooms = useMemo(() => sortClassRoomsNaturally(classRooms), [classRooms]);

  const orderedSchools = useMemo(() => {
    const studentCountBySchool = new Map<string, number>();
    students.forEach(st => {
      studentCountBySchool.set(st.schoolId, (studentCountBySchool.get(st.schoolId) || 0) + 1);
    });
    const classCountBySchool = new Map<string, number>();
    classRooms.forEach(cls => {
      classCountBySchool.set(cls.schoolId, (classCountBySchool.get(cls.schoolId) || 0) + 1);
    });

    return [...schools].sort((a, b) => {
      const aIsDemo = DEMO_SCHOOL_IDS.has(a.id) ? 1 : 0;
      const bIsDemo = DEMO_SCHOOL_IDS.has(b.id) ? 1 : 0;
      if (aIsDemo !== bIsDemo) return aIsDemo - bIsDemo;

      const aStudents = studentCountBySchool.get(a.id) || 0;
      const bStudents = studentCountBySchool.get(b.id) || 0;
      if (aStudents !== bStudents) return bStudents - aStudents;

      const aClasses = classCountBySchool.get(a.id) || 0;
      const bClasses = classCountBySchool.get(b.id) || 0;
      if (aClasses !== bClasses) return bClasses - aClasses;

      return (a.name || '').localeCompare(b.name || '', 'th');
    });
  }, [schools, classRooms, students]);

  // Persist shared workspace selection to Firestore so every phone/device opens to the exact same school & classrooms
  const persistWorkspaceSelection = (patch: Partial<WorkspaceSettings>) => {
    const payload: WorkspaceSettings = {
      ...patch,
      updatedAt: Date.now()
    };
    setDoc(
      doc(db, 'app_settings', 'workspace'),
      sanitizeForFirestore(payload, true),
      { merge: true }
    ).catch((e) => {
      handleFirestoreError(e, OperationType.WRITE, 'app_settings/workspace', false);
    });
  };

  // Robust synchronized setters for School, Classroom, and Subject
  const handleSetSelectedClassId = (classId: string) => {
    userSelectedManuallyRef.current = true;
    setSelectedClassId(classId);
    let nextSchoolId = selectedSchoolId;
    if (classId) {
      const cls = orderedClassRooms.find(c => c.id === classId);
      if (cls && cls.schoolId && cls.schoolId !== selectedSchoolId) {
        nextSchoolId = cls.schoolId;
        setSelectedSchoolId(cls.schoolId);
      }
    }
    if (nextSchoolId || classId) {
      persistWorkspaceSelection({
        defaultSchoolId: nextSchoolId || undefined,
        defaultClassId: classId || undefined
      });
    }
  };

  const handleSetSelectedSchoolId = (schoolId: string) => {
    userSelectedManuallyRef.current = true;
    setSelectedSchoolId(schoolId);
    let nextClassId = '';
    if (schoolId) {
      const classesInSchool = orderedClassRooms.filter(c => c.schoolId === schoolId);
      if (classesInSchool.length > 0) {
        nextClassId = classesInSchool.some(c => c.id === selectedClassId)
          ? selectedClassId
          : classesInSchool[0].id;
      }
    }
    setSelectedClassId(nextClassId);
    if (schoolId) {
      persistWorkspaceSelection({
        defaultSchoolId: schoolId,
        defaultClassId: nextClassId || undefined
      });
    }
  };

  const handleSetSelectedSubjectId = (subjectId: string) => {
    userSelectedManuallyRef.current = true;
    setSelectedSubjectId(subjectId);
    if (subjectId) {
      persistWorkspaceSelection({ defaultSubjectId: subjectId });
    }
  };

  // Synchronized default selection initialization across all devices
  useEffect(() => {
    if (orderedSchools.length === 0) return;

    if (!userSelectedManuallyRef.current) {
      const sharedSchoolValid =
        workspaceSettings?.defaultSchoolId &&
        orderedSchools.some(s => s.id === workspaceSettings.defaultSchoolId);
      const preferredSchoolId = sharedSchoolValid
        ? workspaceSettings!.defaultSchoolId!
        : orderedSchools[0].id;

      if (selectedSchoolId !== preferredSchoolId) {
        setSelectedSchoolId(preferredSchoolId);
      }
    } else if (!selectedSchoolId || !orderedSchools.some(s => s.id === selectedSchoolId)) {
      setSelectedSchoolId(orderedSchools[0].id);
    }
  }, [orderedSchools, workspaceSettings, selectedSchoolId]);

  useEffect(() => {
    if (!selectedSchoolId) return;
    const availableClasses = orderedClassRooms.filter(c => c.schoolId === selectedSchoolId);
    if (availableClasses.length === 0) {
      if (selectedClassId !== '') setSelectedClassId('');
      return;
    }

    if (!userSelectedManuallyRef.current) {
      const sharedClassValid =
        workspaceSettings?.defaultClassId &&
        availableClasses.some(c => c.id === workspaceSettings.defaultClassId);
      const preferredClassId = sharedClassValid
        ? workspaceSettings!.defaultClassId!
        : availableClasses[0].id;

      if (selectedClassId !== preferredClassId) {
        setSelectedClassId(preferredClassId);
      }
    } else if (!selectedClassId || !availableClasses.some(c => c.id === selectedClassId)) {
      setSelectedClassId(availableClasses[0].id);
    }
  }, [selectedSchoolId, orderedClassRooms, workspaceSettings, selectedClassId]);

  useEffect(() => {
    if (subjects.length === 0) return;
    if (
      !userSelectedManuallyRef.current &&
      workspaceSettings?.defaultSubjectId &&
      subjects.some(s => s.id === workspaceSettings.defaultSubjectId)
    ) {
      if (selectedSubjectId !== workspaceSettings.defaultSubjectId) {
        setSelectedSubjectId(workspaceSettings.defaultSubjectId);
      }
      return;
    }
    if (!selectedSubjectId || !subjects.some(s => s.id === selectedSubjectId)) {
      setSelectedSubjectId(subjects[0].id);
    }
  }, [subjects, workspaceSettings, selectedSubjectId]);

  const safeSetLocalStorage = (key: string, value: unknown) => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      console.warn(`LocalStorage write skipped for ${key}:`, e);
    }
  };

  useEffect(() => {
    if (selectedSubjectId) {
      safeSetLocalStorage(`${LOCAL_STORAGE_KEY}_selected_subject`, selectedSubjectId);
    }
  }, [selectedSubjectId]);

  // Online / Offline tracking
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      addNotification('เชื่อมต่อแล้ว', 'เชื่อมต่ออินเทอร์เน็ตแล้ว ข้อมูลจะซิงค์กับคลาวด์อัตโนมัติ', 'success');
    };
    const handleOffline = () => {
      setIsOnline(false);
      addNotification('โหมดออฟไลน์', 'กำลังทำงานในโหมดออฟไลน์ ข้อมูลจะบันทึกในเครื่องและซิงค์เมื่อออนไลน์', 'warning');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Sync to LocalStorage for offline fallback (only persist non-empty collections)
  useEffect(() => {
    if (schools.length > 0) safeSetLocalStorage(`${LOCAL_STORAGE_KEY}_schools`, schools);
  }, [schools]);

  useEffect(() => {
    if (classRooms.length > 0) safeSetLocalStorage(`${LOCAL_STORAGE_KEY}_classes`, classRooms);
  }, [classRooms]);

  useEffect(() => {
    if (subjects.length > 0) safeSetLocalStorage(`${LOCAL_STORAGE_KEY}_subjects`, subjects);
  }, [subjects]);

  useEffect(() => {
    if (students.length > 0) safeSetLocalStorage(`${LOCAL_STORAGE_KEY}_students`, students);
  }, [students]);

  useEffect(() => {
    if (statuses.length > 0) safeSetLocalStorage(`${LOCAL_STORAGE_KEY}_statuses`, statuses);
  }, [statuses]);

  useEffect(() => {
    safeSetLocalStorage(`${LOCAL_STORAGE_KEY}_records`, attendanceRecords);
  }, [attendanceRecords]);

  useEffect(() => {
    safeSetLocalStorage(`${LOCAL_STORAGE_KEY}_assignments`, assignments);
  }, [assignments]);

  useEffect(() => {
    safeSetLocalStorage(`${LOCAL_STORAGE_KEY}_grades`, grades);
  }, [grades]);

  useEffect(() => {
    safeSetLocalStorage(`${LOCAL_STORAGE_KEY}_exams`, examRecords);
  }, [examRecords]);

  useEffect(() => {
    safeSetLocalStorage(`${LOCAL_STORAGE_KEY}_exam_configs`, examConfigs);
  }, [examConfigs]);

  useEffect(() => {
    safeSetLocalStorage(`${LOCAL_STORAGE_KEY}_notifications`, notifications);
  }, [notifications]);

  // Real-time Firestore Listeners
  useEffect(() => {
    setIsSyncing(true);

    const unsubWorkspace = onSnapshot(doc(db, 'app_settings', 'workspace'), (snapshot) => {
      if (snapshot.exists()) {
        setWorkspaceSettings(snapshot.data() as WorkspaceSettings);
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'app_settings/workspace', false);
    });

    const unsubSchools = onSnapshot(collection(db, 'schools'), (snapshot) => {
      if (!snapshot.empty) {
        const loaded: School[] = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as School));
        setSchools(loaded);
      } else if (!snapshot.metadata.fromCache) {
        // Seed initial only when server confirms collection is truly empty
        INITIAL_SCHOOLS.forEach(s => {
          setDoc(doc(db, 'schools', s.id), sanitizeForFirestore(s));
        });
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'schools', false);
    });

    const unsubClasses = onSnapshot(collection(db, 'classes'), (snapshot) => {
      if (!snapshot.empty) {
        const loaded: ClassRoom[] = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as ClassRoom));
        setClassRooms(loaded);
      } else if (!snapshot.metadata.fromCache) {
        INITIAL_CLASSES.forEach(c => {
          setDoc(doc(db, 'classes', c.id), sanitizeForFirestore(c));
        });
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'classes', false);
    });

    const unsubSubjects = onSnapshot(collection(db, 'subjects'), (snapshot) => {
      if (!snapshot.empty) {
        const loaded: Subject[] = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Subject));
        loaded.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
        setSubjects(loaded);
      } else if (!snapshot.metadata.fromCache) {
        DEFAULT_SUBJECTS.forEach((subj, idx) => {
          setDoc(doc(db, 'subjects', subj.id), sanitizeForFirestore({ ...subj, createdAt: idx + 1 }));
        });
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'subjects', false);
    });

    const unsubStudents = onSnapshot(collection(db, 'students'), (snapshot) => {
      if (!snapshot.empty) {
        const loaded: Student[] = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Student));
        // Sort students by studentNumber naturally
        loaded.sort((a, b) => (parseInt(a.studentNumber) || 0) - (parseInt(b.studentNumber) || 0));
        setStudents(loaded);
      } else if (!snapshot.metadata.fromCache) {
        INITIAL_STUDENTS.forEach(st => {
          setDoc(doc(db, 'students', st.id), sanitizeForFirestore(st));
        });
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'students', false);
    });

    const unsubStatuses = onSnapshot(collection(db, 'statuses'), (snapshot) => {
      if (!snapshot.empty) {
        const loaded: AttendanceStatusConfig[] = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as AttendanceStatusConfig));
        setStatuses(loaded);
      } else if (!snapshot.metadata.fromCache) {
        DEFAULT_STATUSES.forEach(st => {
          setDoc(doc(db, 'statuses', st.id), sanitizeForFirestore(st));
        });
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'statuses', false);
    });

    const unsubAttendance = onSnapshot(collection(db, 'attendance'), (snapshot) => {
      const loaded: AttendanceRecord[] = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as AttendanceRecord));
      setAttendanceRecords(loaded);
      setLastSyncedAt(Date.now());
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'attendance', false);
    });

    const unsubAssignments = onSnapshot(collection(db, 'assignments'), (snapshot) => {
      const loaded: ArtAssignment[] = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as ArtAssignment));
      setAssignments(loaded);
      setLastSyncedAt(Date.now());
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'assignments', false);
    });

    const unsubGrades = onSnapshot(collection(db, 'grades'), (snapshot) => {
      const loaded: SubmissionGrade[] = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as SubmissionGrade));
      setGrades(loaded);
      setLastSyncedAt(Date.now());
      setIsSyncing(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'grades', false);
      setIsSyncing(false);
    });

    const unsubExams = onSnapshot(collection(db, 'exam_records'), (snapshot) => {
      const loaded: ExamRecord[] = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as ExamRecord));
      setExamRecords(loaded);
      setLastSyncedAt(Date.now());
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'exam_records', false);
    });

    const unsubExamConfigs = onSnapshot(collection(db, 'exam_configs'), (snapshot) => {
      const loaded: ExamConfigRecord[] = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as ExamConfigRecord));
      setExamConfigs(loaded);
      setLastSyncedAt(Date.now());
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'exam_configs', false);
    });

    return () => {
      unsubWorkspace();
      unsubSchools();
      unsubClasses();
      unsubSubjects();
      unsubStudents();
      unsubStatuses();
      unsubAttendance();
      unsubAssignments();
      unsubGrades();
      unsubExams();
      unsubExamConfigs();
    };
  }, []);

  const addNotification = (title: string, message: string, type: 'info' | 'success' | 'warning' | 'update' | 'error' = 'info') => {
    const newItem: NotificationItem = {
      id: 'notif-' + Date.now() + '-' + Math.random().toString(36).substring(2, 5),
      title,
      message,
      type,
      timestamp: Date.now(),
      read: false
    };
    setNotifications(prev => [newItem, ...prev.slice(0, 49)]);
  };

  const markNotificationRead = (id: string) => {
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
  };

  const markAllNotificationsRead = () => {
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
  };

  const deleteNotification = (id: string) => {
    setNotifications(prev => prev.filter(n => n.id !== id));
  };

  const clearNotifications = () => {
    setNotifications([]);
  };

  const openNotificationModal = () => {
    setIsNotificationModalOpen(true);
  };

  const closeNotificationModal = () => {
    setIsNotificationModalOpen(false);
  };

  // Actions
  const addSchool = async (name: string, code?: string) => {
    const id = 'sch-' + Date.now();
    const newSchool: School = { id, name, code: code || '' };
    setSchools(prev => [...prev, newSchool]);
    addNotification('เพิ่มโรงเรียน', `เพิ่มโรงเรียน "${name}" เรียบร้อยแล้ว`, 'success');
    try {
      await setDoc(doc(db, 'schools', id), sanitizeForFirestore(newSchool));
    } catch (e) {
      console.error(e);
    }
  };

  const updateSchool = async (id: string, name: string, code?: string) => {
    setSchools(prev => prev.map(s => s.id === id ? { ...s, name, code: code || '' } : s));
    addNotification('แก้ไขโรงเรียน', `อัปเดตข้อมูลโรงเรียน "${name}" แล้ว`, 'update');
    try {
      await setDoc(doc(db, 'schools', id), sanitizeForFirestore({ id, name, code: code || '' }, true), { merge: true });
    } catch (e) {
      console.error(e);
    }
  };

  const deleteSchool = async (id: string) => {
    const schoolToDelete = schools.find(s => s.id === id);
    setSchools(prev => prev.filter(s => s.id !== id));
    // Also remove associated classes & students locally
    setClassRooms(prev => prev.filter(c => c.schoolId !== id));
    setStudents(prev => prev.filter(st => st.schoolId !== id));
    addNotification('ลบโรงเรียน', `ลบโรงเรียน "${schoolToDelete?.name || id}" เรียบร้อยแล้ว`, 'warning');
    try {
      await deleteDoc(doc(db, 'schools', id));
    } catch (e) {
      console.error(e);
    }
  };

  // Subject actions
  const addSubject = async (name: string, code?: string, color?: string): Promise<string> => {
    const id = 'subj-' + Date.now();
    const newSubject: Subject = {
      id,
      name,
      code: code || '',
      color: color || '#047857',
      createdAt: Date.now()
    };
    setSubjects(prev => [...prev, newSubject]);
    addNotification('เพิ่มรายวิชา', `เพิ่มรายวิชา "${name}" เรียบร้อยแล้ว`, 'success');
    try {
      await setDoc(doc(db, 'subjects', id), sanitizeForFirestore(newSubject));
    } catch (e) {
      console.error(e);
    }
    return id;
  };

  const updateSubject = async (id: string, data: Partial<Subject>) => {
    setSubjects(prev => prev.map(s => s.id === id ? { ...s, ...data } : s));
    addNotification('แก้ไขรายวิชา', `อัปเดตรายวิชา "${data.name || ''}" แล้ว`, 'update');
    try {
      await setDoc(doc(db, 'subjects', id), sanitizeForFirestore(data, true), { merge: true });
    } catch (e) {
      console.error(e);
    }
  };

  const deleteSubject = async (id: string) => {
    if (subjects.length <= 1) {
      addNotification('ไม่สามารถลบได้', 'ต้องมีรายวิชาอย่างน้อย 1 รายวิชาในระบบ', 'warning');
      return;
    }
    const target = subjects.find(s => s.id === id);
    setSubjects(prev => prev.filter(s => s.id !== id));
    addNotification('ลบรายวิชา', `ลบรายวิชา "${target?.name || id}" เรียบร้อยแล้ว`, 'warning');
    try {
      await deleteDoc(doc(db, 'subjects', id));
    } catch (e) {
      console.error(e);
    }
  };

  const addClassRoom = async (schoolId: string, name: string, gradeLevel?: string, term?: string) => {
    const id = 'cls-' + Date.now();
    const newClass: ClassRoom = {
      id,
      schoolId,
      name,
      gradeLevel: gradeLevel || '',
      term: term || '1'
    };
    setClassRooms(prev => [...prev, newClass]);
    addNotification('เพิ่มห้องเรียน', `เพิ่มห้องเรียน "${name}" สำเร็จ`, 'success');
    try {
      await setDoc(doc(db, 'classes', id), sanitizeForFirestore(newClass));
    } catch (e) {
      console.error(e);
    }
  };

  const updateClassRoom = async (id: string, name: string, schoolId: string, gradeLevel?: string) => {
    setClassRooms(prev => prev.map(c => c.id === id ? { ...c, name, schoolId, gradeLevel } : c));
    addNotification('แก้ไขห้องเรียน', `อัปเดตห้องเรียน "${name}" แล้ว`, 'update');
    try {
      await setDoc(doc(db, 'classes', id), sanitizeForFirestore({ name, schoolId, gradeLevel }, true), { merge: true });
    } catch (e) {
      console.error(e);
    }
  };

  const deleteClassRoom = async (id: string) => {
    const cls = classRooms.find(c => c.id === id);
    setClassRooms(prev => prev.filter(c => c.id !== id));
    setStudents(prev => prev.filter(st => st.classId !== id));
    addNotification('ลบห้องเรียน', `ลบห้องเรียน "${cls?.name || id}" แล้ว`, 'warning');
    try {
      await deleteDoc(doc(db, 'classes', id));
    } catch (e) {
      console.error(e);
    }
  };

  const addStudent = async (studentData: Omit<Student, 'id'>) => {
    const id = 'std-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6);
    const newStudent: Student = { id, ...studentData, createdAt: Date.now() };
    setStudents(prev => [...prev, newStudent]);
    addNotification('เพิ่มนักเรียน', `เพิ่มนักเรียน "${studentData.name}" (เลขที่ ${studentData.studentNumber}) แล้ว`, 'success');
    try {
      await setDoc(doc(db, 'students', id), sanitizeForFirestore(newStudent));
    } catch (e) {
      console.error(e);
    }
  };

  const updateStudent = async (id: string, studentData: Partial<Student>) => {
    setStudents(prev => prev.map(st => {
      if (st.id !== id) return st;
      const updated = { ...st, ...studentData };
      if (studentData.lockedStatus === undefined && 'lockedStatus' in studentData) {
        delete updated.lockedStatus;
      }
      if (studentData.representativeNote === undefined && 'representativeNote' in studentData) {
        delete updated.representativeNote;
      }
      return updated;
    }));
    addNotification('แก้ไขข้อมูลนักเรียน', `บันทึกการแก้ไขนักเรียนแล้ว`, 'update');
    try {
      await setDoc(doc(db, 'students', id), sanitizeForFirestore(studentData, true), { merge: true });
    } catch (e) {
      console.error(e);
    }
  };

  const deleteStudent = async (id: string) => {
    const st = students.find(s => s.id === id);
    setStudents(prev => prev.filter(s => s.id !== id));
    addNotification('ลบนักเรียน', `ลบรายชื่อนักเรียน "${st?.name || id}" แล้ว`, 'warning');
    try {
      await deleteDoc(doc(db, 'students', id));
    } catch (e) {
      console.error(e);
    }
  };

  const commitInBatches = async (
    ops: Array<{ col: string; id: string; data: Record<string, unknown>; merge?: boolean }>
  ) => {
    const CHUNK_SIZE = 450;
    for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
      const chunk = ops.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      for (const op of chunk) {
        const ref = doc(db, op.col, op.id);
        if (op.merge) {
          batch.set(ref, op.data, { merge: true });
        } else {
          batch.set(ref, op.data);
        }
      }
      await batch.commit();
    }
  };

  const batchAddStudents = async (
    newStudents: Omit<Student, 'id'>[],
    mode: 'skip' | 'replace' | 'duplicate',
    existingStudentsInClass: Student[]
  ) => {
    let added = 0;
    let skipped = 0;
    let replaced = 0;
    const batchOps: Array<{ col: string; id: string; data: Record<string, unknown>; merge?: boolean }> = [];

    const replacedMap = new Map<string, Student>();
    const createdList: Student[] = [];

    for (const item of newStudents) {
      const match = existingStudentsInClass.find(
        es => (es.studentCode && es.studentCode === item.studentCode) ||
              (es.studentNumber && es.studentNumber === item.studentNumber) ||
              (es.name.trim() === item.name.trim())
      );

      if (match) {
        if (mode === 'skip') {
          skipped++;
          continue;
        } else if (mode === 'replace') {
          replaced++;
          const updated = { ...match, ...item };
          batchOps.push({ col: 'students', id: match.id, data: sanitizeForFirestore(updated, true), merge: true });
          replacedMap.set(match.id, updated);
        } else {
          added++;
          const newId = 'std-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7);
          const createdStudent: Student = { id: newId, ...item, createdAt: Date.now() };
          batchOps.push({ col: 'students', id: newId, data: sanitizeForFirestore(createdStudent) });
          createdList.push(createdStudent);
        }
      } else {
        added++;
        const newId = 'std-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7);
        const createdStudent: Student = { id: newId, ...item, createdAt: Date.now() };
        batchOps.push({ col: 'students', id: newId, data: sanitizeForFirestore(createdStudent) });
        createdList.push(createdStudent);
      }
    }

    setStudents(prev => {
      const next = prev.map(s => replacedMap.get(s.id) || s);
      return [...next, ...createdList];
    });
    addNotification('นำเข้ารายชื่อนักเรียน', `นำเข้าเสร็จสิ้น: เพิ่มใหม่ ${added}, แทนที่ ${replaced}, ข้าม ${skipped} คน`, 'success');

    try {
      await commitInBatches(batchOps);
    } catch (e) {
      console.error('Batch commit failed:', e);
    }

    return { added, skipped, replaced };
  };

  const addStatus = async (statusData: Omit<AttendanceStatusConfig, 'id'>) => {
    const id = 'status-' + Date.now();
    const newStatus: AttendanceStatusConfig = { id, ...statusData, isCustom: true };
    setStatuses(prev => [...prev, newStatus]);
    addNotification('เพิ่มสถานะเช็กชื่อ', `เพิ่มสถานะ "${statusData.code}" แล้ว`, 'success');
    try {
      await setDoc(doc(db, 'statuses', id), sanitizeForFirestore(newStatus));
    } catch (e) {
      console.error(e);
    }
  };

  const updateStatus = async (id: string, statusData: Partial<AttendanceStatusConfig>) => {
    setStatuses(prev => prev.map(s => s.id === id ? { ...s, ...statusData } : s));
    const target = statuses.find(s => s.id === id);
    addNotification('แก้ไขสถานะเช็กชื่อ', `อัปเดตสถานะ "${statusData.label || statusData.code || target?.label || id}" เรียบร้อยแล้ว`, 'update');
    try {
      await setDoc(doc(db, 'statuses', id), sanitizeForFirestore(statusData, true), { merge: true });
    } catch (e) {
      console.error(e);
    }
  };

  const deleteStatus = async (id: string) => {
    if (statuses.length <= 1) {
      addNotification('ไม่สามารถลบได้', 'ต้องมีสถานะเช็กชื่ออย่างน้อย 1 รายการในระบบ', 'warning');
      return;
    }
    const st = statuses.find(s => s.id === id);
    setStatuses(prev => prev.filter(s => s.id !== id));
    addNotification('ลบสถานะ', `ลบสถานะ "${st?.label || st?.code || id}" แล้ว`, 'warning');
    try {
      await deleteDoc(doc(db, 'statuses', id));
    } catch (e) {
      console.error(e);
    }
  };

  const resetStatusesToDefault = async () => {
    setStatuses(DEFAULT_STATUSES);
    addNotification('รีเซ็ตสถานะ', 'คืนค่าสถานะเช็กชื่อมาตรฐานเริ่มต้นทั้งหมดแล้ว', 'info');
    try {
      for (const st of DEFAULT_STATUSES) {
        await setDoc(doc(db, 'statuses', st.id), sanitizeForFirestore(st));
      }
    } catch (e) {
      console.error(e);
    }
  };

  const buildAttendanceDocId = (date: string, studentId: string, subjectId?: string) => {
    if (subjectId && subjectId !== DEFAULT_SUBJECT_ID) {
      return `att_${date}_${subjectId}_${studentId}`;
    }
    return `att_${date}_${studentId}`;
  };

  const recordAttendance = async (recordData: Omit<AttendanceRecord, 'id'>) => {
    const id = buildAttendanceDocId(recordData.date, recordData.studentId, recordData.subjectId);
    const record: AttendanceRecord = { id, ...recordData };
    setAttendanceRecords(prev => {
      const idx = prev.findIndex(r => r.id === id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = record;
        return next;
      }
      return [...prev, record];
    });
    try {
      await setDoc(doc(db, 'attendance', id), sanitizeForFirestore(record, true), { merge: true });
    } catch (e) {
      console.error('Record attendance error:', e);
    }
  };

  const batchRecordAttendance = async (records: Omit<AttendanceRecord, 'id'>[]) => {
    const prepared: AttendanceRecord[] = records.map(rec => {
      const id = buildAttendanceDocId(rec.date, rec.studentId, rec.subjectId);
      return { id, ...rec };
    });

    setAttendanceRecords(prev => {
      const map = new Map<string, AttendanceRecord>();
      prev.forEach(r => map.set(r.id, r));
      prepared.forEach(r => map.set(r.id, r));
      return Array.from(map.values());
    });
    addNotification('บันทึกเช็กชื่อ', `บันทึกเช็กชื่อทั้งหมด ${records.length} รายการแล้ว`, 'success');

    try {
      await commitInBatches(
        prepared.map(record => ({
          col: 'attendance',
          id: record.id,
          data: sanitizeForFirestore(record, true),
          merge: true
        }))
      );
    } catch (e) {
      console.error('Batch attendance commit error:', e);
    }
  };

  const deleteAttendanceRecord = async (id: string) => {
    setAttendanceRecords(prev => prev.filter(r => r.id !== id));
    try {
      await deleteDoc(doc(db, 'attendance', id));
    } catch (e) {
      console.error(e);
    }
  };

  const addAssignment = async (assignmentData: Omit<ArtAssignment, 'id'>) => {
    const id = 'asgn-' + Date.now();
    const newAsgn: ArtAssignment = { id, ...assignmentData, createdAt: Date.now() };
    setAssignments(prev => [...prev, newAsgn]);
    addNotification('สร้างชิ้นงาน', `สร้างรายการชิ้นงาน "${assignmentData.title}" สำเร็จ`, 'success');
    try {
      await setDoc(doc(db, 'assignments', id), sanitizeForFirestore(newAsgn));
    } catch (e) {
      console.error(e);
    }
  };

  const updateAssignment = async (id: string, assignmentData: Partial<ArtAssignment>) => {
    setAssignments(prev => prev.map(a => a.id === id ? { ...a, ...assignmentData } : a));
    addNotification('แก้ไขชิ้นงาน', `อัปเดตชิ้นงานแล้ว`, 'update');
    try {
      await setDoc(doc(db, 'assignments', id), sanitizeForFirestore(assignmentData, true), { merge: true });
    } catch (e) {
      console.error(e);
    }
  };

  const deleteAssignment = async (id: string) => {
    const a = assignments.find(item => item.id === id);
    setAssignments(prev => prev.filter(item => item.id !== id));
    setGrades(prev => prev.filter(g => g.assignmentId !== id));
    addNotification('ลบชิ้นงาน', `ลบรายการชิ้นงาน "${a?.title || id}" แล้ว`, 'warning');
    try {
      await deleteDoc(doc(db, 'assignments', id));
    } catch (e) {
      console.error(e);
    }
  };

  const saveGrade = async (gradeData: Omit<SubmissionGrade, 'id'>, silent = false) => {
    const id = `grd_${gradeData.assignmentId}_${gradeData.studentId}`;
    const grade: SubmissionGrade = { id, ...gradeData, updatedAt: Date.now() };
    setGrades(prev => {
      const idx = prev.findIndex(g => g.id === id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = grade;
        return next;
      }
      return [...prev, grade];
    });
    if (!silent) {
      addNotification('บันทึกคะแนน/ผลงาน', `บันทึกคะแนนเรียบร้อยแล้ว`, 'success');
    }
    try {
      await setDoc(doc(db, 'grades', id), sanitizeForFirestore(grade, true), { merge: true });
    } catch (e) {
      console.error(e);
    }
  };

  const saveExamRecord = async (recordData: Omit<ExamRecord, 'id'> & { id?: string }) => {
    const id = recordData.id || buildSubjectScopedId('exam', recordData.classId, recordData.studentId, recordData.subjectId);
    const payload: Partial<ExamRecord> & { id: string; studentId: string; classId: string; schoolId: string; updatedAt: number } = {
      id,
      studentId: recordData.studentId,
      classId: recordData.classId,
      schoolId: recordData.schoolId,
      updatedAt: Date.now()
    };
    if ('subjectId' in recordData) payload.subjectId = recordData.subjectId;
    if ('subjectName' in recordData) payload.subjectName = recordData.subjectName;
    if ('midtermScore' in recordData) payload.midtermScore = recordData.midtermScore;
    if ('finalScore' in recordData) payload.finalScore = recordData.finalScore;
    if ('affectiveScore' in recordData) payload.affectiveScore = recordData.affectiveScore;
    if ('bonusScore' in recordData) payload.bonusScore = recordData.bonusScore;
    if ('note' in recordData) payload.note = recordData.note;

    setExamRecords(prev => {
      const idx = prev.findIndex(r => r.id === id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], ...payload };
        return next;
      }
      return [...prev, payload as ExamRecord];
    });

    try {
      await setDoc(doc(db, 'exam_records', id), sanitizeForFirestore(payload, true), { merge: true });
    } catch (e) {
      console.error(e);
    }
  };

  const batchSaveExamRecords = async (recordsData: (Omit<ExamRecord, 'id'> & { id?: string })[]) => {
    if (recordsData.length === 0) return;

    const formattedRecords: ExamRecord[] = recordsData.map(r => ({
      id: r.id || buildSubjectScopedId('exam', r.classId, r.studentId, r.subjectId),
      studentId: r.studentId,
      classId: r.classId,
      schoolId: r.schoolId,
      subjectId: r.subjectId,
      subjectName: r.subjectName,
      midtermScore: r.midtermScore,
      finalScore: r.finalScore,
      affectiveScore: r.affectiveScore,
      bonusScore: r.bonusScore,
      note: r.note,
      updatedAt: Date.now()
    }));

    setExamRecords(prev => {
      const map = new Map<string, ExamRecord>();
      prev.forEach(r => map.set(r.id, r));
      formattedRecords.forEach(r => {
        const existing = map.get(r.id);
        map.set(r.id, existing ? { ...existing, ...r } : r);
      });
      return Array.from(map.values());
    });

    addNotification('บันทึกคะแนนสอบ', `บันทึกคะแนนสอบ ${formattedRecords.length} รายการแล้ว`, 'success');

    try {
      await commitInBatches(
        formattedRecords.map(r => ({
          col: 'exam_records',
          id: r.id,
          data: sanitizeForFirestore(r, true),
          merge: true
        }))
      );
    } catch (e) {
      console.error(e);
    }
  };

  const saveExamConfig = async (classId: string, subjectId: string | undefined, config: ExamConfig) => {
    if (!classId) return;
    const cfgKey = getSubjectStorageSuffix(classId, subjectId);
    const id = `cfg_${cfgKey}`;
    const record: ExamConfigRecord = {
      id,
      classId,
      subjectId: subjectId || DEFAULT_SUBJECT_ID,
      midtermMax: config.midtermMax,
      finalMax: config.finalMax,
      affectiveMax: config.affectiveMax,
      updatedAt: Date.now()
    };

    setExamConfigs(prev => {
      const idx = prev.findIndex(c => c.id === id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = record;
        return next;
      }
      return [...prev, record];
    });

    try {
      localStorage.setItem(`artroll_exam_cfg_${cfgKey}_midterm`, String(config.midtermMax));
      localStorage.setItem(`artroll_exam_cfg_${cfgKey}_final`, String(config.finalMax));
      localStorage.setItem(`artroll_exam_cfg_${cfgKey}_affective`, String(config.affectiveMax));
    } catch {
      // Ignore storage quota errors
    }

    try {
      await setDoc(doc(db, 'exam_configs', id), sanitizeForFirestore(record, true), { merge: true });
    } catch (e) {
      console.error('Save exam_config error:', e);
    }
  };

  return (
    <AppContext.Provider
      value={{
        schools: orderedSchools,
        classRooms: orderedClassRooms,
        subjects,
        students,
        statuses,
        attendanceRecords,
        assignments,
        grades,
        examRecords,
        examConfigs,
        notifications,
        isNotificationModalOpen,
        setIsNotificationModalOpen,
        openNotificationModal,
        closeNotificationModal,
        isOnline,
        isSyncing,
        lastSyncedAt,
        selectedSchoolId,
        selectedClassId,
        selectedSubjectId,
        selectedDate,
        setSelectedSchoolId: handleSetSelectedSchoolId,
        setSelectedClassId: handleSetSelectedClassId,
        setSelectedSubjectId: handleSetSelectedSubjectId,
        setSelectedDate,
        addSchool,
        updateSchool,
        deleteSchool,
        addSubject,
        updateSubject,
        deleteSubject,
        addClassRoom,
        updateClassRoom,
        deleteClassRoom,
        addStudent,
        updateStudent,
        deleteStudent,
        batchAddStudents,
        addStatus,
        updateStatus,
        deleteStatus,
        resetStatusesToDefault,
        recordAttendance,
        batchRecordAttendance,
        deleteAttendanceRecord,
        addAssignment,
        updateAssignment,
        deleteAssignment,
        saveGrade,
        saveExamRecord,
        batchSaveExamRecords,
        saveExamConfig,
        addNotification,
        markNotificationRead,
        markAllNotificationsRead,
        deleteNotification,
        clearNotifications
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
