import { Fragment, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { fetchClasses } from '../api/classes';
import {
  fetchInvoices,
  createFeeSchedule,
  createPayment,
  fetchFinanceSummary,
  fetchStudentInvoices,
} from '../api/finance';
import { fetchStudents, fetchStudentParents } from '../api/students';
import { initiateOrangeMoneyPayment } from '../api/payments';
import PageHeader from '../components/ui/PageHeader';
import Card from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import EmptyState from '../components/ui/EmptyState';
import Spinner from '../components/ui/Spinner';
import StatCard from '../components/ui/StatCard';
import TextField from '../components/ui/TextField';
import Select from '../components/ui/Select';
import { WalletIcon, ChartBarIcon, ClipboardIcon, PhoneIcon, UsersIcon } from '../components/icons';
import { downloadCSV } from '../utils/csv';

const STATUS_LABELS = {
  pending: { label: 'En attente', variant: 'gray' },
  partial: { label: 'Partiel', variant: 'amber' },
  paid: { label: 'Payé', variant: 'green' },
  overdue: { label: 'En retard', variant: 'red' },
};

const METHOD_LABELS = {
  cash: 'Espèces',
  mobile_money: 'Mobile Money',
  bank_transfer: 'Virement',
  other: 'Autre',
};

const emptyForm = { class_id: '', label: '', amount: '', academic_year: '', due_date: '' };

function formatFCFA(amount) {
  return `${Number(amount).toLocaleString('fr-FR')} FCFA`;
}

export default function FinancePage() {
  const { user } = useAuth();
  const isParent = user?.role === 'parent';

  if (isParent) {
    return <ParentPaymentView />;
  }

  return <AdminFinanceView />;
}

function AdminFinanceView() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [classes, setClasses] = useState([]);
  const [summary, setSummary] = useState(null);
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [searchParams] = useSearchParams();
  const [classFilter, setClassFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || '');
  const [searchQuery, setSearchQuery] = useState('');

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [expandedId, setExpandedId] = useState(null);
  const [payForm, setPayForm] = useState({ amount: '', method: 'cash', paid_at: '', note: '', paid_by_parent_id: '' });
  const [payError, setPayError] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [invoiceParents, setInvoiceParents] = useState({});

  useEffect(() => {
    if (!isAdmin) return;
    loadClasses();
    loadSummary();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!isAdmin) return;
    loadInvoices();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classFilter, statusFilter]);

  async function loadClasses() {
    try {
      const data = await fetchClasses();
      setClasses(data);
    } catch (err) {
      setError(err.message);
    }
  }

  async function loadSummary() {
    try {
      const data = await fetchFinanceSummary();
      setSummary(data);
    } catch (err) {
      setError(err.message);
    }
  }

  async function loadInvoices() {
    setLoading(true);
    setError(null);
    try {
      const params = {};
      if (classFilter) params.class_id = classFilter;
      if (statusFilter) params.status = statusFilter;
      const data = await fetchInvoices(params);
      setInvoices(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function updateField(field) {
    return (e) => setForm((f) => ({ ...f, [field]: e.target.value }));
  }

  async function handleCreate(e) {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      await createFeeSchedule(form);
      setForm(emptyForm);
      setShowForm(false);
      await Promise.all([loadInvoices(), loadSummary()]);
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  function toggleExpand(invoice) {
    if (expandedId === invoice.id) {
      setExpandedId(null);
      return;
    }
    setExpandedId(invoice.id);
    setPayForm({ amount: '', method: 'cash', paid_at: '', note: '', paid_by_parent_id: '' });
    setPayError(null);
    if (!invoiceParents[invoice.students.id]) {
      fetchStudentParents(invoice.students.id)
        .then((data) => setInvoiceParents((prev) => ({ ...prev, [invoice.students.id]: data })))
        .catch(() => {});
    }
  }

  async function handleAddPayment(invoice) {
    if (!payForm.amount) return;
    setBusyId(invoice.id);
    setPayError(null);
    try {
      const payload = { ...payForm };
      Object.keys(payload).forEach((key) => {
        if (!payload[key]) delete payload[key];
      });
      await createPayment(invoice.id, payload);
      setExpandedId(null);
      await Promise.all([loadInvoices(), loadSummary()]);
    } catch (err) {
      setPayError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  function classNameFor(classId) {
    return classes.find((c) => c.id === classId)?.name ?? '—';
  }

  if (!isAdmin) {
    return (
      <Card padded className="text-sm text-gray-600">
        Cette section est réservée aux administrateurs.
      </Card>
    );
  }

  const filteredInvoices = searchQuery
    ? invoices.filter((inv) =>
        `${inv.students.first_name} ${inv.students.last_name}`.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : invoices;

  function handleExportCSV() {
    downloadCSV(
      'factures.csv',
      ['Élève', 'Classe', 'Libellé', 'Dû (FCFA)', 'Payé (FCFA)', 'Solde (FCFA)', 'Statut'],
      filteredInvoices.map((inv) => [
        `${inv.students.first_name} ${inv.students.last_name}`,
        classNameFor(inv.students.class_id),
        inv.label,
        inv.amount_due,
        inv.amount_paid,
        inv.balance,
        STATUS_LABELS[inv.status].label,
      ])
    );
  }

  return (
    <div>
      <PageHeader
        title="Finances"
        description="Créez des frais de scolarité par classe et suivez les paiements des élèves."
        icon={WalletIcon}
        accent="violet"
        action={
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="w-full rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 sm:w-auto"
          >
            {showForm ? 'Fermer' : '+ Nouveaux frais'}
          </button>
        }
      />

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          icon={WalletIcon}
          label="Total collecté"
          value={summary ? formatFCFA(summary.total_collected) : '—'}
          loading={!summary}
          color="emerald"
        />
        <StatCard
          icon={ChartBarIcon}
          label="Total en attente"
          value={summary ? formatFCFA(summary.total_pending) : '—'}
          loading={!summary}
          color="amber"
        />
        <StatCard
          icon={ClipboardIcon}
          label="Factures en retard"
          value={summary?.overdue_count ?? 0}
          loading={!summary}
          color="rose"
        />
      </div>

      {showForm && (
        <Card padded className="mt-6">
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Select label="Classe" value={form.class_id} onChange={updateField('class_id')}>
                <option value="">— Choisir une classe —</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
              <TextField
                label="Année scolaire"
                placeholder="2026-2027"
                value={form.academic_year}
                onChange={updateField('academic_year')}
                required
              />
            </div>
            <TextField label="Libellé" placeholder="Frais de scolarité T1" value={form.label} onChange={updateField('label')} required />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <TextField label="Montant (FCFA)" type="number" value={form.amount} onChange={updateField('amount')} required />
              <TextField label="Date d'échéance" type="date" value={form.due_date} onChange={updateField('due_date')} />
            </div>

            {formError && <p className="text-sm text-red-600">{formError}</p>}

            <button
              type="submit"
              disabled={submitting}
              className="flex items-center gap-2 rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {submitting && <Spinner className="h-4 w-4" />}
              {submitting ? 'Création...' : 'Créer les factures pour la classe'}
            </button>
          </form>
        </Card>
      )}

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Select value={classFilter} onChange={(e) => setClassFilter(e.target.value)} className="w-auto">
          <option value="">Toutes les classes</option>
          {classes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
        <div className="flex flex-wrap gap-2">
          {['', 'pending', 'partial', 'paid', 'overdue'].map((s) => (
            <button
              key={s || 'all'}
              type="button"
              onClick={() => setStatusFilter(s)}
              className={`rounded-full px-3 py-1 text-xs font-medium ${
                statusFilter === s ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {s ? STATUS_LABELS[s].label : 'Tous'}
            </button>
          ))}
        </div>
        <input
          type="text"
          placeholder="Rechercher un élève..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full max-w-xs rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/10"
        />
        <button
          type="button"
          onClick={handleExportCSV}
          className="rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
        >
          Exporter CSV
        </button>
      </div>

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      <Card className="mt-4">
        {loading ? (
          <div className="flex justify-center p-10">
            <Spinner className="h-6 w-6 text-indigo-500" />
          </div>
        ) : filteredInvoices.length === 0 ? (
          <EmptyState icon={WalletIcon} title="Aucune facture pour le moment" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="border-b border-gray-200 bg-gray-50 text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-4 py-3">Élève</th>
                  <th className="px-4 py-3">Libellé</th>
                  <th className="px-4 py-3">Dû</th>
                  <th className="px-4 py-3">Payé</th>
                  <th className="px-4 py-3">Solde</th>
                  <th className="px-4 py-3">Statut</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {filteredInvoices.map((invoice) => (
                  <Fragment key={invoice.id}>
                    <tr className="border-b border-gray-100 last:border-0">
                      <td className="px-4 py-3 font-medium text-gray-900">
                        {invoice.students.first_name} {invoice.students.last_name}
                        <p className="text-xs font-normal text-gray-400">{classNameFor(invoice.students.class_id)}</p>
                      </td>
                      <td className="px-4 py-3 text-gray-600">{invoice.label}</td>
                      <td className="px-4 py-3 text-gray-600">{formatFCFA(invoice.amount_due)}</td>
                      <td className="px-4 py-3 text-gray-600">{formatFCFA(invoice.amount_paid)}</td>
                      <td className="px-4 py-3 font-medium text-gray-900">{formatFCFA(invoice.balance)}</td>
                      <td className="px-4 py-3">
                        <Badge variant={STATUS_LABELS[invoice.status].variant}>
                          {STATUS_LABELS[invoice.status].label}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => toggleExpand(invoice)}
                          className="text-sm font-medium text-indigo-600 hover:underline"
                        >
                          {expandedId === invoice.id ? 'Fermer' : 'Détails'}
                        </button>
                      </td>
                    </tr>
                    {expandedId === invoice.id && (
                      <tr className="border-b border-gray-100 bg-gray-50 last:border-0">
                        <td colSpan={7} className="px-4 py-4">
                          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                            <div>
                              <h3 className="text-xs font-semibold uppercase text-gray-500">Paiements enregistrés</h3>
                              {invoice.payments.length === 0 ? (
                                <p className="mt-1 text-sm text-gray-500">Aucun paiement enregistré.</p>
                              ) : (
                                <ul className="mt-1 space-y-1 text-sm text-gray-700">
                                  {invoice.payments.map((p) => (
                                    <li key={p.id} className="flex items-center justify-between">
                                      <span>
                                        {p.paid_at} · {METHOD_LABELS[p.method]}
                                        {p.paid_by_parent_name && (
                                          <span className="text-gray-400"> · payé par {p.paid_by_parent_name}</span>
                                        )}
                                      </span>
                                      <span className="font-medium">{formatFCFA(p.amount)}</span>
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </div>

                            {invoice.balance > 0 && (
                              <div>
                                <h3 className="text-xs font-semibold uppercase text-gray-500">
                                  Encaisser un paiement (solde : {formatFCFA(invoice.balance)})
                                </h3>
                                <div className="mt-2 flex flex-wrap items-center gap-2">
                                  <input
                                    type="number"
                                    min="0"
                                    max={invoice.balance}
                                    step="0.01"
                                    placeholder="Montant"
                                    value={payForm.amount}
                                    onChange={(e) => setPayForm((f) => ({ ...f, amount: e.target.value }))}
                                    className="w-28 rounded-md border border-gray-300 px-2 py-1.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                                  />
                                  <select
                                    value={payForm.method}
                                    onChange={(e) => setPayForm((f) => ({ ...f, method: e.target.value }))}
                                    className="rounded-md border border-gray-300 px-2 py-1.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                                  >
                                    {Object.entries(METHOD_LABELS).map(([value, label]) => (
                                      <option key={value} value={value}>
                                        {label}
                                      </option>
                                    ))}
                                  </select>
                                  <input
                                    type="date"
                                    value={payForm.paid_at}
                                    onChange={(e) => setPayForm((f) => ({ ...f, paid_at: e.target.value }))}
                                    className="rounded-md border border-gray-300 px-2 py-1.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                                  />
                                  {(invoiceParents[invoice.students.id]?.length ?? 0) > 0 && (
                                    <select
                                      value={payForm.paid_by_parent_id}
                                      onChange={(e) =>
                                        setPayForm((f) => ({ ...f, paid_by_parent_id: e.target.value }))
                                      }
                                      className="rounded-md border border-gray-300 px-2 py-1.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                                    >
                                      <option value="">Payé par (optionnel)</option>
                                      {invoiceParents[invoice.students.id].map((p) => (
                                        <option key={p.users.id} value={p.users.id}>
                                          {p.users.full_name}
                                        </option>
                                      ))}
                                    </select>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => handleAddPayment(invoice)}
                                    disabled={busyId === invoice.id}
                                    className="rounded-md bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
                                  >
                                    Enregistrer
                                  </button>
                                </div>
                                {payError && <p className="mt-2 text-sm text-red-600">{payError}</p>}
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

function ParentPaymentView() {
  const [children, setChildren] = useState([]);
  const [invoicesByChild, setInvoicesByChild] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [payingInvoiceId, setPayingInvoiceId] = useState(null);
  const [initiating, setInitiating] = useState(false);
  const [paymentOutcome, setPaymentOutcome] = useState(null);

  useEffect(() => {
    load();
  }, []);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const childrenData = await fetchStudents();
      setChildren(childrenData);
      const entries = await Promise.all(
        childrenData.map(async (child) => [child.id, await fetchStudentInvoices(child.id)])
      );
      setInvoicesByChild(Object.fromEntries(entries));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function openPayment(invoice) {
    setPayingInvoiceId(invoice.id);
    setPaymentOutcome(null);
  }

  async function handlePayWithOrangeMoney(invoice) {
    setPaymentOutcome(null);
    setInitiating(true);
    try {
      const result = await initiateOrangeMoneyPayment(invoice.id);
      if (result.status === 'redirect' && result.redirect_url) {
        setPaymentOutcome({ type: 'redirecting' });
        window.location.href = result.redirect_url;
      } else {
        setPaymentOutcome({ type: 'not_configured', message: result.message });
      }
    } catch (err) {
      setPaymentOutcome({ type: 'error', message: err.message });
    } finally {
      setInitiating(false);
    }
  }

  const totalBalance = Object.values(invoicesByChild).reduce(
    (sum, invs) => sum + invs.reduce((s, inv) => s + inv.balance, 0),
    0
  );

  return (
    <div>
      <PageHeader
        title="Paiement"
        description="Réglez les frais de scolarité de vos enfants en ligne."
        icon={WalletIcon}
        accent="amber"
      />

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <StatCard
          icon={WalletIcon}
          label="Solde total à payer"
          value={!loading ? formatFCFA(totalBalance) : '—'}
          loading={loading}
          color="amber"
        />
        <StatCard icon={UsersIcon} label="Enfants" value={children.length} loading={loading} color="amber" />
      </div>

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      {loading ? (
        <div className="mt-6 flex justify-center p-10">
          <Spinner className="h-6 w-6 text-amber-500" />
        </div>
      ) : children.length === 0 ? (
        <Card className="mt-6">
          <EmptyState icon={WalletIcon} title="Aucun enfant associé à votre compte" />
        </Card>
      ) : (
        <div className="mt-6 space-y-6">
          {children.map((child) => {
            const invoices = invoicesByChild[child.id] || [];
            return (
              <Card key={child.id} padded>
                <h2 className="text-sm font-semibold text-gray-900">
                  {child.first_name} {child.last_name}
                </h2>
                {invoices.length === 0 ? (
                  <p className="mt-2 text-sm text-gray-500">Aucune facture pour le moment.</p>
                ) : (
                  <div className="mt-3 divide-y divide-gray-100">
                    {invoices.map((inv) => (
                      <div key={inv.id} className="py-3">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <p className="text-sm font-medium text-gray-900">{inv.label}</p>
                            <p className="text-xs text-gray-500">
                              Dû {formatFCFA(inv.amount_due)} · Payé {formatFCFA(inv.amount_paid)}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <Badge variant={STATUS_LABELS[inv.status].variant}>
                              {STATUS_LABELS[inv.status].label}
                            </Badge>
                            {inv.balance > 0 && (
                              <button
                                type="button"
                                onClick={() => openPayment(inv)}
                                className="rounded-md bg-amber-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-700"
                              >
                                Payer {formatFCFA(inv.balance)}
                              </button>
                            )}
                          </div>
                        </div>

                        {inv.payments.length > 0 && (
                          <ul className="mt-2 space-y-1 text-xs text-gray-500">
                            {inv.payments.map((p) => (
                              <li key={p.id} className="flex items-center justify-between">
                                <span>
                                  {p.paid_at} · {METHOD_LABELS[p.method] || p.method}
                                </span>
                                <span className="font-medium text-gray-700">{formatFCFA(p.amount)}</span>
                              </li>
                            ))}
                          </ul>
                        )}

                        {payingInvoiceId === inv.id && (
                          <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-4">
                            <p className="text-xs font-semibold uppercase text-amber-800">Paiement en ligne</p>
                            <button
                              type="button"
                              disabled={initiating}
                              onClick={() => handlePayWithOrangeMoney(inv)}
                              className="mt-2 flex items-center gap-2 rounded-md border border-amber-500 bg-amber-100 px-3 py-2 text-sm font-medium text-amber-900 transition hover:bg-amber-200 disabled:opacity-50"
                            >
                              {initiating ? <Spinner className="h-4 w-4" /> : <PhoneIcon className="h-4 w-4" />}
                              Payer avec Orange Money
                            </button>

                            {paymentOutcome?.type === 'redirecting' && (
                              <div className="mt-3 rounded-md border border-amber-300 bg-white p-3 text-sm text-amber-800">
                                Redirection vers Orange Money…
                              </div>
                            )}

                            {paymentOutcome?.type === 'not_configured' && (
                              <div className="mt-3 rounded-md border border-amber-300 bg-white p-3 text-sm text-amber-800">
                                {paymentOutcome.message}
                              </div>
                            )}

                            {paymentOutcome?.type === 'error' && (
                              <div className="mt-3 rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-700">
                                {paymentOutcome.message}
                              </div>
                            )}

                            <button
                              type="button"
                              onClick={() => {
                                setPayingInvoiceId(null);
                                setPaymentOutcome(null);
                              }}
                              className="mt-3 block text-xs font-medium text-amber-700 hover:underline"
                            >
                              Annuler
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
