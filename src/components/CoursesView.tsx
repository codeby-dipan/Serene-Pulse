import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Search, Pencil, Trash2, Users, Clock, MapPin, Award, Eye, BookOpen } from 'lucide-react';
import { Course, CourseStatus, Student, Teacher } from '../types';
import { Badge } from './ui/Badge';
import { Modal } from './ui/Modal';
import { ConfirmDialog } from './ui/ConfirmDialog';
import { EmptyState } from './ui/StateFeedback';
import { fullName } from '../utils/academic';

interface CoursesViewProps {
  courses: Course[];
  teachers: Teacher[];
  students: Student[];
  initialSearch?: string;
  autoOpenCreate?: boolean;
  onConsumedAction?: () => void;
  onCreate: (data: Omit<Course, 'id'> & { enrolledStudentIds?: string[] }) => Promise<void>;
  onUpdate: (
    id: string,
    data: Partial<Omit<Course, 'id'>> & { enrolledStudentIds?: string[] }
  ) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

const EMPTY_FORM: Omit<Course, 'id'> = {
  code: '',
  name: '',
  department: 'Computer Science',
  credits: 3,
  semester: 1,
  teacherId: null,
  schedule: 'Mon / Wed · 10:00 AM',
  room: 'LH-101',
  maxCapacity: 50,
  description: '',
  status: 'Active',
};

export const CoursesView: React.FC<CoursesViewProps> = ({
  courses,
  teachers,
  students,
  initialSearch,
  autoOpenCreate,
  onConsumedAction,
  onCreate,
  onUpdate,
  onDelete,
}) => {
  const [search, setSearch] = useState(initialSearch || '');
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Course | null>(null);
  const [form, setForm] = useState<Omit<Course, 'id'>>(EMPTY_FORM);
  const [enrolledIds, setEnrolledIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [viewing, setViewing] = useState<Course | null>(null);
  const [deleting, setDeleting] = useState<Course | null>(null);

  useEffect(() => {
    if (initialSearch !== undefined && initialSearch !== '') {
      setSearch(initialSearch);
    }
  }, [initialSearch]);

  useEffect(() => {
    if (autoOpenCreate) {
      setEditing(null);
      setForm({ ...EMPTY_FORM, teacherId: teachers[0]?.id || null });
      setEnrolledIds([]);
      setError('');
      setFormOpen(true);
      onConsumedAction?.();
    }
  }, [autoOpenCreate, teachers, onConsumedAction]);

  const teacherMap = useMemo(() => new Map(teachers.map((t) => [t.id, t])), [teachers]);
  const departments = useMemo(
    () => Array.from(new Set(courses.map((c) => c.department).filter(Boolean))).sort(),
    [courses]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return courses.filter((c) => {
      if (deptFilter !== 'ALL' && c.department !== deptFilter) return false;
      if (statusFilter !== 'ALL' && c.status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.code.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        c.department.toLowerCase().includes(q)
      );
    });
  }, [courses, search, deptFilter, statusFilter]);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM, teacherId: teachers[0]?.id || null });
    setEnrolledIds([]);
    setError('');
    setFormOpen(true);
  };

  const openEdit = (course: Course) => {
    setEditing(course);
    const { id: _id, ...rest } = course;
    setForm(rest);
    setEnrolledIds(students.filter((s) => s.enrolledCourseIds.includes(course.id)).map((s) => s.id));
    setError('');
    setFormOpen(true);
  };

  const toggleStudent = (studentId: string) => {
    setEnrolledIds((prev) =>
      prev.includes(studentId) ? prev.filter((id) => id !== studentId) : [...prev, studentId]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.code.trim() || !form.name.trim()) {
      setError('Course code and name are required.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      if (editing) {
        await onUpdate(editing.id, { ...form, enrolledStudentIds: enrolledIds });
      } else {
        await onCreate({ ...form, enrolledStudentIds: enrolledIds });
      }
      setFormOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save course.');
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
              placeholder="Search course code, title, department..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            />
          </div>
          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          >
            <option value="ALL">All Departments</option>
            {departments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          >
            <option value="ALL">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Upcoming">Upcoming</option>
            <option value="Archived">Archived</option>
          </select>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 shadow-xs transition-colors cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add Course
        </button>
      </div>

      {/* Course Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filtered.map((course) => {
          const teacher = course.teacherId ? teacherMap.get(course.teacherId) : null;
          const enrolled = students.filter((s) => s.enrolledCourseIds.includes(course.id));
          const pct =
            course.maxCapacity > 0
              ? Math.min(100, Math.round((enrolled.length / course.maxCapacity) * 100))
              : 0;

          return (
            <div
              key={course.id}
              className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700/80 dark:border-slate-800 p-5 shadow-xs hover:shadow-md transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="inline-block font-mono text-xs font-bold px-2.5 py-0.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300">
                      {course.code}
                    </span>
                    <h3 className="font-bold text-slate-900 dark:text-slate-100 text-base mt-2">{course.name}</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {course.department} · Semester {course.semester}
                    </p>
                  </div>
                  <Badge label={course.status} />
                </div>

                {course.description && (
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-3 line-clamp-2 leading-relaxed">
                    {course.description}
                  </p>
                )}

                <div className="mt-4 space-y-2 text-xs text-slate-600 dark:text-slate-300">
                  <div className="flex items-center gap-2">
                    <Users className="w-3.5 h-3.5 text-slate-400" />
                    <span>
                      Instructor:{' '}
                      <strong className="text-slate-800 dark:text-slate-200">
                        {teacher ? fullName(teacher) : 'Unassigned'}
                      </strong>
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    <span>{course.schedule}</span>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-slate-400" />
                      {course.room}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Award className="w-3.5 h-3.5 text-slate-400" />
                      {course.credits} Credits
                    </span>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="text-slate-500 dark:text-slate-400 font-medium">Enrollment</span>
                    <span className="font-bold text-slate-800 dark:text-slate-200 tabular-nums">
                      {enrolled.length} / {course.maxCapacity}
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-indigo-500 rounded-full"
                      style={{ width: `${Math.max(pct, enrolled.length > 0 ? 5 : 0)}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-1">
                <button
                  type="button"
                  onClick={() => setViewing(course)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  Roster ({enrolled.length})
                </button>
                <button
                  type="button"
                  onClick={() => openEdit(course)}
                  className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 dark:hover:bg-slate-800 cursor-pointer"
                  title="Edit Course"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setDeleting(course)}
                  className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer"
                  title="Delete Course"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          );
        })}

        {filtered.length === 0 && (
          <div className="col-span-full bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
            <EmptyState
              icon={BookOpen}
              title="No matching courses found"
              description="Try clearing your search or department filters, or create a new course."
              actionLabel={search || deptFilter !== 'ALL' || statusFilter !== 'ALL' ? 'Reset Filters' : 'Add Course'}
              onAction={() => {
                if (search || deptFilter !== 'ALL' || statusFilter !== 'ALL') {
                  setSearch('');
                  setDeptFilter('ALL');
                  setStatusFilter('ALL');
                } else {
                  openCreate();
                }
              }}
            />
          </div>
        )}
      </div>

      {/* Add / Edit Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit Course — ${editing.code}` : 'Create New Course'}
        subtitle="Configure course metadata, faculty instructor, schedule, and student roster"
        maxWidth="2xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs font-medium text-rose-700 dark:text-rose-400">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Course Code *</label>
              <input
                type="text"
                required
                placeholder="CS-301"
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Course Name *</label>
              <input
                type="text"
                required
                placeholder="Data Structures & Algorithms"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Department</label>
              <input
                type="text"
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Credits</label>
              <input
                type="number"
                min={1}
                max={10}
                value={form.credits}
                onChange={(e) => setForm({ ...form, credits: Number(e.target.value) || 3 })}
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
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
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Assigned Teacher</label>
              <select
                value={form.teacherId || ''}
                onChange={(e) => setForm({ ...form, teacherId: e.target.value || null })}
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                <option value="">Unassigned</option>
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {fullName(t)} ({t.department})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as CourseStatus })}
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                <option value="Active">Active</option>
                <option value="Upcoming">Upcoming</option>
                <option value="Archived">Archived</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Schedule</label>
              <input
                type="text"
                value={form.schedule}
                onChange={(e) => setForm({ ...form, schedule: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Room / Lab</label>
              <input
                type="text"
                value={form.room}
                onChange={(e) => setForm({ ...form, room: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Max Capacity</label>
              <input
                type="number"
                min={1}
                max={500}
                value={form.maxCapacity}
                onChange={(e) => setForm({ ...form, maxCapacity: Number(e.target.value) || 40 })}
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Description</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
              Enrolled Students ({enrolledIds.length} selected)
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-40 overflow-y-auto p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              {students.map((s) => {
                const checked = enrolledIds.includes(s.id);
                return (
                  <label
                    key={s.id}
                    className={`flex items-center gap-2 p-2 rounded-lg text-xs cursor-pointer border ${
                      checked
                        ? 'bg-indigo-50 dark:bg-indigo-950/60 border-indigo-200 dark:border-indigo-800 text-indigo-900 dark:text-indigo-200 font-semibold'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleStudent(s.id)}
                      className="rounded text-indigo-600 dark:text-indigo-400"
                    />
                    <span className="truncate">
                      <span className="font-mono text-[11px] mr-1">{s.rollNumber}</span>
                      {fullName(s)}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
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
              {saving ? 'Saving...' : editing ? 'Save Course' : 'Create Course'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Roster Modal */}
      {viewing && (
        <Modal
          open={Boolean(viewing)}
          onClose={() => setViewing(null)}
          title={`${viewing.code} — ${viewing.name}`}
          subtitle={`${viewing.department} · ${viewing.schedule} · ${viewing.room}`}
          maxWidth="lg"
        >
          {(() => {
            const roster = students.filter((s) => s.enrolledCourseIds.includes(viewing.id));
            const teacher = viewing.teacherId ? teacherMap.get(viewing.teacherId) : null;
            return (
              <div className="space-y-4">
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs flex items-center justify-between">
                  <div>
                    <span className="text-slate-500 dark:text-slate-400">Instructor: </span>
                    <span className="font-bold text-slate-800 dark:text-slate-200">
                      {teacher ? fullName(teacher) : 'Unassigned'}
                    </span>
                  </div>
                  <div className="font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
                    {roster.length} / {viewing.maxCapacity} Enrolled
                  </div>
                </div>

                {roster.length === 0 ? (
                  <p className="text-sm text-slate-500 dark:text-slate-400 py-4 text-center">
                    No students enrolled in this course yet.
                  </p>
                ) : (
                  <div className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 uppercase">
                        <tr>
                          <th className="py-2 px-3">Roll No</th>
                          <th className="py-2 px-3">Student Name</th>
                          <th className="py-2 px-3">Program</th>
                          <th className="py-2 px-3">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {roster.map((s) => (
                          <tr key={s.id}>
                            <td className="py-2 px-3 font-mono font-semibold">{s.rollNumber}</td>
                            <td className="py-2 px-3 font-medium text-slate-800 dark:text-slate-200">{fullName(s)}</td>
                            <td className="py-2 px-3 text-slate-600 dark:text-slate-300">{s.program}</td>
                            <td className="py-2 px-3">
                              <Badge label={s.status} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })()}
        </Modal>
      )}

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete Course"
        message={
          deleting
            ? `Delete ${deleting.code} (${deleting.name})? Associated attendance logs and exams for this course will also be removed.`
            : ''
        }
        onConfirm={handleDelete}
        onCancel={() => setDeleting(null)}
        busy={saving}
      />
    </div>
  );
};
