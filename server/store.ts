import fs from 'fs';
import path from 'path';
import { createSeedData } from '../src/data/seedData';
import {
  AttendanceRecord,
  Course,
  DatabaseSchema,
  Examination,
  ExamResult,
  FeeRecord,
  FeeStatus,
  Student,
  Teacher,
} from '../src/types';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'sms-db.json');

export function computeFeeStatus(totalAmount: number, paidAmount: number, dueDate: string): FeeStatus {
  if (paidAmount >= totalAmount && totalAmount > 0) return 'Paid';
  const today = new Date().toISOString().split('T')[0];
  if (dueDate && dueDate < today && paidAmount < totalAmount) return 'Overdue';
  if (paidAmount > 0) return 'Partial';
  return 'Pending';
}

class DataStore {
  private db: DatabaseSchema;

  constructor() {
    this.db = this.load();
  }

  private load(): DatabaseSchema {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      if (fs.existsSync(DB_FILE)) {
        const raw = fs.readFileSync(DB_FILE, 'utf-8');
        const parsed = JSON.parse(raw) as DatabaseSchema;
        if (parsed && Array.isArray(parsed.students)) {
          return parsed;
        }
      }
    } catch (err) {
      console.warn('Could not load existing sms-db.json, initializing seed data:', err);
    }
    const seed = createSeedData();
    this.persist(seed);
    return seed;
  }

  private persist(nextDb: DatabaseSchema = this.db): void {
    nextDb.updatedAt = new Date().toISOString();
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpFile = `${DB_FILE}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(nextDb, null, 2), 'utf-8');
    fs.renameSync(tmpFile, DB_FILE);
  }

  public getSnapshot(): DatabaseSchema {
    // Refresh fee overdue statuses dynamically based on current date
    this.db.fees = this.db.fees.map((fee) => ({
      ...fee,
      status: computeFeeStatus(fee.totalAmount, fee.paidAmount, fee.dueDate),
    }));
    return this.db;
  }

  public resetToSeed(): DatabaseSchema {
    this.db = createSeedData();
    this.persist(this.db);
    return this.getSnapshot();
  }

  // --- Students ---
  public createStudent(payload: Omit<Student, 'id'>): Student {
    const id = `stu-${Date.now()}`;
    const student: Student = { ...payload, id };
    this.db.students.unshift(student);
    this.persist();
    return student;
  }

  public updateStudent(id: string, patch: Partial<Omit<Student, 'id'>>): Student | null {
    const idx = this.db.students.findIndex((s) => s.id === id);
    if (idx === -1) return null;
    this.db.students[idx] = { ...this.db.students[idx], ...patch, id };
    this.persist();
    return this.db.students[idx];
  }

  public deleteStudent(id: string): boolean {
    const before = this.db.students.length;
    this.db.students = this.db.students.filter((s) => s.id !== id);
    if (this.db.students.length === before) return false;
    this.db.attendance = this.db.attendance.filter((a) => a.studentId !== id);
    this.db.examResults = this.db.examResults.filter((r) => r.studentId !== id);
    this.db.fees = this.db.fees.filter((f) => f.studentId !== id);
    this.persist();
    return true;
  }

  // --- Teachers ---
  public createTeacher(payload: Omit<Teacher, 'id'>): Teacher {
    const id = `tch-${Date.now()}`;
    const teacher: Teacher = { ...payload, id };
    this.db.teachers.unshift(teacher);
    this.persist();
    return teacher;
  }

  public updateTeacher(id: string, patch: Partial<Omit<Teacher, 'id'>>): Teacher | null {
    const idx = this.db.teachers.findIndex((t) => t.id === id);
    if (idx === -1) return null;
    this.db.teachers[idx] = { ...this.db.teachers[idx], ...patch, id };
    this.persist();
    return this.db.teachers[idx];
  }

  public deleteTeacher(id: string): boolean {
    const before = this.db.teachers.length;
    this.db.teachers = this.db.teachers.filter((t) => t.id !== id);
    if (this.db.teachers.length === before) return false;
    this.db.courses = this.db.courses.map((c) => (c.teacherId === id ? { ...c, teacherId: null } : c));
    this.persist();
    return true;
  }

  // --- Courses ---
  public createCourse(payload: Omit<Course, 'id'>, enrolledStudentIds?: string[]): Course {
    const id = `crs-${Date.now()}`;
    const course: Course = { ...payload, id };
    this.db.courses.unshift(course);
    if (Array.isArray(enrolledStudentIds)) {
      const set = new Set(enrolledStudentIds);
      this.db.students = this.db.students.map((s) =>
        set.has(s.id) && !s.enrolledCourseIds.includes(id)
          ? { ...s, enrolledCourseIds: [...s.enrolledCourseIds, id] }
          : s
      );
    }
    this.persist();
    return course;
  }

  public updateCourse(
    id: string,
    patch: Partial<Omit<Course, 'id'>>,
    enrolledStudentIds?: string[]
  ): Course | null {
    const idx = this.db.courses.findIndex((c) => c.id === id);
    if (idx === -1) return null;
    this.db.courses[idx] = { ...this.db.courses[idx], ...patch, id };

    if (Array.isArray(enrolledStudentIds)) {
      const targetSet = new Set(enrolledStudentIds);
      this.db.students = this.db.students.map((s) => {
        const has = s.enrolledCourseIds.includes(id);
        const shouldHave = targetSet.has(s.id);
        if (has === shouldHave) return s;
        return {
          ...s,
          enrolledCourseIds: shouldHave
            ? [...s.enrolledCourseIds, id]
            : s.enrolledCourseIds.filter((cid) => cid !== id),
        };
      });
    }

    this.persist();
    return this.db.courses[idx];
  }

  public deleteCourse(id: string): boolean {
    const before = this.db.courses.length;
    this.db.courses = this.db.courses.filter((c) => c.id !== id);
    if (this.db.courses.length === before) return false;

    this.db.students = this.db.students.map((s) => ({
      ...s,
      enrolledCourseIds: s.enrolledCourseIds.filter((cid) => cid !== id),
    }));
    this.db.attendance = this.db.attendance.filter((a) => a.courseId !== id);
    const removedExamIds = new Set(this.db.examinations.filter((e) => e.courseId === id).map((e) => e.id));
    this.db.examinations = this.db.examinations.filter((e) => e.courseId !== id);
    this.db.examResults = this.db.examResults.filter((r) => !removedExamIds.has(r.examId));
    this.persist();
    return true;
  }

  // --- Attendance ---
  public saveBulkAttendance(
    date: string,
    courseId: string,
    entries: Array<{ studentId: string; status: AttendanceRecord['status']; notes?: string }>
  ): AttendanceRecord[] {
    const entryMap = new Map(entries.map((e) => [e.studentId, e]));
    // Remove existing records for that date + courseId + listed students, then insert fresh
    this.db.attendance = this.db.attendance.filter(
      (a) => !(a.date === date && a.courseId === courseId && entryMap.has(a.studentId))
    );

    const created: AttendanceRecord[] = entries.map((e, i) => ({
      id: `att-${Date.now()}-${i}`,
      date,
      courseId,
      studentId: e.studentId,
      status: e.status,
      notes: e.notes?.trim() || undefined,
    }));

    this.db.attendance.unshift(...created);
    this.persist();
    return created;
  }

  public deleteAttendanceRecord(id: string): boolean {
    const before = this.db.attendance.length;
    this.db.attendance = this.db.attendance.filter((a) => a.id !== id);
    if (this.db.attendance.length === before) return false;
    this.persist();
    return true;
  }

  // --- Examinations & Results ---
  public createExamination(payload: Omit<Examination, 'id'>): Examination {
    const id = `exm-${Date.now()}`;
    const exam: Examination = { ...payload, id };
    this.db.examinations.unshift(exam);
    this.persist();
    return exam;
  }

  public updateExamination(id: string, patch: Partial<Omit<Examination, 'id'>>): Examination | null {
    const idx = this.db.examinations.findIndex((e) => e.id === id);
    if (idx === -1) return null;
    this.db.examinations[idx] = { ...this.db.examinations[idx], ...patch, id };
    this.persist();
    return this.db.examinations[idx];
  }

  public deleteExamination(id: string): boolean {
    const before = this.db.examinations.length;
    this.db.examinations = this.db.examinations.filter((e) => e.id !== id);
    if (this.db.examinations.length === before) return false;
    this.db.examResults = this.db.examResults.filter((r) => r.examId !== id);
    this.persist();
    return true;
  }

  public saveExamResults(
    examId: string,
    results: Array<{ studentId: string; marksObtained: number; remarks?: string }>
  ): ExamResult[] {
    const exam = this.db.examinations.find((e) => e.id === examId);
    if (!exam) return [];

    const studentMap = new Map(results.map((r) => [r.studentId, r]));
    this.db.examResults = this.db.examResults.filter(
      (r) => !(r.examId === examId && studentMap.has(r.studentId))
    );

    const today = new Date().toISOString().split('T')[0];
    const saved: ExamResult[] = results.map((r, i) => ({
      id: `res-${Date.now()}-${i}`,
      examId,
      studentId: r.studentId,
      marksObtained: Math.max(0, Math.min(exam.maxMarks, Number(r.marksObtained) || 0)),
      remarks: r.remarks?.trim() || undefined,
      gradedAt: today,
    }));

    this.db.examResults.push(...saved);
    if (saved.length > 0 && exam.status !== 'Graded') {
      exam.status = 'Graded';
    }
    this.persist();
    return saved;
  }

  // --- Fees ---
  public createFee(payload: Omit<FeeRecord, 'id' | 'status'>): FeeRecord {
    const id = `fee-${Date.now()}`;
    const totalAmount = Number(payload.totalAmount) || 0;
    const paidAmount = Math.max(0, Math.min(totalAmount, Number(payload.paidAmount) || 0));
    const status = computeFeeStatus(totalAmount, paidAmount, payload.dueDate);
    const fee: FeeRecord = {
      ...payload,
      id,
      totalAmount,
      paidAmount,
      status,
    };
    this.db.fees.unshift(fee);
    this.persist();
    return fee;
  }

  public updateFee(id: string, patch: Partial<Omit<FeeRecord, 'id'>>): FeeRecord | null {
    const idx = this.db.fees.findIndex((f) => f.id === id);
    if (idx === -1) return null;
    const current = this.db.fees[idx];
    const totalAmount = patch.totalAmount !== undefined ? Number(patch.totalAmount) : current.totalAmount;
    const paidAmount =
      patch.paidAmount !== undefined
        ? Math.max(0, Math.min(totalAmount, Number(patch.paidAmount)))
        : Math.min(totalAmount, current.paidAmount);
    const dueDate = patch.dueDate ?? current.dueDate;
    const status = computeFeeStatus(totalAmount, paidAmount, dueDate);

    this.db.fees[idx] = {
      ...current,
      ...patch,
      id,
      totalAmount,
      paidAmount,
      dueDate,
      status,
    };
    this.persist();
    return this.db.fees[idx];
  }

  public recordFeePayment(
    id: string,
    amount: number,
    paymentMethod: NonNullable<FeeRecord['paymentMethod']>,
    notes?: string
  ): FeeRecord | null {
    const idx = this.db.fees.findIndex((f) => f.id === id);
    if (idx === -1) return null;
    const current = this.db.fees[idx];
    const addition = Math.max(0, Number(amount) || 0);
    const paidAmount = Math.min(current.totalAmount, current.paidAmount + addition);
    const today = new Date().toISOString().split('T')[0];
    const status = computeFeeStatus(current.totalAmount, paidAmount, current.dueDate);

    this.db.fees[idx] = {
      ...current,
      paidAmount,
      lastPaymentDate: today,
      paymentMethod,
      status,
      notes: notes?.trim() ? notes.trim() : current.notes,
    };
    this.persist();
    return this.db.fees[idx];
  }

  public deleteFee(id: string): boolean {
    const before = this.db.fees.length;
    this.db.fees = this.db.fees.filter((f) => f.id !== id);
    if (this.db.fees.length === before) return false;
    this.persist();
    return true;
  }
}

export const store = new DataStore();
