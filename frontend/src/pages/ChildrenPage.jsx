import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { fetchStudents } from '../api/students';
import { fetchStudentAttendanceHistory } from '../api/attendance';
import PageHeader from '../components/ui/PageHeader';
import Card from '../components/ui/Card';
import EmptyState from '../components/ui/EmptyState';
import Spinner from '../components/ui/Spinner';
import { UsersIcon, ChartBarIcon, WalletIcon, CalendarCheckIcon } from '../components/icons';

function initialsFor(name) {
  return (name || '?')
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

export default function ChildrenPage() {
  const { user } = useAuth();
  const isParent = user?.role === 'parent';

  const [children, setChildren] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [absenceCounts, setAbsenceCounts] = useState({});

  useEffect(() => {
    if (!isParent) return;
    loadChildren();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function loadChildren() {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchStudents();
      setChildren(data);
      const entries = await Promise.all(
        data.map(async (child) => {
          try {
            const history = await fetchStudentAttendanceHistory(child.id);
            return [child.id, history.filter((r) => r.status === 'absent').length];
          } catch {
            return [child.id, null];
          }
        })
      );
      setAbsenceCounts(Object.fromEntries(entries));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  if (!isParent) {
    return (
      <Card padded className="text-sm text-gray-600">
        Cette section est réservée aux parents.
      </Card>
    );
  }

  const title = children.length > 1 ? 'Mes enfants' : 'Mon enfant';

  return (
    <div>
      <PageHeader
        title={title}
        description="Informations sur vos enfants scolarisés dans cet établissement."
        icon={UsersIcon}
        accent="amber"
      />

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      {loading ? (
        <div className="mt-6 flex justify-center p-10">
          <Spinner className="h-6 w-6 text-amber-500" />
        </div>
      ) : children.length === 0 ? (
        <Card className="mt-6">
          <EmptyState icon={UsersIcon} title="Aucun enfant associé à votre compte" />
        </Card>
      ) : (
        <div className="mt-6 space-y-4">
          {children.map((child) => {
            const absencesCount = absenceCounts[child.id];
            return (
              <Card key={child.id} padded>
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 flex-none items-center justify-center rounded-full bg-amber-100 text-sm font-semibold text-amber-700">
                      {initialsFor(`${child.first_name} ${child.last_name}`)}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-gray-900">
                        {child.first_name} {child.last_name}
                      </p>
                      <p className="text-xs text-gray-500">
                        {child.class_name || 'Classe non renseignée'}
                        {child.relationship ? ` · Vous êtes ${child.relationship}` : ''}
                        {absencesCount != null ? ` · ${absencesCount} absence(s) enregistrée(s)` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to="/grades"
                      className="rounded-md border border-amber-200 px-3 py-1.5 text-xs font-medium text-amber-700 hover:bg-amber-50"
                    >
                      <ChartBarIcon className="mr-1 inline h-3.5 w-3.5 align-text-bottom" />
                      Notes
                    </Link>
                    <Link
                      to={`/bulletin/${child.id}`}
                      className="rounded-md border border-amber-200 px-3 py-1.5 text-xs font-medium text-amber-700 hover:bg-amber-50"
                    >
                      Bulletin
                    </Link>
                    <Link
                      to="/attendance"
                      className="rounded-md border border-amber-200 px-3 py-1.5 text-xs font-medium text-amber-700 hover:bg-amber-50"
                    >
                      <CalendarCheckIcon className="mr-1 inline h-3.5 w-3.5 align-text-bottom" />
                      Présences
                    </Link>
                    <Link
                      to="/finance"
                      className="rounded-md bg-amber-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-700"
                    >
                      <WalletIcon className="mr-1 inline h-3.5 w-3.5 align-text-bottom" />
                      Paiement
                    </Link>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
