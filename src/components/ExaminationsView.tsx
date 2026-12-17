import React, { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  ClipboardEdit,
  Calendar,
  Clock,
  MapPin,
  Save,
  Award,
} from 'lucide-react';
import {
  Course,
  Examination,
  ExamResult,
  ExamStatus,
  ExamType,
  Student,
} from '../types';
import { Badge } from './ui/Badge';
import { Modal } from './ui/Modal';
import { ConfirmDialog } from './ui/ConfirmDialog';
import { EmptyState } from './ui/StateFeedback';
import { computeLetterGrade, fullName } from '../utils/academic';

interface ExaminationsViewProps {
  examinations: Examination[];
  examResults: ExamResult[];
  courses: Course[];
  students: Student[];
  onCreateExam: (data: Omit<Examination, 'id'>) => Promise<void>;
  onUpdateExam: (id: string, data: Partial<Omit<Examination, 'id'>>) => Promise<void>;
  onDeleteExam: (id: string) => Promise<void>;
  onSaveResults: (
    examId: string,
    results: Array<{ studentId: string; marksObtained: number; remarks?: string }>
  ) => Promise<void>;
}

const EMPTY_EXAM: Omit<Examination, 'id'> = {
  title: '',
  courseId: '',
  examType: 'Midterm',
  date: new Date().toISOString().split('T')[0],
  startTime: '09:30',
  durationMinutes: 120,
  room: 'Exam Hall A',
  maxMarks: 100,
  passingMarks: 40,
  status: 'Scheduled',
};

