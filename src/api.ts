import {
  AdminUser,
  AttendanceRecord,
  Course,
  DatabaseSchema,
  Examination,
  ExamResult,
  FeeRecord,
  PaymentMethod,
  Student,
  Teacher,
} from './types';

export class UnauthorizedError extends Error {
  constructor(message = 'Session expired. Please sign in again.') {
    super(message);
    this.name = 'UnauthorizedError';
  }
}

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (res.status === 401) {
    const err = await res.json().catch(() => ({}));
    throw new UnauthorizedError(err.error || 'Authentication required.');
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `Request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  // Auth
  me: () => request<{ authenticated: boolean; admin: AdminUser }>('/api/auth/me'),
  login: (email: string, password: string) =>
    request<{ admin: AdminUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  // Data Bootstrap & Reset
  bootstrap: () => request<DatabaseSchema>('/api/bootstrap'),
  resetToSeed: () => request<DatabaseSchema>('/api/reset', { method: 'POST' }),

  // Students
  createStudent: (data: Omit<Student, 'id'>) =>
    request<Student>('/api/students', { method: 'POST', body: JSON.stringify(data) }),
  updateStudent: (id: string, data: Partial<Omit<Student, 'id'>>) =>
    request<Student>(`/api/students/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteStudent: (id: string) =>
    request<{ deleted: boolean }>(`/api/students/${id}`, { method: 'DELETE' }),

  // Teachers
  createTeacher: (data: Omit<Teacher, 'id'>) =>
    request<Teacher>('/api/teachers', { method: 'POST', body: JSON.stringify(data) }),
  updateTeacher: (id: string, data: Partial<Omit<Teacher, 'id'>>) =>
    request<Teacher>(`/api/teachers/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteTeacher: (id: string) =>
    request<{ deleted: boolean }>(`/api/teachers/${id}`, { method: 'DELETE' }),

  // Courses
  createCourse: (data: Omit<Course, 'id'> & { enrolledStudentIds?: string[] }) =>
    request<Course>('/api/courses', { method: 'POST', body: JSON.stringify(data) }),
  updateCourse: (id: string, data: Partial<Omit<Course, 'id'>> & { enrolledStudentIds?: string[] }) =>
    request<Course>(`/api/courses/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteCourse: (id: string) =>
    request<{ deleted: boolean }>(`/api/courses/${id}`, { method: 'DELETE' }),

  // Attendance
  saveBulkAttendance: (
    date: string,
    courseId: string,
    entries: Array<{ studentId: string; status: AttendanceRecord['status']; notes?: string }>
  ) =>
    request<AttendanceRecord[]>('/api/attendance/bulk', {
      method: 'POST',
      body: JSON.stringify({ date, courseId, entries }),
    }),
  deleteAttendance: (id: string) =>
    request<{ deleted: boolean }>(`/api/attendance/${id}`, { method: 'DELETE' }),

  // Examinations
  createExamination: (data: Omit<Examination, 'id'>) =>
    request<Examination>('/api/examinations', { method: 'POST', body: JSON.stringify(data) }),
  updateExamination: (id: string, data: Partial<Omit<Examination, 'id'>>) =>
    request<Examination>(`/api/examinations/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteExamination: (id: string) =>
    request<{ deleted: boolean }>(`/api/examinations/${id}`, { method: 'DELETE' }),
  saveExamResults: (
    examId: string,
    results: Array<{ studentId: string; marksObtained: number; remarks?: string }>
  ) =>
    request<ExamResult[]>(`/api/examinations/${examId}/results`, {
      method: 'POST',
      body: JSON.stringify({ results }),
    }),

  // Fees
  createFee: (data: Omit<FeeRecord, 'id' | 'status'>) =>
    request<FeeRecord>('/api/fees', { method: 'POST', body: JSON.stringify(data) }),
  updateFee: (id: string, data: Partial<Omit<FeeRecord, 'id'>>) =>
    request<FeeRecord>(`/api/fees/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  recordFeePayment: (id: string, amount: number, paymentMethod: PaymentMethod, notes?: string) =>
    request<FeeRecord>(`/api/fees/${id}/pay`, {
      method: 'POST',
      body: JSON.stringify({ amount, paymentMethod, notes }),
    }),
  deleteFee: (id: string) =>
    request<{ deleted: boolean }>(`/api/fees/${id}`, { method: 'DELETE' }),
};
