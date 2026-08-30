import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchClasses } from '../../api/classes';
import { fetchStudents } from '../../api/students';
import { fetchEvaluations } from '../../api/grades';
import { fetchSessions } from '../../api/attendance';
import StatCard from '../ui/StatCard';
import Card from '../ui/Card';
import EmptyState from '../ui/EmptyState';
import Spinner from '../ui/Spinner';
import { AcademicCapIcon, UsersIcon, ChartBarIcon, CalendarCheckIcon, ChevronRightIcon } from '../icons';

const TERM_LABELS = { 1: 'T1', 2: 'T2', 3: 'T3' };

export default function TeacherDashboard() {
  const [classes, setClasses] = useState(null);
  const [studentCounts, setStudentCounts] = useState({});
  const [evaluations, setEvaluations] = useState(null);
  const [sessions, setSessions] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [classesData, evaluationsData, sessionsData] = await Promise.all([
          fetchClasses(),
          fetchEvaluations(),
          fetchSessions(),
        ]);
        if (cancelled) return;
        setClasses(classesData);
        setEvaluations(evaluationsData.slice(0, 5));
        setSessions(sessionsData.slice(0, 5));

        const counts = await Promise.all(
          classesData.map((c) => fetchStudents({ class_id: c.id }).then((s) => [c.id, s.length]))
        );
        if (cancelled) return;
        setStudentCounts(Object.fromEntries(counts));
      } catch (err) {
        if (!cancelled) setError(err.message);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const totalStudents = classes ? Object.values(studentCounts).reduce((a, b) => a + b, 0) : 0;

  return (
    <div className="mt-6 space-y-8">
      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          icon={AcademicCapIcon}
          label="Mes classes"
          value={classes?.length ?? 0}
          loading={!classes}
          color="emerald"
        />
        <StatCard icon={UsersIcon} label="Élèves suivis" value={totalStudents} loading={!classes} color="emerald" />
        <StatCard
          icon={ChartBarIcon}
          label="Évaluations créées"
          value={evaluations?.length ?? 0}
          loading={!evaluations}
          color="emerald"
        />
      </div>

      <div>
        <h2 className="text-sm font-semibold text-gray-900">Mes classes</h2>
        {!classes ? (
          <div className="mt-3 flex justify-center p-10">
            <Spinner className="h-6 w-6 text-emerald-500" />
          </div>
        ) : classes.length === 0 ? (
          <Card className="mt-3">
            <EmptyState
              icon={AcademicCapIcon}
              title="Aucune classe assignée"
              description="Contactez l'administration pour être affecté à une classe."
            />
          </Card>
        ) : (
          <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {classes.map((klass) => (
              <Card key={klass.id} padded>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-gray-900">{klass.name}</p>
                    <p className="mt-0.5 text-xs text-gray-500">
                      {klass.subject || 'Matière non précisée'} · {studentCounts[klass.id] ?? '—'} élève
                      {(studentCounts[klass.id] ?? 0) > 1 ? 's' : ''}
                    </p>
                  </div>
                </div>
                <div className="mt-4 flex gap-2">
                  <Link
                    to={`/grades?class=${klass.id}`}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700 transition hover:bg-emerald-100"
                  >
                    <ChartBarIcon className="h-3.5 w-3.5" />
                    Notes
                  </Link>
                  <Link
                    to={`/attendance?class=${klass.id}`}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700 transition hover:bg-emerald-100"
                  >
                    <CalendarCheckIcon className="h-3.5 w-3.5" />
                    Présences
                  </Link>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
        <div>
          <h2 className="text-sm font-semibold text-gray-900">Dernières évaluations</h2>
          <Card className="mt-3">
            {!evaluations ? (
              <div className="flex justify-center p-8">
                <Spinner className="h-5 w-5 text-emerald-500" />
              </div>
            ) : evaluations.length === 0 ? (
              <EmptyState icon={ChartBarIcon} title="Aucune évaluation pour le moment" />
            ) : (
              <ul className="divide-y divide-gray-100">
                {evaluations.map((ev) => (
                  <li key={ev.id}>
                    <Link
                      to={`/grades?class=${ev.class_id}`}
                      className="flex items-center justify-between gap-3 px-4 py-3 text-sm transition hover:bg-gray-50"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium text-gray-900">{ev.title}</p>
                        <p className="text-xs text-gray-500">
                          {ev.subject} · {TERM_LABELS[ev.term]} · {ev.eval_date}
                        </p>
                      </div>
                      <ChevronRightIcon className="h-4 w-4 flex-none text-gray-300" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div>
          <h2 className="text-sm font-semibold text-gray-900">Dernières sessions</h2>
          <Card className="mt-3">
            {!sessions ? (
              <div className="flex justify-center p-8">
                <Spinner className="h-5 w-5 text-emerald-500" />
              </div>
            ) : sessions.length === 0 ? (
              <EmptyState icon={CalendarCheckIcon} title="Aucune session pour le moment" />
            ) : (
              <ul className="divide-y divide-gray-100">
                {sessions.map((s) => (
                  <li key={s.id}>
                    <Link
                      to={`/attendance?class=${s.class_id}`}
                      className="flex items-center justify-between gap-3 px-4 py-3 text-sm transition hover:bg-gray-50"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium text-gray-900">{s.session_date}</p>
                        <p className="text-xs text-gray-500">{s.subject || 'Session de cours'}</p>
                      </div>
                      <ChevronRightIcon className="h-4 w-4 flex-none text-gray-300" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
