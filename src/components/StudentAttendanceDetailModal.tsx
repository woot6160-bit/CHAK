import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { Student, AttendanceRecord, AttendanceStatusConfig } from '../types';
import {
  X,
  User,
  Calendar,
  Clock,
  Printer,
  FileSpreadsheet,
  CheckCircle2,
  Filter,
  Layers,
  Sparkles
} from 'lucide-react';
import * as XLSX from 'xlsx';

interface StudentAttendanceDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  student: Student | null;
  records: AttendanceRecord[];
  statuses: AttendanceStatusConfig[];
  schoolName?: string;
  className?: string;
  startDate?: string;
  endDate?: string;
}

export const StudentAttendanceDetailModal: React.FC<StudentAttendanceDetailModalProps> = ({
  isOpen,
  onClose,
  student,
  records,
  statuses,
  schoolName = '-',
  className = '-',
  startDate,
  endDate
}) => {
  const [filterStatus, setFilterStatus] = useState<string>('all');

  // Filter records specifically for this student and optional date range
  const studentRecords = useMemo(() => {
    if (!student) return [];
    return records
      .filter(r => {
        if (r.studentId !== student.id) return false;
        if (startDate && r.date < startDate) return false;
        if (endDate && r.date > endDate) return false;
        return true;
      })
      .sort((a, b) => (b.date > a.date ? 1 : -1));
  }, [records, student, startDate, endDate]);

  // Dynamic counts for each status
  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    statuses.forEach(s => {
      counts[s.code] = 0;
    });
    studentRecords.forEach(r => {
      counts[r.status] = (counts[r.status] || 0) + 1;
    });
    return counts;
  }, [statuses, studentRecords]);

  // Overall attendance rate (มา, ซ้อม, On Hand)
  const totalDays = studentRecords.length;
  const presentDays = (statusCounts['มา'] || 0) + (statusCounts['ซ้อม'] || 0) + (statusCounts['On Hand'] || 0);
  const attendanceRate = totalDays > 0 ? Math.round((presentDays / totalDays) * 100) : 0;

  // Filtered by selected status
  const displayedRecords = useMemo(() => {
    if (filterStatus === 'all') return studentRecords;
    return studentRecords.filter(r => r.status === filterStatus);
  }, [studentRecords, filterStatus]);

  const handleExportStudentExcel = () => {
    if (!student) return;
    const rows = studentRecords.map(r => {
      const stObj = statuses.find(s => s.code === r.status);
      return {
        'วันที่': r.date,
        'เวลาที่บันทึก': r.timestamp || '-',
        'สถานะเช็กชื่อ': r.status,
        'ความหมาย': stObj?.label || r.status,
        'หมายเหตุ': r.note || '-'
      };
    });

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'ประวัติการเข้าเรียน');
    XLSX.writeFile(wb, `ArtRoll_Attendance_${student.studentNumber}_${student.name}.xlsx`);
  };

  const handlePrintStudent = () => {
    try {
      // Build standalone clean HTML document to bypass iframe sandbox restrictions
      const statusPillsHtml = statuses.map(st => {
        const c = statusCounts[st.code] || 0;
        return `<span style="display:inline-block;padding:3px 8px;margin:2px;border:1px solid #d1d5db;border-radius:6px;font-size:11px;background:#f3f4f6;"><strong>${st.code}</strong> (${st.label}): ${c} วัน</span>`;
      }).join(' ');

      const rowsHtml = displayedRecords.map((r, i) => {
        const stObj = statuses.find(s => s.code === r.status);
        const bg = i % 2 === 0 ? '#ffffff' : '#f9fafb';
        return `
          <tr style="background:${bg};">
            <td style="border:1px solid #9ca3af;padding:6px 8px;text-align:center;">${i + 1}</td>
            <td style="border:1px solid #9ca3af;padding:6px 8px;font-weight:600;">${r.date}</td>
            <td style="border:1px solid #9ca3af;padding:6px 8px;font-family:monospace;font-size:11px;">${r.timestamp || '-'}</td>
            <td style="border:1px solid #9ca3af;padding:6px 8px;text-align:center;font-weight:700;">${r.status}</td>
            <td style="border:1px solid #9ca3af;padding:6px 8px;">${stObj?.label || r.status}</td>
            <td style="border:1px solid #9ca3af;padding:6px 8px;color:#4b5563;">${r.note || '-'}</td>
          </tr>
        `;
      }).join('');

      const cleanHtml = `
        <!DOCTYPE html>
        <html lang="th">
        <head>
          <meta charset="UTF-8">
          <title>ประวัติการเข้าเรียน - ${student.name}</title>
          <style>
            @page { size: A4 portrait; margin: 12mm 15mm; }
            * { box-sizing: border-box; font-family: 'Sarabun', 'Prompt', -apple-system, BlinkMacSystemFont, sans-serif; color: #111827; }
            body { margin: 0; padding: 15px; background: #ffffff; font-size: 12px; }
            .header { text-align: center; border-bottom: 2px solid #1f2937; padding-bottom: 10px; margin-bottom: 12px; }
            .header h1 { margin: 0 0 4px 0; font-size: 18px; }
            .header p { margin: 2px 0; font-size: 12px; color: #374151; }
            .info-box { background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px; padding: 10px 14px; margin-bottom: 14px; }
            table { width: 100%; border-collapse: collapse; margin-top: 10px; }
            th { background: #111827; color: #ffffff; border: 1px solid #374151; padding: 6px 8px; font-size: 11px; }
            .sigs { margin-top: 35px; display: flex; justify-content: space-around; text-align: center; font-size: 11px; }
            .sig-line { width: 180px; border-bottom: 1px solid #9ca3af; margin: 0 auto 6px auto; }
          </style>
        </head>
        <body>
          <div class="header">
            <h1>รายงานประวัติเวลาเรียนรายบุคคล (ทุกสถานะ)</h1>
            <p>โรงเรียน ${schoolName} | ห้องเรียน ${className}</p>
            <p>ช่วงเวลา: ${startDate} ถึง ${endDate}</p>
          </div>
          <div class="info-box">
            <p style="margin:2px 0;"><strong>ชื่อ-นามสกุล:</strong> ${student.name} &nbsp;&nbsp;|&nbsp;&nbsp; <strong>เลขที่:</strong> ${student.studentNumber} &nbsp;&nbsp;|&nbsp;&nbsp; <strong>รหัส:</strong> ${student.studentCode || '-'}</p>
            <p style="margin:4px 0 2px 0;"><strong>อัตราการเข้าเรียน:</strong> <span style="color:#047857;font-weight:700;">${attendanceRate}%</span> (${presentDays}/${totalDays} วันที่ทำการบันทึก)</p>
            <div style="margin-top:6px;">${statusPillsHtml}</div>
          </div>
          <table>
            <thead>
              <tr>
                <th style="width:35px;">ลำดับ</th>
                <th style="width:90px;">วันที่</th>
                <th style="width:80px;">เวลา</th>
                <th style="width:60px;">สถานะ</th>
                <th>คำอธิบาย</th>
                <th>หมายเหตุ</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml}
            </tbody>
          </table>
          <div class="sigs">
            <div>
              <div class="sig-line"></div>
              <p>ครูผู้สอนวิชาศิลปะ</p>
            </div>
            <div>
              <div class="sig-line"></div>
              <p>ผู้ปกครองนักเรียน</p>
            </div>
          </div>
          <script>
            window.onload = function() { setTimeout(function() { window.print(); }, 250); };
          </script>
        </body>
        </html>
      `;

      const blob = new Blob([cleanHtml], { type: 'text/html;charset=utf-8' });
      const blobUrl = URL.createObjectURL(blob);
      const w = window.open(blobUrl, '_blank');
      if (!w) {
        window.print();
      }
    } catch (e) {
      console.warn('Fallback to direct print:', e);
      window.print();
    }
  };

  if (typeof document === 'undefined' || !isOpen || !student) return null;

  return createPortal(
    <AnimatePresence>
      <div
        className="fixed inset-0 z-[10000] flex items-center justify-center p-2 sm:p-4 md:p-6 bg-black/80 backdrop-blur-md animate-in fade-in duration-150 overflow-y-auto"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          transition={{ duration: 0.2 }}
          className="bg-[#041c14] border-2 border-[#d4af37]/45 rounded-3xl w-full max-w-3xl shadow-[0_25px_70px_rgba(0,0,0,0.95)] text-[#fcfbf7] max-h-[92vh] flex flex-col relative my-auto overflow-hidden"
        >
          {/* Header */}
          <div className="p-4 sm:p-5 border-b border-[#d4af37]/25 bg-gradient-to-r from-[#03150e] via-[#05291b] to-[#03150e] flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-[#d4af37]/20 border border-[#d4af37]/40 flex items-center justify-center text-[#d4af37] shadow-inner shrink-0">
                <User className="w-6 h-6 text-[#f3d375]" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2 py-0.5 rounded-lg bg-[#d4af37]/20 border border-[#d4af37]/40 text-[#f3d375] font-black text-xs">
                    เลขที่ {student.studentNumber}
                  </span>
                  <h3 className="font-black text-base sm:text-lg text-white">
                    {student.name}
                  </h3>
                  {student.studentCode && (
                    <span className="text-xs text-gray-400 font-mono">
                      ({student.studentCode})
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#d4af37]/80 mt-0.5">
                  โรงเรียน: <strong className="text-white">{schoolName}</strong> | ห้องเรียน: <strong className="text-white">{className}</strong>
                </p>
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-2 rounded-xl text-gray-400 hover:text-white hover:bg-white/10 transition-all cursor-pointer"
              title="ปิดหน้าต่าง"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body Content */}
          <div className="p-4 sm:p-6 overflow-y-auto space-y-5 flex-1">
            {/* Status Summary Pill Cards */}
            <div>
              <div className="flex items-center justify-between mb-2.5">
                <span className="text-xs font-bold text-[#d4af37] flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5" /> สรุปจำนวนวันตามสถานะ (มีทุกสถานะที่ได้เช็ก)
                </span>
                <span className="text-xs text-emerald-400 font-bold">
                  อัตราเข้าเรียน: {attendanceRate}% ({presentDays}/{totalDays} วัน)
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-2.5">
                {statuses.map(st => {
                  const count = statusCounts[st.code] || 0;
                  const isSelected = filterStatus === st.code;

                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setFilterStatus(isSelected ? 'all' : st.code)}
                      className={`p-2.5 rounded-2xl border text-left transition-all cursor-pointer relative overflow-hidden flex flex-col justify-between ${
                        isSelected
                          ? 'ring-2 ring-[#d4af37] shadow-[0_0_12px_rgba(212,175,55,0.4)]'
                          : 'hover:border-[#d4af37]/50'
                      } ${st.bgColor}`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold truncate">{st.label}</span>
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: st.color }}
                        />
                      </div>
                      <div className="mt-1.5 flex items-baseline justify-between">
                        <span className="text-xl sm:text-2xl font-black">{count}</span>
                        <span className="text-[11px] opacity-80">วัน</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Filter and Actions Bar */}
            <div className="flex items-center justify-between flex-wrap gap-2 pt-2 border-t border-[#d4af37]/20">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs text-gray-300 font-semibold flex items-center gap-1">
                  <Filter className="w-3.5 h-3.5 text-[#d4af37]" /> ตัวกรองสถานะ:
                </span>
                <button
                  onClick={() => setFilterStatus('all')}
                  className={`px-3 py-1 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                    filterStatus === 'all'
                      ? 'bg-[#d4af37] text-[#02130c] border-[#d4af37]'
                      : 'bg-white/5 text-gray-300 border-white/10 hover:border-[#d4af37]/50'
                  }`}
                >
                  ทั้งหมด ({studentRecords.length})
                </button>
                {statuses.map(st => (
                  <button
                    key={st.id}
                    onClick={() => setFilterStatus(st.code)}
                    className={`px-2.5 py-1 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                      filterStatus === st.code
                        ? 'ring-2 ring-white font-bold'
                        : 'opacity-70 hover:opacity-100'
                    } ${st.bgColor}`}
                  >
                    {st.code}: {statusCounts[st.code] || 0}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportStudentExcel}
                  className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-white border border-white/20 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" /> Excel
                </button>
                <button
                  type="button"
                  onClick={handlePrintStudent}
                  className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#d4af37] to-[#e5c158] text-[#02130c] text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" /> พิมพ์
                </button>
              </div>
            </div>

            {/* Attendance Record History Table */}
            <div className="border border-[#d4af37]/25 rounded-2xl overflow-hidden bg-[#02120a]/60">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="bg-[#021810] border-b border-[#d4af37]/25 text-[#d4af37] font-bold">
                      <th className="py-2.5 px-3">วันที่</th>
                      <th className="py-2.5 px-3">เวลาที่เช็ก</th>
                      <th className="py-2.5 px-3 text-center">สถานะ</th>
                      <th className="py-2.5 px-3">คำอธิบาย</th>
                      <th className="py-2.5 px-3">หมายเหตุ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {displayedRecords.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-gray-400">
                          ไม่มีข้อมูลการเช็กชื่อสำหรับเงื่อนไขนี้
                        </td>
                      </tr>
                    ) : (
                      displayedRecords.map(r => {
                        const stObj = statuses.find(s => s.code === r.status);
                        return (
                          <tr key={r.id} className="hover:bg-white/[0.03] transition-colors">
                            <td className="py-2 px-3 font-semibold text-white flex items-center gap-1.5">
                              <Calendar className="w-3.5 h-3.5 text-[#d4af37]" />
                              {r.date}
                            </td>
                            <td className="py-2 px-3 text-gray-300 font-mono text-xs">
                              {r.timestamp || '-'}
                            </td>
                            <td className="py-2 px-3 text-center">
                              <span
                                className={`inline-block px-2.5 py-0.5 rounded-lg text-xs font-black border ${
                                  stObj?.bgColor || 'bg-gray-800 text-gray-300 border-gray-700'
                                }`}
                              >
                                {r.status}
                              </span>
                            </td>
                            <td className="py-2 px-3 text-gray-300 text-xs">
                              {stObj?.label || r.status}
                            </td>
                            <td className="py-2 px-3 text-gray-400 text-xs">
                              {r.note || '-'}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="p-3 sm:p-4 border-t border-[#d4af37]/20 bg-[#02140d] flex items-center justify-between text-xs text-gray-400 shrink-0">
            <span>
              บันทึกทั้งหมด {studentRecords.length} วัน | แสดงอยู่ {displayedRecords.length} วัน
            </span>
            <button
              onClick={onClose}
              className="px-4 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold transition-all cursor-pointer"
            >
              ปิด
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  );
};
