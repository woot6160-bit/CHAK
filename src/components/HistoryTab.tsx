import React, { useMemo, useState } from 'react';
import { useApp, DEFAULT_SUBJECT_ID } from '../context/AppContext';
import {
  History,
  Calendar,
  Clock,
  Search,
  Trash2,
  BookOpen
} from 'lucide-react';

export const HistoryTab: React.FC = () => {
  const {
    attendanceRecords,
    students,
    statuses,
    subjects,
    selectedSchoolId,
    selectedClassId,
    deleteAttendanceRecord
  } = useApp();

  const [filterDate, setFilterDate] = useState<string>('');
  const [filterSubject, setFilterSubject] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState<string>('');

  const classRecords = useMemo(() => {
    return attendanceRecords.filter(r => {
      if (r.schoolId !== selectedSchoolId || r.classId !== selectedClassId) return false;
      if (filterSubject !== 'all') {
        const isPrimary = filterSubject === DEFAULT_SUBJECT_ID || (!subjects.some(s => s.id === DEFAULT_SUBJECT_ID) && filterSubject === subjects[0]?.id);
        if (r.subjectId) return r.subjectId === filterSubject;
        return isPrimary;
      }
      return true;
    });
  }, [attendanceRecords, selectedSchoolId, selectedClassId, filterSubject, subjects]);

  const groupedByDate = useMemo(() => {
    const map = new Map<string, typeof classRecords>();

    classRecords.forEach(rec => {
      const existing = map.get(rec.date) || [];
      existing.push(rec);
      map.set(rec.date, existing);
    });

    const sortedDates = Array.from(map.keys()).sort((a, b) => (b > a ? 1 : -1));

    return sortedDates.map(date => {
      const records = map.get(date) || [];

      const counts: Record<string, number> = {};
      records.forEach(r => {
        counts[r.status] = (counts[r.status] || 0) + 1;
      });

      return {
        date,
        records,
        counts,
        totalChecked: records.length
      };
    });
  }, [classRecords]);

  const filteredGroups = useMemo(() => {
    return groupedByDate.filter(group => {
      if (filterDate && group.date !== filterDate) return false;

      if (filterStatus !== 'all') {
        const hasStatus = group.records.some(r => r.status === filterStatus);
        if (!hasStatus) return false;
      }

      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase();
        const matchesStudent = group.records.some(r => {
          const student = students.find(s => s.id === r.studentId);
          return (
            (student?.name && student.name.toLowerCase().includes(term)) ||
            (student?.studentNumber && String(student.studentNumber).includes(term)) ||
            (student?.studentCode && String(student.studentCode).includes(term))
          );
        });
        if (!matchesStudent) return false;
      }

      return true;
    });
  }, [groupedByDate, filterDate, filterStatus, searchTerm, students]);

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* History Header & Filters */}
      <div className="starry-canvas-card rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#e8e2d2]">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-[#faf5e6] border border-[#dec98b] text-[#9a7418]">
              <History className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-[#0f291e] flex items-center gap-2">
                ประวัติการเช็กชื่อย้อนหลัง
                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[#065f46] tabular-nums">
                  {groupedByDate.length} วัน
                </span>
              </h2>
              <p className="text-xs text-[#5c6860] mt-0.5">
                ตรวจสอบบันทึกเวลาเข้าเรียนรายวัน แก้ไข หรือลบบันทึกประวัติ
              </p>
            </div>
          </div>
        </div>

        {/* Filter controls */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-bold text-[#8f6d18] mb-1">เลือกวันที่:</label>
            <input
              type="date"
              value={filterDate}
              onChange={(e) => setFilterDate(e.target.value)}
              className="w-full frosted-input rounded-xl px-3 py-2 text-xs outline-none cursor-pointer"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#8f6d18] mb-1">กรองรายวิชา:</label>
            <select
              value={filterSubject}
              onChange={(e) => setFilterSubject(e.target.value)}
              className="w-full frosted-input rounded-xl px-3 py-2 text-xs outline-none cursor-pointer"
            >
              <option value="all" className="bg-white text-[#0f291e]">ทุกรายวิชา</option>
              {subjects.map(subj => (
                <option key={subj.id} value={subj.id} className="bg-white text-[#0f291e]">
                  {subj.code ? `${subj.code} ${subj.name}` : subj.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#065f46] mb-1">กรองสถานะ:</label>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="w-full frosted-input rounded-xl px-3 py-2 text-xs outline-none cursor-pointer"
            >
              <option value="all" className="bg-white text-[#0f291e]">ทุกสถานะ</option>
              {statuses.map(st => (
                <option key={st.id} value={st.code} className="bg-white text-[#0f291e]">{st.code} ({st.label})</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#8f6d18] mb-1">ค้นหานักเรียน:</label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#9a7418] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="ชื่อ หรือเลขที่..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full frosted-input rounded-xl pl-9 pr-3 py-2 text-xs outline-none"
              />
            </div>
          </div>
        </div>
      </div>

      {/* History Timeline Lists */}
      {filteredGroups.length === 0 ? (
        <div className="starry-canvas-card rounded-3xl p-8 sm:p-12 text-center">
          <History className="w-10 h-10 text-[#c9a227]/60 mx-auto mb-3" />
          <h3 className="text-base font-bold text-[#0f291e]">ไม่พบบันทึกประวัติการเช็กชื่อ</h3>
          <p className="text-xs text-[#6b7770] mt-1">
            ลองปรับเปลี่ยนวันที่หรือเงื่อนไขการค้นหา
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredGroups.map(group => (
            <div
              key={group.date}
              className="starry-canvas-card rounded-3xl p-5 sm:p-6 space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#e8e2d2]">
                <div className="flex items-center gap-2.5">
                  <Calendar className="w-4 h-4 text-[#9a7418]" />
                  <span className="font-extrabold text-sm sm:text-base text-[#0f291e] font-mono tabular-nums">
                    วันที่ {group.date}
                  </span>
                  <span className="text-xs text-[#6b7770] tabular-nums">
                    (เช็กแล้ว {group.totalChecked} คน)
                  </span>
                </div>

                {/* Status distribution badges */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {statuses.map(st => {
                    const count = group.counts[st.code] || 0;
                    if (count === 0) return null;
                    return (
                      <span
                        key={st.id}
                        className="px-2.5 py-1 rounded-xl text-[11px] font-bold border flex items-center gap-1.5 tabular-nums"
                        style={{
                          backgroundColor: `${st.color}14`,
                          borderColor: `${st.color}45`,
                          color: st.color
                        }}
                      >
                        <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: st.color }} />
                        <span>{st.code}: {count}</span>
                      </span>
                    );
                  })}
                </div>
              </div>

              {/* Student record items */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 pt-1">
                {group.records.map(rec => {
                  const student = students.find(s => s.id === rec.studentId);
                  const statusObj = statuses.find(s => s.code === rec.status);

                  return (
                    <div
                      key={rec.id}
                      className="p-3 rounded-2xl bg-[#faf9f5] border border-[#e6e0d0] hover:border-[#c9a227] transition-all flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-7 h-7 rounded-lg bg-white text-xs font-bold text-[#8f6d18] flex items-center justify-center font-mono border border-[#dec98b] shrink-0 tabular-nums">
                          {student?.studentNumber || '-'}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold text-[#0f291e] truncate">{student?.name || 'ไม่พบข้อมูลนักเรียน'}</p>
                          <div className="flex items-center gap-2 flex-wrap mt-0.5">
                            {rec.checkInTime && (
                              <span className="text-[10px] text-[#6b7770] flex items-center gap-1 tabular-nums">
                                <Clock className="w-2.5 h-2.5 text-[#059669]" /> {rec.checkInTime}
                              </span>
                            )}
                            {(rec.subjectName || rec.subjectId) && (
                              <span className="text-[10px] text-[#8f6d18] font-semibold flex items-center gap-1 truncate max-w-[140px]">
                                <BookOpen className="w-2.5 h-2.5 shrink-0" />
                                {rec.subjectName || subjects.find(s => s.id === rec.subjectId)?.name || ''}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <span
                          className="px-2.5 py-1 rounded-xl text-xs font-bold border"
                          style={
                            statusObj
                              ? {
                                  backgroundColor: `${statusObj.color}16`,
                                  borderColor: `${statusObj.color}50`,
                                  color: statusObj.color
                                }
                              : {
                                  backgroundColor: '#f3f4f6',
                                  borderColor: '#d1d5db',
                                  color: '#374151'
                                }
                          }
                        >
                          {rec.status}
                        </span>

                        <button
                          onClick={async () => {
                            await deleteAttendanceRecord(rec.id);
                          }}
                          className="p-1.5 rounded-lg text-[#6b7770] hover:text-rose-600 hover:bg-rose-50 transition-all cursor-pointer active:scale-90"
                          title="ลบบันทึกนี้"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
