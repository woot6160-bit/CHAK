import html2canvas from 'html2canvas-pro';
import jsPDF from 'jspdf';

export interface PdfExportOptions {
  orientation?: 'portrait' | 'landscape';
  filename?: string;
  title?: string;
  subtitle?: string;
}

/**
 * Cleanly exports any DOM element to a high-resolution A4 PDF.
 * Strips Tailwind v4 modern color syntax (e.g. oklch) during onclone to prevent html2canvas parser crashes.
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
    const scrollW = Math.max(element.scrollWidth, element.offsetWidth, 1100);
    const scrollH = Math.max(element.scrollHeight, element.offsetHeight);

    const canvas = await html2canvas(element, {
      scale: 2,
      useCORS: true,
      logging: false,
      backgroundColor: '#ffffff',
      width: scrollW,
      height: scrollH,
      windowWidth: scrollW + 60,
      windowHeight: scrollH + 60,
      onclone: (clonedDoc, clonedElement) => {
        // Remove stylesheets that might contain unsupported modern css features (oklch, color-mix)
        const styles = clonedDoc.querySelectorAll('style, link[rel="stylesheet"]');
        styles.forEach(s => s.remove());

        // Inject pure, reliable standard CSS for print rendering matching web appearance
        const cleanStyle = clonedDoc.createElement('style');
        cleanStyle.innerHTML = `
          * {
            box-sizing: border-box !important;
            font-family: 'Sarabun', 'Noto Sans Thai', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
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
            width: ${scrollW}px !important;
            min-width: ${scrollW}px !important;
            max-width: none !important;
            padding: 16px 20px !important;
            margin: 0 !important;
            background-color: #ffffff !important;
            color: #111827 !important;
            box-shadow: none !important;
            border: none !important;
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
            font-size: 10.5px !important;
          }
          th {
            background-color: #022c22 !important;
            color: #ffffff !important;
            font-weight: 700 !important;
            border: 1px solid #064e3b !important;
            padding: 4px 2px !important;
            text-align: center !important;
          }
          td {
            border: 1px solid #d1d5db !important;
            padding: 4px 2px !important;
            color: #111827 !important;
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
          .justify-between {
            justify-content: space-between !important;
          }
          .justify-around {
            justify-content: space-around !important;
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
          .whitespace-nowrap {
            white-space: nowrap !important;
          }
          .font-bold {
            font-weight: 700 !important;
          }
          .font-black {
            font-weight: 900 !important;
          }
          .text-emerald-700, .text-emerald-800 {
            color: #047857 !important;
          }
          .text-rose-600, .text-rose-700 {
            color: #e11d48 !important;
          }
          .text-amber-700, .text-amber-800 {
            color: #b45309 !important;
          }
          .bg-emerald-50 {
            background-color: #ecfdf5 !important;
          }
          .bg-rose-50 {
            background-color: #fff1f2 !important;
          }
          .bg-amber-50 {
            background-color: #fffbeb !important;
          }
          .border-gray-300 {
            border-color: #d1d5db !important;
          }
          .border-t-2 {
            border-top-width: 2px !important;
          }
          .border-t {
            border-top-width: 1px !important;
          }
        `;
        clonedDoc.head.appendChild(cleanStyle);

        // Expand target element to full width
        if (clonedElement) {
          clonedElement.style.width = `${scrollW}px`;
          clonedElement.style.minWidth = `${scrollW}px`;
          clonedElement.style.maxWidth = 'none';
          clonedElement.style.overflow = 'visible';
          clonedElement.style.backgroundColor = '#ffffff';
          clonedElement.style.color = '#111827';
          clonedElement.style.boxShadow = 'none';
          clonedElement.style.border = 'none';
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
    const margin = 6;
    const availableWidth = pdfWidth - margin * 2;
    const availableHeight = pdfHeight - margin * 2;

    const imgWidth = canvas.width;
    const imgHeight = canvas.height;

    // Scale to fit availableWidth
    const printW = availableWidth;
    const printH = (imgHeight * availableWidth) / imgWidth;

    if (printH <= availableHeight) {
      // Single page fits cleanly
      const printX = margin;
      const printY = margin;
      pdf.addImage(imgData, 'JPEG', printX, printY, printW, printH);
    } else {
      // Multi-page splitting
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
 * Creates a standalone clean HTML document and opens in a new tab for native printing.
 * Works seamlessly inside sandboxed iframes.
 */
export function printHtmlInNewTab(htmlContent: string): void {
  try {
    const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
    const blobUrl = URL.createObjectURL(blob);
    const printWin = window.open(blobUrl, '_blank');
    if (!printWin) {
      window.print();
    }
  } catch (e) {
    console.warn('printHtmlInNewTab fallback to window.print():', e);
    window.print();
  }
}
