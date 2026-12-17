import React, { useMemo } from 'react';
import {
  GraduationCap,
  Users,
  BookOpen,
  CalendarCheck,
  FileSpreadsheet,
  CreditCard,
  ArrowRight,
  AlertCircle,
  Clock,
  CheckCircle2,
  UserPlus,
  BookPlus,
  DollarSign,
  Activity,
  CalendarClock,
  Sparkles,
} from 'lucide-react';
import { DatabaseSchema, NavSection } from '../types';
import { Badge } from './ui/Badge';
import { AnalyticsCharts } from './AnalyticsCharts';
import {
  computeStudentAttendanceStats,
  formatCurrency,
  fullName,
} from '../utils/academic';

export type QuickActionType = 'add-student' | 'add-teacher' | 'add-course' | 'record-payment';

interface DashboardViewProps {
  db: DatabaseSchema;
  academicYear: string;
  onNavigate: (section: NavSection) => void;
  onQuickAction: (action: QuickActionType) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  db,
  academicYear,
  onNavigate,
  onQuickAction,
}) => {
  const activeStudents = db.students.filter((s) => s.status === 'Active').length;
  const activeTeachers = db.teachers.filter((t) => t.status === 'Active').length;
  const activeCourses = db.courses.filter((c) => c.status === 'Active').length;

  const totalAtt = db.attendance.length;
  const attendedCount = db.attendance.filter(
    (a) => a.status === 'Present' || a.status === 'Late' || a.status === 'Excused'
  ).length;
  const attendanceRate = totalAtt > 0 ? Math.round((attendedCount / totalAtt) * 100) : 100;

  const totalBilled = db.fees.reduce((sum, f) => sum + f.totalAmount, 0);
  const totalCollected = db.fees.reduce((sum, f) => sum + f.paidAmount, 0);
  const totalOutstanding = Math.max(0, totalBilled - totalCollected);
  const collectionPct = totalBilled > 0 ? Math.round((totalCollected / totalBilled) * 100) : 100;

  const upcomingExams = useMemo(
    () =>
      db.examinations
        .filter((e) => e.status === 'Scheduled')
        .sort((a, b) => a.date.localeCompare(b.date)),
    [db.examinations]
  );

  const overdueFees = db.fees.filter((f) => f.status === 'Overdue');
  const pendingOrOverdueFees = useMemo(
    () =>
      db.fees
        .filter((f) => f.status !== 'Paid')
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    [db.fees]
  );

  const studentMap = useMemo(
    () => new Map<string, DatabaseSchema['students'][number]>(db.students.map((s) => [s.id, s])),
    [db.students]
  );
  const courseMap = useMemo(
    () => new Map<string, DatabaseSchema['courses'][number]>(db.courses.map((c) => [c.id, c])),
    [db.courses]
  );

  const lowAttendanceStudents = useMemo(
    () =>
      db.students
        .map((s) => ({
          student: s,
          stats: computeStudentAttendanceStats(s.id, db.attendance),
        }))
        .filter((item) => item.stats.total > 0 && item.stats.rate < 75),
    [db.students, db.attendance]
  );

  // Recent Activity derived strictly from real database records
  const recentActivity = useMemo(() => {
    const events: Array<{
      id: string;
      date: string;
      title: string;
      meta: string;
      section: NavSection;
      badge: string;
    }> = [];

    for (const s of db.students.slice(0, 4)) {
      events.push({
        id: `act-stu-${s.id}`,
        date: s.admissionDate || '2026-01-01',
        title: `Student Enrolled: ${fullName(s)}`,
        meta: `${s.rollNumber} · ${s.program}`,
        section: 'students',
        badge: 'Enrollment',
      });
    }

    for (const f of db.fees.filter((x) => x.lastPaymentDate)) {
      const st = studentMap.get(f.studentId);
      events.push({
        id: `act-fee-${f.id}`,
        date: f.lastPaymentDate!,
        title: `Fee Payment: ${st ? fullName(st) : f.invoiceNumber}`,
        meta: `${formatCurrency(f.paidAmount)} via ${f.paymentMethod || 'Recorded'} (${f.invoiceNumber})`,
        section: 'fees',
        badge: 'Payment',
      });
    }

    for (const r of db.examResults.slice(0, 4)) {
      const st = studentMap.get(r.studentId);
      const ex = db.examinations.find((e) => e.id === r.examId);
      if (ex) {
        events.push({
          id: `act-res-${r.id}`,
          date: r.gradedAt || ex.date,
          title: `Result Graded: ${st ? fullName(st) : 'Student'}`,
          meta: `${ex.title} · ${r.marksObtained}/${ex.maxMarks}`,
          section: 'examinations',
          badge: 'Gradebook',
        });
      }
    }

    for (const a of db.attendance.slice(0, 3)) {
      const st = studentMap.get(a.studentId);
      const crs = courseMap.get(a.courseId);
      events.push({
        id: `act-att-${a.id}`,
        date: a.date,
        title: `Attendance (${a.status}): ${st ? fullName(st) : 'Student'}`,
        meta: `${crs?.code || 'Course'} · ${a.date}`,
        section: 'attendance',
        badge: 'Attendance',
      });
    }

    return events.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 7);
  }, [db.students, db.fees, db.examResults, db.examinations, db.attendance, studentMap, courseMap]);

  const cards: Array<{
    title: string;
    value: string;
    sub: string;
    pill: string;
    icon: React.ComponentType<{ className?: string }>;
    accentBg: string;
    target: NavSection;
  }> = [
    {
      title: 'Total Students',
      value: String(db.students.length),
      sub: `${activeStudents} active enrollees`,
      pill: `${Math.round((activeStudents / Math.max(1, db.students.length)) * 100)}% Active`,
      icon: GraduationCap,
      accentBg: 'bg-indigo-50 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400',
      target: 'students',
    },
    {
      title: 'Faculty & Teachers',
      value: String(db.teachers.length),
      sub: `${activeTeachers} active faculty members`,
      pill: `${new Set(db.teachers.map((t) => t.department)).size} Depts`,
      icon: Users,
      accentBg: 'bg-blue-50 dark:bg-blue-950/70 text-blue-600 dark:text-blue-400',
      target: 'teachers',
    },
    {
      title: 'Courses Offered',
      value: String(db.courses.length),
      sub: `${activeCourses} active this term`,
      pill: `${db.courses.reduce((sum, c) => sum + c.credits, 0)} Credits`,
      icon: BookOpen,
      accentBg: 'bg-sky-50 dark:bg-sky-950/70 text-sky-600 dark:text-sky-400',
      target: 'courses',
    },
    {
      title: 'Attendance Rate',
      value: `${attendanceRate}%`,
      sub: `${totalAtt} class marks logged`,
      pill: lowAttendanceStudents.length > 0 ? `${lowAttendanceStudents.length} Alerts` : 'Healthy',
      icon: CalendarCheck,
      accentBg: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400',
      target: 'attendance',
    },
    {
      title: 'Examinations',
      value: String(db.examinations.length),
      sub: `${upcomingExams.length} upcoming scheduled`,
      pill: `${db.examinations.filter((e) => e.status === 'Graded').length} Graded`,
      icon: FileSpreadsheet,
      accentBg: 'bg-violet-50 dark:bg-violet-950/60 text-violet-600 dark:text-violet-400',
      target: 'examinations',
    },
    {
      title: 'Fee Collection',
      value: formatCurrency(totalCollected),
      sub: `${formatCurrency(totalOutstanding)} balance due`,
      pill: `${collectionPct}% Collected`,
      icon: CreditCard,
      accentBg: 'bg-indigo-50 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400',
      target: 'fees',
    },
  ];

  const daysUntil = (dateStr: string) => {
    const today = new Date().toISOString().split('T')[0];
    const diffMs = new Date(dateStr).getTime() - new Date(today).getTime();
    const days = Math.round(diffMs / (1000 * 60 * 60 * 24));
    if (days === 0) return 'Today';
    if (days === 1) return 'Tomorrow';
    if (days > 1) return `In ${days} days`;
    return `${Math.abs(days)}d ago`;
  };

  return (
    <div className="space-y-6">
      {/* Executive Welcome + Quick Actions Bar */}
      <div className="rounded-2xl bg-gradient-to-r from-indigo-600 via-indigo-600 to-blue-600 p-5 sm:p-6 text-white shadow-lg shadow-indigo-600/15 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 text-[11px] font-semibold backdrop-blur-xs mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            {academicYear} · Academic Operations Hub
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
            EduSphere University Overview
          </h2>
          <p className="text-xs sm:text-sm text-indigo-100 mt-1">
            Monitor enrollment, attendance, examination schedules, and fee collections in real time.
          </p>
        </div>

        {/* Quick Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onQuickAction('add-student')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white text-indigo-700 hover:bg-indigo-50 text-xs font-bold shadow-xs transition-all cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5" />
            Add Student
          </button>
          <button
            type="button"
            onClick={() => onQuickAction('add-teacher')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/20 text-xs font-semibold backdrop-blur-xs transition-all cursor-pointer"
          >
            <Users className="w-3.5 h-3.5" />
            Add Faculty
          </button>
          <button
            type="button"
            onClick={() => onQuickAction('add-course')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/20 text-xs font-semibold backdrop-blur-xs transition-all cursor-pointer"
          >
            <BookPlus className="w-3.5 h-3.5" />
            Create Course
          </button>
          <button
            type="button"
            onClick={() => onQuickAction('record-payment')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/20 text-xs font-semibold backdrop-blur-xs transition-all cursor-pointer"
          >
            <DollarSign className="w-3.5 h-3.5" />
            Record Payment
          </button>
        </div>
      </div>

      {/* Redesigned KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.title}
              type="button"
              onClick={() => onNavigate(card.target)}
              className="group text-left bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200/90 dark:border-slate-800 shadow-xs hover:shadow-lg hover:-translate-y-0.5 hover:border-indigo-300 dark:hover:border-indigo-700 transition-all duration-200 cursor-pointer"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {card.title}
                    </p>
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-bold">
                      {card.pill}
                    </span>
                  </div>
                  <p className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mt-2 tabular-nums tracking-tight">
                    {card.value}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{card.sub}</p>
                </div>
                <div
                  className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${card.accentBg}`}
                >
                  <Icon className="w-5 h-5" />
                </div>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-semibold text-indigo-600 dark:text-indigo-400 group-hover:text-indigo-700 dark:group-hover:text-indigo-300">
                <span>Manage {card.title.split(' ')[0]}</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
              </div>
            </button>
          );
        })}
      </div>

      {/* 4 Interactive Analytics Charts */}
      <AnalyticsCharts db={db} onNavigate={onNavigate} />

      {/* Operational Row: Upcoming Events & Exam Reminders + Recent Activity + Attention Required */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Upcoming Events & Examination Reminders */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                <CalendarClock className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Upcoming Events & Exams
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Scheduled exams & fee deadlines
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('examinations')}
              className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
            >
              Schedule →
            </button>
          </div>

          <div className="space-y-2.5 flex-1">
            {upcomingExams.map((exam) => {
              const crs = courseMap.get(exam.courseId);
              return (
                <div
                  key={exam.id}
                  onClick={() => onNavigate('examinations')}
                  className="p-3 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 hover:border-indigo-200 dark:hover:border-indigo-700 transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300">
                      {crs?.code || 'EXAM'} · {exam.examType}
                    </span>
                    <span className="text-[11px] font-bold text-blue-600 dark:text-blue-400">
                      {daysUntil(exam.date)}
                    </span>
                  </div>
                  <div className="text-xs font-bold text-slate-900 dark:text-slate-100 mt-1.5">
                    {exam.title}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-2">
                    <Clock className="w-3 h-3" />
                    <span>
                      {exam.date} · {exam.startTime} · {exam.room}
                    </span>
                  </div>
                </div>
              );
            })}

            {pendingOrOverdueFees.slice(0, 2).map((fee) => {
              const st = studentMap.get(fee.studentId);
              return (
                <div
                  key={`due-${fee.id}`}
                  onClick={() => onNavigate('fees')}
                  className="p-3 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 hover:border-indigo-200 dark:hover:border-indigo-700 transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                      Fee Due: {fee.invoiceNumber}
                    </span>
                    <Badge label={fee.status} />
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-300 mt-1 tabular-nums">
                    {st ? fullName(st) : 'Student'} · Balance{' '}
                    {formatCurrency(fee.totalAmount - fee.paidAmount)} (Due {fee.dueDate})
                  </div>
                </div>
              );
            })}

            {upcomingExams.length === 0 && pendingOrOverdueFees.length === 0 && (
              <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                No upcoming exam or fee deadline reminders.
              </div>
            )}
          </div>
        </div>

        {/* Recent Activity Feed */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/70 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                <Activity className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Recent Activity</h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Latest persisted academic & fee events
                </p>
              </div>
            </div>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800 flex-1">
            {recentActivity.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.section)}
                className="w-full text-left py-2.5 px-2 -mx-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/60 flex items-start justify-between gap-3 transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {item.title}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {item.meta}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <span className="inline-block px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold">
                    {item.badge}
                  </span>
                  <div className="text-[10px] font-mono text-slate-400 mt-0.5">{item.date}</div>
                </div>
              </button>
            ))}

            {recentActivity.length === 0 && (
              <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                No recent records logged yet.
              </div>
            )}
          </div>
        </div>

        {/* Attention Required Alerts */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs p-5 flex flex-col">
          <div className="flex items-center gap-2 mb-4">
            <div className="w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <AlertCircle className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Attention Required
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Low attendance (&lt;75%) & overdue invoices
              </p>
            </div>
          </div>

          <div className="space-y-2.5 flex-1">
            {lowAttendanceStudents.map(({ student, stats }) => (
              <div
                key={`att-${student.id}`}
                onClick={() => onNavigate('attendance')}
                className="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/40 border border-amber-200/70 dark:border-amber-800/60 flex items-start gap-3 cursor-pointer hover:bg-amber-50 dark:hover:bg-amber-950/60 transition-colors"
              >
                <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    Low Attendance: {fullName(student)}
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                    {stats.rate}% ({stats.absent} absent out of {stats.total} sessions)
                  </div>
                </div>
              </div>
            ))}

            {overdueFees.map((fee) => {
              const student = studentMap.get(fee.studentId);
              return (
                <div
                  key={`fee-${fee.id}`}
                  onClick={() => onNavigate('fees')}
                  className="p-3 rounded-xl bg-rose-50/70 dark:bg-rose-950/40 border border-rose-200/70 dark:border-rose-800/60 flex items-start gap-3 cursor-pointer hover:bg-rose-50 dark:hover:bg-rose-950/60 transition-colors"
                >
                  <CreditCard className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      Overdue Fee: {student ? fullName(student) : 'Unknown'}
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 tabular-nums">
                      {fee.invoiceNumber} · Balance{' '}
                      {formatCurrency(fee.totalAmount - fee.paidAmount)} (Due {fee.dueDate})
                    </div>
                  </div>
                </div>
              );
            })}

            {lowAttendanceStudents.length === 0 && overdueFees.length === 0 && (
              <div className="flex flex-col items-center justify-center py-8 text-center text-slate-500 dark:text-slate-400">
                <CheckCircle2 className="w-8 h-8 text-emerald-500 mb-2" />
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">All clear!</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No overdue fees or attendance warnings.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
