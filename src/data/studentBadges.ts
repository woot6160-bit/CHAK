export interface StudentRepresentativeBadge {
  id: string;
  label: string;
  shortLabel: string;
  mascotTitle: string;
  description: string;
  accentColor: string;
  bgTint: string;
  borderTint: string;
}

export const STUDENT_REPRESENTATIVE_BADGES: StudentRepresentativeBadge[] = [
  {
    id: 'athlete',
    label: 'นักกีฬาโรงเรียน',
    shortLabel: 'นักกีฬา',
    mascotTitle: 'มาสคอตเสือทองนักกีฬา',
    description: 'ตัวแทนนักกีฬาประจำโรงเรียน แข่งขันกีฬาระดับจังหวัด/ประเทศ',
    accentColor: '#c2410c',
    bgTint: '#fff7ed',
    borderTint: '#fdba74'
  },
  {
    id: 'singer',
    label: 'นักร้องโรงเรียน',
    shortLabel: 'นักร้อง',
    mascotTitle: 'มาสคอตไมค์ทองเสียงใส',
    description: 'นักร้องตัวแทนโรงเรียน ขับร้องประสานเสียง หรือวงดนตรีสตริง',
    accentColor: '#be185d',
    bgTint: '#fdf2f8',
    borderTint: '#f9a8d4'
  },
  {
    id: 'artist',
    label: 'ตัวแทนศิลปะ',
    shortLabel: 'ศิลปะ',
    mascotTitle: 'มาสคอตพู่กันทองคำ',
    description: 'ตัวแทนแข่งขันศิลปหัตถกรรม วาดภาพ และออกแบบสร้างสรรค์',
    accentColor: '#047857',
    bgTint: '#ecfdf5',
    borderTint: '#6ee7b7'
  },
  {
    id: 'musician',
    label: 'นักดนตรี / วงโยฯ',
    shortLabel: 'นักดนตรี',
    mascotTitle: 'มาสคอตดุริยางค์โรงเรียน',
    description: 'สมาชิกวงโยธวาทิต ดนตรีไทย หรือดนตรีสากลประจำโรงเรียน',
    accentColor: '#4338ca',
    bgTint: '#eef2ff',
    borderTint: '#a5b4fc'
  },
  {
    id: 'dancer',
    label: 'นาฏศิลป์ / แดนเซอร์',
    shortLabel: 'นาฏศิลป์',
    mascotTitle: 'มาสคอตดาวรุ่งการแสดง',
    description: 'ตัวแทนนาฏศิลป์ไทย รำวง หรือทีมเต้นประกอบการแสดงของโรงเรียน',
    accentColor: '#9333ea',
    bgTint: '#faf5ff',
    borderTint: '#d8b4fe'
  },
  {
    id: 'academic',
    label: 'ตัวแทนวิชาการ',
    shortLabel: 'วิชาการ',
    mascotTitle: 'มาสคอตนกฮูกปราชญ์',
    description: 'ตัวแทนแข่งขันทักษะทางวิชาการ โอลิมปิกวิชาการ และตอบปัญหา',
    accentColor: '#0369a1',
    bgTint: '#f0f9ff',
    borderTint: '#7dd3fc'
  },
  {
    id: 'council',
    label: 'สภานักเรียน / ผู้นำ',
    shortLabel: 'สภานักเรียน',
    mascotTitle: 'มาสคอตสิงโตมงกุฎทอง',
    description: 'คณะกรรมการสภานักเรียน ประธานนักเรียน หรือผู้นำกิจกรรม',
    accentColor: '#8f6d18',
    bgTint: '#fefce8',
    borderTint: '#e2c265'
  },
  {
    id: 'mascot',
    label: 'มาสคอต / เชียร์ลีดเดอร์',
    shortLabel: 'มาสคอต',
    mascotTitle: 'มาสคอตดาวประจำโรงเรียน',
    description: 'ทูตกิจกรรม มาสคอตประจำโรงเรียน เชียร์ลีดเดอร์ และผู้ถือป้าย',
    accentColor: '#b91c1c',
    bgTint: '#fef2f2',
    borderTint: '#fca5a5'
  }
];

export const BADGE_BY_ID: Record<string, StudentRepresentativeBadge> = Object.fromEntries(
  STUDENT_REPRESENTATIVE_BADGES.map(b => [b.id, b])
);

export function getStudentBadges(badgeIds?: string[]): StudentRepresentativeBadge[] {
  if (!badgeIds || badgeIds.length === 0) return [];
  return badgeIds
    .map(id => BADGE_BY_ID[id])
    .filter((b): b is StudentRepresentativeBadge => Boolean(b));
}
