import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchStudents } from '../../api/students';
import { fetchClasses } from '../../api/classes';
import { fetchStaff } from '../../api/users';
import { fetchApplicants } from '../../api/admissions';
import { fetchFinanceSummary, fetchInvoices } from '../../api/finance';
import { fetchAttendanceAlerts } from '../../api/attendance';
import StatCard from '../ui/StatCard';
import Card from '../ui/Card';
import EmptyState from '../ui/EmptyState';
import {
  UsersIcon,
  AcademicCapIcon,
  BriefcaseIcon,
  ClipboardIcon,
  HeartHandIcon,
  WalletIcon,
  PaletteIcon,
  CalendarCheckIcon,
  ChevronRightIcon,
} from '../icons';

function formatFCFA(amount) {
  return `${Number(amount).toLocaleString('fr-FR')} FCFA`;
}

const QUICK_LINKS = [
  { to: '/students', label: 'Ajouter un élève', description: 'Inscrire un nouvel élève dans une classe', icon: UsersIcon },
  { to: '/classes', label: 'Créer une classe', description: "Ouvrir une nouvelle classe pour l'année en cours", icon: AcademicCapIcon },
  { to: '/admissions', label: 'Voir les admissions', description: 'Suivre les candidats en attente de décision', icon: ClipboardIcon },
  { to: '/settings', label: 'Personnaliser ma page de connexion', description: 'Logo, couleurs et image propres à votre école', icon: PaletteIcon },
];

