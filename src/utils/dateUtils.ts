/**
 * Utility functions for formatting dates in Thai school conventions
 */

export const THAI_SHORT_MONTHS = [
  'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
  'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'
] as const;

export const THAI_FULL_MONTHS = [
  'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
  'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'
] as const;

/**
 * Formats a date string (YYYY-MM-DD or ISO timestamp) into Thai slash format:
 * e.g., '2026-09-15' -> '15/ก.ย./69'
 */
export function formatThaiSlashDate(dateInput?: string | number | Date | null): string {
  if (!dateInput) return '-';

  try {
    let year: number;
    let month: number; // 1-12
    let day: number;

    if (typeof dateInput === 'string') {
      const clean = dateInput.split('T')[0];
      const parts = clean.split('-');
      if (parts.length === 3) {
        year = parseInt(parts[0], 10);
        month = parseInt(parts[1], 10);
        day = parseInt(parts[2], 10);
      } else {
        const d = new Date(dateInput);
        if (isNaN(d.getTime())) return String(dateInput);
        year = d.getFullYear();
        month = d.getMonth() + 1;
        day = d.getDate();
      }
    } else if (typeof dateInput === 'number') {
      const d = new Date(dateInput);
      year = d.getFullYear();
      month = d.getMonth() + 1;
      day = d.getDate();
    } else {
      year = dateInput.getFullYear();
      month = dateInput.getMonth() + 1;
      day = dateInput.getDate();
    }

    if (!year || !month || !day) return String(dateInput);

    // Convert Christian year to Buddhist Era (BE)
    const beYear = year < 2400 ? year + 543 : year;
    const beYear2Digits = String(beYear).slice(-2);
    const shortMonth = THAI_SHORT_MONTHS[month - 1] || `${month}`;

    return `${day}/${shortMonth}/${beYear2Digits}`;
  } catch (e) {
    return String(dateInput);
  }
}

/**
 * Formats an array of dates into sorted, unique Thai slash dates string
 */
export function formatThaiSlashDatesList(dates: string[]): string[] {
  const uniqueDates = Array.from(new Set(dates)).sort();
  return uniqueDates.map(d => formatThaiSlashDate(d));
}

export const THAI_DAYS_SHORT = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];
export const THAI_DAYS_FULL = ['วันอาทิตย์', 'วันจันทร์', 'วันอังคาร', 'วันพุธ', 'วันพฤหัสบดี', 'วันศุกร์', 'วันเสาร์'];

/**
 * Returns Thai Day of Week (e.g. 'อ.' or 'วันอังคาร')
 */
export function getThaiDayOfWeek(dateStr: string, full = false): string {
  try {
    const d = new Date(dateStr);
    const day = d.getDay();
    return full ? (THAI_DAYS_FULL[day] || '') : (THAI_DAYS_SHORT[day] || '');
  } catch {
    return '';
  }
}

export interface ThaiDateComponents {
  dayOfWeek: string;
  dayNumber: string;
  monthShort: string;
  yearShort: string;
  fullThai: string;
}

/**
 * Returns structured Thai date components for vertical, non-rotated rendering
 */
export function getThaiDateComponents(dateStr: string): ThaiDateComponents {
  try {
    const parts = dateStr.split('T')[0].split('-');
    if (parts.length === 3) {
      const year = parseInt(parts[0], 10);
      const month = parseInt(parts[1], 10);
      const day = parseInt(parts[2], 10);
      const beYear = year < 2400 ? year + 543 : year;
      const d = new Date(year, month - 1, day);
      const dayOfWeek = THAI_DAYS_SHORT[d.getDay()] || '';
      const monthShort = THAI_SHORT_MONTHS[month - 1] || `${month}`;
      const yearShort = String(beYear).slice(-2);
      return {
        dayOfWeek,
        dayNumber: String(day),
        monthShort,
        yearShort,
        fullThai: `${dayOfWeek} ${day} ${monthShort} ${yearShort}`
      };
    }
  } catch (e) {
    console.warn('getThaiDateComponents error:', e);
  }
  return {
    dayOfWeek: '',
    dayNumber: dateStr,
    monthShort: '',
    yearShort: '',
    fullThai: dateStr
  };
}

/**
 * Full Thai date format (e.g. '15 กันยายน 2569')
 */
export function formatThaiFullDate(dateStr: string): string {
  try {
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      const year = parseInt(parts[0], 10);
      const month = parseInt(parts[1], 10);
      const day = parseInt(parts[2], 10);
      const beYear = year < 2400 ? year + 543 : year;
      const monthName = THAI_FULL_MONTHS[month - 1] || `${month}`;
      return `${day} ${monthName} ${beYear}`;
    }
    return dateStr;
  } catch {
    return dateStr;
  }
}

/**
 * Calculates Buddhist Era Academic Year (ปีการศึกษา พ.ศ.) from date string
 * School year runs from May 1 to April 30 of next calendar year
 */
export function getAcademicYearFromDate(dateStr: string): number {
  try {
    const parts = dateStr.split('-');
    const year = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10);
    const beYear = year < 2400 ? year + 543 : year;
    // If before May (month 1-4), belongs to previous academic year
    if (month < 5) {
      return beYear - 1;
    }
    return beYear;
  } catch {
    return 2569;
  }
}

/**
 * Calculates Term (1 or 2) from date string
 * Term 1: May (05) - October (10)
 * Term 2: November (11) - April (04)
 */
export function getTermFromDate(dateStr: string): '1' | '2' {
  try {
    const parts = dateStr.split('-');
    const month = parseInt(parts[1], 10);
    if (month >= 5 && month <= 10) {
      return '1';
    }
    return '2';
  } catch {
    return '1';
  }
}

/**
 * Returns ISO date range for a given Buddhist Academic Year and Term
 */
export function getAcademicYearDateRange(beYear: number, term: '1' | '2' | 'all'): { startDate: string; endDate: string } {
  const ceYear = beYear > 2400 ? beYear - 543 : beYear;
  if (term === '1') {
    return {
      startDate: `${ceYear}-05-01`,
      endDate: `${ceYear}-10-31`
    };
  } else if (term === '2') {
    return {
      startDate: `${ceYear}-11-01`,
      endDate: `${ceYear + 1}-04-30`
    };
  } else {
    // All year (เทอม 1 + เทอม 2)
    return {
      startDate: `${ceYear}-05-01`,
      endDate: `${ceYear + 1}-04-30`
    };
  }
}

