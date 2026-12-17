import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  LayoutDashboard,
  GraduationCap,
  Users,
  BookOpen,
  CalendarCheck,
  FileSpreadsheet,
  CreditCard,
  Menu,
  X,
  RotateCcw,
  School,
  LogOut,
  ShieldCheck,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Bell,
  Calendar,
  ChevronDown,
  AlertCircle,
  Clock,
} from 'lucide-react';
import { AdminUser, DatabaseSchema, NavSection, ThemeMode } from '../types';
import { ThemeToggle } from './ui/ThemeToggle';
import { computeStudentAttendanceStats, formatCurrency, fullName } from '../utils/academic';

interface LayoutProps {
  activeSection: NavSection;
  onNavigate: (section: NavSection, searchQuery?: string) => void;
  onResetDemo: () => void;
  admin: AdminUser;
  onLogout: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  academicYear: string;
  onChangeAcademicYear: (year: string) => void;
  db: DatabaseSchema;
  counts: {
    students: number;
    teachers: number;
    courses: number;
    exams: number;
    pendingFees: number;
  };
  children: React.ReactNode;
}

const navGroups: Array<{
  heading: string;
  items: Array<{
    id: NavSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badgeKey?: keyof LayoutProps['counts'];
  }>;
}> = [
  {
    heading: 'Overview',
    items: [{ id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard }],
  },
  {
    heading: 'Academic Directory',
    items: [
      { id: 'students', label: 'Students', icon: GraduationCap, badgeKey: 'students' },
      { id: 'teachers', label: 'Teachers', icon: Users, badgeKey: 'teachers' },
      { id: 'courses', label: 'Courses', icon: BookOpen, badgeKey: 'courses' },
    ],
  },
  {
    heading: 'Operations & Finance',
    items: [
      { id: 'attendance', label: 'Attendance', icon: CalendarCheck },
      { id: 'examinations', label: 'Examinations', icon: FileSpreadsheet, badgeKey: 'exams' },
      { id: 'fees', label: 'Fee Records', icon: CreditCard, badgeKey: 'pendingFees' },
    ],
  },
];

const ACADEMIC_YEARS = [
  '2026–2027 · Fall',
  '2026–2027 · Spring',
  '2025–2026 · Annual',
];

