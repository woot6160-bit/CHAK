import React, { useState, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { Student, AttendanceStatusConfig } from '../types';
import { formatThaiSlashDate } from '../utils/dateUtils';
import {
  Printer,
  Download,
  X,
  ExternalLink,
  FileText,
  CheckCircle2,
  AlertCircle,
  Maximize2,
  Minimize2,
  Sparkles,
  School,
  Calendar,
  Layers,
  FileSpreadsheet
} from 'lucide-react';
import html2canvas from 'html2canvas-pro';
import jsPDF from 'jspdf';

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
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [printStatusNotice, setPrintStatusNotice] = useState<string | null>(null);
  const [customAcademicYear, setCustomAcademicYear] = useState('ปีการศึกษา 2568');
  const [principalName, setPrincipalName] = useState('ผู้อำนวยการสถานศึกษา');

  const printAreaRef = useRef<HTMLDivElement>(null);

  // Generate Standalone HTML for New Tab Printing (Completely bypasses iframe sandbox)
  const generateCleanHtml = () => {
    const isLand = orientation === 'landscape';
    const statusHeaders = statuses.map(s => `<th style="border:1px solid #4b5563;padding:5px 3px;background:#064e3b;color:#ffffff;text-align:center;font-size:10px;">${s.code}</th>`).join('');
    
    const rows = studentReportData.map((d, idx) => {
      const bg = idx % 2 === 0 ? '#ffffff' : '#f9fafb';
      const statusCells = statuses.map(s => {
        const val = d.countsByStatus[s.code] || 0;
        return `<td style="border:1px solid #6b7280;padding:5px 3px;text-align:center;font-size:10.5px;font-weight:${val > 0 ? '700' : '400'};color:${val > 0 ? '#111827' : '#9ca3af'};">${val}</td>`;
      }).join('');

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
              <td colspan="${showAttendedDatesColumn ? 4 : 3}" style="border:1px solid #6b7280;padding:5px 6px;text-align:right;font-size:11px;font-weight:800;">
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

  // Method 1: Export to PDF via html2canvas + jsPDF (Guaranteed to work 100% inside iframes)
  const handleExportPdf = async () => {
    const element = printAreaRef.current;
    if (!element) return;

    try {
      setIsExportingPdf(true);
      setPrintStatusNotice('กำลังจัดเตรียมหน้ากระดาษ A4 เพื่อสร้างไฟล์ PDF...');

      const isLandscape = orientation === 'landscape';

      const canvas = await html2canvas(element, {
        scale: 2,
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff',
        onclone: (clonedDoc) => {
          // Remove all Tailwind v4 styles that may use oklch colors
          const existingStyles = clonedDoc.querySelectorAll('style, link[rel="stylesheet"]');
          existingStyles.forEach(s => s.remove());

          const cleanStyle = clonedDoc.createElement('style');
          cleanStyle.innerHTML = `
            * {
              box-sizing: border-box !important;
              font-family: 'Sarabun', 'Noto Sans Thai', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
            }
            .a4-container {
              display: block !important;
              background-color: #ffffff !important;
              color: #111827 !important;
              padding: 24px 30px !important;
              width: ${isLandscape ? '1120px' : '820px'} !important;
              margin: 0 auto !important;
            }
            .doc-header {
              text-align: center !important;
              margin-bottom: 12px !important;
              border-bottom: 2px solid #1f2937 !important;
              padding-bottom: 8px !important;
            }
            .doc-header h2 {
              margin: 0 0 4px 0 !important;
              font-size: 18px !important;
              font-weight: 800 !important;
              color: #111827 !important;
            }
            .doc-header p {
              margin: 2px 0 !important;
              font-size: 11px !important;
              color: #374151 !important;
            }
            .text-center { text-align: center !important; }
            .text-left { text-align: left !important; }
            .text-right { text-align: right !important; }
            .font-bold { font-weight: 700 !important; }
            .font-black { font-weight: 900 !important; }
            .font-mono { font-family: monospace !important; }
            table {
              border-collapse: collapse !important;
              width: 100% !important;
              margin-top: 8px !important;
            }
            th, td {
              border: 1px solid #4b5563 !important;
              padding: 5px 3px !important;
              font-size: 10.5px !important;
            }
            th {
              background-color: #064e3b !important;
              color: #ffffff !important;
              font-weight: 700 !important;
              text-align: center !important;
            }
            th span, th p, th div {
              color: #ffffff !important;
            }
            td {
              color: #111827 !important;
            }
            tr:nth-child(even) td {
              background-color: #f9fafb !important;
            }
            .total-row td {
              background-color: #e5e7eb !important;
              font-weight: 800 !important;
              color: #111827 !important;
            }
            .signatures-block {
              display: flex !important;
              justify-content: space-around !important;
              margin-top: 25px !important;
              text-align: center !important;
            }
            .sig-bar {
              width: 180px !important;
              border-bottom: 1px solid #9ca3af !important;
              margin: 0 auto 6px auto !important;
            }
          `;
          clonedDoc.head.appendChild(cleanStyle);

          const target = clonedDoc.querySelector('.a4-container') as HTMLElement;
          if (target) {
            target.style.display = 'block';
            target.style.backgroundColor = '#ffffff';
          }
        }
      });

      const imgData = canvas.toDataURL('image/jpeg', 0.95);
      const pdf = new jsPDF({
        orientation: isLandscape ? 'landscape' : 'portrait',
        unit: 'mm',
        format: 'a4'
      });

      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();
      const imgWidth = canvas.width;
      const imgHeight = canvas.height;
      const ratio = Math.min((pdfWidth - 16) / imgWidth, (pdfHeight - 20) / imgHeight);
      const imgX = (pdfWidth - imgWidth * ratio) / 2;
      const imgY = 10;

      pdf.addImage(imgData, 'JPEG', imgX, imgY, imgWidth * ratio, imgHeight * ratio);

      const cleanClass = (className || 'Class').replace(/[\/\\?%*:|"<>]/g, '_');
      const filename = `ArtRoll_รายงานการเข้าเรียน_${cleanClass}_${startDate}_ถึง_${endDate}.pdf`;
      pdf.save(filename);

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

  // Method 2: Open in New Tab with self-executing window.print() (Bypasses iframe sandbox)
  const handleOpenNewTabPrint = () => {
    try {
      const htmlContent = generateCleanHtml();
      const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
      const blobUrl = URL.createObjectURL(blob);
      const printWindow = window.open(blobUrl, '_blank');

      if (!printWindow) {
        setPrintStatusNotice('เบราว์เซอร์บล็อกป๊อปอัป กรุณาคลิกปุ่ม "ดาวน์โหลด PDF (.pdf)" แทน');
      } else {
        setPrintStatusNotice('เปิดเอกสารในแท็บใหม่แล้ว และจะเปิดหน้าต่างพิมพ์อัตโนมัติ');
      }
    } catch (e) {
      console.error('Failed to open print window:', e);
      setPrintStatusNotice('กรุณาใช้ปุ่ม "ดาวน์โหลด PDF (.pdf)" เพื่อบันทึกเป็นไฟล์ A4');
    }
  };

  // Method 3: Direct window.print() with try/catch guard
  const handleDirectPrint = () => {
    try {
      window.focus();
      window.print();
    } catch (e) {
      console.warn('window.print() blocked or failed inside sandbox:', e);
      setPrintStatusNotice('ระบบพบว่ากำลังใช้งานในกล่องพรีวิว กรุณากด "เปิดในแท็บใหม่เพื่อพิมพ์" หรือ "ดาวน์โหลด PDF"');
      // Fallback to new tab print
      handleOpenNewTabPrint();
    }
  };

  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      <div
        className="fixed inset-0 z-[10000] flex items-center justify-center p-2 sm:p-4 bg-black/85 backdrop-blur-md overflow-y-auto"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          transition={{ duration: 0.2 }}
          className="bg-[#041c14] border-2 border-[#d4af37]/45 rounded-3xl w-full max-w-6xl shadow-[0_30px_90px_rgba(0,0,0,0.95)] text-[#fcfbf7] max-h-[94vh] flex flex-col relative my-auto overflow-hidden"
        >
          {/* Top Header */}
          <div className="p-4 sm:p-5 border-b border-[#d4af37]/25 bg-gradient-to-r from-[#03150e] via-[#05291b] to-[#03150e] flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#d4af37]/25 to-[#10b981]/20 border border-[#d4af37]/40 flex items-center justify-center text-[#d4af37] shadow-inner shrink-0">
                <Printer className="w-6 h-6 text-[#f3d375]" />
              </div>
              <div>
                <h3 className="font-black text-base sm:text-lg text-white flex items-center gap-2">
                  <span>ตัวอย่างก่อนพิมพ์ A4 & ส่งออก PDF</span>
                  <span className="text-[11px] px-2 py-0.5 rounded-md bg-[#d4af37]/20 border border-[#d4af37]/40 text-[#f3d375] font-bold">
                    รายงานทุกสถานะ
                  </span>
                </h3>
                <p className="text-xs text-[#d4af37]/80 mt-0.5">
                  โรงเรียน: <strong className="text-white">{schoolName}</strong> | ห้องเรียน: <strong className="text-white">{className}</strong> | ช่วงเวลา: {startDate} ถึง {endDate}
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

          {/* Action Toolbar */}
          <div className="p-3 sm:p-4 bg-[#02130c] border-b border-[#d4af37]/20 flex flex-wrap items-center justify-between gap-3 shrink-0">
            {/* Quick Action Buttons */}
            <div className="flex items-center flex-wrap gap-2">
              <button
                type="button"
                onClick={handleExportPdf}
                disabled={isExportingPdf}
                className="px-4 py-2 bg-gradient-to-r from-[#d4af37] via-[#f3d375] to-[#c5a059] text-[#02130c] text-xs font-black rounded-xl shadow-lg shadow-[#d4af37]/20 hover:brightness-110 transition-all flex items-center gap-2 cursor-pointer active:scale-95 disabled:opacity-50"
              >
                <Download className="w-4 h-4" />
                <span>{isExportingPdf ? 'กำลังสร้างไฟล์ PDF...' : 'ดาวน์โหลด PDF (.pdf)'}</span>
              </button>

              <button
                type="button"
                onClick={handleOpenNewTabPrint}
                className="px-3.5 py-2 bg-gradient-to-r from-[#10b981] via-[#059669] to-[#047857] text-white text-xs font-bold rounded-xl shadow-md hover:brightness-110 transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
                title="เปิดในแท็บใหม่เพื่อพิมพ์โดยตรง (แก้ปัญหาถ้าถูกบล็อกในกล่องพรีวิว)"
              >
                <ExternalLink className="w-3.5 h-3.5 text-[#f3d375]" />
                <span>เปิดแท็บใหม่เพื่อพิมพ์</span>
              </button>

              <button
                type="button"
                onClick={handleDirectPrint}
                className="px-3.5 py-2 bg-white/10 hover:bg-white/15 text-white border border-white/20 text-xs font-bold rounded-xl shadow transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
                title="สั่งพิมพ์หน้าต่างนี้"
              >
                <Printer className="w-3.5 h-3.5 text-emerald-400" />
                <span>พิมพ์ด่วน (Print)</span>
              </button>
            </div>

            {/* Layout Options */}
            <div className="flex items-center flex-wrap gap-2 text-xs">
              {/* Orientation toggle */}
              <div className="flex items-center p-0.5 bg-black/40 border border-[#d4af37]/30 rounded-xl">
                <button
                  type="button"
                  onClick={() => setOrientation('landscape')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    orientation === 'landscape'
                      ? 'bg-[#d4af37] text-[#02130c] shadow'
                      : 'text-gray-400 hover:text-white'
                  }`}
                >
                  แนวนอน (Landscape)
                </button>
                <button
                  type="button"
                  onClick={() => setOrientation('portrait')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    orientation === 'portrait'
                      ? 'bg-[#d4af37] text-[#02130c] shadow'
                      : 'text-gray-400 hover:text-white'
                  }`}
                >
                  แนวตั้ง (Portrait)
                </button>
              </div>

              {/* Toggle Attended Dates column */}
              <label className="flex items-center gap-1.5 text-xs text-gray-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showAttendedDatesColumn}
                  onChange={(e) => setShowAttendedDatesColumn(e.target.checked)}
                  className="rounded accent-[#d4af37]"
                />
                <span>แสดงวันที่เข้าเรียน (15/ก.ย./69)</span>
              </label>

              {/* Toggle Score column */}
              <label className="flex items-center gap-1.5 text-xs text-gray-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showScoreColumn}
                  onChange={(e) => setShowScoreColumn(e.target.checked)}
                  className="rounded accent-[#d4af37]"
                />
                <span>รวมคอลัมน์คะแนน</span>
              </label>
            </div>
          </div>

          {/* Status / Error notification notice banner */}
          {printStatusNotice && (
            <div className="px-4 py-2 bg-gradient-to-r from-[#d4af37]/20 to-[#10b981]/20 border-b border-[#d4af37]/30 text-xs text-[#fcfbf7] flex items-center justify-between gap-2 shrink-0 animate-in fade-in">
              <span className="flex items-center gap-1.5 font-medium">
                <AlertCircle className="w-3.5 h-3.5 text-[#f3d375] shrink-0" />
                {printStatusNotice}
              </span>
              <button
                onClick={() => setPrintStatusNotice(null)}
                className="text-gray-400 hover:text-white text-xs underline cursor-pointer"
              >
                ปิด
              </button>
            </div>
          )}

          {/* Paper Preview Scroll Area */}
          <div className="p-4 sm:p-6 overflow-y-auto overflow-x-auto flex-1 bg-[#020e08]/90 flex justify-center">
            {/* The Actual A4 Paper Visual Container */}
            <div
              ref={printAreaRef}
              className={`a4-container bg-white text-gray-900 rounded-lg shadow-2xl p-6 sm:p-8 transition-all font-sans my-auto ${
                orientation === 'landscape'
                  ? 'w-full max-w-[1050px] min-w-[850px]'
                  : 'w-full max-w-[800px] min-w-[650px]'
              }`}
              style={{
                color: '#111827',
                backgroundColor: '#ffffff'
              }}
            >
              {/* Document Header */}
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

              {/* Main Attendance Summary Table (Only Table) */}
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-emerald-950 text-white font-bold">
                      <th className="py-2 px-1.5 border border-emerald-900 text-center w-8">เลขที่</th>
                      <th className="py-2 px-2 border border-emerald-900 text-center w-14">รหัส</th>
                      <th className="py-2 px-2.5 border border-emerald-900 min-w-[130px]">ชื่อ - นามสกุล</th>
                      
                      {showAttendedDatesColumn && (
                        <th className="py-2 px-2 border border-emerald-900 text-left min-w-[150px]">
                          วันที่เข้าเรียน (วัน/ด./ป.)
                        </th>
                      )}

                      {/* Dynamic status columns */}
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

                        {/* Attended Dates Column formatted as Thai slash (e.g. 15/ก.ย./69) */}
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

                        {/* Counts for each status */}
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

                    {/* Total Row */}
                    <tr className="total-row bg-gray-100 font-bold border-t-2 border-gray-800">
                      <td colSpan={showAttendedDatesColumn ? 4 : 3} className="py-2 px-3 border border-gray-300 text-right text-[11px] font-black">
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

              {/* Signatures Footer */}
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
          <div className="p-3 sm:p-4 border-t border-[#d4af37]/20 bg-[#02140d] flex items-center justify-between text-xs text-gray-400 shrink-0">
            <span className="truncate">
              กระดาษ A4 ({orientation === 'landscape' ? 'แนวนอน' : 'แนวตั้ง'}) | มี {studentReportData.length} คน | {statuses.length} สถานะ
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExportPdf}
                disabled={isExportingPdf}
                className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#d4af37] to-[#e5c158] text-[#02130c] font-black text-xs transition-all cursor-pointer flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" /> บันทึก PDF
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold transition-all cursor-pointer"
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
