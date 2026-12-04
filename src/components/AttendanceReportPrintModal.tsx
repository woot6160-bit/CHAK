import React, { useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { Student, AttendanceStatusConfig } from '../types';
import { formatThaiSlashDate } from '../utils/dateUtils';
import {
  Printer,
  Download,
  X,
  ExternalLink,
  AlertCircle
} from 'lucide-react';
import { exportElementToPdf } from '../utils/pdfExport';

interface StudentReportItem {
  student: Student;
  countsByStatus: Record<string, number>;
  totalRecorded: number;
  presentCount: number;
  lateCount: number;
  absentCount: number;
  leaveCount: number;
  attendancePct: number;
  totalScore: number;
  attendedDatesFormatted?: string[];
  absentDatesFormatted?: string[];
}

interface AttendanceReportPrintModalProps {
  isOpen: boolean;
  onClose: () => void;
  reportTitle: string;
  teacherName: string;
  schoolName?: string;
  className?: string;
  startDate: string;
  endDate: string;
  datesInRange: string[];
  studentReportData: StudentReportItem[];
  statuses: AttendanceStatusConfig[];
  classStatusTotals: Record<string, number>;
  totalMaxScore: number;
}

export const AttendanceReportPrintModal: React.FC<AttendanceReportPrintModalProps> = ({
  isOpen,
  onClose,
  reportTitle,
  teacherName,
  schoolName = '-',
  className = '-',
  startDate,
  endDate,
  datesInRange,
  studentReportData,
  statuses,
  classStatusTotals,
  totalMaxScore
}) => {
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('landscape');
  const [showScoreColumn, setShowScoreColumn] = useState<boolean>(true);
  const [showAttendedDatesColumn, setShowAttendedDatesColumn] = useState<boolean>(true);
  const [showAbsentDatesColumn, setShowAbsentDatesColumn] = useState<boolean>(true);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [printStatusNotice, setPrintStatusNotice] = useState<string | null>(null);
  const [customAcademicYear] = useState(() => `ปีการศึกษา ${new Date().getFullYear() + 543}`);
  const [principalName] = useState('ผู้อำนวยการสถานศึกษา');

  const printAreaRef = useRef<HTMLDivElement>(null);

  const summaryLabelColSpan = 3 + (showAbsentDatesColumn ? 1 : 0) + (showAttendedDatesColumn ? 1 : 0);

  const generateCleanHtml = () => {
    const isLand = orientation === 'landscape';
    const statusHeaders = statuses.map(s => `<th style="border:1px solid #4b5563;padding:5px 3px;background:#064e3b;color:#ffffff;text-align:center;font-size:10px;">${s.code}</th>`).join('');

    const rows = studentReportData.map((d, idx) => {
      const bg = idx % 2 === 0 ? '#ffffff' : '#f9fafb';
      const statusCells = statuses.map(s => {
        const val = d.countsByStatus[s.code] || 0;
        return `<td style="border:1px solid #6b7280;padding:5px 3px;text-align:center;font-size:10.5px;font-weight:${val > 0 ? '700' : '400'};color:${val > 0 ? '#111827' : '#9ca3af'};">${val}</td>`;
      }).join('');

      const absentDatesCell = showAbsentDatesColumn
        ? `<td style="border:1px solid #6b7280;padding:4px 5px;text-align:left;font-size:9.5px;color:#9f1239;">${(d.absentDatesFormatted || []).join(', ') || 'มาครบทุกวัน'}</td>`
        : '';

      const attendedDatesCell = showAttendedDatesColumn
        ? `<td style="border:1px solid #6b7280;padding:4px 5px;text-align:left;font-size:9.5px;color:#064e3b;">${(d.attendedDatesFormatted || []).join(', ') || '-'}</td>`
        : '';

      const scoreCell = showScoreColumn
        ? `<td style="border:1px solid #6b7280;padding:5px 4px;text-align:right;font-size:10.5px;font-weight:700;color:#78350f;">${d.totalScore}/${totalMaxScore}</td>`
        : '';

      const evalText = d.attendancePct >= 80 ? '<span style="color:#047857;font-weight:700;">ผ่านเกณฑ์</span>' : '<span style="color:#b91c1c;font-weight:700;">เวลาเรียนไม่พอ</span>';

      return `
        <tr style="background:${bg};">
          <td style="border:1px solid #6b7280;padding:5px 3px;text-align:center;font-size:10.5px;font-weight:700;">${d.student.studentNumber}</td>
          <td style="border:1px solid #6b7280;padding:5px 3px;font-family:monospace;font-size:10px;text-align:center;">${d.student.studentCode || '-'}</td>
          <td style="border:1px solid #6b7280;padding:5px 6px;text-align:left;font-size:11px;font-weight:600;">${d.student.name}</td>
          ${absentDatesCell}
          ${attendedDatesCell}
          ${statusCells}
          <td style="border:1px solid #6b7280;padding:5px 3px;text-align:center;font-size:10.5px;font-weight:700;color:${d.attendancePct >= 80 ? '#047857' : '#b91c1c'};">${d.attendancePct}%</td>
          ${scoreCell}
          <td style="border:1px solid #6b7280;padding:5px 4px;text-align:center;font-size:10px;">${evalText}</td>
        </tr>
      `;
    }).join('');

    const statusTotalsCells = statuses.map(s => {
      const val = classStatusTotals[s.code] || 0;
      return `<th style="border:1px solid #4b5563;padding:5px 3px;text-align:center;font-size:10.5px;background:#e5e7eb;color:#111827;font-weight:800;">${val}</th>`;
    }).join('');

    return `
      <!DOCTYPE html>
      <html lang="th">
      <head>
        <meta charset="UTF-8">
        <title>${reportTitle} - ${className}</title>
        <style>
          @page {
            size: A4 ${isLand ? 'landscape' : 'portrait'};
            margin: 8mm 10mm;
          }
          * {
            box-sizing: border-box;
            font-family: 'Sarabun', 'Prompt', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
            color: #111827;
          }
          body {
            margin: 0;
            padding: 10px;
            background: #ffffff;
            font-size: 11px;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .header {
            text-align: center;
            margin-bottom: 12px;
            border-bottom: 2px solid #1f2937;
            padding-bottom: 6px;
          }
          .header h1 {
            margin: 0 0 4px 0;
            font-size: 16px;
            font-weight: 800;
          }
          .header p {
            margin: 2px 0;
            font-size: 11px;
            color: #374151;
          }
          table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 6px;
          }
          th {
            background-color: #064e3b;
            color: #ffffff;
            font-weight: 700;
            border: 1px solid #4b5563;
            padding: 5px 3px;
            font-size: 10.5px;
            text-align: center;
          }
          .signatures {
            margin-top: 25px;
            display: flex;
            justify-content: space-around;
            text-align: center;
            font-size: 11px;
            page-break-inside: avoid;
          }
          .sig-line {
            width: 180px;
            border-bottom: 1px solid #9ca3af;
            margin: 0 auto 6px auto;
          }
          @media print {
            .no-print { display: none !important; }
            body { padding: 0; }
          }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>${reportTitle}</h1>
          <p>โรงเรียน ${schoolName} | ห้องเรียน ${className} | ${customAcademicYear}</p>
          <p>ช่วงเวลาที่ประเมิน: ${formatThaiSlashDate(startDate)} ถึง ${formatThaiSlashDate(endDate)} (รวม ${datesInRange.length} วันที่มีการจัดการเรียนรู้ | นักเรียน ${studentReportData.length} คน)</p>
        </div>

        <table>
          <thead>
            <tr>
              <th style="width:32px;">เลขที่</th>
              <th style="width:55px;">รหัส</th>
              <th>ชื่อ - นามสกุล</th>
              ${showAbsentDatesColumn ? '<th style="text-align:left;background:#881337;color:#ffe4e6;">เฉพาะวันที่ไม่มาเรียน</th>' : ''}
              ${showAttendedDatesColumn ? '<th style="text-align:left;">วันที่เข้าเรียน (วัน/ด./ป.)</th>' : ''}
              ${statusHeaders}
              <th style="width:48px;">% มา</th>
              ${showScoreColumn ? '<th style="width:60px;">คะแนนรวม</th>' : ''}
              <th style="width:68px;">ผลประเมิน</th>
            </tr>
          </thead>
          <tbody>
            ${rows}
            <tr style="background:#e5e7eb;font-weight:bold;">
              <td colspan="${summaryLabelColSpan}" style="border:1px solid #6b7280;padding:5px 6px;text-align:right;font-size:11px;font-weight:800;">
                รวมจำนวนครั้งทั้งห้อง:
              </td>
              ${statusTotalsCells}
              <td style="border:1px solid #6b7280;text-align:center;font-size:10.5px;font-weight:800;">-</td>
              ${showScoreColumn ? `<td style="border:1px solid #6b7280;text-align:right;font-size:10.5px;font-weight:800;">-</td>` : ''}
              <td style="border:1px solid #6b7280;text-align:center;font-size:10.5px;font-weight:800;">-</td>
            </tr>
          </tbody>
        </table>

        <div class="signatures">
          <div>
            <div class="sig-line"></div>
            <p style="font-weight:700;">(${teacherName})</p>
            <p style="color:#6b7280;margin:2px 0;">ครูผู้สอนวิชาศิลปะ</p>
          </div>
          <div>
            <div class="sig-line"></div>
            <p style="font-weight:700;">(${principalName})</p>
            <p style="color:#6b7280;margin:2px 0;">หัวหน้าฝ่ายวิชาการ / ผู้อำนวยการ</p>
          </div>
        </div>

        <script>
          window.onload = function() {
            setTimeout(function() {
              window.print();
            }, 300);
          };
        </script>
      </body>
      </html>
    `;
  };

  const handleExportPdf = async () => {
    const element = printAreaRef.current;
    if (!element) return;

    try {
      setIsExportingPdf(true);
      setPrintStatusNotice('กำลังจัดเตรียมหน้ากระดาษ A4 เพื่อสร้างไฟล์ PDF...');

      const cleanClass = (className || 'Class').replace(/[\/\\?%*:|"<>]/g, '_');
      const filename = `ArtRoll_รายงานการเข้าเรียน_${cleanClass}_${startDate}_ถึง_${endDate}.pdf`;

      await exportElementToPdf(element, {
        orientation,
        filename,
        title: reportTitle
      });

      setPrintStatusNotice(`ดาวน์โหลดไฟล์ PDF เรียบร้อย: ${filename}`);
      setTimeout(() => setPrintStatusNotice(null), 5000);
    } catch (err) {
      console.error('PDF export error:', err);
      setPrintStatusNotice('เกิดข้อผิดพลาดในการสร้าง PDF กำลังเปิดทางเลือกพิมพ์ผ่านหน้าต่างใหม่...');
      handleOpenNewTabPrint();
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleOpenNewTabPrint = () => {
    try {
      const htmlContent = generateCleanHtml().replace(/<script[\s\S]*?<\/script>/gi, '');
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
        setPrintStatusNotice('กรุณาคลิกปุ่ม "ดาวน์โหลด PDF (.pdf)" เพื่อบันทึกเอกสาร A4');
        return;
      }

      doc.open();
      doc.write(htmlContent);
      doc.close();
      setPrintStatusNotice('กำลังเปิดหน้าต่างพิมพ์เอกสาร A4...');

      window.setTimeout(() => {
        try {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
        } catch {
          setPrintStatusNotice('กรุณาใช้ปุ่ม "ดาวน์โหลด PDF (.pdf)" เพื่อบันทึกเป็นไฟล์ A4');
        } finally {
          cleanup();
        }
      }, 250);
    } catch (e) {
      console.error('Failed to print report:', e);
      setPrintStatusNotice('กรุณาใช้ปุ่ม "ดาวน์โหลด PDF (.pdf)" เพื่อบันทึกเป็นไฟล์ A4');
    }
  };

  const handleDirectPrint = () => {
    try {
      window.focus();
      window.print();
    } catch (e) {
      console.warn('window.print() blocked or failed inside sandbox:', e);
      setPrintStatusNotice('ระบบพบว่ากำลังใช้งานในกล่องพรีวิว กรุณากด "เปิดในแท็บใหม่เพื่อพิมพ์" หรือ "ดาวน์โหลด PDF"');
      handleOpenNewTabPrint();
    }
  };

  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      <div
        className="fixed inset-0 z-[10000] flex items-center justify-center p-2 sm:p-4 bg-slate-900/55 backdrop-blur-sm overflow-y-auto"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 12 }}
          transition={{ duration: 0.2 }}
          className="bg-white border border-[#dec98b] rounded-3xl w-full max-w-6xl shadow-[0_24px_70px_rgba(15,41,30,0.22)] text-[#14201b] max-h-[94vh] flex flex-col relative my-auto overflow-hidden"
        >
          {/* Top Header */}
          <div className="p-4 sm:p-5 border-b border-[#e8e2d2] bg-white flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-[#faf5e6] border border-[#dec98b] flex items-center justify-center text-[#9a7418] shrink-0">
                <Printer className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-extrabold text-base sm:text-lg text-[#0f291e] flex items-center gap-2 flex-wrap">
                  <span>ตัวอย่างก่อนพิมพ์ A4 & ส่งออก PDF</span>
                  <span className="text-[11px] px-2.5 py-0.5 rounded-md bg-[#faf5e6] border border-[#dec98b] text-[#8f6d18] font-bold">
                    รายงานทุกสถานะ
                  </span>
                </h3>
                <p className="text-xs text-[#5c6860] mt-0.5">
                  โรงเรียน: <strong className="text-[#0f291e]">{schoolName}</strong> | ห้องเรียน: <strong className="text-[#065f46]">{className}</strong> | ช่วงเวลา: {startDate} ถึง {endDate}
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

          {/* Action Toolbar */}
          <div className="p-3 sm:p-4 bg-[#faf9f5] border-b border-[#e8e2d2] flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div className="flex items-center flex-wrap gap-2">
              <button
                type="button"
                onClick={handleExportPdf}
                disabled={isExportingPdf}
                className="luxury-btn-gold px-4 py-2 text-xs font-bold rounded-xl transition-all flex items-center gap-2 cursor-pointer active:scale-95 disabled:opacity-50"
              >
                <Download className="w-4 h-4" />
                <span>{isExportingPdf ? 'กำลังสร้างไฟล์ PDF...' : 'ดาวน์โหลด PDF (.pdf)'}</span>
              </button>

              <button
                type="button"
                onClick={handleOpenNewTabPrint}
                className="luxury-btn-emerald px-3.5 py-2 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
                title="เปิดในแท็บใหม่เพื่อพิมพ์โดยตรง (แก้ปัญหาถ้าถูกบล็อกในกล่องพรีวิว)"
              >
                <ExternalLink className="w-3.5 h-3.5 text-[#f3d375]" />
                <span>เปิดแท็บใหม่เพื่อพิมพ์</span>
              </button>

              <button
                type="button"
                onClick={handleDirectPrint}
                className="px-3.5 py-2 bg-white hover:bg-[#f5f2ea] text-[#0f291e] border border-[#dfd7c2] text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
                title="สั่งพิมพ์หน้าต่างนี้"
              >
                <Printer className="w-3.5 h-3.5 text-[#059669]" />
                <span>พิมพ์ด่วน (Print)</span>
              </button>
            </div>

            <div className="flex items-center flex-wrap gap-2.5 text-xs">
              <div className="flex items-center p-0.5 bg-white border border-[#dfd7c2] rounded-xl">
                <button
                  type="button"
                  onClick={() => setOrientation('landscape')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    orientation === 'landscape'
                      ? 'bg-[#064e3b] text-white shadow-xs'
                      : 'text-[#5c6860] hover:text-[#0f291e]'
                  }`}
                >
                  แนวนอน (Landscape)
                </button>
                <button
                  type="button"
                  onClick={() => setOrientation('portrait')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    orientation === 'portrait'
                      ? 'bg-[#064e3b] text-white shadow-xs'
                      : 'text-[#5c6860] hover:text-[#0f291e]'
                  }`}
                >
                  แนวตั้ง (Portrait)
                </button>
              </div>

              <label className="flex items-center gap-1.5 text-xs text-rose-700 font-semibold cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showAbsentDatesColumn}
                  onChange={(e) => setShowAbsentDatesColumn(e.target.checked)}
                  className="rounded accent-rose-600"
                />
                <span>เฉพาะวันที่ไม่มาเรียน</span>
              </label>

              <label className="flex items-center gap-1.5 text-xs text-[#3f4d45] font-semibold cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showAttendedDatesColumn}
                  onChange={(e) => setShowAttendedDatesColumn(e.target.checked)}
                  className="rounded accent-[#065f46]"
                />
                <span>แสดงวันที่เข้าเรียน (15/ก.ย./69)</span>
              </label>

              <label className="flex items-center gap-1.5 text-xs text-[#3f4d45] font-semibold cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showScoreColumn}
                  onChange={(e) => setShowScoreColumn(e.target.checked)}
                  className="rounded accent-[#065f46]"
                />
                <span>รวมคอลัมน์คะแนน</span>
              </label>
            </div>
          </div>

          {/* Status notice banner */}
          {printStatusNotice && (
            <div className="px-4 py-2 bg-[#faf5e6] border-b border-[#dec98b] text-xs text-[#0f291e] flex items-center justify-between gap-2 shrink-0">
              <span className="flex items-center gap-1.5 font-medium">
                <AlertCircle className="w-3.5 h-3.5 text-[#9a7418] shrink-0" />
                {printStatusNotice}
              </span>
              <button
                onClick={() => setPrintStatusNotice(null)}
                className="text-[#5c6860] hover:text-[#0f291e] text-xs underline cursor-pointer"
              >
                ปิด
              </button>
            </div>
          )}

          {/* Paper Preview Scroll Area */}
          <div className="p-4 sm:p-6 overflow-y-auto overflow-x-auto flex-1 bg-[#f1efe9] flex justify-center">
            <div
              ref={printAreaRef}
              className={`a4-container bg-white text-gray-900 rounded-lg shadow-lg border border-gray-200 p-6 sm:p-8 transition-all font-sans my-auto ${
                orientation === 'landscape'
                  ? 'w-full max-w-[1050px] min-w-[850px]'
                  : 'w-full max-w-[800px] min-w-[650px]'
              }`}
              style={{
                color: '#111827',
                backgroundColor: '#ffffff'
              }}
            >
              <div className="doc-header text-center pb-4 border-b-2 border-gray-800">
                <h2 className="text-lg sm:text-xl font-black text-gray-900 leading-tight">
                  {reportTitle}
                </h2>
                <p className="text-xs sm:text-sm font-semibold text-gray-700 mt-1">
                  โรงเรียน {schoolName} | ห้องเรียน {className} | {customAcademicYear}
                </p>
                <p className="text-[11px] text-gray-500 mt-0.5">
                  ช่วงเวลาที่ประเมิน: <span className="font-bold text-gray-800">{formatThaiSlashDate(startDate)}</span> ถึง <span className="font-bold text-gray-800">{formatThaiSlashDate(endDate)}</span> (รวม {datesInRange.length} วันที่มีการจัดการเรียนรู้ | นักเรียน {studentReportData.length} คน)
                </p>
              </div>

              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse tabular-nums">
                  <thead>
                    <tr className="bg-emerald-950 text-white font-bold">
                      <th className="py-2 px-1.5 border border-emerald-900 text-center w-8">เลขที่</th>
                      <th className="py-2 px-2 border border-emerald-900 text-center w-14">รหัส</th>
                      <th className="py-2 px-2.5 border border-emerald-900 min-w-[130px]">ชื่อ - นามสกุล</th>

                      {showAbsentDatesColumn && (
                        <th className="py-2 px-2 border border-emerald-900 text-left min-w-[140px] bg-rose-950 text-rose-100">
                          เฉพาะวันที่ไม่มาเรียน
                        </th>
                      )}

                      {showAttendedDatesColumn && (
                        <th className="py-2 px-2 border border-emerald-900 text-left min-w-[150px]">
                          วันที่เข้าเรียน (วัน/ด./ป.)
                        </th>
                      )}

                      {statuses.map(st => (
                        <th
                          key={st.id}
                          className="py-2 px-1.5 border border-emerald-900 text-center w-8"
                          title={st.label}
                        >
                          {st.code}
                        </th>
                      ))}

                      <th className="py-2 px-1.5 border border-emerald-900 text-center w-12">% มา</th>
                      {showScoreColumn && (
                        <th className="py-2 px-2 border border-emerald-900 text-right w-16">คะแนนรวม</th>
                      )}
                      <th className="py-2 px-2 border border-emerald-900 text-center w-16">ผลประเมิน</th>
                    </tr>
                  </thead>
                  <tbody>
                    {studentReportData.map((d, idx) => (
                      <tr key={d.student.id} className={idx % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                        <td className="py-1.5 px-1.5 border border-gray-300 text-center font-bold text-gray-900">
                          {d.student.studentNumber}
                        </td>
                        <td className="py-1.5 px-2 border border-gray-300 text-center font-mono text-[10px] text-gray-600">
                          {d.student.studentCode || '-'}
                        </td>
                        <td className="py-1.5 px-2.5 border border-gray-300 font-semibold text-gray-900 text-[11px]">
                          {d.student.name}
                        </td>

                        {showAbsentDatesColumn && (
                          <td className="py-1.5 px-2 border border-gray-300 text-left text-[10px]">
                            {(d.absentDatesFormatted && d.absentDatesFormatted.length > 0) ? (
                              <div className="flex flex-wrap gap-1 max-w-[220px]">
                                {d.absentDatesFormatted.map((dtStr, i) => (
                                  <span
                                    key={i}
                                    className="inline-block px-1 py-0.5 rounded bg-rose-50 text-rose-900 border border-rose-300 font-bold text-[9.5px] whitespace-nowrap"
                                    title={`ไม่มาเรียน: ${dtStr}`}
                                  >
                                    {dtStr}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <span className="text-emerald-700 font-bold text-[10px]">มาครบทุกวัน</span>
                            )}
                          </td>
                        )}

                        {showAttendedDatesColumn && (
                          <td className="py-1.5 px-2 border border-gray-300 text-left text-[10px]">
                            {(d.attendedDatesFormatted && d.attendedDatesFormatted.length > 0) ? (
                              <div className="flex flex-wrap gap-1 max-w-[220px]">
                                {d.attendedDatesFormatted.map((dtStr, i) => (
                                  <span
                                    key={i}
                                    className="inline-block px-1 py-0.5 rounded bg-emerald-50 text-emerald-900 border border-emerald-300 font-bold text-[9.5px] whitespace-nowrap"
                                    title={`เข้าเรียนเมื่อ ${dtStr}`}
                                  >
                                    {dtStr}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <span className="text-gray-400 italic text-[10px]">-</span>
                            )}
                          </td>
                        )}

                        {statuses.map(st => {
                          const count = d.countsByStatus[st.code] || 0;
                          return (
                            <td
                              key={st.id}
                              className={`py-1.5 px-1.5 border border-gray-300 text-center font-bold text-[10.5px] ${
                                count > 0 ? 'text-gray-900' : 'text-gray-300'
                              }`}
                            >
                              {count}
                            </td>
                          );
                        })}

                        <td className="py-1.5 px-1.5 border border-gray-300 text-center font-bold text-[10.5px]">
                          <span className={d.attendancePct >= 80 ? 'text-emerald-700' : 'text-rose-600'}>
                            {d.attendancePct}%
                          </span>
                        </td>

                        {showScoreColumn && (
                          <td className="py-1.5 px-2 border border-gray-300 text-right font-bold text-amber-900 text-[10.5px]">
                            {d.totalScore}/{totalMaxScore}
                          </td>
                        )}

                        <td className="py-1.5 px-2 border border-gray-300 text-center font-bold text-[10px]">
                          {d.attendancePct >= 80 ? (
                            <span className="text-emerald-700">ผ่าน</span>
                          ) : (
                            <span className="text-rose-600">มส.</span>
                          )}
                        </td>
                      </tr>
                    ))}

                    <tr className="total-row bg-gray-100 font-bold border-t-2 border-gray-800">
                      <td colSpan={summaryLabelColSpan} className="py-2 px-3 border border-gray-300 text-right text-[11px] font-black">
                        รวมจำนวนครั้งทั้งห้อง:
                      </td>
                      {statuses.map(st => (
                        <td key={st.id} className="py-2 px-1.5 border border-gray-300 text-center font-black text-gray-900">
                          {classStatusTotals[st.code] || 0}
                        </td>
                      ))}
                      <td className="py-2 px-1.5 border border-gray-300 text-center font-black">-</td>
                      {showScoreColumn && (
                        <td className="py-2 px-2 border border-gray-300 text-right font-black">-</td>
                      )}
                      <td className="py-2 px-2 border border-gray-300 text-center font-black">-</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="signatures-block mt-8 pt-4 grid grid-cols-2 gap-8 text-center text-xs text-gray-700">
                <div>
                  <div className="sig-bar w-44 border-b border-gray-400 mx-auto mb-2" />
                  <p className="font-bold text-gray-900">({teacherName})</p>
                  <p className="text-[11px] text-gray-500">ครูผู้สอนวิชาศิลปะ</p>
                </div>

                <div>
                  <div className="sig-bar w-44 border-b border-gray-400 mx-auto mb-2" />
                  <p className="font-bold text-gray-900">({principalName})</p>
                  <p className="text-[11px] text-gray-500">หัวหน้าฝ่ายวิชาการ / ผู้อำนวยการ</p>
                </div>
              </div>
            </div>
          </div>

          {/* Footer controls */}
          <div className="p-3 sm:p-4 border-t border-[#e8e2d2] bg-white flex items-center justify-between text-xs text-[#5c6860] shrink-0">
            <span className="truncate tabular-nums">
              กระดาษ A4 ({orientation === 'landscape' ? 'แนวนอน' : 'แนวตั้ง'}) | มี {studentReportData.length} คน | {statuses.length} สถานะ
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExportPdf}
                disabled={isExportingPdf}
                className="luxury-btn-gold px-3.5 py-1.5 rounded-xl font-bold text-xs transition-all cursor-pointer flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" /> บันทึก PDF
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-1.5 rounded-xl bg-[#faf9f5] hover:bg-[#efeadd] text-[#0f291e] border border-[#dfd7c2] font-bold transition-all cursor-pointer"
              >
                ปิด
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  );
};
