import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  fetchPayrollStaff,
  saveSalaryProfile,
  fetchSuggestedPayslip,
  createPayslip,
  fetchPayslips,
  fetchPayslip,
  updatePayslip,
  deletePayslip,
} from '../api/payroll';
import PageHeader from '../components/ui/PageHeader';
import Card from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import EmptyState from '../components/ui/EmptyState';
import Spinner from '../components/ui/Spinner';
import TextField from '../components/ui/TextField';
import Select from '../components/ui/Select';
import {
  BanknotesIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  DownloadIcon,
  PlusIcon,
  FlagIcon,
  UsersIcon,
  ChartBarIcon,
  TrendingUpIcon,
  WalletIcon,
} from '../components/icons';

const ROLE_LABELS = { admin: 'Administration', teacher: 'Enseignant' };
const ROLE_COLORS = { admin: '#4f46e5', teacher: '#059669' };
const MONTH_LABELS = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc'];
const EMPTY_PROFILE = {
  base_salary: '0',
  transport_allowance: '0',
  seniority_allowance: '0',
  family_parts: '1',
};

function formatFCFA(amount) {
  return `${Number(amount || 0).toLocaleString('fr-FR')} FCFA`;
}

function formatCompact(amount) {
  const n = Number(amount || 0);
  const abs = Math.abs(n);
  if (abs >= 1_000_000) return `${(n / 1_000_000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} M`;
  if (abs >= 1_000) return `${(n / 1_000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} k`;
  return n.toLocaleString('fr-FR');
}

function currentPeriod() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function periodLabel(period) {
  if (!period) return '—';
  const [year, month] = period.split('-');
  const date = new Date(Number(year), Number(month) - 1, 1);
  return date.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
}

function shortMonthLabel(period) {
  const [, month] = period.split('-');
  return MONTH_LABELS[Number(month) - 1];
}

function bulletinNumber(period, index) {
  return `BUL-${period}-${String((index ?? 0) + 1).padStart(4, '0')}`;
}