export const ExaminationsView: React.FC<ExaminationsViewProps> = ({
  examinations,
  examResults,
  courses,
  students,
  onCreateExam,
  onUpdateExam,
  onDeleteExam,
  onSaveResults,
}) => {
  const [subTab, setSubTab] = useState<'schedule' | 'gradebook'>('schedule');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [courseFilter, setCourseFilter] = useState('ALL');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Examination | null>(null);
  const [form, setForm] = useState<Omit<Examination, 'id'>>(EMPTY_EXAM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState<Examination | null>(null);

  const [selectedExamId, setSelectedExamId] = useState<string>(() => examinations[0]?.id || '');
  const [marksDraft, setMarksDraft] = useState<Record<string, { marks: string; remarks: string }>>({});
  const [gradeSavedMsg, setGradeSavedMsg] = useState('');

  const courseMap = useMemo(() => new Map(courses.map((c) => [c.id, c])), [courses]);

  const filteredExams = useMemo(() => {
    return examinations
      .filter((e) => {
        if (statusFilter !== 'ALL' && e.status !== statusFilter) return false;
        if (courseFilter !== 'ALL' && e.courseId !== courseFilter) return false;
        return true;
      })
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [examinations, statusFilter, courseFilter]);

  const selectedExam = useMemo(
    () => examinations.find((e) => e.id === selectedExamId) || examinations[0] || null,
    [examinations, selectedExamId]
  );

  const gradebookStudents = useMemo(() => {
    if (!selectedExam) return [];
    const existingIds = new Set(
      examResults.filter((r) => r.examId === selectedExam.id).map((r) => r.studentId)
    );
    return students.filter(
      (s) => s.enrolledCourseIds.includes(selectedExam.courseId) || existingIds.has(s.id)
    );
  }, [selectedExam, students, examResults]);

  useEffect(() => {
    if (!selectedExam) return;
    const existingMap = new Map<string, ExamResult>(
      examResults.filter((r) => r.examId === selectedExam.id).map((r) => [r.studentId, r])
    );
    const next: Record<string, { marks: string; remarks: string }> = {};
    for (const s of gradebookStudents) {
      const rec = existingMap.get(s.id);
      next[s.id] = {
        marks: rec ? String(rec.marksObtained) : '',
        remarks: rec?.remarks || '',
      };
    }
    setMarksDraft(next);
    setGradeSavedMsg('');
  }, [selectedExam, gradebookStudents, examResults]);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY_EXAM, courseId: courses[0]?.id || '' });
    setError('');
    setFormOpen(true);
  };

  const openEdit = (exam: Examination) => {
    setEditing(exam);
    const { id: _id, ...rest } = exam;
    setForm(rest);
    setError('');
    setFormOpen(true);
  };

  const handleExamSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.courseId || !form.date) {
      setError('Exam title, course, and date are required.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      if (editing) {
        await onUpdateExam(editing.id, form);
      } else {
        await onCreateExam(form);
      }
      setFormOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save examination.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setSaving(true);
    try {
      await onDeleteExam(deleting.id);
      setDeleting(null);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveMarks = async () => {
    if (!selectedExam) return;
    const entries = gradebookStudents
      .filter((s) => marksDraft[s.id]?.marks !== '' && marksDraft[s.id]?.marks !== undefined)
      .map((s) => ({
        studentId: s.id,
        marksObtained: Math.max(0, Math.min(selectedExam.maxMarks, Number(marksDraft[s.id].marks) || 0)),
        remarks: marksDraft[s.id].remarks || '',
      }));

    setSaving(true);
    setGradeSavedMsg('');
    try {
      await onSaveResults(selectedExam.id, entries);
      setGradeSavedMsg(`Saved ${entries.length} student grades for "${selectedExam.title}".`);
    } finally {
      setSaving(false);
    }
  };

  const gradebookStats = useMemo(() => {
    if (!selectedExam) return { avg: 0, highest: 0, passRate: 0, graded: 0 };
    const entered = gradebookStudents
      .map((s) => marksDraft[s.id]?.marks)
      .filter((v) => v !== '' && v !== undefined && !Number.isNaN(Number(v)))
      .map(Number);

    if (entered.length === 0) return { avg: 0, highest: 0, passRate: 0, graded: 0 };
    const sum = entered.reduce((a, b) => a + b, 0);
    const highest = Math.max(...entered);
    const passed = entered.filter((m) => m >= selectedExam.passingMarks).length;
    return {
      avg: Math.round((sum / entered.length) * 10) / 10,
      highest,
      passRate: Math.round((passed / entered.length) * 100),
      graded: entered.length,
    };
  }, [selectedExam, gradebookStudents, marksDraft]);

  return (
    <div className="space-y-5">
      {/* Sub-tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setSubTab('schedule')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              subTab === 'schedule'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Calendar className="w-4 h-4" />
            Exam Schedule ({examinations.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('gradebook')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              subTab === 'gradebook'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Award className="w-4 h-4" />
            Marks Entry & Results
          </button>
        </div>

        {subTab === 'schedule' && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Schedule Exam
          </button>
        )}
      </div>

      {subTab === 'schedule' ? (
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700/80 dark:border-slate-800 p-4 shadow-xs flex flex-wrap items-center gap-3">
            <select
              value={courseFilter}
              onChange={(e) => setCourseFilter(e.target.value)}
              className="px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none"
            >
              <option value="ALL">All Courses</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} — {c.name}
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none"
            >
              <option value="ALL">All Statuses</option>
              <option value="Scheduled">Scheduled</option>
              <option value="Completed">Completed</option>
              <option value="Graded">Graded</option>
            </select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredExams.map((exam) => {
              const course = courseMap.get(exam.courseId);
              const gradedCount = examResults.filter((r) => r.examId === exam.id).length;
              return (
                <div
                  key={exam.id}
                  className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700/80 dark:border-slate-800 p-5 shadow-xs flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300">
                            {course?.code || 'N/A'}
                          </span>
                          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">{exam.examType}</span>
                        </div>
                        <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 mt-2">{exam.title}</h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{course?.name}</p>
                      </div>
                      <Badge label={exam.status} />
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-2 text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800 p-3 rounded-xl border border-slate-100 dark:border-slate-800">
                      <div className="flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        <span>{exam.date}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        <span>
                          {exam.startTime} ({exam.durationMinutes}m)
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-slate-400" />
                        <span>{exam.room}</span>
                      </div>
                      <div className="tabular-nums font-medium">
                        Max: {exam.maxMarks} · Pass: {exam.passingMarks}
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {gradedCount} result{gradedCount === 1 ? '' : 's'} recorded
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedExamId(exam.id);
                          setSubTab('gradebook');
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 cursor-pointer"
                      >
                        <ClipboardEdit className="w-3.5 h-3.5" />
                        Enter Marks
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(exam)}
                        className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 dark:hover:bg-slate-800 cursor-pointer"
                        title="Edit Exam"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleting(exam)}
                        className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer"
                        title="Delete Exam"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}

            {filteredExams.length === 0 && (
              <div className="col-span-full bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
                <EmptyState
                  icon={Calendar}
                  title="No examinations match your filters"
                  description="Clear the course/status filters or schedule a new assessment."
                  actionLabel={courseFilter !== 'ALL' || statusFilter !== 'ALL' ? 'Reset Filters' : 'Schedule Exam'}
                  onAction={() => {
                    if (courseFilter !== 'ALL' || statusFilter !== 'ALL') {
                      setCourseFilter('ALL');
                      setStatusFilter('ALL');
                    } else {
                      openCreate();
                    }
                  }}
                />
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Exam Selector + Stats */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700/80 dark:border-slate-800 p-4 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex-1 max-w-md">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Select Examination</label>
              <select
                value={selectedExam?.id || ''}
                onChange={(e) => setSelectedExamId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                {examinations.map((e) => {
                  const crs = courseMap.get(e.courseId);
                  return (
                    <option key={e.id} value={e.id}>
                      {crs?.code || ''} — {e.title} ({e.date})
                    </option>
                  );
                })}
              </select>
            </div>

            {selectedExam && (
              <div className="flex flex-wrap items-center gap-4 text-xs">
                <div className="px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                  <span className="text-slate-500 dark:text-slate-400 block">Average</span>
                  <span className="font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                    {gradebookStats.avg} / {selectedExam.maxMarks}
                  </span>
                </div>
                <div className="px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                  <span className="text-slate-500 dark:text-slate-400 block">Highest</span>
                  <span className="font-bold text-slate-900 dark:text-slate-100 tabular-nums">{gradebookStats.highest}</span>
                </div>
                <div className="px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                  <span className="text-slate-500 dark:text-slate-400 block">Pass Rate</span>
                  <span className="font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">{gradebookStats.passRate}%</span>
                </div>
                <button
                  type="button"
                  onClick={handleSaveMarks}
                  disabled={saving || gradebookStudents.length === 0}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 shadow-xs disabled:opacity-50 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  {saving ? 'Saving...' : 'Save Marks'}
                </button>
              </div>
            )}
          </div>

          {gradeSavedMsg && (
            <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
              {gradeSavedMsg}
            </div>
          )}

          {selectedExam ? (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700/80 dark:border-slate-800 shadow-xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50/80 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      <th className="py-3 px-4">Roll No</th>
                      <th className="py-3 px-4">Student</th>
                      <th className="py-3 px-4">Marks (Max {selectedExam.maxMarks})</th>
                      <th className="py-3 px-4">Grade</th>
                      <th className="py-3 px-4">Result</th>
                      <th className="py-3 px-4">Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                    {gradebookStudents.map((s) => {
                      const entry = marksDraft[s.id] || { marks: '', remarks: '' };
                      const hasVal = entry.marks !== '' && !Number.isNaN(Number(entry.marks));
                      const num = Number(entry.marks);
                      const { grade, percentage } = hasVal
                        ? computeLetterGrade(num, selectedExam.maxMarks)
                        : { grade: '—', percentage: 0 };
                      const passed = hasVal && num >= selectedExam.passingMarks;

                      return (
                        <tr key={s.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/50 dark:hover:bg-slate-800/50">
                          <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-600 dark:text-slate-300">
                            {s.rollNumber}
                          </td>
                          <td className="py-3 px-4 font-semibold text-slate-900 dark:text-slate-100">{fullName(s)}</td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2">
                              <input
                                type="number"
                                min={0}
                                max={selectedExam.maxMarks}
                                placeholder="—"
                                value={entry.marks}
                                onChange={(e) =>
                                  setMarksDraft((prev) => ({
                                    ...prev,
                                    [s.id]: { ...entry, marks: e.target.value },
                                  }))
                                }
                                className="w-24 px-3 py-1.5 text-sm font-semibold tabular-nums bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                              />
                              {hasVal && (
                                <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">({percentage}%)</span>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-4 font-bold text-slate-800 dark:text-slate-200">{grade}</td>
                          <td className="py-3 px-4">
                            {hasVal ? (
                              <Badge label={passed ? 'Passed' : 'Failed'} />
                            ) : (
                              <span className="text-xs text-slate-400">Pending</span>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <input
                              type="text"
                              placeholder="Optional feedback..."
                              value={entry.remarks}
                              onChange={(e) =>
                                setMarksDraft((prev) => ({
                                  ...prev,
                                  [s.id]: { ...entry, remarks: e.target.value },
                                }))
                              }
                              className="w-full max-w-xs px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                            />
                          </td>
                        </tr>
                      );
                    })}
                    {gradebookStudents.length === 0 && (
                      <tr>
                        <td colSpan={6}>
                          <EmptyState
                            icon={Award}
                            title="No students enrolled in this course"
                            description="Enroll students into this course before entering marks."
                          />
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-12 text-center text-sm text-slate-500 dark:text-slate-400">
              Schedule an examination first to enter student marks.
            </div>
          )}
        </div>
      )}

      {/* Schedule Exam Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit Exam — ${editing.title}` : 'Schedule New Examination'}
        subtitle="Set exam timing, venue, and grading thresholds"
        maxWidth="lg"
      >
        <form onSubmit={handleExamSubmit} className="space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs font-medium text-rose-700 dark:text-rose-400">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Exam Title *</label>
            <input
              type="text"
              required
              placeholder="e.g. Midterm Theory Assessment"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Course *</label>
              <select
                required
                value={form.courseId}
                onChange={(e) => setForm({ ...form, courseId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                <option value="">Select course...</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} — {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Exam Type</label>
              <select
                value={form.examType}
                onChange={(e) => setForm({ ...form, examType: e.target.value as ExamType })}
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                <option value="Midterm">Midterm</option>
                <option value="Final">Final</option>
                <option value="Quiz">Quiz</option>
                <option value="Practical">Practical</option>
                <option value="Assignment">Assignment</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Date *</label>
              <input
                type="date"
                required
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Start Time</label>
              <input
                type="time"
                value={form.startTime}
                onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Duration (mins)</label>
              <input
                type="number"
                min={10}
                max={480}
                value={form.durationMinutes}
                onChange={(e) => setForm({ ...form, durationMinutes: Number(e.target.value) || 60 })}
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Venue / Room</label>
              <input
                type="text"
                value={form.room}
                onChange={(e) => setForm({ ...form, room: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Max Marks</label>
              <input
                type="number"
                min={1}
                value={form.maxMarks}
                onChange={(e) => setForm({ ...form, maxMarks: Number(e.target.value) || 100 })}
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Passing</label>
              <input
                type="number"
                min={0}
                value={form.passingMarks}
                onChange={(e) => setForm({ ...form, passingMarks: Number(e.target.value) || 0 })}
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </div>

          <div className="max-w-xs">
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Status</label>
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value as ExamStatus })}
              className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="Scheduled">Scheduled</option>
              <option value="Completed">Completed</option>
              <option value="Graded">Graded</option>
            </select>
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
              {saving ? 'Saving...' : editing ? 'Save Exam' : 'Schedule Exam'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete Examination"
        message={
          deleting
            ? `Delete "${deleting.title}"? All recorded marks for this examination will also be deleted.`
            : ''
        }
        onConfirm={handleDelete}
        onCancel={() => setDeleting(null)}
        busy={saving}
      />
    </div>
  );
};
