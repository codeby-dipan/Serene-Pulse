import React, { useMemo, useState } from 'react';
import { DatabaseSchema, NavSection } from '../types';
import { formatCurrency } from '../utils/academic';

interface AnalyticsChartsProps {
  db: DatabaseSchema;
  onNavigate: (section: NavSection) => void;
}

export const AnalyticsCharts: React.FC<AnalyticsChartsProps> = ({ db, onNavigate }) => {
  const [hoveredProgram, setHoveredProgram] = useState<string | null>(null);
  const [hoveredAttStatus, setHoveredAttStatus] = useState<string | null>(null);
  const [hoveredFeeCat, setHoveredFeeCat] = useState<string | null>(null);

  // 1. Student Enrollment by Program
  const enrollmentByProgram = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of db.students) {
      const key = s.program || 'General';
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    const entries = Array.from(counts.entries())
      .map(([program, count]) => ({
        program,
        short: program.replace(/^B\.(Sc\.|Tech)\s*/i, ''),
        count,
      }))
      .sort((a, b) => b.count - a.count);
    const max = Math.max(1, ...entries.map((e) => e.count));
    return { entries, max };
  }, [db.students]);

  // 2. Attendance Breakdown (Donut Chart)
  const attendanceBreakdown = useMemo(() => {
    const total = db.attendance.length;
    const present = db.attendance.filter((a) => a.status === 'Present').length;
    const late = db.attendance.filter((a) => a.status === 'Late').length;
    const excused = db.attendance.filter((a) => a.status === 'Excused').length;
    const absent = db.attendance.filter((a) => a.status === 'Absent').length;
    const segments = [
      { label: 'Present', count: present, color: '#4f46e5', trackClass: 'bg-indigo-600' },
      { label: 'Late', count: late, color: '#0ea5e9', trackClass: 'bg-sky-500' },
      { label: 'Excused', count: excused, color: '#6366f1', trackClass: 'bg-indigo-400' },
      { label: 'Absent', count: absent, color: '#f43f5e', trackClass: 'bg-rose-500' },
    ];
    const rate = total > 0 ? Math.round(((present + late + excused) / total) * 100) : 100;
    return { total, rate, segments };
  }, [db.attendance]);

  // 3. Fee Collection by Category
  const feeByCategory = useMemo(() => {
    const map = new Map<string, { billed: number; collected: number }>();
    for (const f of db.fees) {
      const curr = map.get(f.category) || { billed: 0, collected: 0 };
      curr.billed += f.totalAmount;
      curr.collected += f.paidAmount;
      map.set(f.category, curr);
    }
    const items = Array.from(map.entries())
      .map(([category, vals]) => ({
        category,
        billed: vals.billed,
        collected: vals.collected,
        outstanding: Math.max(0, vals.billed - vals.collected),
        pct: vals.billed > 0 ? Math.round((vals.collected / vals.billed) * 100) : 100,
      }))
      .sort((a, b) => b.billed - a.billed);
    const maxBilled = Math.max(1, ...items.map((i) => i.billed));
    return { items, maxBilled };
  }, [db.fees]);

  // 4. Course Distribution by Department
  const courseByDept = useMemo(() => {
    const map = new Map<string, { courses: number; enrolled: number; capacity: number }>();
    for (const c of db.courses) {
      const curr = map.get(c.department) || { courses: 0, enrolled: 0, capacity: 0 };
      const enrolledCount = db.students.filter((s) => s.enrolledCourseIds.includes(c.id)).length;
      curr.courses += 1;
      curr.enrolled += enrolledCount;
      curr.capacity += c.maxCapacity;
      map.set(c.department, curr);
    }
    return Array.from(map.entries())
      .map(([department, vals]) => ({
        department,
        ...vals,
        utilization: vals.capacity > 0 ? Math.round((vals.enrolled / vals.capacity) * 100) : 0,
      }))
      .sort((a, b) => b.enrolled - a.enrolled);
  }, [db.courses, db.students]);

  // SVG Donut math
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  let runningOffset = 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Chart 1: Student Enrollment by Program */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-5 shadow-xs hover:shadow-md transition-all">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Student Enrollment by Program
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Distribution across {db.students.length} total students
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('students')}
            className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
          >
            Directory →
          </button>
        </div>

        {enrollmentByProgram.entries.length === 0 ? (
          <div className="h-44 flex items-center justify-center text-xs text-slate-400">
            No student enrollment data yet.
          </div>
        ) : (
          <div className="space-y-3">
            {enrollmentByProgram.entries.map((item) => {
              const pct = Math.round((item.count / enrollmentByProgram.max) * 100);
              const share =
                db.students.length > 0 ? Math.round((item.count / db.students.length) * 100) : 0;
              const isHovered = hoveredProgram === item.program;
              return (
                <div
                  key={item.program}
                  onMouseEnter={() => setHoveredProgram(item.program)}
                  onMouseLeave={() => setHoveredProgram(null)}
                  onClick={() => onNavigate('students')}
                  className="group cursor-pointer rounded-xl p-2 -mx-2 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
                >
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-semibold text-slate-700 dark:text-slate-200 truncate pr-2">
                      {item.program}
                    </span>
                    <span className="font-bold text-indigo-600 dark:text-indigo-400 tabular-nums shrink-0">
                      {item.count} {item.count === 1 ? 'student' : 'students'} ({share}%)
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        isHovered
                          ? 'bg-gradient-to-r from-indigo-500 to-blue-500'
                          : 'bg-gradient-to-r from-indigo-600 to-blue-600'
                      }`}
                      style={{ width: `${Math.max(pct, 8)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Chart 2: Attendance Analytics Donut */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-5 shadow-xs hover:shadow-md transition-all">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Attendance Breakdown
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {attendanceBreakdown.total} logged class sessions
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('attendance')}
            className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
          >
            Register →
          </button>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-6 py-1">
          <div className="relative w-32 h-32 shrink-0">
            <svg viewBox="0 0 112 112" className="w-full h-full -rotate-90">
              <circle
                cx="56"
                cy="56"
                r={radius}
                fill="none"
                stroke="currentColor"
                strokeWidth="12"
                className="text-slate-100 dark:text-slate-800"
              />
              {attendanceBreakdown.total > 0 &&
                attendanceBreakdown.segments.map((seg) => {
                  const segLen = (seg.count / attendanceBreakdown.total) * circumference;
                  const dashArray = `${segLen} ${circumference - segLen}`;
                  const dashOffset = -runningOffset;
                  runningOffset += segLen;
                  const active = hoveredAttStatus === seg.label;
                  return (
                    <circle
                      key={seg.label}
                      cx="56"
                      cy="56"
                      r={radius}
                      fill="none"
                      stroke={seg.color}
                      strokeWidth={active ? 15 : 12}
                      strokeDasharray={dashArray}
                      strokeDashoffset={dashOffset}
                      className="transition-all duration-200 cursor-pointer"
                      onMouseEnter={() => setHoveredAttStatus(seg.label)}
                      onMouseLeave={() => setHoveredAttStatus(null)}
                    />
                  );
                })}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
              <span className="text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums">
                {attendanceBreakdown.rate}%
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Presence
              </span>
            </div>
          </div>

          <div className="flex-1 w-full grid grid-cols-2 gap-2.5">
            {attendanceBreakdown.segments.map((seg) => {
              const pct =
                attendanceBreakdown.total > 0
                  ? Math.round((seg.count / attendanceBreakdown.total) * 100)
                  : 0;
              return (
                <div
                  key={seg.label}
                  onMouseEnter={() => setHoveredAttStatus(seg.label)}
                  onMouseLeave={() => setHoveredAttStatus(null)}
                  onClick={() => onNavigate('attendance')}
                  className={`p-3 rounded-xl border transition-all cursor-pointer ${
                    hoveredAttStatus === seg.label
                      ? 'border-indigo-300 dark:border-indigo-700 bg-indigo-50/50 dark:bg-indigo-950/40'
                      : 'border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50'
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
                    <span className={`w-2.5 h-2.5 rounded-full ${seg.trackClass}`} />
                    {seg.label}
                  </div>
                  <div className="mt-1 flex items-baseline justify-between tabular-nums">
                    <span className="text-lg font-extrabold text-slate-900 dark:text-white">
                      {seg.count}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      {pct}%
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Chart 3: Fee Collection by Category */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-5 shadow-xs hover:shadow-md transition-all">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Fee Collection by Category
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Collected vs. outstanding across billing categories
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('fees')}
            className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
          >
            Fee Ledger →
          </button>
        </div>

        <div className="space-y-3">
          {feeByCategory.items.map((item) => {
            const collectedWidth = Math.round((item.collected / feeByCategory.maxBilled) * 100);
            const outstandingWidth = Math.round((item.outstanding / feeByCategory.maxBilled) * 100);
            return (
              <div
                key={item.category}
                onMouseEnter={() => setHoveredFeeCat(item.category)}
                onMouseLeave={() => setHoveredFeeCat(null)}
                onClick={() => onNavigate('fees')}
                className="cursor-pointer rounded-xl p-2 -mx-2 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
              >
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    {item.category}
                  </span>
                  <span className="tabular-nums text-slate-500 dark:text-slate-400">
                    <strong className="text-indigo-600 dark:text-indigo-400">
                      {formatCurrency(item.collected)}
                    </strong>{' '}
                    / {formatCurrency(item.billed)} ({item.pct}%)
                  </span>
                </div>
                <div className="w-full h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden flex">
                  <div
                    className={`h-full transition-all duration-300 ${
                      hoveredFeeCat === item.category ? 'bg-indigo-500' : 'bg-indigo-600'
                    }`}
                    style={{ width: `${collectedWidth}%` }}
                  />
                  {item.outstanding > 0 && (
                    <div
                      className="h-full bg-amber-400/80 dark:bg-amber-500/70 transition-all duration-300"
                      style={{ width: `${Math.max(outstandingWidth, 2)}%` }}
                    />
                  )}
                </div>
              </div>
            );
          })}
          <div className="flex items-center gap-4 pt-1 text-[11px] text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-indigo-600" />
              Collected
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-amber-400" />
              Outstanding
            </span>
          </div>
        </div>
      </div>

      {/* Chart 4: Course Distribution by Department */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-5 shadow-xs hover:shadow-md transition-all">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Department Course Distribution
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Active courses and seat utilization per department
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('courses')}
            className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
          >
            Courses →
          </button>
        </div>

        <div className="space-y-3">
          {courseByDept.map((dept) => (
            <div
              key={dept.department}
              onClick={() => onNavigate('courses')}
              className="cursor-pointer rounded-xl p-2.5 border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 hover:border-indigo-200 dark:hover:border-indigo-700 transition-colors"
            >
              <div className="flex items-center justify-between text-xs mb-1.5">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                    {dept.department}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 text-[10px] font-bold shrink-0">
                    {dept.courses} {dept.courses === 1 ? 'course' : 'courses'}
                  </span>
                </div>
                <span className="text-xs font-bold text-slate-600 dark:text-slate-300 tabular-nums shrink-0">
                  {dept.enrolled}/{dept.capacity} seats ({dept.utilization}%)
                </span>
              </div>
              <div className="w-full h-2 bg-slate-200/70 dark:bg-slate-700 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-blue-600 to-indigo-500 rounded-full transition-all"
                  style={{ width: `${Math.max(dept.utilization, dept.enrolled > 0 ? 5 : 0)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