export const Layout: React.FC<LayoutProps> = ({
  activeSection,
  onNavigate,
  onResetDemo,
  admin,
  onLogout,
  theme,
  onToggleTheme,
  academicYear,
  onChangeAcademicYear,
  db,
  counts,
  children,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('edusphere_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });

  const [globalQuery, setGlobalQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const searchRef = useRef<HTMLInputElement>(null);
  const searchBoxRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      localStorage.setItem('edusphere_sidebar_collapsed', String(collapsed));
    } catch {
      // ignore
    }
  }, [collapsed]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (e.key === 'Escape') {
        setSearchFocused(false);
        setNotifOpen(false);
        setProfileOpen(false);
      }
    };
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (searchBoxRef.current && !searchBoxRef.current.contains(target)) setSearchFocused(false);
      if (notifRef.current && !notifRef.current.contains(target)) setNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(target)) setProfileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('mousedown', onMouseDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('mousedown', onMouseDown);
    };
  }, []);

  const allItems = navGroups.flatMap((g) => g.items);
  const currentItem = allItems.find((n) => n.id === activeSection) || allItems[0];

  // Global search results across real persisted records
  const searchResults = useMemo(() => {
    const q = globalQuery.trim().toLowerCase();
    if (!q) return [];
    const results: Array<{
      id: string;
      title: string;
      subtitle: string;
      section: NavSection;
      badge: string;
      query: string;
    }> = [];

    for (const s of db.students) {
      const name = fullName(s);
      if (
        name.toLowerCase().includes(q) ||
        s.rollNumber.toLowerCase().includes(q) ||
        s.program.toLowerCase().includes(q)
      ) {
        results.push({
          id: s.id,
          title: name,
          subtitle: `${s.rollNumber} · ${s.program}`,
          section: 'students',
          badge: 'Student',
          query: s.rollNumber,
        });
      }
    }

    for (const t of db.teachers) {
      const name = fullName(t);
      if (
        name.toLowerCase().includes(q) ||
        t.employeeId.toLowerCase().includes(q) ||
        t.department.toLowerCase().includes(q)
      ) {
        results.push({
          id: t.id,
          title: name,
          subtitle: `${t.employeeId} · ${t.department}`,
          section: 'teachers',
          badge: 'Faculty',
          query: t.employeeId,
        });
      }
    }

    for (const c of db.courses) {
      if (
        c.code.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        c.department.toLowerCase().includes(q)
      ) {
        results.push({
          id: c.id,
          title: `${c.code} — ${c.name}`,
          subtitle: `${c.department} · ${c.schedule}`,
          section: 'courses',
          badge: 'Course',
          query: c.code,
        });
      }
    }

    for (const ex of db.examinations) {
      if (ex.title.toLowerCase().includes(q) || ex.examType.toLowerCase().includes(q)) {
        results.push({
          id: ex.id,
          title: ex.title,
          subtitle: `${ex.examType} · ${ex.date} (${ex.room})`,
          section: 'examinations',
          badge: 'Exam',
          query: '',
        });
      }
    }

    for (const f of db.fees) {
      if (f.invoiceNumber.toLowerCase().includes(q) || f.category.toLowerCase().includes(q)) {
        results.push({
          id: f.id,
          title: f.invoiceNumber,
          subtitle: `${f.category} · ${formatCurrency(f.totalAmount)} (${f.status})`,
          section: 'fees',
          badge: 'Fee',
          query: f.invoiceNumber,
        });
      }
    }

    return results.slice(0, 8);
  }, [globalQuery, db]);

  // Notifications from live DB alerts
  const notifications = useMemo(() => {
    const items: Array<{
      id: string;
      title: string;
      detail: string;
      section: NavSection;
      tone: 'amber' | 'rose' | 'indigo';
    }> = [];

    for (const s of db.students) {
      const stats = computeStudentAttendanceStats(s.id, db.attendance);
      if (stats.total > 0 && stats.rate < 75) {
        items.push({
          id: `notif-att-${s.id}`,
          title: `Low Attendance: ${fullName(s)}`,
          detail: `${stats.rate}% presence (${stats.absent} absences)`,
          section: 'attendance',
          tone: 'amber',
        });
      }
    }

    const studentMap = new Map(db.students.map((s) => [s.id, s]));
    for (const f of db.fees) {
      if (f.status === 'Overdue') {
        const st = studentMap.get(f.studentId);
        items.push({
          id: `notif-fee-${f.id}`,
          title: `Overdue Fee: ${st ? fullName(st) : f.invoiceNumber}`,
          detail: `${f.invoiceNumber} · ${formatCurrency(f.totalAmount - f.paidAmount)} due`,
          section: 'fees',
          tone: 'rose',
        });
      }
    }

    for (const ex of db.examinations.filter((e) => e.status === 'Scheduled')) {
      items.push({
        id: `notif-exam-${ex.id}`,
        title: `Upcoming Exam: ${ex.title}`,
        detail: `${ex.date} at ${ex.startTime} · ${ex.room}`,
        section: 'examinations',
        tone: 'indigo',
      });
    }

    return items;
  }, [db]);

  const handleSelect = (id: NavSection) => {
    onNavigate(id);
    setMobileOpen(false);
  };

  const renderSidebar = (isMobile = false) => {
    const isCollapsed = !isMobile && collapsed;
    return (
      <div className="flex flex-col h-full bg-slate-900 dark:bg-slate-950 text-slate-200 border-r border-slate-800/90 select-none">
        {/* Brand Header */}
        <div
          className={`h-16 px-4 flex items-center border-b border-slate-800/80 ${
            isCollapsed ? 'justify-center' : 'justify-between'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-blue-600 flex items-center justify-center text-white shadow-lg shadow-indigo-500/30 shrink-0">
              <School className="w-5 h-5" />
            </div>
            {!isCollapsed && (
              <div className="min-w-0">
                <div className="font-display font-bold text-white text-base tracking-tight leading-none truncate">
                  EduSphere
                </div>
                <div className="text-[11px] text-indigo-300/80 mt-1 font-medium truncate">
                  University ERP
                </div>
              </div>
            )}
          </div>

          {isMobile ? (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="p-1.5 text-slate-400 hover:text-white rounded-lg cursor-pointer"
              aria-label="Close navigation"
            >
              <X className="w-5 h-5" />
            </button>
          ) : (
            !isCollapsed && (
              <button
                type="button"
                onClick={() => setCollapsed(true)}
                className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                title="Collapse sidebar"
                aria-label="Collapse sidebar"
              >
                <PanelLeftClose className="w-4 h-4" />
              </button>
            )
          )}
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-3 py-4 space-y-5 overflow-y-auto">
          {isCollapsed && (
            <div className="flex justify-center pb-1">
              <button
                type="button"
                onClick={() => setCollapsed(false)}
                className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
                title="Expand sidebar"
                aria-label="Expand sidebar"
              >
                <PanelLeftOpen className="w-4 h-4" />
              </button>
            </div>
          )}

          {navGroups.map((group) => (
            <div key={group.heading} className="space-y-1">
              {!isCollapsed && (
                <div className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  {group.heading}
                </div>
              )}
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                const badge = item.badgeKey ? counts[item.badgeKey] : undefined;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelect(item.id)}
                    title={isCollapsed ? item.label : undefined}
                    className={`w-full flex items-center ${
                      isCollapsed ? 'justify-center px-2' : 'justify-between px-3'
                    } py-2.5 rounded-xl text-sm font-medium transition-all duration-150 cursor-pointer relative group ${
                      active
                        ? 'bg-gradient-to-r from-indigo-600 to-blue-600 text-white shadow-md shadow-indigo-600/25'
                        : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Icon
                        className={`w-4.5 h-4.5 shrink-0 ${
                          active ? 'text-white' : 'text-slate-400 group-hover:text-indigo-300'
                        }`}
                      />
                      {!isCollapsed && <span className="truncate">{item.label}</span>}
                    </span>
                    {!isCollapsed && badge !== undefined && badge > 0 && (
                      <span
                        className={`text-[11px] px-2 py-0.5 rounded-full font-semibold tabular-nums ${
                          active
                            ? 'bg-white/20 text-white'
                            : item.id === 'fees'
                              ? 'bg-amber-500/20 text-amber-300'
                              : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {badge}
                      </span>
                    )}
                    {isCollapsed && badge !== undefined && badge > 0 && item.id === 'fees' && (
                      <span className="absolute top-1.5 right-2 w-2 h-2 rounded-full bg-amber-400" />
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Footer Actions */}
        <div className="p-3 border-t border-slate-800/80 space-y-2">
          {!isCollapsed ? (
            <>
              <div className="rounded-xl bg-slate-800/60 px-3 py-2.5 text-xs flex items-center gap-2.5 border border-slate-800">
                <div className="w-8 h-8 rounded-lg bg-indigo-500/20 text-indigo-300 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-white font-semibold truncate">{admin.name}</div>
                  <div className="text-[11px] text-slate-400 truncate">{admin.role}</div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={onResetDemo}
                  className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl text-[11px] font-medium text-slate-300 hover:text-white bg-slate-800/60 hover:bg-slate-800 border border-slate-700/60 transition-colors cursor-pointer"
                  title="Reset Sample Data"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset
                </button>
                <button
                  type="button"
                  onClick={onLogout}
                  className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl text-[11px] font-semibold text-rose-300 hover:text-white hover:bg-rose-600/80 bg-slate-800/50 border border-slate-700/60 transition-colors cursor-pointer"
                  title="Sign Out"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <button
                type="button"
                onClick={onResetDemo}
                className="p-2.5 rounded-xl text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                title="Reset Sample Data"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onLogout}
                className="p-2.5 rounded-xl text-rose-300 hover:text-white hover:bg-rose-600/80 transition-colors cursor-pointer"
                title="Sign Out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 transition-colors duration-200">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 sticky top-0 h-screen no-print transition-all duration-200 ${
          collapsed ? 'w-[76px]' : 'w-64'
        }`}
      >
        {renderSidebar(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-72 max-w-[82vw] h-full z-10 shadow-2xl">
            {renderSidebar(true)}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Upgraded Top Navigation Bar */}
        <header className="sticky top-0 z-30 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3 no-print transition-colors">
          {/* Left: Mobile menu + Page title */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight truncate">
                {currentItem.label}
              </h1>
              <p className="hidden sm:block text-[11px] text-slate-500 dark:text-slate-400 truncate">
                EduSphere University Management · {academicYear}
              </p>
            </div>
          </div>

          {/* Center: Global Search */}
          <div ref={searchBoxRef} className="relative flex-1 max-w-md hidden md:block">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={searchRef}
              type="text"
              value={globalQuery}
              onFocus={() => setSearchFocused(true)}
              onChange={(e) => {
                setGlobalQuery(e.target.value);
                setSearchFocused(true);
              }}
              placeholder="Search students, faculty, courses, invoices... (Ctrl+K)"
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-100/80 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:bg-white dark:focus:bg-slate-800 transition-all"
            />
            {searchFocused && globalQuery.trim() && (
              <div className="absolute left-0 right-0 mt-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xl overflow-hidden z-50">
                {searchResults.length === 0 ? (
                  <div className="px-4 py-5 text-center text-xs text-slate-500 dark:text-slate-400">
                    No matching records for "{globalQuery}"
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-72 overflow-y-auto">
                    {searchResults.map((res) => (
                      <button
                        key={`${res.section}-${res.id}`}
                        type="button"
                        onClick={() => {
                          onNavigate(res.section, res.query);
                          setSearchFocused(false);
                          setGlobalQuery('');
                        }}
                        className="w-full text-left px-4 py-2.5 hover:bg-indigo-50/70 dark:hover:bg-slate-800 flex items-center justify-between gap-3 transition-colors cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                            {res.title}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {res.subtitle}
                          </div>
                        </div>
                        <span className="px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold shrink-0">
                          {res.badge}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right: Academic Year, Notifications, Theme, Admin Profile */}
          <div className="flex items-center gap-2 sm:gap-2.5">
            {/* Academic Year Selector */}
            <div className="hidden xl:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-100/80 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200">
              <Calendar className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
              <select
                value={academicYear}
                onChange={(e) => onChangeAcademicYear(e.target.value)}
                aria-label="Academic Year"
                className="bg-transparent focus:outline-none cursor-pointer text-xs font-semibold"
              >
                {ACADEMIC_YEARS.map((yr) => (
                  <option key={yr} value={yr} className="bg-white dark:bg-slate-900">
                    {yr}
                  </option>
                ))}
              </select>
            </div>

            {/* Notifications */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((prev) => !prev);
                  setProfileOpen(false);
                }}
                aria-label="Notifications"
                className="relative p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {notifications.length > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-indigo-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {notifications.length}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 max-w-[90vw] bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xl overflow-hidden z-50">
                  <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900 dark:text-white">
                      Notifications & Alerts
                    </span>
                    <span className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                      {notifications.length} active
                    </span>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                    {notifications.length === 0 ? (
                      <div className="px-4 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                        All systems clear. No alerts right now.
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            onNavigate(n.section);
                            setNotifOpen(false);
                          }}
                          className="w-full text-left px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/70 flex items-start gap-2.5 transition-colors cursor-pointer"
                        >
                          {n.tone === 'indigo' ? (
                            <Clock className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" />
                          ) : (
                            <AlertCircle
                              className={`w-4 h-4 shrink-0 mt-0.5 ${
                                n.tone === 'rose' ? 'text-rose-500' : 'text-amber-500'
                              }`}
                            />
                          )}
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                              {n.title}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                              {n.detail}
                            </div>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Dark/Light Mode Toggle */}
            <ThemeToggle theme={theme} onToggle={onToggleTheme} compact />

            {/* Admin Profile Menu */}
            <div ref={profileRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((prev) => !prev);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
              >
                <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-600 to-blue-600 text-white text-xs font-bold flex items-center justify-center">
                  EA
                </div>
                <div className="hidden sm:block text-left">
                  <div className="text-xs font-bold text-slate-900 dark:text-white leading-tight">
                    {admin.name}
                  </div>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 hidden sm:block" />
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-60 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xl overflow-hidden z-50">
                  <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800">
                    <div className="text-xs font-bold text-slate-900 dark:text-white">
                      {admin.name}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {admin.email}
                    </div>
                    <span className="inline-block mt-1.5 px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold">
                      {admin.role}
                    </span>
                  </div>
                  <div className="p-1.5 space-y-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        onResetDemo();
                      }}
                      className="w-full text-left px-3 py-2 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
                      Reset Sample Data
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        onLogout();
                      }}
                      className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 flex items-center gap-2 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
};
