import React, { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Search,
  DollarSign,
  Receipt,
  Pencil,
  Trash2,
  Printer,
  CreditCard,
} from 'lucide-react';
import { FeeCategory, FeeRecord, PaymentMethod, Student } from '../types';
import { Badge } from './ui/Badge';
import { Modal } from './ui/Modal';
import { ConfirmDialog } from './ui/ConfirmDialog';
import { EmptyState } from './ui/StateFeedback';
import { formatCurrency, fullName, nextInvoiceNumber } from '../utils/academic';

interface FeesViewProps {
  fees: FeeRecord[];
  students: Student[];
  initialSearch?: string;
  autoOpenPayment?: boolean;
  onConsumedAction?: () => void;
  onCreate: (data: Omit<FeeRecord, 'id' | 'status'>) => Promise<void>;
  onUpdate: (id: string, data: Partial<Omit<FeeRecord, 'id'>>) => Promise<void>;
  onRecordPayment: (
    id: string,
    amount: number,
    paymentMethod: PaymentMethod,
    notes?: string
  ) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

const CATEGORIES: FeeCategory[] = [
  'Tuition',
  'Laboratory',
  'Examination',
  'Library',
  'Hostel',
  'Transport',
  'Miscellaneous',
];

const PAYMENT_METHODS: PaymentMethod[] = ['Online / UPI', 'Card', 'Bank Transfer', 'Cash'];

export const FeesView: React.FC<FeesViewProps> = ({
  fees,
  students,
  initialSearch,
  autoOpenPayment,
  onConsumedAction,
  onCreate,
  onUpdate,
  onRecordPayment,
  onDelete,
}) => {
  const [search, setSearch] = useState(initialSearch || '');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<FeeRecord | null>(null);
  const [form, setForm] = useState<Omit<FeeRecord, 'id' | 'status'>>({
    invoiceNumber: '',
    studentId: '',
    category: 'Tuition',
    term: 'Fall 2026',
    totalAmount: 4200,
    paidAmount: 0,
    dueDate: new Date().toISOString().split('T')[0],
    notes: '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [payingFee, setPayingFee] = useState<FeeRecord | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('Online / UPI');
  const [payNotes, setPayNotes] = useState('');

  const [receiptFee, setReceiptFee] = useState<FeeRecord | null>(null);
  const [deleting, setDeleting] = useState<FeeRecord | null>(null);

  useEffect(() => {
    if (initialSearch !== undefined && initialSearch !== '') {
      setSearch(initialSearch);
    }
  }, [initialSearch]);

  useEffect(() => {
    if (autoOpenPayment) {
      const target =
        fees.find((f) => f.status === 'Overdue') ||
        fees.find((f) => f.totalAmount > f.paidAmount);
      if (target) {
        const balance = Math.max(0, target.totalAmount - target.paidAmount);
        setPayingFee(target);
        setPayAmount(String(balance));
        setPayMethod(target.paymentMethod || 'Online / UPI');
        setPayNotes('');
      } else {
        setEditing(null);
        setForm({
          invoiceNumber: nextInvoiceNumber(fees),
          studentId: students[0]?.id || '',
          category: 'Tuition',
          term: 'Fall 2026',
          totalAmount: 4200,
          paidAmount: 0,
          dueDate: new Date().toISOString().split('T')[0],
          notes: '',
        });
        setFormOpen(true);
      }
      onConsumedAction?.();
    }
  }, [autoOpenPayment, fees, students, onConsumedAction]);

  const studentMap = useMemo(() => new Map(students.map((s) => [s.id, s])), [students]);

  const totals = useMemo(() => {
    const billed = fees.reduce((acc, f) => acc + f.totalAmount, 0);
    const collected = fees.reduce((acc, f) => acc + f.paidAmount, 0);
    const outstanding = Math.max(0, billed - collected);
    const overdue = fees.filter((f) => f.status === 'Overdue').length;
    return { billed, collected, outstanding, overdue };
  }, [fees]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return fees.filter((f) => {
      if (statusFilter !== 'ALL' && f.status !== statusFilter) return false;
      if (categoryFilter !== 'ALL' && f.category !== categoryFilter) return false;
      if (!q) return true;
      const student = studentMap.get(f.studentId);
      const sName = student ? fullName(student).toLowerCase() : '';
      return (
        f.invoiceNumber.toLowerCase().includes(q) ||
        sName.includes(q) ||
        (student?.rollNumber.toLowerCase().includes(q) ?? false) ||
        f.term.toLowerCase().includes(q)
      );
    });
  }, [fees, search, statusFilter, categoryFilter, studentMap]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      invoiceNumber: nextInvoiceNumber(fees),
      studentId: students[0]?.id || '',
      category: 'Tuition',
      term: 'Fall 2026',
      totalAmount: 4200,
      paidAmount: 0,
      dueDate: new Date().toISOString().split('T')[0],
      notes: '',
    });
    setError('');
    setFormOpen(true);
  };

