export type StudentStatus = 'Active' | 'On Leave' | 'Graduated' | 'Inactive';
export type Gender = 'Male' | 'Female' | 'Other';

export interface Student {
  id: string;
  rollNumber: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  dateOfBirth: string;
  gender: Gender;
  program: string;
  semester: number;
  guardianName: string;
  guardianPhone: string;
  address: string;
  enrolledCourseIds: string[];
  admissionDate: string;
  status: StudentStatus;
}

export type TeacherStatus = 'Active' | 'On Leave' | 'Sabbatical';

export interface Teacher {
  id: string;
  employeeId: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  department: string;
  designation: string;
  qualification: string;
  joiningDate: string;
  officeRoom: string;
  status: TeacherStatus;
}

export type CourseStatus = 'Active' | 'Upcoming' | 'Archived';

export interface Course {
  id: string;
  code: string;
  name: string;
  department: string;
  credits: number;
  semester: number;
  teacherId: string | null;
  schedule: string;
  room: string;
  maxCapacity: number;
  description: string;
  status: CourseStatus;
}

export type AttendanceStatus = 'Present' | 'Absent' | 'Late' | 'Excused';

export interface AttendanceRecord {
  id: string;
  date: string;
  courseId: string;
  studentId: string;
  status: AttendanceStatus;
  notes?: string;
}

export type ExamType = 'Midterm' | 'Final' | 'Quiz' | 'Practical' | 'Assignment';
export type ExamStatus = 'Scheduled' | 'Completed' | 'Graded';

export interface Examination {
  id: string;
  title: string;
  courseId: string;
  examType: ExamType;
  date: string;
  startTime: string;
  durationMinutes: number;
  room: string;
  maxMarks: number;
  passingMarks: number;
  status: ExamStatus;
}

export interface ExamResult {
  id: string;
  examId: string;
  studentId: string;
  marksObtained: number;
  remarks?: string;
  gradedAt: string;
}

export type FeeCategory =
  | 'Tuition'
  | 'Laboratory'
  | 'Examination'
  | 'Library'
  | 'Hostel'
  | 'Transport'
  | 'Miscellaneous';

export type PaymentMethod = 'Card' | 'Bank Transfer' | 'Cash' | 'Online / UPI';
export type FeeStatus = 'Paid' | 'Partial' | 'Pending' | 'Overdue';

export interface FeeRecord {
  id: string;
  invoiceNumber: string;
  studentId: string;
  category: FeeCategory;
  term: string;
  totalAmount: number;
  paidAmount: number;
  dueDate: string;
  lastPaymentDate?: string;
  paymentMethod?: PaymentMethod;
  status: FeeStatus;
  notes?: string;
}

export interface DatabaseSchema {
  students: Student[];
  teachers: Teacher[];
  courses: Course[];
  attendance: AttendanceRecord[];
  examinations: Examination[];
  examResults: ExamResult[];
  fees: FeeRecord[];
  updatedAt: string;
}

export type NavSection =
  | 'dashboard'
  | 'students'
  | 'teachers'
  | 'courses'
  | 'attendance'
  | 'examinations'
  | 'fees';

export type ThemeMode = 'light' | 'dark';

export interface AdminUser {
  email: string;
  name: string;
  role: string;
}
