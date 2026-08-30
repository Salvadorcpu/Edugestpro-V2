import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchStudents } from '../../api/students';
import { fetchStudentAverages } from '../../api/grades';
import { fetchStudentAttendanceHistory } from '../../api/attendance';
import { fetchStudentInvoices } from '../../api/finance';
import StatCard from '../ui/StatCard';
import Card from '../ui/Card';
import Badge from '../ui/Badge';
import EmptyState from '../ui/EmptyState';
import Spinner from '../ui/Spinner';
import { UsersIcon, ChartBarIcon, CalendarCheckIcon, WalletIcon, ChevronRightIcon } from '../icons';

const STATUS_LABELS = {
  present: { label: 'Présent', variant: 'green' },
  absent: { label: 'Absent', variant: 'red' },
  late: { label: 'Retard', variant: 'amber' },
  excused: { label: 'Excusé', variant: 'gray' },
};

function formatFCFA(amount) {
  return `${Number(amount).toLocaleString('fr-FR')} FCFA`;
}

export default function ParentDashboard() {
  const [children, setChildren] = useState(null);
  const [details, setDetails] = useState({});
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const childrenData = await fetchStudents();
        if (cancelled) return;
        setChildren(childrenData);

        const entries = await Promise.all(
          childrenData.map(async (child) => {
            const [averages, history, invoices] = await Promise.all([
              fetchStudentAverages(child.id),
              fetchStudentAttendanceHistory(child.id),
              fetchStudentInvoices(child.id),
            ]);
            return [child.id, { averages, history, invoices }];
          })
        );
        if (cancelled) return;
        setDetails(Object.fromEntries(entries));
      } catch (err) {
        if (!cancelled) setError(err.message);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const overallAverage = (() => {
    const all = Object.values(details).flatMap((d) => d.averages.filter((a) => a.average !== null));
    if (all.length === 0) return null;
    return Math.round((all.reduce((sum, a) => sum + a.average, 0) / all.length) * 100) / 100;
  })();

  const absencesCount = Object.values(details).reduce(
    (sum, d) => sum + d.history.filter((r) => r.status === 'absent').length,
    0
  );

  const totalBalance = Object.values(details).reduce(
    (sum, d) => sum + d.invoices.reduce((s, inv) => s + inv.balance, 0),
    0
  );

  return (
    <div className="mt-6 space-y-8">
      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={UsersIcon} label="Mes enfants" value={children?.length ?? 0} loading={!children} color="amber" />
        <StatCard
          icon={ChartBarIcon}
          label="Moyenne générale"
          value={overallAverage !== null ? `${overallAverage}/20` : '—'}
          loading={!children}
          color="amber"
        />
        <StatCard
          icon={CalendarCheckIcon}
          label="Absences enregistrées"
          value={absencesCount}
          loading={!children}
          color="amber"
        />
        <StatCard
          icon={WalletIcon}
          label="Solde à payer"
          value={children ? formatFCFA(totalBalance) : '—'}
          loading={!children}
          color="amber"
        />
      </div>

      <div>
        <h2 className="text-sm font-semibold text-gray-900">Mes enfants</h2>
        {!children ? (
          <div className="mt-3 flex justify-center p-10">
            <Spinner className="h-6 w-6 text-amber-500" />
          </div>
        ) : children.length === 0 ? (
          <Card className="mt-3">
            <EmptyState icon={UsersIcon} title="Aucun enfant associé à votre compte" />
          </Card>
        ) : (
          <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {children.map((child) => {
              const detail = details[child.id];
              const recentHistory = detail?.history.slice(0, 3) ?? [];
              const childBalance = detail?.invoices.reduce((s, inv) => s + inv.balance, 0) ?? 0;
              return (
                <Link key={child.id} to={`/children?student=${child.id}`}>
                  <Card interactive padded>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-gray-900">
                          {child.first_name} {child.last_name}
                        </p>
                        {child.relationship && (
                          <p className="mt-0.5 text-xs text-gray-500">Vous êtes {child.relationship}</p>
                        )}
                      </div>
                      <ChevronRightIcon className="mt-0.5 h-4 w-4 flex-none text-gray-300" />
                    </div>

                    {!detail ? (
                      <div className="mt-4 flex justify-center py-2">
                        <Spinner className="h-4 w-4 text-amber-400" />
                      </div>
                    ) : (
                      <>
                        <div className="mt-4 flex flex-wrap items-center gap-1.5">
                          {recentHistory.length === 0 ? (
                            <span className="text-xs text-gray-400">Aucune présence enregistrée</span>
                          ) : (
                            recentHistory.map((r) => (
                              <Badge key={r.id} variant={STATUS_LABELS[r.status].variant}>
                                {STATUS_LABELS[r.status].label}
                              </Badge>
                            ))
                          )}
                        </div>
                        <div className="mt-2 text-xs text-gray-500">
                          Solde de scolarité :{' '}
                          <span className={`font-medium ${childBalance > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>
                            {childBalance > 0 ? formatFCFA(childBalance) : 'À jour'}
                          </span>
                        </div>
                      </>
                    )}
                  </Card>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