  const openEdit = (fee: FeeRecord) => {
    setEditing(fee);
    setForm({
      invoiceNumber: fee.invoiceNumber,
      studentId: fee.studentId,
      category: fee.category,
      term: fee.term,
      totalAmount: fee.totalAmount,
      paidAmount: fee.paidAmount,
      dueDate: fee.dueDate,
      lastPaymentDate: fee.lastPaymentDate,
      paymentMethod: fee.paymentMethod,
      notes: fee.notes || '',
    });
    setError('');
    setFormOpen(true);
  };

  const openPay = (fee: FeeRecord) => {
    const balance = Math.max(0, fee.totalAmount - fee.paidAmount);
    setPayingFee(fee);
    setPayAmount(String(balance));
    setPayMethod(fee.paymentMethod || 'Online / UPI');
    setPayNotes('');
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.invoiceNumber.trim() || !form.studentId || form.totalAmount <= 0) {
      setError('Invoice number, student, and positive total amount are required.');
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
      setError(err instanceof Error ? err.message : 'Failed to save fee invoice.');
    } finally {
      setSaving(false);
    }
  };

  const handlePaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingFee) return;
    const amt = Number(payAmount);
    if (!amt || amt <= 0) return;
    setSaving(true);
    try {
      await onRecordPayment(payingFee.id, amt, payMethod, payNotes);
      setPayingFee(null);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setSaving(true);
    try {
      await onDelete(deleting.id);
      setDeleting(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Financial Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700/80 dark:border-slate-800 p-4 shadow-xs">
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase">Total Billed</div>
          <div className="text-2xl font-extrabold text-slate-900 dark:text-slate-100 mt-1 tabular-nums">
            {formatCurrency(totals.billed)}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700/80 dark:border-slate-800 p-4 shadow-xs">
          <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 uppercase">Collected</div>
          <div className="text-2xl font-extrabold text-emerald-600 mt-1 tabular-nums">
            {formatCurrency(totals.collected)}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700/80 dark:border-slate-800 p-4 shadow-xs">
          <div className="text-xs font-semibold text-amber-700 dark:text-amber-400 uppercase">Outstanding Balance</div>
          <div className="text-2xl font-extrabold text-amber-600 mt-1 tabular-nums">
            {formatCurrency(totals.outstanding)}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700/80 dark:border-slate-800 p-4 shadow-xs">
          <div className="text-xs font-semibold text-rose-700 dark:text-rose-400 uppercase">Overdue Invoices</div>
          <div className="text-2xl font-extrabold text-rose-600 mt-1 tabular-nums">
            {totals.overdue}
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700/80 dark:border-slate-800 p-4 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search invoice, student, roll no..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none"
          >
            <option value="ALL">All Statuses</option>
            <option value="Paid">Paid</option>
            <option value="Partial">Partial</option>
            <option value="Pending">Pending</option>
            <option value="Overdue">Overdue</option>
          </select>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none"
          >
            <option value="ALL">All Categories</option>
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 shadow-xs cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          New Fee Invoice
        </button>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700/80 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-3.5 px-4">Invoice</th>
                <th className="py-3.5 px-4">Student</th>
                <th className="py-3.5 px-4">Category & Term</th>
                <th className="py-3.5 px-4">Total</th>
                <th className="py-3.5 px-4">Paid</th>
                <th className="py-3.5 px-4">Balance</th>
                <th className="py-3.5 px-4">Due Date</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {filtered.map((fee) => {
                const student = studentMap.get(fee.studentId);
                const balance = Math.max(0, fee.totalAmount - fee.paidAmount);
                return (
                  <tr key={fee.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50 dark:hover:bg-slate-800/60">
                    <td className="py-3.5 px-4 font-mono text-xs font-bold text-slate-800 dark:text-slate-200">
                      {fee.invoiceNumber}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {student ? fullName(student) : 'Unknown'}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                        {student?.rollNumber || ''}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-slate-800 dark:text-slate-200">{fee.category}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">{fee.term}</div>
                    </td>
                    <td className="py-3.5 px-4 font-semibold tabular-nums">
                      {formatCurrency(fee.totalAmount)}
                    </td>
                    <td className="py-3.5 px-4 text-emerald-700 dark:text-emerald-400 font-semibold tabular-nums">
                      {formatCurrency(fee.paidAmount)}
                    </td>
                    <td className="py-3.5 px-4 font-bold tabular-nums">
                      {balance === 0 ? (
                        <span className="text-slate-400">$0</span>
                      ) : (
                        <span className="text-rose-600">{formatCurrency(balance)}</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-slate-600 dark:text-slate-300">{fee.dueDate}</td>
                    <td className="py-3.5 px-4">
                      <Badge label={fee.status} />
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        {balance > 0 && (
                          <button
                            type="button"
                            onClick={() => openPay(fee)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100 text-xs font-semibold cursor-pointer"
                            title="Record Payment"
                          >
                            <DollarSign className="w-3.5 h-3.5" />
                            Pay
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setReceiptFee(fee)}
                          className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 cursor-pointer"
                          title="View Receipt"
                        >
                          <Receipt className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(fee)}
                          className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 dark:hover:bg-slate-800 cursor-pointer"
                          title="Edit Invoice"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleting(fee)}
                          className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer"
                          title="Delete Invoice"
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
                  <td colSpan={9}>
                    <EmptyState
                      icon={CreditCard}
                      title="No matching fee invoices"
                      description="Try clearing your search or category/status filters, or create a new fee invoice."
                      actionLabel={search || statusFilter !== 'ALL' || categoryFilter !== 'ALL' ? 'Reset Filters' : 'New Fee Invoice'}
                      onAction={() => {
                        if (search || statusFilter !== 'ALL' || categoryFilter !== 'ALL') {
                          setSearch('');
                          setStatusFilter('ALL');
                          setCategoryFilter('ALL');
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

      {/* Create / Edit Invoice Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit Invoice — ${editing.invoiceNumber}` : 'Create Fee Invoice'}
        subtitle="Bill student tuition, laboratory, hostel, or examination fees"
        maxWidth="lg"
      >
        <form onSubmit={handleFormSubmit} className="space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs font-medium text-rose-700 dark:text-rose-400">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Invoice Number *</label>
              <input
                type="text"
                required
                value={form.invoiceNumber}
                onChange={(e) => setForm({ ...form, invoiceNumber: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Student *</label>
              <select
                required
                value={form.studentId}
                onChange={(e) => setForm({ ...form, studentId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                <option value="">Select student...</option>
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.rollNumber} — {fullName(s)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Fee Category</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as FeeCategory })}
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Academic Term</label>
              <input
                type="text"
                value={form.term}
                onChange={(e) => setForm({ ...form, term: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Total Amount ($) *</label>
              <input
                type="number"
                min={1}
                required
                value={form.totalAmount}
                onChange={(e) => setForm({ ...form, totalAmount: Number(e.target.value) || 0 })}
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Paid Amount ($)</label>
              <input
                type="number"
                min={0}
                max={form.totalAmount}
                value={form.paidAmount}
                onChange={(e) => setForm({ ...form, paidAmount: Number(e.target.value) || 0 })}
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Due Date</label>
              <input
                type="date"
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Notes</label>
            <input
              type="text"
              value={form.notes || ''}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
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
              {saving ? 'Saving...' : editing ? 'Save Invoice' : 'Create Invoice'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Record Payment Modal */}
      {payingFee && (
        <Modal
          open={Boolean(payingFee)}
          onClose={() => setPayingFee(null)}
          title={`Record Payment — ${payingFee.invoiceNumber}`}
          subtitle={`Remaining balance: ${formatCurrency(payingFee.totalAmount - payingFee.paidAmount)}`}
          maxWidth="md"
        >
          <form onSubmit={handlePaySubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Payment Amount ($)</label>
              <input
                type="number"
                min={1}
                max={payingFee.totalAmount - payingFee.paidAmount}
                required
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                className="w-full px-3 py-2 text-sm font-bold border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Payment Method</label>
              <select
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none"
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Transaction / Receipt Note</label>
              <input
                type="text"
                placeholder="Optional reference number..."
                value={payNotes}
                onChange={(e) => setPayNotes(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setPayingFee(null)}
                className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 text-sm font-semibold text-white bg-emerald-600 rounded-xl hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'Recording...' : 'Confirm Payment'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Receipt Modal */}
      {receiptFee && (
        <Modal
          open={Boolean(receiptFee)}
          onClose={() => setReceiptFee(null)}
          title={`Fee Statement — ${receiptFee.invoiceNumber}`}
          subtitle="Official EduSphere Student Billing Summary"
          maxWidth="md"
        >
          {(() => {
            const student = studentMap.get(receiptFee.studentId);
            const balance = Math.max(0, receiptFee.totalAmount - receiptFee.paidAmount);
            return (
              <div className="space-y-4 text-sm">
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-2">
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Student</span>
                    <span className="font-bold text-slate-900 dark:text-slate-100">
                      {student ? `${fullName(student)} (${student.rollNumber})` : 'Unknown'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Category / Term</span>
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {receiptFee.category} · {receiptFee.term}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Due Date</span>
                    <span className="font-mono text-slate-700 dark:text-slate-300">{receiptFee.dueDate}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Status</span>
                    <Badge label={receiptFee.status} />
                  </div>
                </div>

                <div className="border-t border-b border-slate-200 dark:border-slate-700 py-3 space-y-2 tabular-nums">
                  <div className="flex justify-between">
                    <span className="text-slate-600 dark:text-slate-300">Total Billed</span>
                    <span className="font-semibold">{formatCurrency(receiptFee.totalAmount)}</span>
                  </div>
                  <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                    <span>Amount Paid</span>
                    <span className="font-semibold">{formatCurrency(receiptFee.paidAmount)}</span>
                  </div>
                  <div className="flex justify-between text-base font-extrabold pt-2 border-t border-slate-100 dark:border-slate-800">
                    <span>Balance Due</span>
                    <span className={balance > 0 ? 'text-rose-600' : 'text-emerald-600'}>
                      {formatCurrency(balance)}
                    </span>
                  </div>
                </div>

                {receiptFee.lastPaymentDate && (
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Last payment on {receiptFee.lastPaymentDate} via {receiptFee.paymentMethod || 'N/A'}
                  </div>
                )}
                {receiptFee.notes && (
                  <div className="text-xs text-slate-500 dark:text-slate-400 italic">Notes: {receiptFee.notes}</div>
                )}

                <div className="flex justify-end gap-2 pt-2 no-print">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 dark:hover:bg-slate-700 rounded-xl cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Print Receipt
                  </button>
                </div>
              </div>
            );
          })()}
        </Modal>
      )}

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete Fee Invoice"
        message={
          deleting
            ? `Delete invoice ${deleting.invoiceNumber}? This action cannot be undone.`
            : ''
        }
        onConfirm={handleDelete}
        onCancel={() => setDeleting(null)}
        busy={saving}
      />
    </div>
  );
};