function shiftPeriod(period, delta) {
  const [year, month] = period.split('-').map(Number);
  const date = new Date(year, month - 1 + delta, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function lastPeriods(period, count) {
  const arr = [];
  for (let i = count - 1; i >= 0; i -= 1) arr.push(shiftPeriod(period, -i));
  return arr;
}

export default function PayrollPage() {
  const { user } = useAuth();
  if (user?.role !== 'admin') {
    return (
      <Card padded className="text-sm text-gray-600">
        Cette section est réservée aux administrateurs.
      </Card>
    );
  }
  return <AdminPayrollView />;
}

function AdminPayrollView() {
  const { school } = useAuth();
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [allPayslips, setAllPayslips] = useState([]);
  const [payslipsLoading, setPayslipsLoading] = useState(true);

  const [period, setPeriod] = useState(currentPeriod());
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [newMenuOpen, setNewMenuOpen] = useState(false);

  const [selectedStaffId, setSelectedStaffId] = useState(null);
  const [profileForm, setProfileForm] = useState(EMPTY_PROFILE);
  const [savingProfile, setSavingProfile] = useState(false);

  const [draft, setDraft] = useState(null);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);

  const [viewingPayslip, setViewingPayslip] = useState(null);
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    loadStaff();
    loadAllPayslips();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function loadStaff() {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchPayrollStaff();
      setStaff(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function loadAllPayslips() {
    setPayslipsLoading(true);
    try {
      const data = await fetchPayslips();
      setAllPayslips(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setPayslipsLoading(false);
    }
  }

  const [year, month] = period.split('-').map(Number);

  const periodPayslips = useMemo(() => allPayslips.filter((p) => p.period === period), [allPayslips, period]);
  const payslipByStaffId = useMemo(() => new Map(periodPayslips.map((p) => [p.staff_id, p])), [periodPayslips]);

  const kpis = useMemo(() => {
    const sum = (key) => periodPayslips.reduce((s, p) => s + Number(p[key] || 0), 0);
    const totalBrut = sum('total_brut');
    const totalDeductions = sum('total_retenues') + sum('total_other_deductions');
    const totalNet = sum('net_a_payer');
    const paidCount = periodPayslips.length;
    const missingCount = Math.max(0, staff.length - paidCount);

    const prevPeriod = shiftPeriod(period, -1);
    const prevTotalNet = allPayslips
      .filter((p) => p.period === prevPeriod)
      .reduce((s, p) => s + Number(p.net_a_payer || 0), 0);
    const variation = totalNet - prevTotalNet;
    const variationPct = prevTotalNet > 0 ? (variation / prevTotalNet) * 100 : null;

    return { totalBrut, totalDeductions, totalNet, paidCount, missingCount, prevPeriod, variation, variationPct };
  }, [periodPayslips, staff.length, allPayslips, period]);

  const trendData = useMemo(() => {
    return lastPeriods(period, 12).map((p) => {
      const rows = allPayslips.filter((r) => r.period === p);
      return {
        period: p,
        brut: rows.reduce((s, r) => s + Number(r.total_brut || 0), 0),
        net: rows.reduce((s, r) => s + Number(r.net_a_payer || 0), 0),
      };
    });
  }, [allPayslips, period]);

  const roleBreakdown = useMemo(() => {
    const byRole = {};
    for (const p of periodPayslips) {
      const role = p.users?.role || 'admin';
      byRole[role] = (byRole[role] || 0) + Number(p.net_a_payer || 0);
    }
    return Object.entries(byRole)
      .filter(([, value]) => value > 0)
      .map(([role, value]) => ({ label: ROLE_LABELS[role] || role, value, color: ROLE_COLORS[role] || '#6b7280' }));
  }, [periodPayslips]);

  const yearOptions = useMemo(() => {
    const years = new Set(allPayslips.map((p) => Number(p.period.split('-')[0])));
    years.add(year);
    years.add(new Date().getFullYear());
    const min = Math.min(...years);
    const max = Math.max(...years) + 1;
    const arr = [];
    for (let y = min; y <= max; y += 1) arr.push(y);
    return arr;
  }, [allPayslips, year]);

  const missingStaff = useMemo(
    () => staff.filter((s) => !payslipByStaffId.has(s.id)),
    [staff, payslipByStaffId]
  );

  const filteredRows = useMemo(() => {
    return staff
      .filter((s) => roleFilter === 'all' || s.role === roleFilter)
      .filter((s) => {
        if (statusFilter === 'all') return true;
        const has = payslipByStaffId.has(s.id);
        return statusFilter === 'generated' ? has : !has;
      })
      .map((s) => ({ ...s, payslip: payslipByStaffId.get(s.id) || null }))
      .sort((a, b) => a.full_name.localeCompare(b.full_name));
  }, [staff, roleFilter, statusFilter, payslipByStaffId]);

  function scrollToId(id) {
    setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0);
  }

  function selectStaff(member) {
    setSelectedStaffId(member.id);
    setDraft(null);
    setViewingPayslip(null);
    const p = member.salary_profile;
    setProfileForm(
      p
        ? {
            base_salary: String(p.base_salary),
            transport_allowance: String(p.transport_allowance),
            seniority_allowance: String(p.seniority_allowance),
            family_parts: String(p.family_parts),
          }
        : EMPTY_PROFILE
    );
    scrollToId('payroll-detail');
  }

  function updateProfileField(field) {
    return (e) => setProfileForm((f) => ({ ...f, [field]: e.target.value }));
  }

  async function handleSaveProfile() {
    setSavingProfile(true);
    setError(null);
    try {
      const updated = await saveSalaryProfile(selectedStaffId, profileForm);
      setStaff((prev) => prev.map((s) => (s.id === selectedStaffId ? { ...s, salary_profile: updated } : s)));
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleGenerateDraft() {
    setGenerating(true);
    setError(null);
    try {
      const suggestion = await fetchSuggestedPayslip(selectedStaffId);
      setDraft(suggestion);
      setViewingPayslip(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setGenerating(false);
    }
  }

  function updateDraftLine(section, index, field, value) {
    setDraft((prev) => {
      const next = { ...prev, [section]: [...prev[section]] };
      next[section][index] = { ...next[section][index], [field]: value };
      return next;
    });
  }

  function addDraftLine(section) {
    setDraft((prev) => ({ ...prev, [section]: [...prev[section], { label: '', amount: 0 }] }));
  }

  function removeDraftLine(section, index) {
    setDraft((prev) => ({ ...prev, [section]: prev[section].filter((_, i) => i !== index) }));
  }

  async function handleSaveDraft() {
    setSaving(true);
    setError(null);
    try {
      const payload = {
        staff_id: selectedStaffId,
        period,
        gains: draft.gains.map((g) => ({ ...g, amount: Number(g.amount) || 0 })),
        retenues: draft.retenues.map((r) => ({ ...r, amount: Number(r.amount) || 0 })),
        other_deductions: draft.other_deductions.map((d) => ({ ...d, amount: Number(d.amount) || 0 })),
        employer_charges: (draft.employer_charges || []).map((c) => ({ ...c, amount: Number(c.amount) || 0 })),
      };
      await createPayslip(payload);
      setDraft(null);
      loadAllPayslips();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleViewPayslip(id) {
    setError(null);
    try {
      const data = await fetchPayslip(id);
      setViewingPayslip(data);
      setDraft(null);
      scrollToId('payroll-detail');
    } catch (err) {
      setError(err.message);
    }
  }

  function updateViewingLine(section, index, field, value) {
    setViewingPayslip((prev) => {
      const next = { ...prev, [section]: [...prev[section]] };
      next[section][index] = { ...next[section][index], [field]: value };
      return next;
    });
  }

  async function handleSaveViewing() {
    setSaving(true);
    setError(null);
    try {
      const payload = {
        gains: viewingPayslip.gains.map((g) => ({ ...g, amount: Number(g.amount) || 0 })),
        retenues: viewingPayslip.retenues.map((r) => ({ ...r, amount: Number(r.amount) || 0 })),
        other_deductions: viewingPayslip.other_deductions.map((d) => ({ ...d, amount: Number(d.amount) || 0 })),
        employer_charges: (viewingPayslip.employer_charges || []).map((c) => ({ ...c, amount: Number(c.amount) || 0 })),
      };
      const updated = await updatePayslip(viewingPayslip.id, payload);
      setViewingPayslip({ ...viewingPayslip, ...updated });
      loadAllPayslips();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDeletePayslip(id) {
    if (!window.confirm('Supprimer ce bulletin de paie ?')) return;
    setBusyId(id);
    setError(null);
    try {
      await deletePayslip(id);
      if (viewingPayslip?.id === id) setViewingPayslip(null);
      loadAllPayslips();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  async function handleExportExcel() {
    const XLSX = await import('xlsx');
    const rows = staff.map((s) => {
      const p = payslipByStaffId.get(s.id);
      return {
        Employé: s.full_name,
        Rôle: ROLE_LABELS[s.role] || s.role,
        'Salaire brut (FCFA)': p ? Number(p.total_brut) : '',
        'Retenues (FCFA)': p ? Number(p.total_retenues) : '',
        'Autres déductions (FCFA)': p ? Number(p.total_other_deductions) : '',
        'Net à payer (FCFA)': p ? Number(p.net_a_payer) : '',
        'Charges patronales (FCFA)': p ? Number(p.total_employer_charges || 0) : '',
        Statut: p ? 'Généré' : 'Non généré',
      };
    });
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Paie');
    XLSX.writeFile(wb, `paie-${period}.xlsx`);
  }

  async function handleDownloadPdf(payslip) {
    const { default: jsPDF } = await import('jspdf');
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    const pageWidth = doc.internal.pageSize.getWidth();
    const marginX = 48;
    let y = 50;

    const staffMember = staff.find((s) => s.id === payslip.staff_id) || payslip.users;

    doc.setFont(undefined, 'bold');
    doc.setFontSize(12);
    doc.setTextColor(17, 24, 39);
    doc.text('RÉPUBLIQUE CENTRAFRICAINE', pageWidth / 2, y, { align: 'center' });
    y += 15;
    doc.setFont(undefined, 'italic');
    doc.setFontSize(9.5);
    doc.setTextColor(107, 114, 128);
    doc.text('Unité — Dignité — Travail', pageWidth / 2, y, { align: 'center' });
    y += 24;
    doc.setFont(undefined, 'normal');
    doc.setFontSize(11);
    doc.text(school?.name || 'EduGestPro', pageWidth / 2, y, { align: 'center' });
    y += 24;
    doc.setFont(undefined, 'bold');
    doc.setFontSize(16);
    doc.setTextColor(17, 24, 39);
    doc.text('BULLETIN DE PAIE', pageWidth / 2, y, { align: 'center' });
    doc.setFont(undefined, 'normal');
    y += 26;

    doc.setDrawColor(229, 231, 235);
    doc.line(marginX, y, pageWidth - marginX, y);
    y += 22;

    const colWidth = (pageWidth - marginX * 2) / 3;
    const staffIndex = staff.findIndex((s) => s.id === payslip.staff_id);
    const infoBlocks = [
      {
        title: 'EMPLOYEUR',
        lines: [school?.name || 'EduGestPro', school?.address || null].filter(Boolean),
      },
      {
        title: 'SALARIÉ',
        lines: [
          staffMember?.full_name || '—',
          `Fonction : ${ROLE_LABELS[staffMember?.role] || '—'}`,
          staffMember?.phone || null,
        ].filter(Boolean),
      },
      {
        title: 'BULLETIN',
        lines: [periodLabel(payslip.period), `N° ${bulletinNumber(payslip.period, staffIndex)}`],
      },
    ];
    const infoStartY = y;
    let infoMaxY = y;
    infoBlocks.forEach((block, i) => {
      let by = infoStartY;
      const bx = marginX + i * colWidth;
      doc.setFont(undefined, 'bold');
      doc.setFontSize(8);
      doc.setTextColor(107, 114, 128);
      doc.text(block.title, bx, by);
      by += 14;
      doc.setFont(undefined, 'normal');
      doc.setFontSize(10);
      doc.setTextColor(17, 24, 39);
      for (const line of block.lines) {
        doc.text(line, bx, by);
        by += 14;
      }
      infoMaxY = Math.max(infoMaxY, by);
    });
    y = infoMaxY + 16;

    function drawSection(title, items, startY) {
      let sy = startY;
      doc.setFontSize(10.5);
      doc.setTextColor(55, 48, 163);
      doc.setFont(undefined, 'bold');
      doc.text(title, marginX, sy);
      doc.setFont(undefined, 'normal');
      sy += 14;
      doc.setDrawColor(229, 231, 235);
      doc.line(marginX, sy, pageWidth - marginX, sy);
      sy += 16;
      doc.setFontSize(10);
      doc.setTextColor(17, 24, 39);
      if (items.length === 0) {
        doc.setTextColor(156, 163, 175);
        doc.text('Aucune ligne', marginX, sy);
        sy += 18;
      } else {
        for (const item of items) {
          doc.setTextColor(55, 65, 81);
          doc.text(item.label, marginX, sy);
          doc.setTextColor(17, 24, 39);
          doc.text(formatFCFA(item.amount), pageWidth - marginX, sy, { align: 'right' });
          sy += 17;
        }
      }
      return sy + 10;
    }

    y = drawSection('RÉMUNÉRATION', payslip.gains, y);
    y = drawSection('RETENUES (IRPP, IFPP, S.S.)', payslip.retenues, y);
    y = drawSection('AUTRES DÉDUCTIONS', payslip.other_deductions, y);
    y = drawSection('CHARGES PATRONALES (indicatif, coût employeur)', payslip.employer_charges || [], y);

    doc.setFillColor(238, 242, 255);
    doc.roundedRect(marginX, y, pageWidth - marginX * 2, 44, 6, 6, 'F');
    doc.setFontSize(12);
    doc.setTextColor(55, 48, 163);
    doc.text('NET À PAYER', marginX + 16, y + 27);
    doc.setFontSize(15);
    doc.text(formatFCFA(payslip.net_a_payer), pageWidth - marginX - 16, y + 28, { align: 'right' });
    y += 54;

    doc.setFontSize(9.5);
    doc.setTextColor(107, 114, 128);
    doc.text('Coût total employeur (indicatif)', marginX + 4, y);
    doc.setTextColor(55, 65, 81);
    doc.text(
      formatFCFA(Number(payslip.total_brut || 0) + Number(payslip.total_employer_charges || 0)),
      pageWidth - marginX - 4,
      y,
      { align: 'right' }
    );
    y += 26;

    const sigY = Math.max(y + 40, 700);
    doc.setDrawColor(156, 163, 175);
    doc.line(marginX, sigY, marginX + 150, sigY);
    doc.setFontSize(10);
    doc.setTextColor(75, 85, 99);
    doc.text("Chef d'établissement", marginX + 15, sigY + 15);
    doc.line(pageWidth - marginX - 150, sigY, pageWidth - marginX, sigY);
    doc.text('Employé', pageWidth - marginX - 100, sigY + 15);

    doc.save(`bulletin-paie-${staffMember?.full_name || 'employe'}-${payslip.period}.pdf`.replace(/\s+/g, '-'));
  }

  function renderLineItemsEditor(section, items, onUpdate, onAdd, onRemove, showTaxable) {
    return (
      <div>
        {items.length === 0 && <p className="text-sm text-gray-400">Aucune ligne</p>}
        {items.map((item, i) => (
          <div key={i} className="mt-2 flex items-center gap-2">
            <input
              type="text"
              value={item.label}
              onChange={(e) => onUpdate(section, i, 'label', e.target.value)}
              placeholder="Libellé"
              className="flex-1 rounded-md border border-gray-300 px-2 py-1.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
            <input
              type="number"
              value={item.amount}
              onChange={(e) => onUpdate(section, i, 'amount', e.target.value)}
              className="w-32 rounded-md border border-gray-300 px-2 py-1.5 text-sm text-right focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
            {showTaxable && (
              <label className="flex items-center gap-1 text-xs text-gray-500">
                <input
                  type="checkbox"
                  checked={!!item.taxable}
                  onChange={(e) => onUpdate(section, i, 'taxable', e.target.checked)}
                />
                Imposable
              </label>
            )}
            <button
              type="button"
              onClick={() => onRemove(section, i)}
              className="text-xs font-medium text-red-600 hover:underline"
            >
              Retirer
            </button>
          </div>
        ))}
        <button
          type="button"
          onClick={() => onAdd(section)}
          className="mt-2 text-xs font-medium text-indigo-600 hover:underline"
        >
          + Ajouter une ligne
        </button>
      </div>
    );
  }

  function computeDraftTotals(d) {
    const sum = (arr) => (arr || []).reduce((s, item) => s + (Number(item.amount) || 0), 0);
    const total_brut = sum(d.gains);
    const total_retenues = sum(d.retenues);
    const total_other_deductions = sum(d.other_deductions);
    const total_employer_charges = sum(d.employer_charges);
    return {
      total_brut,
      total_retenues,
      total_other_deductions,
      total_employer_charges,
      net: total_brut - total_retenues - total_other_deductions,
    };
  }

  const selectedStaff = staff.find((s) => s.id === selectedStaffId);
  const staffHistory = useMemo(
    () =>
      selectedStaffId
        ? allPayslips.filter((p) => p.staff_id === selectedStaffId).sort((a, b) => (a.period < b.period ? 1 : -1))
        : [],
    [allPayslips, selectedStaffId]
  );

  return (
    <div>
      <PageHeader
        title="Paie"
        description={`Gérez le salaire du staff et les bulletins de paie — ${periodLabel(period)}`}
        icon={BanknotesIcon}
        accent="indigo"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportExcel}
              disabled={staff.length === 0}
              className="flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
            >
              <DownloadIcon className="h-4 w-4" />
              Export Excel
            </button>
            <div className="relative">
              <button
                type="button"
                onClick={() => setNewMenuOpen((v) => !v)}
                className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-700"
              >
                <PlusIcon className="h-4 w-4" />
                Nouveau bulletin
              </button>
              {newMenuOpen && (
                <div className="absolute right-0 z-10 mt-2 w-64 rounded-xl border border-gray-200 bg-white p-2 shadow-lg">
                  {missingStaff.length === 0 ? (
                    <p className="p-2 text-xs text-gray-500">
                      Tous les bulletins de {periodLabel(period)} sont déjà générés.
                    </p>
                  ) : (
                    <>
                      <p className="px-2 pb-1 pt-1 text-xs font-semibold uppercase text-gray-400">
                        Choisir un employé
                      </p>
                      <ul className="max-h-56 overflow-y-auto">
                        {missingStaff.map((s) => (
                          <li key={s.id}>
                            <button
                              type="button"
                              onClick={() => {
                                selectStaff(s);
                                setNewMenuOpen(false);
                              }}
                              className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-sm text-gray-700 hover:bg-gray-50"
                            >
                              <span>{s.full_name}</span>
                              <span className="text-xs text-gray-400">{ROLE_LABELS[s.role] || s.role}</span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        }
      />

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      {/* Month / year navigator */}
      <Card className="mt-6" padded>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPeriod(shiftPeriod(period, -1))}
            className="flex h-8 w-8 flex-none items-center justify-center rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-600"
            aria-label="Mois précédent"
          >
            <ChevronLeftIcon className="h-4 w-4" />
          </button>
          <div className="flex flex-1 items-center gap-1 overflow-x-auto">
            {MONTH_LABELS.map((label, i) => {
              const candidate = `${year}-${String(i + 1).padStart(2, '0')}`;
              const isSelected = candidate === period;
              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => setPeriod(candidate)}
                  className={`flex-none rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                    isSelected ? 'bg-indigo-600 text-white' : 'text-gray-500 hover:bg-gray-100 hover:text-gray-700'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => setPeriod(shiftPeriod(period, 1))}
            className="flex h-8 w-8 flex-none items-center justify-center rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-600"
            aria-label="Mois suivant"
          >
            <ChevronRightIcon className="h-4 w-4" />
          </button>
          <select
            value={year}
            onChange={(e) => setPeriod(`${e.target.value}-${String(month).padStart(2, '0')}`)}
            className="ml-2 flex-none rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-sm font-medium text-gray-700 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          >
            {yearOptions.map((y) => (
              <option key={y} value={y}>
                Année : {y}
              </option>
            ))}
          </select>
        </div>
      </Card>

      {/* KPI cards */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <KpiCard
          label="Masse salariale brute"
          value={`${formatCompact(kpis.totalBrut)} FCFA`}
          icon={WalletIcon}
          sub={payslipsLoading ? '…' : `${kpis.paidCount} bulletin${kpis.paidCount > 1 ? 's' : ''}`}
        />
        <KpiCard
          label="Charges & déductions"
          value={`${formatCompact(kpis.totalDeductions)} FCFA`}
          icon={ChartBarIcon}
          sub={kpis.totalBrut > 0 ? `${((kpis.totalDeductions / kpis.totalBrut) * 100).toFixed(1)}% du brut` : '—'}
        />
        <KpiCard
          label="Total à verser net"
          value={`${formatCompact(kpis.totalNet)} FCFA`}
          icon={BanknotesIcon}
          sub="Net à payer"
          tone="positive"
        />
        <KpiCard
          label="Employés payés"
          value={`${kpis.paidCount} / ${staff.length}`}
          icon={UsersIcon}
          sub={kpis.missingCount > 0 ? `${kpis.missingCount} sans bulletin` : 'Tous les bulletins générés'}
          tone={kpis.missingCount > 0 ? 'warning' : 'positive'}
        />
        <KpiCard
          label={`Variation vs ${shortMonthLabel(kpis.prevPeriod)}`}
          value={`${kpis.variation >= 0 ? '+' : ''}${formatCompact(kpis.variation)} FCFA`}
          icon={TrendingUpIcon}
          sub={kpis.variationPct === null ? 'Pas de donnée le mois précédent' : `${kpis.variationPct >= 0 ? '+' : ''}${kpis.variationPct.toFixed(1)}%`}
          tone={kpis.variation >= 0 ? 'positive' : 'negative'}
        />
      </div>

      {/* Trend chart + role breakdown */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card padded className="lg:col-span-2">
          <h3 className="text-sm font-semibold text-gray-900">Masse salariale · 12 derniers mois</h3>
          <p className="text-xs text-gray-400">Brut vs net · en FCFA</p>
          <TrendBarChart data={trendData} />
        </Card>

        <Card padded>
          <h3 className="text-sm font-semibold text-gray-900">Répartition par rôle</h3>
          <p className="text-xs text-gray-400">Net à payer · {periodLabel(period)}</p>
          {payslipsLoading ? (
            <div className="flex justify-center p-8">
              <Spinner className="h-5 w-5 text-indigo-500" />
            </div>
          ) : (
            <RoleDonut segments={roleBreakdown} total={kpis.totalNet} />
          )}

          {kpis.missingCount > 0 && (
            <div className="mt-5 rounded-xl bg-amber-50 p-4 ring-1 ring-inset ring-amber-200">
              <div className="flex items-start gap-2">
                <FlagIcon className="mt-0.5 h-4 w-4 flex-none text-amber-600" />
                <div>
                  <p className="text-sm font-semibold text-amber-900">
                    {kpis.missingCount} bulletin{kpis.missingCount > 1 ? 's' : ''} restant
                    {kpis.missingCount > 1 ? 's' : ''} à générer
                  </p>
                  <p className="mt-0.5 text-xs text-amber-700">Pour {periodLabel(period)}.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setStatusFilter('missing');
                  scrollToId('payroll-table');
                }}
                className="mt-3 w-full rounded-lg bg-amber-600 px-3 py-2 text-xs font-semibold text-white hover:bg-amber-700"
              >
                Voir la liste →
              </button>
            </div>
          )}
        </Card>
      </div>

      {/* Status table */}
      <Card className="mt-6" id="payroll-table">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 p-4">
          <h3 className="text-sm font-semibold text-gray-900 capitalize">État des bulletins · {periodLabel(period)}</h3>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs font-medium text-gray-700 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            >
              <option value="all">Statut : Tous</option>
              <option value="generated">Généré</option>
              <option value="missing">Non généré</option>
            </select>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs font-medium text-gray-700 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            >
              <option value="all">Rôle : Tous</option>
              <option value="admin">Administration</option>
              <option value="teacher">Enseignant</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center p-10">
            <Spinner className="h-6 w-6 text-indigo-500" />
          </div>
        ) : filteredRows.length === 0 ? (
          <EmptyState icon={BanknotesIcon} title="Aucun employé pour ces filtres" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-gray-100 text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-4 py-2.5">Employé</th>
                  <th className="px-4 py-2.5">Rôle</th>
                  <th className="px-4 py-2.5">Statut</th>
                  <th className="px-4 py-2.5 text-right">Net à payer</th>
                  <th className="px-4 py-2.5" />
                </tr>
              </thead>
              <tbody>
                {filteredRows.map((row) => (
                  <tr
                    key={row.id}
                    className={`border-b border-gray-50 last:border-0 ${selectedStaffId === row.id ? 'bg-indigo-50/50' : ''}`}
                  >
                    <td className="px-4 py-2.5 font-medium text-gray-900">{row.full_name}</td>
                    <td className="px-4 py-2.5 text-gray-500">{ROLE_LABELS[row.role] || row.role}</td>
                    <td className="px-4 py-2.5">
                      <Badge variant={row.payslip ? 'green' : 'amber'}>{row.payslip ? 'Généré' : 'Non généré'}</Badge>
                    </td>
                    <td className="px-4 py-2.5 text-right text-gray-900">
                      {row.payslip ? formatFCFA(row.payslip.net_a_payer) : '—'}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      {row.payslip ? (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              selectStaff(row);
                              handleViewPayslip(row.payslip.id);
                            }}
                            className="mr-3 text-xs font-medium text-indigo-600 hover:underline"
                          >
                            Voir
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownloadPdf(row.payslip)}
                            className="mr-3 text-xs font-medium text-indigo-600 hover:underline"
                          >
                            PDF
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeletePayslip(row.payslip.id)}
                            disabled={busyId === row.payslip.id}
                            className="text-xs font-medium text-red-600 hover:underline disabled:opacity-50"
                          >
                            Supprimer
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => selectStaff(row)}
                          className="text-xs font-medium text-indigo-600 hover:underline"
                        >
                          Générer →
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Staff detail panel */}
      {selectedStaff && (
        <div id="payroll-detail" className="mt-6 space-y-6">
          <Card padded>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-gray-900">Profil salarial — {selectedStaff.full_name}</h3>
              <button
                type="button"
                onClick={() => setSelectedStaffId(null)}
                className="text-xs font-medium text-gray-500 hover:underline"
              >
                Fermer
              </button>
            </div>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <TextField
                label="Salaire de base (FCFA)"
                type="number"
                value={profileForm.base_salary}
                onChange={updateProfileField('base_salary')}
              />
              <TextField
                label="Prime d'ancienneté (FCFA)"
                type="number"
                value={profileForm.seniority_allowance}
                onChange={updateProfileField('seniority_allowance')}
              />
              <TextField
                label="Prime de transport (FCFA)"
                type="number"
                value={profileForm.transport_allowance}
                onChange={updateProfileField('transport_allowance')}
              />
              <TextField
                label="Nombre de parts (IRPP)"
                type="number"
                value={profileForm.family_parts}
                onChange={updateProfileField('family_parts')}
              />
            </div>
            <button
              type="button"
              onClick={handleSaveProfile}
              disabled={savingProfile}
              className="mt-4 flex items-center gap-2 rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {savingProfile && <Spinner className="h-4 w-4" />}
              Enregistrer le profil
            </button>
          </Card>

          <Card padded>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-gray-900">Nouveau bulletin de paie</h3>
                <p className="text-xs text-gray-400 capitalize">Pour {periodLabel(period)}</p>
              </div>
              <button
                type="button"
                onClick={handleGenerateDraft}
                disabled={generating || !selectedStaff.salary_profile}
                className="rounded-md border border-indigo-200 px-3 py-1.5 text-sm font-medium text-indigo-600 hover:bg-indigo-50 disabled:opacity-50"
              >
                {generating ? 'Génération...' : 'Générer une suggestion'}
              </button>
            </div>
            {!selectedStaff.salary_profile && (
              <p className="mt-2 text-xs text-amber-600">
                Configurez d'abord le profil salarial ci-dessus pour générer une suggestion.
              </p>
            )}
            {payslipByStaffId.has(selectedStaff.id) && (
              <p className="mt-2 text-xs text-amber-600">
                Un bulletin existe déjà pour {periodLabel(period)}. Utilisez "Voir" dans le tableau pour le modifier.
              </p>
            )}

            {draft && (
              <div className="mt-4 space-y-4">
                <PayslipHeaderBlock
                  school={school}
                  staffMember={selectedStaff}
                  period={period}
                  number={bulletinNumber(period, staff.findIndex((s) => s.id === selectedStaff.id))}
                />
                <div>
                  <h4 className="text-xs font-semibold uppercase text-gray-500">Rémunération</h4>
                  {renderLineItemsEditor('gains', draft.gains, updateDraftLine, addDraftLine, removeDraftLine, true)}
                </div>
                <div>
                  <h4 className="text-xs font-semibold uppercase text-gray-500">Retenues (IRPP, IFPP, S.S.)</h4>
                  {renderLineItemsEditor('retenues', draft.retenues, updateDraftLine, addDraftLine, removeDraftLine)}
                </div>
                <div>
                  <h4 className="text-xs font-semibold uppercase text-gray-500">Autres déductions</h4>
                  {renderLineItemsEditor(
                    'other_deductions',
                    draft.other_deductions,
                    updateDraftLine,
                    addDraftLine,
                    removeDraftLine
                  )}
                </div>
                <div>
                  <h4 className="text-xs font-semibold uppercase text-gray-500">
                    Charges patronales <span className="font-normal normal-case text-gray-400">(coût employeur, n'affecte pas le net)</span>
                  </h4>
                  {renderLineItemsEditor(
                    'employer_charges',
                    draft.employer_charges || [],
                    updateDraftLine,
                    addDraftLine,
                    removeDraftLine
                  )}
                </div>
                <div className="flex items-center justify-between rounded-lg bg-indigo-50 px-4 py-3">
                  <span className="text-sm font-semibold text-indigo-900">Net à payer (estimé)</span>
                  <span className="text-lg font-bold text-indigo-900">
                    {formatFCFA(computeDraftTotals(draft).net)}
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-lg bg-gray-50 px-4 py-2.5">
                  <span className="text-xs font-medium text-gray-500">Coût total employeur (indicatif)</span>
                  <span className="text-sm font-semibold text-gray-700">
                    {formatFCFA(computeDraftTotals(draft).total_brut + computeDraftTotals(draft).total_employer_charges)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleSaveDraft}
                  disabled={saving}
                  className="flex items-center gap-2 rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  {saving && <Spinner className="h-4 w-4" />}
                  Enregistrer le bulletin
                </button>
              </div>
            )}
          </Card>

          <Card padded>
            <h3 className="text-sm font-semibold text-gray-900">Historique des bulletins — {selectedStaff.full_name}</h3>
            {staffHistory.length === 0 ? (
              <p className="mt-2 text-sm text-gray-500">Aucun bulletin généré.</p>
            ) : (
              <table className="mt-3 w-full text-left text-sm">
                <thead className="border-b border-gray-200 text-xs uppercase text-gray-500">
                  <tr>
                    <th className="py-2">Période</th>
                    <th className="py-2 text-right">Net à payer</th>
                    <th className="py-2" />
                  </tr>
                </thead>
                <tbody>
                  {staffHistory.map((p) => (
                    <tr key={p.id} className="border-b border-gray-100">
                      <td className="py-2 capitalize text-gray-900">{periodLabel(p.period)}</td>
                      <td className="py-2 text-right font-medium text-gray-900">{formatFCFA(p.net_a_payer)}</td>
                      <td className="py-2 text-right">
                        <button
                          type="button"
                          onClick={() => handleViewPayslip(p.id)}
                          className="mr-3 text-xs font-medium text-indigo-600 hover:underline"
                        >
                          Voir
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadPdf(p)}
                          className="mr-3 text-xs font-medium text-indigo-600 hover:underline"
                        >
                          PDF
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeletePayslip(p.id)}
                          disabled={busyId === p.id}
                          className="text-xs font-medium text-red-600 hover:underline disabled:opacity-50"
                        >
                          Supprimer
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>

          {viewingPayslip && (
            <Card padded>
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold capitalize text-gray-900">
                  Bulletin — {periodLabel(viewingPayslip.period)}
                </h3>
                <button
                  type="button"
                  onClick={() => setViewingPayslip(null)}
                  className="text-xs font-medium text-gray-500 hover:underline"
                >
                  Fermer
                </button>
              </div>
              <div className="mt-4 space-y-4">
                <PayslipHeaderBlock
                  school={school}
                  staffMember={staff.find((s) => s.id === viewingPayslip.staff_id) || viewingPayslip.users}
                  period={viewingPayslip.period}
                  number={bulletinNumber(
                    viewingPayslip.period,
                    staff.findIndex((s) => s.id === viewingPayslip.staff_id)
                  )}
                />
                <div>
                  <h4 className="text-xs font-semibold uppercase text-gray-500">Rémunération</h4>
                  {renderLineItemsEditor(
                    'gains',
                    viewingPayslip.gains,
                    updateViewingLine,
                    (section) =>
                      setViewingPayslip((prev) => ({ ...prev, [section]: [...prev[section], { label: '', amount: 0 }] })),
                    (section, i) =>
                      setViewingPayslip((prev) => ({ ...prev, [section]: prev[section].filter((_, idx) => idx !== i) })),
                    true
                  )}
                </div>
                <div>
                  <h4 className="text-xs font-semibold uppercase text-gray-500">Retenues</h4>
                  {renderLineItemsEditor(
                    'retenues',
                    viewingPayslip.retenues,
                    updateViewingLine,
                    (section) =>
                      setViewingPayslip((prev) => ({ ...prev, [section]: [...prev[section], { label: '', amount: 0 }] })),
                    (section, i) =>
                      setViewingPayslip((prev) => ({ ...prev, [section]: prev[section].filter((_, idx) => idx !== i) }))
                  )}
                </div>
                <div>
                  <h4 className="text-xs font-semibold uppercase text-gray-500">Autres déductions</h4>
                  {renderLineItemsEditor(
                    'other_deductions',
                    viewingPayslip.other_deductions,
                    updateViewingLine,
                    (section) =>
                      setViewingPayslip((prev) => ({ ...prev, [section]: [...prev[section], { label: '', amount: 0 }] })),
                    (section, i) =>
                      setViewingPayslip((prev) => ({ ...prev, [section]: prev[section].filter((_, idx) => idx !== i) }))
                  )}
                </div>
                <div>
                  <h4 className="text-xs font-semibold uppercase text-gray-500">
                    Charges patronales <span className="font-normal normal-case text-gray-400">(coût employeur, n'affecte pas le net)</span>
                  </h4>
                  {renderLineItemsEditor(
                    'employer_charges',
                    viewingPayslip.employer_charges || [],
                    updateViewingLine,
                    (section) =>
                      setViewingPayslip((prev) => ({ ...prev, [section]: [...(prev[section] || []), { label: '', amount: 0 }] })),
                    (section, i) =>
                      setViewingPayslip((prev) => ({ ...prev, [section]: prev[section].filter((_, idx) => idx !== i) }))
                  )}
                </div>
                <div className="flex items-center justify-between rounded-lg bg-indigo-50 px-4 py-3">
                  <span className="text-sm font-semibold text-indigo-900">Net à payer (enregistré)</span>
                  <span className="text-lg font-bold text-indigo-900">{formatFCFA(viewingPayslip.net_a_payer)}</span>
                </div>
                <div className="flex items-center justify-between rounded-lg bg-gray-50 px-4 py-2.5">
                  <span className="text-xs font-medium text-gray-500">Coût total employeur (indicatif)</span>
                  <span className="text-sm font-semibold text-gray-700">
                    {formatFCFA(Number(viewingPayslip.total_brut || 0) + Number(viewingPayslip.total_employer_charges || 0))}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleSaveViewing}
                  disabled={saving}
                  className="flex items-center gap-2 rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  {saving && <Spinner className="h-4 w-4" />}
                  Enregistrer les modifications
                </button>
              </div>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}

function PayslipHeaderBlock({ school, staffMember, period, number }) {
  return (
    <div className="grid grid-cols-1 gap-4 rounded-xl border border-gray-200 bg-gray-50/60 p-4 text-sm sm:grid-cols-3">
      <div>
        <p className="text-[10px] font-semibold uppercase tracking-wide text-gray-400">Employeur</p>
        <p className="font-medium text-gray-900">{school?.name || 'EduGestPro'}</p>
        {school?.address && <p className="text-xs text-gray-500">{school.address}</p>}
      </div>
      <div>
        <p className="text-[10px] font-semibold uppercase tracking-wide text-gray-400">Salarié</p>
        <p className="font-medium text-gray-900">{staffMember?.full_name || '—'}</p>
        <p className="text-xs text-gray-500">
          Fonction : {ROLE_LABELS[staffMember?.role] || staffMember?.role || '—'}
          {staffMember?.phone ? ` · ${staffMember.phone}` : ''}
        </p>
      </div>
      <div>
        <p className="text-[10px] font-semibold uppercase tracking-wide text-gray-400">Bulletin</p>
        <p className="font-medium capitalize text-gray-900">{periodLabel(period)}</p>
        <p className="text-xs text-gray-500">N° {number}</p>
      </div>
    </div>
  );
}

const TONE_COLORS = {
  default: 'text-gray-500',
  positive: 'text-emerald-600',
  warning: 'text-amber-600',
  negative: 'text-red-600',
};

function KpiCard({ label, value, sub, icon: Icon, tone = 'default' }) {
  return (
    <Card padded className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">{label}</span>
        {Icon && (
          <div className="flex h-7 w-7 flex-none items-center justify-center rounded-lg bg-gray-100 text-gray-500">
            <Icon className="h-3.5 w-3.5" />
          </div>
        )}
      </div>
      <div>
        <p className="text-xl font-bold text-gray-900">{value}</p>
        {sub && <p className={`mt-0.5 text-xs font-medium ${TONE_COLORS[tone]}`}>{sub}</p>}
      </div>
    </Card>
  );
}

function TrendBarChart({ data }) {
  const max = Math.max(1, ...data.flatMap((d) => [d.brut, d.net]));
  return (
    <div className="mt-4">
      <div className="mb-3 flex items-center gap-4 text-xs text-gray-500">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-indigo-600" /> Brut
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm border border-indigo-300 bg-indigo-50" /> Net
        </span>
      </div>
      <div className="flex h-44 items-end gap-1.5 border-b border-gray-100 sm:gap-2">
        {data.map((d) => (
          <div key={d.period} className="flex flex-1 flex-col items-center gap-1.5">
            <div className="flex h-40 w-full items-end justify-center gap-0.5">
              <div
                className="w-2.5 rounded-t bg-indigo-600 sm:w-3"
                style={{ height: `${(d.brut / max) * 100}%` }}
                title={`Brut : ${formatFCFA(d.brut)}`}
              />
              <div
                className="w-2.5 rounded-t border border-indigo-300 bg-indigo-50 sm:w-3"
                style={{ height: `${(d.net / max) * 100}%` }}
                title={`Net : ${formatFCFA(d.net)}`}
              />
            </div>
            <span className="text-[10px] text-gray-400">{shortMonthLabel(d.period)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function RoleDonut({ segments, total }) {
  if (!total || segments.length === 0) {
    return <p className="mt-6 text-sm text-gray-400">Aucun bulletin généré ce mois-ci.</p>;
  }

  const radius = 46;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="mt-4 flex flex-col items-center gap-6 sm:flex-row sm:items-start">
      <svg viewBox="0 0 120 120" className="h-32 w-32 flex-none -rotate-90">
        <circle cx="60" cy="60" r={radius} fill="none" stroke="#e5e7eb" strokeWidth="14" />
        {segments.map((s) => {
          const length = (s.value / total) * circumference;
          const el = (
            <circle
              key={s.label}
              cx="60"
              cy="60"
              r={radius}
              fill="none"
              stroke={s.color}
              strokeWidth="14"
              strokeDasharray={`${length} ${circumference - length}`}
              strokeDashoffset={-offset}
            />
          );
          offset += length;
          return el;
        })}
      </svg>
      <div className="w-full flex-1 space-y-3">
        {segments.map((s) => (
          <div key={s.label}>
            <div className="flex items-center justify-between text-sm">
              <span className="flex items-center gap-2 font-medium text-gray-700">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: s.color }} />
                {s.label}
              </span>
              <span className="font-semibold text-gray-900">{formatCompact(s.value)} FCFA</span>
            </div>
            <div className="mt-1 h-1.5 w-full rounded-full bg-gray-100">
              <div
                className="h-1.5 rounded-full"
                style={{ width: `${(s.value / total) * 100}%`, background: s.color }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
