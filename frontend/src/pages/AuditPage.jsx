import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { fetchAuditLogs } from '../api/audit';
import PageHeader from '../components/ui/PageHeader';
import Card from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import EmptyState from '../components/ui/EmptyState';
import Spinner from '../components/ui/Spinner';
import Select from '../components/ui/Select';
import { ActivityIcon } from '../components/icons';

const ACTION_LABELS = {
  login: 'Connexion',
  login_failed: 'Connexion échouée',
  create: 'Création',
  update: 'Modification',
  delete: 'Suppression',
};

const RESOURCE_LABELS = {
  auth: 'Authentification',
  users: 'Personnel',
  classes: 'Classes',
  students: 'Élèves',
  grades: 'Notes',
  attendance: 'Présences',
  finance: 'Finances',
  admissions: 'Admissions',
  announcements: 'Annonces',
  timetable: 'Emploi du temps',
  inventory: 'Logistique',
  audit: 'Audit',
  schools: 'École / Personnalisation',
};

function formatDateTime(value) {
  return new Date(value).toLocaleString('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function AuditPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionFilter, setActionFilter] = useState('');
  const [resourceFilter, setResourceFilter] = useState('');

  useEffect(() => {
    if (!isAdmin) return;
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function loadData() {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAuditLogs();
      setLogs(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const resources = useMemo(() => [...new Set(logs.map((l) => l.resource).filter(Boolean))], [logs]);
  const actions = useMemo(() => [...new Set(logs.map((l) => l.action).filter(Boolean))], [logs]);

  const filteredLogs = logs.filter((l) => {
    if (actionFilter && l.action !== actionFilter) return false;
    if (resourceFilter && l.resource !== resourceFilter) return false;
    return true;
  });

  if (!isAdmin) {
    return (
      <Card padded className="text-sm text-gray-600">
        Cette section est réservée aux administrateurs.
      </Card>
    );
  }

  return (
    <div>
      <PageHeader
        title="Audit"
        description="Historique des connexions et des actions effectuées sur la plateforme."
        icon={ActivityIcon}
      />

      <div className="mt-6 flex flex-wrap gap-3">
        <Select label="Action" value={actionFilter} onChange={(e) => setActionFilter(e.target.value)} className="w-48">
          <option value="">Toutes les actions</option>
          {actions.map((a) => (
            <option key={a} value={a}>
              {ACTION_LABELS[a] || a}
            </option>
          ))}
        </Select>
        <Select
          label="Module"
          value={resourceFilter}
          onChange={(e) => setResourceFilter(e.target.value)}
          className="w-48"
        >
          <option value="">Tous les modules</option>
          {resources.map((r) => (
            <option key={r} value={r}>
              {RESOURCE_LABELS[r] || r}
            </option>
          ))}
        </Select>
      </div>

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      <Card className="mt-4">
        {loading ? (
          <div className="flex justify-center p-10">
            <Spinner className="h-6 w-6 text-indigo-500" />
          </div>
        ) : filteredLogs.length === 0 ? (
          <EmptyState icon={ActivityIcon} title="Aucune activité enregistrée" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="border-b border-gray-200 bg-gray-50 text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Utilisateur</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Module</th>
                  <th className="px-4 py-3">Statut</th>
                </tr>
              </thead>
              <tbody>
                {filteredLogs.map((log) => (
                  <tr key={log.id} className="border-b border-gray-100 last:border-0">
                    <td className="whitespace-nowrap px-4 py-3 text-gray-500">{formatDateTime(log.created_at)}</td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-gray-900">{log.user_name || 'Anonyme'}</p>
                      {log.role && <p className="text-xs text-gray-400">{log.role}</p>}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={log.action === 'login_failed' || log.action === 'delete' ? 'red' : 'gray'}>
                        {ACTION_LABELS[log.action] || log.action}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-gray-600">{RESOURCE_LABELS[log.resource] || log.resource || '—'}</td>
                    <td className="px-4 py-3">
                      <Badge variant={log.status_code < 400 ? 'green' : 'red'}>{log.status_code}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