export default function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [finance, setFinance] = useState(null);
  const [overdueInvoices, setOverdueInvoices] = useState(null);
  const [attendanceAlerts, setAttendanceAlerts] = useState(null);
  const [classes, setClasses] = useState([]);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetchStudents(),
      fetchClasses(),
      fetchStaff({ role: 'teacher' }),
      fetchStaff({ role: 'parent' }),
      fetchApplicants({ status: 'pending' }),
    ])
      .then(([students, classesData, teachers, parents, pendingApplicants]) => {
        if (cancelled) return;
        setStats({
          students: students.length,
          classes: classesData.length,
          teachers: teachers.length,
          parents: parents.length,
          pendingApplicants: pendingApplicants.length,
        });
        setClasses(classesData);
      })
      .catch((err) => !cancelled && setError(err.message));

    fetchFinanceSummary()
      .then((data) => !cancelled && setFinance(data))
      .catch((err) => !cancelled && setError(err.message));

    fetchInvoices({ status: 'overdue' })
      .then((data) => !cancelled && setOverdueInvoices(data.slice(0, 5)))
      .catch((err) => !cancelled && setError(err.message));

    fetchAttendanceAlerts()
      .then((data) => !cancelled && setAttendanceAlerts(data.slice(0, 5)))
      .catch((err) => !cancelled && setError(err.message));

    return () => {
      cancelled = true;
    };
  }, []);

  function classNameFor(classId) {
    return classes.find((c) => c.id === classId)?.name ?? '—';
  }

  return (
    <div className="mt-6 space-y-8">
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard icon={UsersIcon} label="Élèves actifs" value={stats?.students ?? 0} loading={!stats} color="indigo" />
        <StatCard icon={AcademicCapIcon} label="Classes" value={stats?.classes ?? 0} loading={!stats} color="sky" />
        <StatCard
          icon={BriefcaseIcon}
          label="Enseignants"
          value={stats?.teachers ?? 0}
          loading={!stats}
          color="emerald"
        />
        <StatCard icon={HeartHandIcon} label="Parents" value={stats?.parents ?? 0} loading={!stats} color="rose" />
        <StatCard
          icon={ClipboardIcon}
          label="Candidats en attente"
          value={stats?.pendingApplicants ?? 0}
          loading={!stats}
          color="amber"
        />
      </div>

      {((overdueInvoices && overdueInvoices.length > 0) || (attendanceAlerts && attendanceAlerts.length > 0)) && (
        <div>
          <h2 className="text-sm font-semibold text-gray-900">Alertes</h2>
          <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {overdueInvoices && overdueInvoices.length > 0 && (
              <Card padded>
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-medium text-gray-900">Factures en retard</h3>
                  <Link to="/finance?status=overdue" className="text-xs font-medium text-indigo-600 hover:underline">
                    Tout voir
                  </Link>
                </div>
                <ul className="mt-3 space-y-2">
                  {overdueInvoices.map((inv) => (
                    <li key={inv.id} className="flex items-center justify-between text-sm">
                      <span className="text-gray-700">
                        {inv.students.first_name} {inv.students.last_name}
                      </span>
                      <span className="font-medium text-red-600">{formatFCFA(inv.balance)}</span>
                    </li>
                  ))}
                </ul>
              </Card>
            )}

            {attendanceAlerts && attendanceAlerts.length > 0 && (
              <Card padded>
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-medium text-gray-900">Absences répétées (30 derniers jours)</h3>
                  <CalendarCheckIcon className="h-4 w-4 text-gray-300" />
                </div>
                <ul className="mt-3 space-y-2">
                  {attendanceAlerts.map((a) => (
                    <li key={a.student_id} className="flex items-center justify-between text-sm">
                      <span className="text-gray-700">
                        {a.first_name} {a.last_name}
                        <span className="ml-1 text-xs text-gray-400">({classNameFor(a.class_id)})</span>
                      </span>
                      <span className="font-medium text-red-600">{a.absences_count} absences</span>
                    </li>
                  ))}
                </ul>
              </Card>
            )}
          </div>
        </div>
      )}

      <div>
        <h2 className="text-sm font-semibold text-gray-900">Actions rapides</h2>
        <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-3">
          {QUICK_LINKS.map((link) => (
            <Link key={link.to} to={link.to}>
              <Card interactive padded className="flex items-center gap-4">
                <div className="flex h-11 w-11 flex-none items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                  <link.icon className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-gray-900">{link.label}</p>
                  <p className="mt-0.5 truncate text-xs text-gray-500">{link.description}</p>
                </div>
                <ChevronRightIcon className="h-4 w-4 flex-none text-gray-300" />
              </Card>
            </Link>
          ))}
        </div>
      </div>

      <div>
        <h2 className="text-sm font-semibold text-gray-900">Modules de gestion</h2>
        <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Link to="/teachers">
            <Card interactive className="overflow-hidden">
              <div className="h-1.5 bg-gradient-to-r from-emerald-500 to-teal-600" />
              <div className="flex items-center gap-4 p-6">
                <div className="flex h-12 w-12 flex-none items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                  <BriefcaseIcon className="h-6 w-6" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-gray-900">Professeurs</p>
                  <p className="mt-0.5 text-xs text-gray-500">
                    {stats ? `${stats.teachers} compte${stats.teachers > 1 ? 's' : ''}` : '—'} · gérer les affectations
                    et le personnel enseignant
                  </p>
                </div>
                <ChevronRightIcon className="h-4 w-4 flex-none text-gray-300" />
              </div>
            </Card>
          </Link>

          <Link to="/parents">
            <Card interactive className="overflow-hidden">
              <div className="h-1.5 bg-gradient-to-r from-amber-500 to-orange-600" />
              <div className="flex items-center gap-4 p-6">
                <div className="flex h-12 w-12 flex-none items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                  <HeartHandIcon className="h-6 w-6" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-gray-900">Parents</p>
                  <p className="mt-0.5 text-xs text-gray-500">
                    {stats ? `${stats.parents} compte${stats.parents > 1 ? 's' : ''}` : '—'} · gérer les comptes des
                    parents et tuteurs
                  </p>
                </div>
                <ChevronRightIcon className="h-4 w-4 flex-none text-gray-300" />
              </div>
            </Card>
          </Link>

          <Link to="/finance">
            <Card interactive className="overflow-hidden">
              <div className="h-1.5 bg-gradient-to-r from-violet-500 to-indigo-600" />
              <div className="flex items-center gap-4 p-6">
                <div className="flex h-12 w-12 flex-none items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                  <WalletIcon className="h-6 w-6" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-gray-900">Finances</p>
                  <p className="mt-0.5 text-xs text-gray-500">
                    {finance
                      ? `${formatFCFA(finance.total_collected)} collectés · ${formatFCFA(finance.total_pending)} en attente`
                      : '— · frais de scolarité et paiements'}
                  </p>
                </div>
                <ChevronRightIcon className="h-4 w-4 flex-none text-gray-300" />
              </div>
            </Card>
          </Link>
        </div>
      </div>
    </div>
  );
}
