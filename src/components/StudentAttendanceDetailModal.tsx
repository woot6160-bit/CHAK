import React, { useMemo, useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { useApp } from '../context/AppContext';
import { Student, AttendanceRecord, AttendanceStatusConfig } from '../types';
import { formatThaiSlashDate } from '../utils/dateUtils';
import { exportElementToPdf } from '../utils/pdfExport';
import {
  X,
  User,
  Calendar,
  Printer,
  FileSpreadsheet,
  Filter,
  Layers,
  FileText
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

const formatCheckInTime = (r: AttendanceRecord): string => {
  if (r.checkInTime) return r.checkInTime;
  if (r.timestamp) {
    try {
      return new Date(r.timestamp).toLocaleTimeString('th-TH', {
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return '-';
    }
  }
  return '-';
};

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
  const { addNotification } = useApp();
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const printableRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setFilterStatus('all');
  }, [student?.id]);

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

  const totalDays = studentRecords.length;
  const presentDays = (statusCounts['มา'] || 0) + (statusCounts['ซ้อม'] || 0) + (statusCounts['On Hand'] || 0);
  const attendanceRate = totalDays > 0 ? Math.round((presentDays / totalDays) * 100) : 0;

  const displayedRecords = useMemo(() => {
    if (filterStatus === 'all') return studentRecords;
    if (filterStatus === 'absent_only') {
      return studentRecords.filter(r => r.status !== 'มา' && r.status !== 'ซ้อม' && r.status !== 'On Hand');
    }
    return studentRecords.filter(r => r.status === filterStatus);
  }, [studentRecords, filterStatus]);

  const handleExportStudentExcel = () => {
    if (!student) return;
    const rows = studentRecords.map(r => {
      const stObj = statuses.find(s => s.code === r.status);
      return {
        'วันที่ (วัน/ด./ป.)': formatThaiSlashDate(r.date),
        'วันที่ (YYYY-MM-DD)': r.date,
        'เวลาที่บันทึก': formatCheckInTime(r),
        'สถานะเช็กชื่อ': r.status,
        'ความหมาย': stObj?.label || r.status,
        'หมายเหตุ': r.note || '-'
      };
    });

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'ประวัติการเข้าเรียน');
    const fileName = `ArtRoll_Attendance_${student.studentNumber}_${student.name}.xlsx`;
    XLSX.writeFile(wb, fileName);
    addNotification('ส่งออก Excel สำเร็จ', `ดาวน์โหลดไฟล์ ${fileName} เรียบร้อยแล้ว`, 'success');
  };

  const handleExportStudentPdf = async () => {
    if (!student || !printableRef.current) return;
    try {
      setIsExportingPdf(true);
      addNotification('กำลังสร้าง PDF', 'กำลังประมวลผลประวัติเวลาเรียนสำหรับดาวน์โหลด...', 'info');

      printableRef.current.style.display = 'block';
      printableRef.current.classList.remove('hidden');

      const fileName = `ArtRoll_Attendance_${student.studentNumber}_${student.name}.pdf`;
      await exportElementToPdf(printableRef.current, {
        orientation: 'portrait',
        filename: fileName,
        title: `ประวัติการเข้าเรียน - ${student.name}`,
        subtitle: `โรงเรียน ${schoolName} | ห้องเรียน ${className}`
      });

      printableRef.current.style.display = 'none';
      printableRef.current.classList.add('hidden');
      addNotification('ส่งออก PDF สำเร็จ', `ดาวน์โหลดไฟล์ ${fileName} เรียบร้อยแล้ว`, 'success');
    } catch (error) {
      console.error('Export Student PDF error:', error);
      if (printableRef.current) {
        printableRef.current.style.display = 'none';
        printableRef.current.classList.add('hidden');
      }
      addNotification('สร้าง PDF ล้มเหลว', 'กำลังเปิดหน้าต่างพิมพ์เอกสารแทน...', 'error');
      handlePrintStudent();
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handlePrintStudent = () => {
    if (!student) return;
    try {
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
            <td style="border:1px solid #9ca3af;padding:6px 8px;font-weight:700;">${formatThaiSlashDate(r.date)} <span style="font-size:10px;color:#6b7280;font-weight:normal;">(${r.date})</span></td>
            <td style="border:1px solid #9ca3af;padding:6px 8px;font-family:monospace;font-size:11px;">${formatCheckInTime(r)}</td>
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
            <p>ช่วงเวลา: ${startDate ? formatThaiSlashDate(startDate) : '-'} ถึง ${endDate ? formatThaiSlashDate(endDate) : '-'}</p>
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
                <th style="width:110px;">วันที่ (วัน/ด./ป.)</th>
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
        </body>
        </html>
      `;

      const iframe = document.createElement('iframe');
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '0';
      iframe.style.height = '0';
      iframe.style.border = '0';
      iframe.style.visibility = 'hidden';
      document.body.appendChild(iframe);

      const cleanup = () => {
        window.setTimeout(() => {
          if (iframe.parentNode) {
            iframe.parentNode.removeChild(iframe);
          }
        }, 1000);
      };

      const doc = iframe.contentDocument || iframe.contentWindow?.document;
      if (!doc || !iframe.contentWindow) {
        cleanup();
        window.print();
        return;
      }

      doc.open();
      doc.write(cleanHtml);
      doc.close();

      window.setTimeout(() => {
        try {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
        } catch {
          window.print();
        } finally {
          cleanup();
        }
      }, 250);
    } catch (e) {
      console.warn('Fallback to direct print:', e);
      window.print();
    }
  };

  if (typeof document === 'undefined' || !isOpen || !student) return null;

  return createPortal(
    <AnimatePresence>
      <div
        className="fixed inset-0 z-[10000] flex items-center justify-center p-2 sm:p-4 md:p-6 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-150 overflow-y-auto"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 12 }}
          transition={{ duration: 0.2 }}
          className="bg-white border border-[#dec98b] rounded-3xl w-full max-w-3xl shadow-[0_24px_70px_rgba(15,41,30,0.2)] text-[#14201b] max-h-[92vh] flex flex-col relative my-auto overflow-hidden"
        >
          {/* Header */}
          <div className="p-4 sm:p-5 border-b border-[#e8e2d2] bg-white flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-[#faf5e6] border border-[#dec98b] flex items-center justify-center text-[#9a7418] shrink-0">
                <User className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2 py-0.5 rounded-lg bg-[#faf5e6] border border-[#dec98b] text-[#8f6d18] font-black text-xs tabular-nums">
                    เลขที่ {student.studentNumber}
                  </span>
                  <h3 className="font-extrabold text-base sm:text-lg text-[#0f291e]">
                    {student.name}
                  </h3>
                  {student.studentCode && (
                    <span className="text-xs text-[#6b7770] font-mono">
                      ({student.studentCode})
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#5c6860] mt-0.5">
                  โรงเรียน: <strong className="text-[#0f291e]">{schoolName}</strong> | ห้องเรียน: <strong className="text-[#065f46]">{className}</strong>
                </p>
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-2 rounded-xl text-[#5c6860] hover:text-[#0f291e] hover:bg-[#faf9f5] transition-all cursor-pointer"
              title="ปิดหน้าต่าง"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body Content */}
          <div className="p-4 sm:p-6 overflow-y-auto space-y-5 flex-1">
            {/* Status Summary Pill Cards */}
            <div>
              <div className="flex items-center justify-between mb-2.5 flex-wrap gap-2">
                <span className="text-xs font-bold text-[#8f6d18] flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5" /> สรุปจำนวนวันตามสถานะ (มีทุกสถานะที่ได้เช็ก)
                </span>
                <span className="text-xs text-[#047857] font-bold tabular-nums">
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
                        isSelected ? 'ring-2 ring-[#b08826] shadow-sm' : 'hover:brightness-95'
                      }`}
                      style={{
                        backgroundColor: `${st.color}12`,
                        borderColor: `${st.color}45`,
                        color: st.color
                      }}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold truncate">{st.label}</span>
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: st.color }}
                        />
                      </div>
                      <div className="mt-1.5 flex items-baseline justify-between">
                        <span className="text-xl sm:text-2xl font-black tabular-nums">{count}</span>
                        <span className="text-[11px] opacity-80">วัน</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Filter and Actions Bar */}
            <div className="flex items-center justify-between flex-wrap gap-2 pt-3 border-t border-[#e8e2d2]">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs text-[#5c6860] font-semibold flex items-center gap-1">
                  <Filter className="w-3.5 h-3.5 text-[#9a7418]" /> ตัวกรองสถานะ:
                </span>
                <button
                  onClick={() => setFilterStatus('all')}
                  className={`px-3 py-1 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                    filterStatus === 'all'
                      ? 'bg-[#064e3b] text-white border-[#064e3b]'
                      : 'bg-[#faf9f5] text-[#5c6860] border-[#dfd7c2] hover:border-[#b08826]'
                  }`}
                >
                  ทั้งหมด ({studentRecords.length})
                </button>
                <button
                  onClick={() => setFilterStatus(filterStatus === 'absent_only' ? 'all' : 'absent_only')}
                  className={`px-3 py-1 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                    filterStatus === 'absent_only'
                      ? 'bg-rose-600 text-white border-rose-600 shadow-xs font-black'
                      : 'bg-rose-50 text-rose-700 border-rose-200 hover:border-rose-400'
                  }`}
                  title="กรองเฉพาะวันที่ไม่มาเรียน (ขาด / ลา / สาย / ป่วย)"
                >
                  🚫 เฉพาะวันที่ไม่มาเรียน ({totalDays - presentDays})
                </button>
                {statuses.map(st => (
                  <button
                    key={st.id}
                    onClick={() => setFilterStatus(st.code)}
                    className={`px-2.5 py-1 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                      filterStatus === st.code
                        ? 'ring-2 ring-[#0f291e]/30 shadow-xs'
                        : 'opacity-80 hover:opacity-100'
                    }`}
                    style={{
                      backgroundColor: `${st.color}14`,
                      borderColor: `${st.color}45`,
                      color: st.color
                    }}
                  >
                    {st.code}: {statusCounts[st.code] || 0}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={handleExportStudentExcel}
                  className="px-2.5 sm:px-3 py-1.5 rounded-xl bg-[#faf9f5] hover:bg-[#f2ede0] text-[#0f291e] border border-[#dfd7c2] text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
                  title="ส่งออกประวัติเป็นไฟล์ Excel"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-[#059669]" /> Excel
                </button>
                <button
                  type="button"
                  disabled={isExportingPdf}
                  onClick={handleExportStudentPdf}
                  className="px-2.5 sm:px-3 py-1.5 rounded-xl bg-[#faf5e6] hover:bg-[#f2e7c8] text-[#8f6d18] border border-[#dec98b] text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer active:scale-95 disabled:opacity-50"
                  title="ดาวน์โหลดประวัติเป็นไฟล์ PDF"
                >
                  <FileText className="w-3.5 h-3.5 text-[#9a7418]" />
                  {isExportingPdf ? 'สร้าง PDF...' : 'PDF'}
                </button>
                <button
                  type="button"
                  onClick={handlePrintStudent}
                  className="luxury-btn-gold px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
                  title="พิมพ์เอกสาร A4"
                >
                  <Printer className="w-3.5 h-3.5" /> พิมพ์
                </button>
              </div>
            </div>

            {/* Attendance Record History Table */}
            <div className="border border-[#e6e0d0] rounded-2xl overflow-hidden bg-white">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm tabular-nums">
                  <thead>
                    <tr className="bg-[#faf9f5] border-b border-[#e6e0d0] text-[#8f6d18] font-bold">
                      <th className="py-2.5 px-3">วันที่ (วัน/ด./ป.)</th>
                      <th className="py-2.5 px-3">เวลาที่เช็ก</th>
                      <th className="py-2.5 px-3 text-center">สถานะ</th>
                      <th className="py-2.5 px-3">คำอธิบาย</th>
                      <th className="py-2.5 px-3">หมายเหตุ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#efeadd]">
                    {displayedRecords.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-[#6b7770]">
                          ไม่มีข้อมูลการเช็กชื่อสำหรับเงื่อนไขนี้
                        </td>
                      </tr>
                    ) : (
                      displayedRecords.map(r => {
                        const stObj = statuses.find(s => s.code === r.status);
                        return (
                          <tr key={r.id} className="hover:bg-[#faf9f5] transition-colors">
                            <td className="py-2 px-3 font-semibold text-[#0f291e]">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <Calendar className="w-3.5 h-3.5 text-[#9a7418]" />
                                <span className="text-[#0f291e] font-bold">{formatThaiSlashDate(r.date)}</span>
                                <span className="text-[10px] text-[#6b7770] font-mono">({r.date})</span>
                              </div>
                            </td>
                            <td className="py-2 px-3 text-[#4a574f] font-mono text-xs">
                              {formatCheckInTime(r)}
                            </td>
                            <td className="py-2 px-3 text-center">
                              <span
                                className="inline-block px-2.5 py-0.5 rounded-lg text-xs font-black border"
                                style={
                                  stObj
                                    ? {
                                        backgroundColor: `${stObj.color}16`,
                                        borderColor: `${stObj.color}48`,
                                        color: stObj.color
                                      }
                                    : {
                                        backgroundColor: '#f3f4f6',
                                        borderColor: '#d1d5db',
                                        color: '#374151'
                                      }
                                }
                              >
                                {r.status}
                              </span>
                            </td>
                            <td className="py-2 px-3 text-[#3f4d45] text-xs">
                              {stObj?.label || r.status}
                            </td>
                            <td className="py-2 px-3 text-[#6b7770] text-xs">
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
          <div className="p-3 sm:p-4 border-t border-[#e8e2d2] bg-[#faf9f5] flex items-center justify-between text-xs text-[#5c6860] shrink-0">
            <span className="tabular-nums">
              บันทึกทั้งหมด {studentRecords.length} วัน | แสดงอยู่ {displayedRecords.length} วัน
            </span>
            <button
              onClick={onClose}
              className="px-4 py-1.5 rounded-xl bg-white hover:bg-[#efeadd] text-[#0f291e] border border-[#dfd7c2] font-bold transition-all cursor-pointer"
            >
              ปิด
            </button>
          </div>

          {/* Hidden Printable Container for High-Quality PDF Capture */}
          <div
            ref={printableRef}
            className="hidden"
            style={{
              display: 'none',
              backgroundColor: '#ffffff',
              color: '#111827',
              padding: '24px 30px',
              width: '800px',
              fontFamily: "'Sarabun', sans-serif"
            }}
          >
            <div style={{ textAlign: 'center', borderBottom: '2px solid #111827', paddingBottom: '10px', marginBottom: '14px' }}>
              <h2 style={{ fontSize: '18px', fontWeight: 800, margin: '0 0 4px 0', color: '#111827' }}>
                รายงานประวัติเวลาเรียนรายบุคคล (ทุกสถานะ)
              </h2>
              <p style={{ fontSize: '12px', margin: '2px 0', color: '#374151' }}>
                โรงเรียน {schoolName} | ห้องเรียน {className}
              </p>
              <p style={{ fontSize: '11px', margin: '2px 0', color: '#4b5563' }}>
                ช่วงเวลา: {startDate ? formatThaiSlashDate(startDate) : '-'} ถึง {endDate ? formatThaiSlashDate(endDate) : '-'}
              </p>
            </div>

            <div style={{ backgroundColor: '#f9fafb', border: '1px solid #e5e7eb', borderRadius: '8px', padding: '10px 14px', marginBottom: '14px' }}>
              <p style={{ margin: '2px 0', fontSize: '12px', color: '#111827' }}>
                <strong>ชื่อ-นามสกุล:</strong> {student.name} &nbsp;&nbsp;|&nbsp;&nbsp; <strong>เลขที่:</strong> {student.studentNumber} &nbsp;&nbsp;|&nbsp;&nbsp; <strong>รหัส:</strong> {student.studentCode || '-'}
              </p>
              <p style={{ margin: '4px 0 2px 0', fontSize: '12px', color: '#111827' }}>
                <strong>อัตราการเข้าเรียน:</strong> <span style={{ color: '#047857', fontWeight: 700 }}>{attendanceRate}%</span> ({presentDays}/{totalDays} วันที่ทำการบันทึก)
              </p>
              <div style={{ marginTop: '6px', fontSize: '11px' }}>
                {statuses.map(st => (
                  <span key={st.id} style={{ display: 'inline-block', padding: '2px 6px', margin: '2px', border: '1px solid #d1d5db', borderRadius: '4px', backgroundColor: '#f3f4f6', color: '#111827' }}>
                    <strong>{st.code}</strong>: {statusCounts[st.code] || 0} วัน
                  </span>
                ))}
              </div>
            </div>

            <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: '10px', fontSize: '11px' }}>
              <thead>
                <tr style={{ backgroundColor: '#111827', color: '#ffffff' }}>
                  <th style={{ border: '1px solid #374151', padding: '5px', textAlign: 'center', width: '35px', color: '#ffffff' }}>ลำดับ</th>
                  <th style={{ border: '1px solid #374151', padding: '5px', textAlign: 'left', width: '120px', color: '#ffffff' }}>วันที่ (วัน/ด./ป.)</th>
                  <th style={{ border: '1px solid #374151', padding: '5px', textAlign: 'center', width: '80px', color: '#ffffff' }}>เวลา</th>
                  <th style={{ border: '1px solid #374151', padding: '5px', textAlign: 'center', width: '60px', color: '#ffffff' }}>สถานะ</th>
                  <th style={{ border: '1px solid #374151', padding: '5px', textAlign: 'left', color: '#ffffff' }}>คำอธิบาย</th>
                  <th style={{ border: '1px solid #374151', padding: '5px', textAlign: 'left', color: '#ffffff' }}>หมายเหตุ</th>
                </tr>
              </thead>
              <tbody>
                {displayedRecords.map((r, i) => {
                  const stObj = statuses.find(s => s.code === r.status);
                  return (
                    <tr key={r.id || i} style={{ backgroundColor: i % 2 === 0 ? '#ffffff' : '#f9fafb' }}>
                      <td style={{ border: '1px solid #9ca3af', padding: '5px', textAlign: 'center', color: '#111827' }}>{i + 1}</td>
                      <td style={{ border: '1px solid #9ca3af', padding: '5px', fontWeight: 700, color: '#111827' }}>{formatThaiSlashDate(r.date)}</td>
                      <td style={{ border: '1px solid #9ca3af', padding: '5px', textAlign: 'center', color: '#4b5563' }}>{formatCheckInTime(r)}</td>
                      <td style={{ border: '1px solid #9ca3af', padding: '5px', textAlign: 'center', fontWeight: 700, color: '#111827' }}>{r.status}</td>
                      <td style={{ border: '1px solid #9ca3af', padding: '5px', color: '#111827' }}>{stObj?.label || r.status}</td>
                      <td style={{ border: '1px solid #9ca3af', padding: '5px', color: '#4b5563' }}>{r.note || '-'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            <div style={{ marginTop: '35px', display: 'flex', justifyContent: 'space-around', textAlign: 'center', fontSize: '11px', color: '#111827' }}>
              <div>
                <div style={{ width: '180px', borderBottom: '1px solid #9ca3af', margin: '0 auto 6px auto' }}></div>
                <p style={{ margin: 0, color: '#111827' }}>ครูผู้สอนวิชาศิลปะ</p>
              </div>
              <div>
                <div style={{ width: '180px', borderBottom: '1px solid #9ca3af', margin: '0 auto 6px auto' }}></div>
                <p style={{ margin: 0, color: '#111827' }}>ผู้ปกครองนักเรียน</p>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  );
};
