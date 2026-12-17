import React, { useEffect, useMemo, useState } from 'react';
import { CalendarCheck, CheckCheck, Save, Trash2, BarChart3, ClipboardList } from 'lucide-react';
import { AttendanceRecord, AttendanceStatus, Course, Student } from '../types';
import { Badge } from './ui/Badge';
import { EmptyState } from './ui/StateFeedback';
import { computeStudentAttendanceStats, fullName } from '../utils/academic';

interface AttendanceViewProps {
  students: Student[];
  courses: Course[];
  attendance: AttendanceRecord[];
  onSaveBulk: (
    date: string,
    courseId: string,
    entries: Array<{ studentId: string; status: AttendanceStatus; notes?: string }>
  ) => Promise<void>;
  onDeleteRecord: (id: string) => Promise<void>;
}

const STATUSES: AttendanceStatus[] = ['Present', 'Late', 'Excused', 'Absent'];

const pillColors: Record<AttendanceStatus, { active: string; idle: string }> = {
  Present: {
    active: 'bg-emerald-600 text-white border-emerald-600 shadow-xs',
    idle: 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 hover:text-emerald-700 dark:hover:text-emerald-300',
  },
  Late: {
    active: 'bg-amber-500 text-white border-amber-500 shadow-xs',
    idle: 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-amber-50 dark:hover:bg-amber-950/50 hover:text-amber-700 dark:hover:text-amber-300',
  },
  Excused: {
    active: 'bg-sky-600 text-white border-sky-600 shadow-xs',
    idle: 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-sky-50 hover:text-sky-700 dark:text-sky-300',
  },
  Absent: {
    active: 'bg-rose-600 text-white border-rose-600 shadow-xs',
    idle: 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-rose-700 dark:hover:text-rose-300',
  },
};

