import React, { useCallback, useEffect, useState } from 'react';
import { Loader2, RefreshCw } from 'lucide-react';
import { api, UnauthorizedError } from './api';
import { AdminUser, DatabaseSchema, NavSection, ThemeMode } from './types';
import { Layout } from './components/Layout';
import { LoginView } from './components/LoginView';
import { DashboardView, QuickActionType } from './components/DashboardView';
import { StudentsView } from './components/StudentsView';
import { TeachersView } from './components/TeachersView';
import { CoursesView } from './components/CoursesView';
import { AttendanceView } from './components/AttendanceView';
import { ExaminationsView } from './components/ExaminationsView';
import { FeesView } from './components/FeesView';
import { ConfirmDialog } from './components/ui/ConfirmDialog';
import { ToastBanner } from './components/ui/StateFeedback';

export default function App() {
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      return localStorage.getItem('edusphere_theme') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });
  const [academicYear, setAcademicYear] = useState<string>(() => {
    try {
      return localStorage.getItem('edusphere_academic_year') || '2026–2027 · Fall';
    } catch {
      return '2026–2027 · Fall';
    }
  });

  const [admin, setAdmin] = useState<AdminUser | null>(null);
  const [authChecking, setAuthChecking] = useState(true);

  const [db, setDb] = useState<DatabaseSchema | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [error, setError] = useState('');
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);

  const [searchPrefill, setSearchPrefill] = useState<{ section: NavSection; query: string } | null>(
    null
  );
  const [pendingQuickAction, setPendingQuickAction] = useState<QuickActionType | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
      root.classList.remove('light');
    } else {
      root.classList.remove('dark');
      root.classList.add('light');
    }
    try {
      localStorage.setItem('edusphere_theme', theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem('edusphere_academic_year', academicYear);
    } catch {
      // ignore
    }
  }, [academicYear]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const toggleTheme = () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));

  const loadSnapshot = useCallback(async () => {
    setLoadingData(true);
    try {
      setError('');
      const data = await api.bootstrap();
      setDb(data);
    } catch (err) {
      if (err instanceof UnauthorizedError) {
        setAdmin(null);
        setDb(null);
      } else {
        setError(err instanceof Error ? err.message : 'Unable to load EduSphere data.');
      }
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await api.me();
        if (active && res.authenticated) {
          setAdmin(res.admin);
          await loadSnapshot();
        }
      } catch {
        if (active) setAdmin(null);
      } finally {
        if (active) setAuthChecking(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [loadSnapshot]);

  const handleLogin = async (email: string, password: string) => {
    const res = await api.login(email, password);
    setAdmin(res.admin);
    await loadSnapshot();
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } finally {
      setAdmin(null);
      setDb(null);
      setActiveSection('dashboard');
    }
  };

  const handleResetDemo = async () => {
    setResetBusy(true);
    try {
      const resetDb = await api.resetToSeed();
      setDb(resetDb);
      setResetConfirmOpen(false);
      setToast({ type: 'success', message: 'Sample dataset restored successfully.' });
    } catch (err) {
      setToast({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to reset sample data.',
      });
    } finally {
      setResetBusy(false);
    }
  };

  const handleNavigate = useCallback((section: NavSection, searchQuery?: string) => {
    setActiveSection(section);
    if (searchQuery !== undefined && searchQuery !== '') {
      setSearchPrefill({ section, query: searchQuery });
    } else {
      setSearchPrefill(null);
    }
  }, []);

  const handleQuickAction = useCallback((action: QuickActionType) => {
    setPendingQuickAction(action);
    if (action === 'add-student') setActiveSection('students');
    else if (action === 'add-teacher') setActiveSection('teachers');
    else if (action === 'add-course') setActiveSection('courses');
    else if (action === 'record-payment') setActiveSection('fees');
  }, []);

  const clearPendingAction = useCallback(() => setPendingQuickAction(null), []);

  const runMutation = async (fn: () => Promise<unknown>, successMsg: string) => {
    try {
      await fn();
      await loadSnapshot();
      setToast({ type: 'success', message: successMsg });
    } catch (err) {
      setToast({
        type: 'error',
        message: err instanceof Error ? err.message : 'Operation failed.',
      });
      throw err;
    }
  };

  if (authChecking) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center gap-3 text-slate-600 dark:text-slate-300">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-600 dark:text-indigo-400" />
        <p className="text-sm font-semibold">Checking EduSphere session...</p>
      </div>
    );
  }

  if (!admin) {
    return <LoginView theme={theme} onToggleTheme={toggleTheme} onLogin={handleLogin} />;
  }

  if (loadingData && !db) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 p-6 sm:p-10">
        <div className="max-w-7xl mx-auto space-y-6 animate-pulse">
          <div className="h-16 rounded-2xl bg-slate-200/80 dark:bg-slate-800/80" />
          <div className="h-32 rounded-2xl bg-indigo-200/50 dark:bg-indigo-950/50" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="h-36 rounded-2xl bg-slate-200/80 dark:bg-slate-800/80" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error || !db) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center p-6 text-center">
        <div className="max-w-md bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Connection Error</h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {error || 'No data returned from server.'}
          </p>
          <button
            type="button"
            onClick={loadSnapshot}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  const pendingFeeCount = db.fees.filter((f) => f.status !== 'Paid').length;

  return (
    <>
      <Layout
        activeSection={activeSection}
        onNavigate={handleNavigate}
        onResetDemo={() => setResetConfirmOpen(true)}
        admin={admin}
        onLogout={handleLogout}
        theme={theme}
        onToggleTheme={toggleTheme}
        academicYear={academicYear}
        onChangeAcademicYear={setAcademicYear}
        db={db}
        counts={{
          students: db.students.length,
          teachers: db.teachers.length,
          courses: db.courses.length,
          exams: db.examinations.length,
          pendingFees: pendingFeeCount,
        }}
      >
        {toast && (
          <ToastBanner
            type={toast.type}
            message={toast.message}
            onDismiss={() => setToast(null)}
          />
        )}

        {activeSection === 'dashboard' && (
          <DashboardView
            db={db}
            academicYear={academicYear}
            onNavigate={handleNavigate}
            onQuickAction={handleQuickAction}
          />
        )}

        {activeSection === 'students' && (
          <StudentsView
            students={db.students}
            courses={db.courses}
            attendance={db.attendance}
            examinations={db.examinations}
            examResults={db.examResults}
            fees={db.fees}
            initialSearch={searchPrefill?.section === 'students' ? searchPrefill.query : undefined}
            autoOpenCreate={pendingQuickAction === 'add-student'}
            onConsumedAction={clearPendingAction}
            onCreate={(data) =>
              runMutation(() => api.createStudent(data), 'Student record created.')
            }
            onUpdate={(id, data) =>
              runMutation(() => api.updateStudent(id, data), 'Student record updated.')
            }
            onDelete={(id) =>
              runMutation(() => api.deleteStudent(id), 'Student record deleted.')
            }
          />
        )}

        {activeSection === 'teachers' && (
          <TeachersView
            teachers={db.teachers}
            courses={db.courses}
            initialSearch={searchPrefill?.section === 'teachers' ? searchPrefill.query : undefined}
            autoOpenCreate={pendingQuickAction === 'add-teacher'}
            onConsumedAction={clearPendingAction}
            onCreate={(data) =>
              runMutation(() => api.createTeacher(data), 'Faculty member added.')
            }
            onUpdate={(id, data) =>
              runMutation(() => api.updateTeacher(id, data), 'Faculty record updated.')
            }
            onDelete={(id) =>
              runMutation(() => api.deleteTeacher(id), 'Faculty member removed.')
            }
          />
        )}

        {activeSection === 'courses' && (
          <CoursesView
            courses={db.courses}
            teachers={db.teachers}
            students={db.students}
            initialSearch={searchPrefill?.section === 'courses' ? searchPrefill.query : undefined}
            autoOpenCreate={pendingQuickAction === 'add-course'}
            onConsumedAction={clearPendingAction}
            onCreate={(data) => runMutation(() => api.createCourse(data), 'Course created.')}
            onUpdate={(id, data) =>
              runMutation(() => api.updateCourse(id, data), 'Course updated.')
            }
            onDelete={(id) => runMutation(() => api.deleteCourse(id), 'Course deleted.')}
          />
        )}

        {activeSection === 'attendance' && (
          <AttendanceView
            students={db.students}
            courses={db.courses}
            attendance={db.attendance}
            onSaveBulk={(date, courseId, entries) =>
              runMutation(
                () => api.saveBulkAttendance(date, courseId, entries),
                `Attendance saved for ${date}.`
              )
            }
            onDeleteRecord={(id) =>
              runMutation(() => api.deleteAttendance(id), 'Attendance entry removed.')
            }
          />
        )}

        {activeSection === 'examinations' && (
          <ExaminationsView
            examinations={db.examinations}
            examResults={db.examResults}
            courses={db.courses}
            students={db.students}
            onCreateExam={(data) =>
              runMutation(() => api.createExamination(data), 'Examination scheduled.')
            }
            onUpdateExam={(id, data) =>
              runMutation(() => api.updateExamination(id, data), 'Examination updated.')
            }
            onDeleteExam={(id) =>
              runMutation(() => api.deleteExamination(id), 'Examination deleted.')
            }
            onSaveResults={(examId, results) =>
              runMutation(() => api.saveExamResults(examId, results), 'Examination marks saved.')
            }
          />
        )}

        {activeSection === 'fees' && (
          <FeesView
            fees={db.fees}
            students={db.students}
            initialSearch={searchPrefill?.section === 'fees' ? searchPrefill.query : undefined}
            autoOpenPayment={pendingQuickAction === 'record-payment'}
            onConsumedAction={clearPendingAction}
            onCreate={(data) =>
              runMutation(() => api.createFee(data), 'Fee invoice created.')
            }
            onUpdate={(id, data) =>
              runMutation(() => api.updateFee(id, data), 'Fee invoice updated.')
            }
            onRecordPayment={(id, amount, method, notes) =>
              runMutation(
                () => api.recordFeePayment(id, amount, method, notes),
                'Fee payment recorded.'
              )
            }
            onDelete={(id) =>
              runMutation(() => api.deleteFee(id), 'Fee invoice deleted.')
            }
          />
        )}
      </Layout>

      <ConfirmDialog
        open={resetConfirmOpen}
        title="Reset Sample Data"
        message="This will restore all students, teachers, courses, attendance logs, examinations, and fee records back to the initial sample dataset. Continue?"
        confirmLabel="Reset Data"
        onConfirm={handleResetDemo}
        onCancel={() => setResetConfirmOpen(false)}
        busy={resetBusy}
      />
    </>
  );
}
