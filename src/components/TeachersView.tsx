import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Search, Pencil, Trash2, Mail, Phone, Building2, BookOpen, Eye, Users } from 'lucide-react';
import { Course, Teacher, TeacherStatus } from '../types';
import { Badge } from './ui/Badge';
import { Modal } from './ui/Modal';
import { ConfirmDialog } from './ui/ConfirmDialog';
import { EmptyState } from './ui/StateFeedback';
import { fullName, initials, nextTeacherEmployeeId } from '../utils/academic';

interface TeachersViewProps {
  teachers: Teacher[];
  courses: Course[];
  initialSearch?: string;
  autoOpenCreate?: boolean;
  onConsumedAction?: () => void;
  onCreate: (data: Omit<Teacher, 'id'>) => Promise<void>;
  onUpdate: (id: string, data: Partial<Omit<Teacher, 'id'>>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

const EMPTY_FORM: Omit<Teacher, 'id'> = {
  employeeId: '',
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  department: 'Computer Science',
  designation: 'Assistant Professor',
  qualification: '',
  joiningDate: new Date().toISOString().split('T')[0],
  officeRoom: '',
  status: 'Active',
};

export const TeachersView: React.FC<TeachersViewProps> = ({
  teachers,
  courses,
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
  const [editing, setEditing] = useState<Teacher | null>(null);
  const [form, setForm] = useState<Omit<Teacher, 'id'>>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [viewing, setViewing] = useState<Teacher | null>(null);
  const [deleting, setDeleting] = useState<Teacher | null>(null);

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
        employeeId: nextTeacherEmployeeId(teachers),
        joiningDate: new Date().toISOString().split('T')[0],
      });
      setError('');
      setFormOpen(true);
      onConsumedAction?.();
    }
  }, [autoOpenCreate, teachers, onConsumedAction]);

  const departments = useMemo(
    () => Array.from(new Set(teachers.map((t) => t.department).filter(Boolean))).sort(),
    [teachers]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return teachers.filter((t) => {
      if (deptFilter !== 'ALL' && t.department !== deptFilter) return false;
      if (statusFilter !== 'ALL' && t.status !== statusFilter) return false;
      if (!q) return true;
      return (
        fullName(t).toLowerCase().includes(q) ||
        t.employeeId.toLowerCase().includes(q) ||
        t.department.toLowerCase().includes(q) ||
        t.qualification.toLowerCase().includes(q)
      );
    });
  }, [teachers, search, deptFilter, statusFilter]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      ...EMPTY_FORM,
      employeeId: nextTeacherEmployeeId(teachers),
      joiningDate: new Date().toISOString().split('T')[0],
    });
    setError('');
    setFormOpen(true);
  };

  const openEdit = (teacher: Teacher) => {
    setEditing(teacher);
    const { id: _id, ...rest } = teacher;
    setForm(rest);
    setError('');
    setFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.firstName.trim() || !form.lastName.trim() || !form.employeeId.trim()) {
      setError('Employee ID, first name, and last name are required.');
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
      setError(err instanceof Error ? err.message : 'Failed to save teacher.');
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
              placeholder="Search name, ID, department, qualification..."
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
            <option value="On Leave">On Leave</option>
            <option value="Sabbatical">Sabbatical</option>
          </select>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 shadow-xs transition-colors cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add Teacher
        </button>
      </div>

      {/* Faculty Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filtered.map((teacher) => {
          const assigned = courses.filter((c) => c.teacherId === teacher.id);
          return (
            <div
              key={teacher.id}
              className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700/80 dark:border-slate-800 p-5 shadow-xs hover:shadow-md transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-xl bg-sky-100 dark:bg-sky-950/70 text-sky-700 dark:text-sky-300 font-bold text-sm flex items-center justify-center shrink-0">
                      {initials(teacher)}
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-bold text-slate-900 dark:text-slate-100 truncate">{fullName(teacher)}</h3>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-mono font-semibold">{teacher.employeeId}</span> ·{' '}
                        {teacher.designation}
                      </div>
                    </div>
                  </div>
                  <Badge label={teacher.status} />
                </div>

                <div className="mt-4 space-y-2 text-xs text-slate-600 dark:text-slate-300">
                  <div className="flex items-center gap-2">
                    <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="font-semibold text-slate-700 dark:text-slate-300">{teacher.department}</span>
                    {teacher.officeRoom && (
                      <span className="text-slate-400">({teacher.officeRoom})</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 truncate">
                    <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">{teacher.email || '—'}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>{teacher.phone || '—'}</span>
                  </div>
                  {teacher.qualification && (
                    <div className="pt-1 text-slate-500 dark:text-slate-400 italic truncate">{teacher.qualification}</div>
                  )}
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5 flex items-center gap-1">
                    <BookOpen className="w-3 h-3" />
                    Assigned Courses ({assigned.length})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {assigned.length === 0 ? (
                      <span className="text-xs text-slate-400">No courses assigned</span>
                    ) : (
                      assigned.map((c) => (
                        <span
                          key={c.id}
                          className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-semibold"
                        >
                          {c.code}
                        </span>
                      ))
                    )}
                  </div>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-1">
                <button
                  type="button"
                  onClick={() => setViewing(teacher)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  Details
                </button>
                <button
                  type="button"
                  onClick={() => openEdit(teacher)}
                  className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 dark:hover:bg-slate-800 cursor-pointer"
                  title="Edit Teacher"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setDeleting(teacher)}
                  className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer"
                  title="Delete Teacher"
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
              icon={Users}
              title="No matching faculty records"
              description="Try clearing your department or status filters, or add a new faculty member."
              actionLabel={search || deptFilter !== 'ALL' || statusFilter !== 'ALL' ? 'Reset Filters' : 'Add Teacher'}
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
        title={editing ? `Edit Faculty — ${fullName(editing)}` : 'Add Faculty Member'}
        subtitle="Manage teacher contact, academic department, and office information"
        maxWidth="xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs font-medium text-rose-700 dark:text-rose-400">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Employee ID *</label>
              <input
                type="text"
                required
                value={form.employeeId}
                onChange={(e) => setForm({ ...form, employeeId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">First Name *</label>
              <input
                type="text"
                required
                value={form.firstName}
                onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Last Name *</label>
              <input
                type="text"
                required
                value={form.lastName}
                onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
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
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Phone</label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Department</label>
              <input
                type="text"
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Designation</label>
              <input
                type="text"
                value={form.designation}
                onChange={(e) => setForm({ ...form, designation: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as TeacherStatus })}
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                <option value="Active">Active</option>
                <option value="On Leave">On Leave</option>
                <option value="Sabbatical">Sabbatical</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Qualification</label>
              <input
                type="text"
                placeholder="e.g. Ph.D. in Artificial Intelligence"
                value={form.qualification}
                onChange={(e) => setForm({ ...form, qualification: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Office Room</label>
              <input
                type="text"
                placeholder="e.g. Block A - 304"
                value={form.officeRoom}
                onChange={(e) => setForm({ ...form, officeRoom: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </div>

          <div className="max-w-xs">
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Joining Date</label>
            <input
              type="date"
              value={form.joiningDate}
              onChange={(e) => setForm({ ...form, joiningDate: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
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
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Add Teacher'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Teacher Details Modal */}
      {viewing && (
        <Modal
          open={Boolean(viewing)}
          onClose={() => setViewing(null)}
          title={fullName(viewing)}
          subtitle={`${viewing.employeeId} · ${viewing.designation}, ${viewing.department}`}
          maxWidth="lg"
        >
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700/70 dark:border-slate-800 text-xs">
              <div>
                <span className="text-slate-400 block">Qualification</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">{viewing.qualification || '—'}</span>
              </div>
              <div>
                <span className="text-slate-400 block">Office & Joining Date</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {viewing.officeRoom || '—'} · Joined {viewing.joiningDate}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">Email</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">{viewing.email || '—'}</span>
              </div>
              <div>
                <span className="text-slate-400 block">Phone</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">{viewing.phone || '—'}</span>
              </div>
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                Courses Taught
              </h4>
              <div className="space-y-2">
                {courses
                  .filter((c) => c.teacherId === viewing.id)
                  .map((c) => (
                    <div
                      key={c.id}
                      className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-between"
                    >
                      <div>
                        <div className="font-semibold text-slate-800 dark:text-slate-200">
                          <span className="font-mono text-indigo-600 dark:text-indigo-400 mr-2">{c.code}</span>
                          {c.name}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {c.schedule} · {c.room}
                        </div>
                      </div>
                      <Badge label={c.status} />
                    </div>
                  ))}
                {courses.filter((c) => c.teacherId === viewing.id).length === 0 && (
                  <p className="text-xs text-slate-500 dark:text-slate-400">No courses currently assigned to this teacher.</p>
                )}
              </div>
            </div>
          </div>
        </Modal>
      )}

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Remove Faculty Member"
        message={
          deleting
            ? `Remove ${fullName(deleting)} (${deleting.employeeId})? Any courses assigned to them will become unassigned.`
            : ''
        }
        onConfirm={handleDelete}
        onCancel={() => setDeleting(null)}
        busy={saving}
      />
    </div>
  );
};
