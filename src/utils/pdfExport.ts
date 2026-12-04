import html2canvas from 'html2canvas-pro';
import jsPDF from 'jspdf';

export interface PdfExportOptions {
  orientation?: 'portrait' | 'landscape';
  filename?: string;
  title?: string;
  subtitle?: string;
}

/**
 * Converts any CSS color string (including modern oklch, oklab, color-mix)
 * to a standard rgb/rgba string using the browser's 2D canvas context.
 */
function safeColorToRgb(colorStr: string, fallback = '#10b981'): string {
  if (!colorStr) return fallback;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    const ctx = canvas.getContext('2d');
    if (!ctx) return fallback;
    ctx.fillStyle = colorStr;
    return ctx.fillStyle || fallback;
  } catch (e) {
    return fallback;
  }
}

/**
 * Cleanly exports any DOM element to a high-resolution, beautifully formatted A4 PDF.
 * Ensures the exported PDF matches the website display accurately, neatly, and with zero oklch crashes.
 */
export async function exportElementToPdf(
  element: HTMLElement,
  options: PdfExportOptions = {}
): Promise<void> {
  const {
    orientation = 'landscape',
    filename = `ArtRoll_Document_${Date.now()}.pdf`,
    title,
    subtitle
  } = options;

  const isLandscape = orientation === 'landscape';

  try {
    // Determine the minimum width required to render all table columns cleanly without squishing
    const naturalWidth = Math.max(element.scrollWidth, element.offsetWidth, isLandscape ? 1180 : 820);
    const naturalHeight = Math.max(element.scrollHeight, element.offsetHeight);

    const canvas = await html2canvas(element, {
      scale: 2, // High resolution (retina crispness)
      useCORS: true,
      logging: false,
      backgroundColor: '#ffffff',
      width: naturalWidth,
      height: naturalHeight,
      windowWidth: naturalWidth + 40,
      windowHeight: naturalHeight + 40,
      onclone: (clonedDoc, clonedElement) => {
        // 1. Sanitize all <style> tags: Convert any modern oklch(...) or unsupported color functions
        const styleTags = clonedDoc.querySelectorAll('style');
        styleTags.forEach((s) => {
          if (s.textContent && (s.textContent.includes('oklch') || s.textContent.includes('oklab'))) {
            s.textContent = s.textContent
              .replace(/oklch\([^)]+\)/gi, (m) => safeColorToRgb(m, '#059669'))
              .replace(/oklab\([^)]+\)/gi, (m) => safeColorToRgb(m, '#059669'));
          }
        });

        // 2. Walk through cloned elements and resolve any remaining computed oklch styles to standard rgb
        const allElements = clonedElement ? clonedElement.querySelectorAll('*') : [];
        allElements.forEach((el) => {
          const htmlEl = el as HTMLElement;
          if (htmlEl.style) {
            // Check inline styles
            if (htmlEl.style.color && htmlEl.style.color.includes('oklch')) {
              htmlEl.style.color = safeColorToRgb(htmlEl.style.color, '#111827');
            }
            if (htmlEl.style.backgroundColor && htmlEl.style.backgroundColor.includes('oklch')) {
              htmlEl.style.backgroundColor = safeColorToRgb(htmlEl.style.backgroundColor, '#ffffff');
            }
            if (htmlEl.style.borderColor && htmlEl.style.borderColor.includes('oklch')) {
              htmlEl.style.borderColor = safeColorToRgb(htmlEl.style.borderColor, '#d1d5db');
            }
          }
        });

        // 3. Inject dedicated, high-order Print Styling to guarantee a neat, orderly, and faithful output
        const printStyles = clonedDoc.createElement('style');
        printStyles.id = 'artroll-pdf-print-styles';
        printStyles.innerHTML = `
          * {
            box-sizing: border-box !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
            font-family: 'Sarabun', 'Prompt', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
          }
          body {
            background-color: #ffffff !important;
            color: #111827 !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          .no-print {
            display: none !important;
          }
          .print-only {
            display: block !important;
          }
          .print-a4-page {
            width: ${naturalWidth}px !important;
            min-width: ${naturalWidth}px !important;
            max-width: none !important;
            padding: 18px 24px !important;
            margin: 0 !important;
            background-color: #ffffff !important;
            color: #111827 !important;
            box-shadow: none !important;
            border: none !important;
            border-radius: 0 !important;
            overflow: visible !important;
          }
          .overflow-x-auto {
            overflow: visible !important;
            width: 100% !important;
            max-width: none !important;
          }
          table {
            width: 100% !important;
            border-collapse: collapse !important;
            font-size: 10px !important;
            line-height: 1.35 !important;
            background-color: #ffffff !important;
          }
          thead th {
            font-weight: 700 !important;
            border: 1px solid #064e3b !important;
            padding: 4px 2px !important;
            text-align: center !important;
            vertical-align: middle !important;
          }
          thead th.bg-emerald-900 {
            background-color: #064e3b !important;
            color: #ffffff !important;
          }
          thead th.bg-teal-900 {
            background-color: #134e4a !important;
            color: #ffffff !important;
          }
          thead th.bg-teal-950 {
            background-color: #042f2e !important;
            color: #ffffff !important;
          }
          thead th.bg-sky-950 {
            background-color: #082f49 !important;
            color: #ffffff !important;
          }
          thead th.bg-amber-950 {
            background-color: #451a03 !important;
            color: #fde68a !important;
          }
          thead th.bg-amber-900 {
            background-color: #78350f !important;
            color: #fef3c7 !important;
          }
          thead th.bg-rose-950 {
            background-color: #4c0519 !important;
            color: #fef08a !important;
          }
          tbody td {
            border: 1px solid #d1d5db !important;
            padding: 3.5px 2.5px !important;
            color: #111827 !important;
            vertical-align: middle !important;
          }
          tbody tr:nth-child(even) td {
            background-color: #f9fafb;
          }
          tfoot td {
            background-color: #022c22 !important;
            color: #ffffff !important;
            font-weight: 700 !important;
            border: 1px solid #064e3b !important;
            padding: 5px 3px !important;
          }
          .text-amber-300, .text-amber-400 {
            color: #f59e0b !important;
          }
          .text-amber-200 {
            color: #fde68a !important;
          }
          .text-teal-200 {
            color: #99f6e4 !important;
          }
          .text-sky-200 {
            color: #bae6fd !important;
          }
          .text-emerald-950 {
            color: #022c22 !important;
          }
          .text-emerald-900 {
            color: #064e3b !important;
          }
          .text-emerald-800 {
            color: #065f46 !important;
          }
          .text-emerald-700 {
            color: #047857 !important;
          }
          .text-emerald-300 {
            color: #6ee7b7 !important;
          }
          .text-emerald-200 {
            color: #a7f3d0 !important;
          }
          .text-rose-700, .text-rose-800, .text-rose-900 {
            color: #be123c !important;
          }
          .bg-emerald-50 {
            background-color: #ecfdf5 !important;
          }
          .bg-emerald-100 {
            background-color: #d1fae5 !important;
          }
          .bg-rose-50 {
            background-color: #fff1f2 !important;
          }
          .bg-rose-100 {
            background-color: #ffe4e6 !important;
          }
          .bg-teal-50 {
            background-color: #f0fdfa !important;
          }
          .bg-teal-100 {
            background-color: #ccfbf1 !important;
          }
          .bg-amber-50 {
            background-color: #fffbeb !important;
          }
          .bg-amber-100 {
            background-color: #fef3c7 !important;
          }
          .border-emerald-950 {
            border-color: #022c22 !important;
          }
          .border-emerald-900 {
            border-color: #064e3b !important;
          }
          .border-emerald-800 {
            border-color: #065f46 !important;
          }
          .border-emerald-300 {
            border-color: #6ee7b7 !important;
          }
          .border-gray-200 {
            border-color: #e5e7eb !important;
          }
          .border-gray-300 {
            border-color: #d1d5db !important;
          }
          .border-gray-400 {
            border-color: #9ca3af !important;
          }
          .grid {
            display: grid !important;
          }
          .flex {
            display: flex !important;
          }
          .flex-col {
            flex-direction: column !important;
          }
          .items-center {
            align-items: center !important;
          }
          .items-start {
            align-items: flex-start !important;
          }
          .justify-between {
            justify-content: space-between !important;
          }
          .justify-center {
            justify-content: center !important;
          }
          .text-center {
            text-align: center !important;
          }
          .text-left {
            text-align: left !important;
          }
          .text-right {
            text-align: right !important;
          }
          .font-medium {
            font-weight: 500 !important;
          }
          .font-semibold {
            font-weight: 600 !important;
          }
          .font-bold {
            font-weight: 700 !important;
          }
          .font-black, .font-extrabold {
            font-weight: 900 !important;
          }
          .rounded, .rounded-lg, .rounded-xl, .rounded-2xl, .rounded-3xl {
            border-radius: 6px !important;
          }
        `;
        clonedDoc.head.appendChild(printStyles);

        // Expand cloned target to full width
        if (clonedElement) {
          clonedElement.style.width = `${naturalWidth}px`;
          clonedElement.style.minWidth = `${naturalWidth}px`;
          clonedElement.style.maxWidth = 'none';
          clonedElement.style.overflow = 'visible';
          clonedElement.style.backgroundColor = '#ffffff';
          clonedElement.style.color = '#111827';
          clonedElement.style.boxShadow = 'none';
          clonedElement.style.border = 'none';
          clonedElement.style.margin = '0 auto';
        }

        const overflows = clonedDoc.querySelectorAll('.overflow-x-auto');
        overflows.forEach((el) => {
          const htmlEl = el as HTMLElement;
          htmlEl.style.overflow = 'visible';
          htmlEl.style.width = '100%';
          htmlEl.style.maxWidth = 'none';
        });
      }
    });

    const imgData = canvas.toDataURL('image/jpeg', 0.98);
    const pdf = new jsPDF({
      orientation: isLandscape ? 'landscape' : 'portrait',
      unit: 'mm',
      format: 'a4'
    });

    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfHeight = pdf.internal.pageSize.getHeight();
    const margin = 5; // 5mm margin for neat layout
    const availableWidth = pdfWidth - margin * 2;
    const availableHeight = pdfHeight - margin * 2;

    const imgWidth = canvas.width;
    const imgHeight = canvas.height;

    // Scale to fit availableWidth
    const printW = availableWidth;
    const printH = (imgHeight * availableWidth) / imgWidth;

    if (printH <= availableHeight) {
      // Single page fits cleanly
      pdf.addImage(imgData, 'JPEG', margin, margin, printW, printH);
    } else {
      // Multi-page splitting with proper offset
      let heightLeft = printH;
      let position = margin;

      pdf.addImage(imgData, 'JPEG', margin, position, printW, printH);
      heightLeft -= availableHeight;

      while (heightLeft > 0) {
        position = position - availableHeight;
        pdf.addPage();
        pdf.addImage(imgData, 'JPEG', margin, position, printW, printH);
        heightLeft -= availableHeight;
      }
    }

    // Direct download trigger with fallback
    try {
      pdf.save(filename);
    } catch (saveErr) {
      console.warn('pdf.save failed, trying blob download link:', saveErr);
      const blob = pdf.output('blob');
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        document.body.removeChild(a);
        URL.revokeObjectURL(blobUrl);
      }, 2000);
    }
  } catch (error) {
    console.error('exportElementToPdf error:', error);
    throw error;
  }
}

/**
 * Prints a standalone clean HTML document via a hidden iframe (avoids popup blockers & sandboxed window.open).
 */
export function printHtmlInNewTab(htmlContent: string): void {
  try {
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

    // Strip auto-print script tags if present so printing is triggered once reliably
    const sanitizedHtml = htmlContent.replace(/<script[\s\S]*?<\/script>/gi, '');
    doc.open();
    doc.write(sanitizedHtml);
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
    console.warn('printHtmlInNewTab fallback to window.print():', e);
    window.print();
  }
}