export const AttendanceView: React.FC<AttendanceViewProps> = ({
  students,
  courses,
  attendance,
  onSaveBulk,
  onDeleteRecord,
}) => {
  const [subTab, setSubTab] = useState<'mark' | 'analytics'>('mark');
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [selectedCourseId, setSelectedCourseId] = useState<string>(() => courses[0]?.id || '');

  const [draft, setDraft] = useState<Record<string, { status: AttendanceStatus; notes: string }>>({});
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');

  const [historyCourseFilter, setHistoryCourseFilter] = useState('ALL');

  const studentMap = useMemo(() => new Map(students.map((s) => [s.id, s])), [students]);
  const courseMap = useMemo(() => new Map(courses.map((c) => [c.id, c])), [courses]);

  const enrolledStudents = useMemo(
    () => students.filter((s) => s.enrolledCourseIds.includes(selectedCourseId)),
    [students, selectedCourseId]
  );

  useEffect(() => {
    if (!selectedCourseId && courses[0]) {
      setSelectedCourseId(courses[0].id);
    }
  }, [courses, selectedCourseId]);

  useEffect(() => {
    const existingForDay = new Map<string, AttendanceRecord>(
      attendance
        .filter((a) => a.date === selectedDate && a.courseId === selectedCourseId)
        .map((a) => [a.studentId, a])
    );

    const nextDraft: Record<string, { status: AttendanceStatus; notes: string }> = {};
    for (const s of enrolledStudents) {
      const rec = existingForDay.get(s.id);
      nextDraft[s.id] = {
        status: rec?.status || 'Present',
        notes: rec?.notes || '',
      };
    }
    setDraft(nextDraft);
    setSavedNotice('');
  }, [selectedDate, selectedCourseId, enrolledStudents, attendance]);

  const markAllPresent = () => {
    setDraft((prev) => {
      const next = { ...prev };
      for (const s of enrolledStudents) {
        next[s.id] = { ...(next[s.id] || { notes: '' }), status: 'Present' };
      }
      return next;
    });
  };

  const handleSave = async () => {
    if (!selectedCourseId || enrolledStudents.length === 0) return;
    setSaving(true);
    setSavedNotice('');
    try {
      const entries = enrolledStudents.map((s) => ({
        studentId: s.id,
        status: draft[s.id]?.status || 'Present',
        notes: draft[s.id]?.notes || '',
      }));
      await onSaveBulk(selectedDate, selectedCourseId, entries);
      setSavedNotice(`Attendance saved for ${entries.length} students on ${selectedDate}.`);
    } finally {
      setSaving(false);
    }
  };

  const filteredHistory = useMemo(() => {
    return attendance
      .filter((a) => (historyCourseFilter === 'ALL' ? true : a.courseId === historyCourseFilter))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [attendance, historyCourseFilter]);

  return (
    <div className="space-y-5">
      {/* Sub-tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setSubTab('mark')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              subTab === 'mark' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs' : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <ClipboardList className="w-4 h-4" />
            Daily Register
          </button>
          <button
            type="button"
            onClick={() => setSubTab('analytics')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              subTab === 'analytics'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            Attendance Analytics & Logs
          </button>
        </div>
      </div>

      {subTab === 'mark' ? (
        <div className="space-y-4">
          {/* Controls */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700/80 dark:border-slate-800 p-4 shadow-xs flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 flex-1 max-w-2xl">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Session Date</label>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Course</label>
                <select
                  value={selectedCourseId}
                  onChange={(e) => setSelectedCourseId(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                >
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} — {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={markAllPresent}
                disabled={enrolledStudents.length === 0}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 dark:hover:bg-slate-700 rounded-xl disabled:opacity-50 cursor-pointer"
              >
                <CheckCheck className="w-4 h-4" />
                Mark All Present
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={saving || enrolledStudents.length === 0}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-xs disabled:opacity-50 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                {saving ? 'Saving...' : 'Save Attendance Sheet'}
              </button>
            </div>
          </div>

          {savedNotice && (
            <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
              <CalendarCheck className="w-4 h-4 text-emerald-600" />
              {savedNotice}
            </div>
          )}

          {/* Register Table */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700/80 dark:border-slate-800 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/80 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-4">Roll No</th>
                    <th className="py-3 px-4">Student</th>
                    <th className="py-3 px-4">Attendance Status</th>
                    <th className="py-3 px-4">Remarks / Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                  {enrolledStudents.map((s) => {
                    const entry = draft[s.id] || { status: 'Present' as AttendanceStatus, notes: '' };
                    return (
                      <tr key={s.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/50 dark:hover:bg-slate-800/50">
                        <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-600 dark:text-slate-300">
                          {s.rollNumber}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-900 dark:text-slate-100">{fullName(s)}</div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">{s.program}</div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex flex-wrap gap-1.5">
                            {STATUSES.map((st) => {
                              const isSelected = entry.status === st;
                              return (
                                <button
                                  key={st}
                                  type="button"
                                  onClick={() =>
                                    setDraft((prev) => ({
                                      ...prev,
                                      [s.id]: { ...entry, status: st },
                                    }))
                                  }
                                  className={`px-3 py-1 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                                    isSelected ? pillColors[st].active : pillColors[st].idle
                                  }`}
                                >
                                  {st}
                                </button>
                              );
                            })}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <input
                            type="text"
                            placeholder="Optional note..."
                            value={entry.notes}
                            onChange={(e) =>
                              setDraft((prev) => ({
                                ...prev,
                                [s.id]: { ...entry, notes: e.target.value },
                              }))
                            }
                            className="w-full max-w-xs px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                          />
                        </td>
                      </tr>
                    );
                  })}

                  {enrolledStudents.length === 0 && (
                    <tr>
                      <td colSpan={4}>
                        <EmptyState
                          icon={CalendarCheck}
                          title="No enrolled students in this course"
                          description="Enroll students into this course first to mark daily attendance."
                        />
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          {/* Student Attendance Summary */}
          <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700/80 dark:border-slate-800 shadow-xs p-5">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Student Attendance Summary</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">Cumulative presence rate across all sessions</p>
            <div className="space-y-3.5 max-h-[520px] overflow-y-auto pr-1">
              {students.map((s) => {
                const stats = computeStudentAttendanceStats(s.id, attendance);
                return (
                  <div key={s.id} className="p-3 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/50">
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <div>
                        <span className="font-bold text-slate-800 dark:text-slate-200">{fullName(s)}</span>
                        <span className="text-slate-400 font-mono ml-2">{s.rollNumber}</span>
                      </div>
                      <span
                        className={`font-bold tabular-nums ${
                          stats.total === 0
                            ? 'text-slate-400'
                            : stats.rate >= 75
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-rose-600'
                        }`}
                      >
                        {stats.total > 0 ? `${stats.rate}%` : 'N/A'}
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden mb-1.5">
                      <div
                        className={`h-full rounded-full ${
                          stats.rate >= 85
                            ? 'bg-emerald-500'
                            : stats.rate >= 75
                              ? 'bg-amber-500'
                              : 'bg-rose-500'
                        }`}
                        style={{ width: `${stats.total > 0 ? stats.rate : 0}%` }}
                      />
                    </div>
                    <div className="flex gap-3 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      <span>P: {stats.present}</span>
                      <span>L: {stats.late}</span>
                      <span>E: {stats.excused}</span>
                      <span>A: {stats.absent}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Attendance Log */}
          <div className="lg:col-span-3 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700/80 dark:border-slate-800 shadow-xs overflow-hidden flex flex-col">
            <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Attendance Logs</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">{filteredHistory.length} records</p>
              </div>
              <select
                value={historyCourseFilter}
                onChange={(e) => setHistoryCourseFilter(e.target.value)}
                className="px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none"
              >
                <option value="ALL">All Courses</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} — {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="overflow-x-auto max-h-[520px]">
              <table className="w-full text-xs text-left border-collapse">
                <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 uppercase sticky top-0">
                  <tr>
                    <th className="py-2.5 px-4">Date</th>
                    <th className="py-2.5 px-4">Course</th>
                    <th className="py-2.5 px-4">Student</th>
                    <th className="py-2.5 px-4">Status</th>
                    <th className="py-2.5 px-4">Notes</th>
                    <th className="py-2.5 px-4 text-right">Remove</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredHistory.map((rec) => {
                    const st = studentMap.get(rec.studentId);
                    const crs = courseMap.get(rec.courseId);
                    return (
                      <tr key={rec.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50 dark:hover:bg-slate-800/60">
                        <td className="py-2.5 px-4 font-mono text-slate-600 dark:text-slate-300">{rec.date}</td>
                        <td className="py-2.5 px-4 font-semibold text-slate-700 dark:text-slate-300">{crs?.code || '—'}</td>
                        <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-slate-100">
                          {st ? fullName(st) : 'Unknown'}
                        </td>
                        <td className="py-2.5 px-4">
                          <Badge label={rec.status} />
                        </td>
                        <td className="py-2.5 px-4 text-slate-500 dark:text-slate-400">{rec.notes || '—'}</td>
                        <td className="py-2.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => onDeleteRecord(rec.id)}
                            className="p-1 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                            title="Delete log entry"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredHistory.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-slate-500 dark:text-slate-400">
                        No attendance logs found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
