import { AttendanceRecord, ExamResult, Examination, FeeRecord, Student } from '../types';

export function fullName(person: { firstName: string; lastName: string }): string {
  return `${person.firstName} ${person.lastName}`.trim();
}

export function initials(person: { firstName: string; lastName: string }): string {
  return `${person.firstName?.[0] || ''}${person.lastName?.[0] || ''}`.toUpperCase();
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(amount || 0);
}

export function computeLetterGrade(marks: number, maxMarks: number): {
  grade: string;
  percentage: number;
  gpaPoints: number;
} {
  if (!maxMarks || maxMarks <= 0) return { grade: 'N/A', percentage: 0, gpaPoints: 0 };
  const percentage = Math.round((marks / maxMarks) * 1000) / 10;
  if (percentage >= 90) return { grade: 'A+', percentage, gpaPoints: 4.0 };
  if (percentage >= 85) return { grade: 'A', percentage, gpaPoints: 3.8 };
  if (percentage >= 80) return { grade: 'A-', percentage, gpaPoints: 3.6 };
  if (percentage >= 75) return { grade: 'B+', percentage, gpaPoints: 3.3 };
  if (percentage >= 70) return { grade: 'B', percentage, gpaPoints: 3.0 };
  if (percentage >= 60) return { grade: 'C', percentage, gpaPoints: 2.5 };
  if (percentage >= 50) return { grade: 'D', percentage, gpaPoints: 2.0 };
  return { grade: 'F', percentage, gpaPoints: 0 };
}

export function computeStudentAttendanceStats(studentId: string, records: AttendanceRecord[]) {
  const mine = records.filter((r) => r.studentId === studentId);
  const total = mine.length;
  const present = mine.filter((r) => r.status === 'Present').length;
  const late = mine.filter((r) => r.status === 'Late').length;
  const excused = mine.filter((r) => r.status === 'Excused').length;
  const absent = mine.filter((r) => r.status === 'Absent').length;
  // Count Present, Late, and Excused towards attended sessions (or Present + Late)
  const attended = present + late + excused;
  const rate = total > 0 ? Math.round((attended / total) * 100) : 100;
  return { total, present, late, excused, absent, rate };
}

export function computeStudentExamSummary(
  studentId: string,
  results: ExamResult[],
  examinations: Examination[]
) {
  const examMap = new Map(examinations.map((e) => [e.id, e]));
  const mine = results.filter((r) => r.studentId === studentId && examMap.has(r.examId));
  if (mine.length === 0) return { count: 0, avgPercentage: null as number | null, passed: 0 };

  let totalPct = 0;
  let passed = 0;
  for (const res of mine) {
    const exam = examMap.get(res.examId)!;
    const pct = exam.maxMarks > 0 ? (res.marksObtained / exam.maxMarks) * 100 : 0;
    totalPct += pct;
    if (res.marksObtained >= exam.passingMarks) passed += 1;
  }
  return {
    count: mine.length,
    avgPercentage: Math.round((totalPct / mine.length) * 10) / 10,
    passed,
  };
}

export function computeStudentFeeSummary(studentId: string, fees: FeeRecord[]) {
  const mine = fees.filter((f) => f.studentId === studentId);
  const totalBilled = mine.reduce((acc, f) => acc + f.totalAmount, 0);
  const totalPaid = mine.reduce((acc, f) => acc + f.paidAmount, 0);
  const balance = Math.max(0, totalBilled - totalPaid);
  const hasOverdue = mine.some((f) => f.status === 'Overdue');
  return { count: mine.length, totalBilled, totalPaid, balance, hasOverdue };
}

export function nextStudentRollNumber(students: Student[]): string {
  const year = new Date().getFullYear();
  const maxNum = students.reduce((max, s) => {
    const match = s.rollNumber.match(/(\d+)$/);
    return match ? Math.max(max, parseInt(match[1], 10)) : max;
  }, 0);
  return `STU-${year}-${String(maxNum + 1).padStart(3, '0')}`;
}

export function nextTeacherEmployeeId(teachers: { employeeId: string }[]): string {
  const maxNum = teachers.reduce((max, t) => {
    const match = t.employeeId.match(/(\d+)$/);
    return match ? Math.max(max, parseInt(match[1], 10)) : max;
  }, 100);
  return `TCH-${maxNum + 1}`;
}

export function nextInvoiceNumber(fees: FeeRecord[]): string {
  const year = new Date().getFullYear();
  const maxNum = fees.reduce((max, f) => {
    const match = f.invoiceNumber.match(/(\d+)$/);
    return match ? Math.max(max, parseInt(match[1], 10)) : max;
  }, 0);
  return `INV-${year}-${String(maxNum + 1).padStart(3, '0')}`;
}
