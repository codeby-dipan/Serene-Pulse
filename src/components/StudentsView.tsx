import React, { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Eye,
  Pencil,
  Trash2,
  Mail,
  Phone,
  BookOpen,
  UserCheck,
  GraduationCap,
} from 'lucide-react';
import {
  AttendanceRecord,
  Course,
  Examination,
  ExamResult,
  FeeRecord,
  Gender,
  Student,
  StudentStatus,
} from '../types';
import { Badge } from './ui/Badge';
import { Modal } from './ui/Modal';
import { ConfirmDialog } from './ui/ConfirmDialog';
import { EmptyState } from './ui/StateFeedback';
import {
  computeLetterGrade,
  computeStudentAttendanceStats,
  computeStudentExamSummary,
  computeStudentFeeSummary,
  formatCurrency,
  fullName,
  initials,
  nextStudentRollNumber,
} from '../utils/academic';

interface StudentsViewProps {
  students: Student[];
  courses: Course[];
  attendance: AttendanceRecord[];
  examinations: Examination[];
  examResults: ExamResult[];
  fees: FeeRecord[];
  initialSearch?: string;
  autoOpenCreate?: boolean;
  onConsumedAction?: () => void;
  onCreate: (data: Omit<Student, 'id'>) => Promise<void>;
  onUpdate: (id: string, data: Partial<Omit<Student, 'id'>>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

const EMPTY_FORM: Omit<Student, 'id'> = {
  rollNumber: '',
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  dateOfBirth: '',
  gender: 'Female',
  program: 'B.Sc. Computer Science',
  semester: 1,
  guardianName: '',
  guardianPhone: '',
  address: '',
  enrolledCourseIds: [],
  admissionDate: new Date().toISOString().split('T')[0],
  status: 'Active',
};

export const StudentsView: React.FC<StudentsViewProps> = ({
  students,
  courses,
  attendance,
  examinations,
  examResults,
  fees,
  initialSearch,
  autoOpenCreate,
  onConsumedAction,
  onCreate,
  onUpdate,
  onDelete,
}) => {
  const [search, setSearch] = useState(initialSearch || '');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [courseFilter, setCourseFilter] = useState<string>('ALL');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Student | null>(null);
  const [form, setForm] = useState<Omit<Student, 'id'>>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [viewing, setViewing] = useState<Student | null>(null);
  const [deleting, setDeleting] = useState<Student | null>(null);

  useEffect(() => {
    if (initialSearch !== undefined && initialSearch !== '') {
      setSearch(initialSearch);
    }
  }, [initialSearch]);

  useEffect(() => {
    if (autoOpenCreate) {
      setEditing(null);
      setForm({
        ...EMPTY_FORM,
        rollNumber: nextStudentRollNumber(students),
        admissionDate: new Date().toISOString().split('T')[0],
      });
      setError('');
      setFormOpen(true);
      onConsumedAction?.();
    }
  }, [autoOpenCreate, students, onConsumedAction]);

  const courseMap = useMemo(() => new Map(courses.map((c) => [c.id, c])), [courses]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      if (statusFilter !== 'ALL' && s.status !== statusFilter) return false;
      if (courseFilter !== 'ALL' && !s.enrolledCourseIds.includes(courseFilter)) return false;
      if (!q) return true;
      return (
        fullName(s).toLowerCase().includes(q) ||
        s.rollNumber.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.program.toLowerCase().includes(q)
      );
    });
  }, [students, search, statusFilter, courseFilter]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      ...EMPTY_FORM,
      rollNumber: nextStudentRollNumber(students),
      admissionDate: new Date().toISOString().split('T')[0],
    });
    setError('');
    setFormOpen(true);
  };

  const openEdit = (student: Student) => {
    setEditing(student);
    const { id: _id, ...rest } = student;
    setForm(rest);
    setError('');
    setFormOpen(true);
  };

  const toggleCourse = (courseId: string) => {
    setForm((prev) => {
      const exists = prev.enrolledCourseIds.includes(courseId);
      return {
        ...prev,
        enrolledCourseIds: exists
          ? prev.enrolledCourseIds.filter((id) => id !== courseId)
          : [...prev.enrolledCourseIds, courseId],
      };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.firstName.trim() || !form.lastName.trim() || !form.rollNumber.trim()) {
      setError('Roll number, first name, and last name are required.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      if (editing) {
        await onUpdate(editing.id, form);
      } else {
        await onCreate(form);
      }
      setFormOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save student.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setSaving(true);
    try {
      await onDelete(deleting.id);
      if (viewing?.id === deleting.id) setViewing(null);
      setDeleting(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700/80 dark:border-slate-800 p-4 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, roll no, email, program..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          >
            <option value="ALL">All Statuses</option>
            <option value="Active">Active</option>
            <option value="On Leave">On Leave</option>
            <option value="Graduated">Graduated</option>
            <option value="Inactive">Inactive</option>
          </select>
          <select
            value={courseFilter}
            onChange={(e) => setCourseFilter(e.target.value)}
            className="px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          >
            <option value="ALL">All Courses</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} — {c.name}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 shadow-xs transition-colors cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add Student
        </button>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700/80 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-3.5 px-4">Student</th>
                <th className="py-3.5 px-4">Program & Sem</th>
                <th className="py-3.5 px-4">Enrolled Courses</th>
                <th className="py-3.5 px-4">Attendance</th>
                <th className="py-3.5 px-4">Fee Balance</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {filtered.map((student) => {
                const att = computeStudentAttendanceStats(student.id, attendance);
                const feeSummary = computeStudentFeeSummary(student.id, fees);
                return (
                  <tr key={student.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50 dark:hover:bg-slate-800/60 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-indigo-100 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 font-bold text-xs flex items-center justify-center shrink-0">
                          {initials(student)}
                        </div>
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 dark:text-slate-100">{fullName(student)}</div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">{student.rollNumber}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-slate-800 dark:text-slate-200">{student.program}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">Semester {student.semester}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex flex-wrap gap-1 max-w-xs">
                        {student.enrolledCourseIds.length === 0 ? (
                          <span className="text-xs text-slate-400">None</span>
                        ) : (
                          student.enrolledCourseIds.map((cid) => {
                            const c = courseMap.get(cid);
                            return (
                              <span
                                key={cid}
                                className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-semibold"
                              >
                                {c?.code || cid}
                              </span>
                            );
                          })
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 tabular-nums">
                      {att.total === 0 ? (
                        <span className="text-xs text-slate-400">No logs</span>
                      ) : (
                        <span
                          className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                            att.rate >= 85
                              ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400'
                              : att.rate >= 75
                                ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-400'
                                : 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-400'
                          }`}
                        >
                          {att.rate}%
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 tabular-nums">
                      {feeSummary.balance === 0 ? (
                        <span className="text-xs font-semibold text-emerald-600">Cleared</span>
                      ) : (
                        <span
                          className={`text-xs font-bold ${
                            feeSummary.hasOverdue ? 'text-rose-600' : 'text-amber-600'
                          }`}
                        >
                          {formatCurrency(feeSummary.balance)}
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <Badge label={student.status} />
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setViewing(student)}
                          className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 cursor-pointer"
                          title="View Student Profile"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(student)}
                          className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 dark:hover:bg-slate-800 cursor-pointer"
                          title="Edit Student"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleting(student)}
                          className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer"
                          title="Delete Student"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}

              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7}>
                    <EmptyState
                      icon={GraduationCap}
                      title="No matching student records"
                      description="Try clearing your search or status/course filters, or register a new student."
                      actionLabel={search || statusFilter !== 'ALL' || courseFilter !== 'ALL' ? 'Reset Filters' : 'Add Student'}
                      onAction={() => {
                        if (search || statusFilter !== 'ALL' || courseFilter !== 'ALL') {
                          setSearch('');
                          setStatusFilter('ALL');
                          setCourseFilter('ALL');
                        } else {
                          openCreate();
                        }
                      }}
                    />
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit Student — ${fullName(editing)}` : 'Register New Student'}
        subtitle="Manage personal, academic, guardian, and course enrollment details"
        maxWidth="2xl"
      >
        <form onSubmit={handleSubmit} className="space-y-5">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs font-medium text-rose-700 dark:text-rose-400">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Roll Number *</label>
              <input
                type="text"
                required
                value={form.rollNumber}
                onChange={(e) => setForm({ ...form, rollNumber: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">First Name *</label>
              <input
                type="text"
                required
                value={form.firstName}
                onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Last Name *</label>
              <input
                type="text"
                required
                value={form.lastName}
                onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Email</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Phone</label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Program</label>
              <input
                type="text"
                value={form.program}
                onChange={(e) => setForm({ ...form, program: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Semester</label>
              <input
                type="number"
                min={1}
                max={10}
                value={form.semester}
                onChange={(e) => setForm({ ...form, semester: Number(e.target.value) || 1 })}
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as StudentStatus })}
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                <option value="Active">Active</option>
                <option value="On Leave">On Leave</option>
                <option value="Graduated">Graduated</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Date of Birth</label>
              <input
                type="date"
                value={form.dateOfBirth}
                onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Gender</label>
              <select
                value={form.gender}
                onChange={(e) => setForm({ ...form, gender: e.target.value as Gender })}
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                <option value="Female">Female</option>
                <option value="Male">Male</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Admission Date</label>
              <input
                type="date"
                value={form.admissionDate}
                onChange={(e) => setForm({ ...form, admissionDate: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Guardian Name</label>
              <input
                type="text"
                value={form.guardianName}
                onChange={(e) => setForm({ ...form, guardianName: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Guardian Phone</label>
              <input
                type="text"
                value={form.guardianPhone}
                onChange={(e) => setForm({ ...form, guardianPhone: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Residential Address</label>
            <input
              type="text"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
              Enrolled Courses ({form.enrolledCourseIds.length} selected)
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-40 overflow-y-auto p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              {courses.map((course) => {
                const checked = form.enrolledCourseIds.includes(course.id);
                return (
                  <label
                    key={course.id}
                    className={`flex items-center gap-2.5 p-2 rounded-lg text-xs cursor-pointer border transition-colors ${
                      checked
                        ? 'bg-indigo-50 dark:bg-indigo-950/60 border-indigo-200 dark:border-indigo-800 text-indigo-900 dark:text-indigo-200 font-semibold'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleCourse(course.id)}
                      className="rounded text-indigo-600 dark:text-indigo-400 focus:ring-indigo-500"
                    />
                    <span className="truncate">
                      <span className="font-mono font-bold mr-1">{course.code}</span>
                      {course.name}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-semibold text-white bg-indigo-600 rounded-xl hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Student'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Student Profile Modal */}
      {viewing && (
        <Modal
          open={Boolean(viewing)}
          onClose={() => setViewing(null)}
          title={fullName(viewing)}
          subtitle={`${viewing.rollNumber} · ${viewing.program} (Semester ${viewing.semester})`}
          maxWidth="2xl"
        >
          {(() => {
            const att = computeStudentAttendanceStats(viewing.id, attendance);
            const examSum = computeStudentExamSummary(viewing.id, examResults, examinations);
            const feeSum = computeStudentFeeSummary(viewing.id, fees);
            const studentResults = examResults.filter((r) => r.studentId === viewing.id);
            const examMap = new Map<string, Examination>(examinations.map((e) => [e.id, e]));

            return (
              <div className="space-y-6">
                {/* Summary Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700/70 dark:border-slate-800">
                    <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase">Status</div>
                    <div className="mt-1.5">
                      <Badge label={viewing.status} />
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700/70 dark:border-slate-800">
                    <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase">Attendance</div>
                    <div className="text-lg font-extrabold text-slate-900 dark:text-slate-100 mt-0.5 tabular-nums">
                      {att.total > 0 ? `${att.rate}%` : '—'}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700/70 dark:border-slate-800">
                    <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase">Exam Avg</div>
                    <div className="text-lg font-extrabold text-slate-900 dark:text-slate-100 mt-0.5 tabular-nums">
                      {examSum.avgPercentage !== null ? `${examSum.avgPercentage}%` : '—'}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700/70 dark:border-slate-800">
                    <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase">Fee Balance</div>
                    <div className="text-lg font-extrabold text-slate-900 dark:text-slate-100 mt-0.5 tabular-nums">
                      {formatCurrency(feeSum.balance)}
                    </div>
                  </div>
                </div>

                {/* Contact & Guardian */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2">
                    <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      Contact Details
                    </div>
                    <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                      <Mail className="w-4 h-4 text-slate-400" />
                      <span>{viewing.email || '—'}</span>
                    </div>
                    <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                      <Phone className="w-4 h-4 text-slate-400" />
                      <span>{viewing.phone || '—'}</span>
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 pt-1">
                      DOB: {viewing.dateOfBirth || '—'} · Gender: {viewing.gender}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">{viewing.address || '—'}</div>
                  </div>

                  <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2">
                    <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      Guardian & Admission
                    </div>
                    <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300 font-medium">
                      <UserCheck className="w-4 h-4 text-slate-400" />
                      <span>{viewing.guardianName || '—'}</span>
                    </div>
                    <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                      <Phone className="w-4 h-4 text-slate-400" />
                      <span>{viewing.guardianPhone || '—'}</span>
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 pt-1">
                      Admitted: {viewing.admissionDate}
                    </div>
                  </div>
                </div>

                {/* Enrolled Courses */}
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2 flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5" />
                    Enrolled Courses ({viewing.enrolledCourseIds.length})
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {viewing.enrolledCourseIds.map((cid) => {
                      const c = courseMap.get(cid);
                      return (
                        <div
                          key={cid}
                          className="px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800/70 dark:border-indigo-800/70 text-xs font-semibold text-indigo-900 dark:text-indigo-200"
                        >
                          <span className="font-mono mr-1.5">{c?.code}</span>
                          {c?.name || cid}
                        </div>
                      );
                    })}
                    {viewing.enrolledCourseIds.length === 0 && (
                      <span className="text-xs text-slate-500 dark:text-slate-400">Not enrolled in any courses yet.</span>
                    )}
                  </div>
                </div>

                {/* Exam Transcript */}
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                    Examination Transcript
                  </h4>
                  {studentResults.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400">No graded examination records yet.</p>
                  ) : (
                    <div className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden">
                      <table className="w-full text-xs text-left">
                        <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 uppercase">
                          <tr>
                            <th className="py-2 px-3">Assessment</th>
                            <th className="py-2 px-3">Score</th>
                            <th className="py-2 px-3">Grade</th>
                            <th className="py-2 px-3">Result</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {studentResults.map((res) => {
                            const ex = examMap.get(res.examId);
                            if (!ex) return null;
                            const { grade, percentage } = computeLetterGrade(res.marksObtained, ex.maxMarks);
                            const passed = res.marksObtained >= ex.passingMarks;
                            return (
                              <tr key={res.id}>
                                <td className="py-2 px-3 font-medium text-slate-800 dark:text-slate-200">{ex.title}</td>
                                <td className="py-2 px-3 tabular-nums">
                                  {res.marksObtained} / {ex.maxMarks} ({percentage}%)
                                </td>
                                <td className="py-2 px-3 font-bold">{grade}</td>
                                <td className="py-2 px-3">
                                  <Badge label={passed ? 'Passed' : 'Failed'} />
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            );
          })()}
        </Modal>
      )}

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete Student Record"
        message={
          deleting
            ? `Are you sure you want to delete ${fullName(deleting)} (${deleting.rollNumber})? Their attendance logs, exam results, and fee records will also be removed.`
            : ''
        }
        onConfirm={handleDelete}
        onCancel={() => setDeleting(null)}
        busy={saving}
      />
    </div>
  );
};
