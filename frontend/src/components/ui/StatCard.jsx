import Card from './Card';
import Spinner from './Spinner';

const COLORS = {
  indigo: 'from-indigo-500 to-indigo-600',
  emerald: 'from-emerald-500 to-emerald-600',
  amber: 'from-amber-500 to-amber-600',
  sky: 'from-sky-500 to-sky-600',
  rose: 'from-rose-500 to-rose-600',
  violet: 'from-violet-500 to-violet-600',
};

export default function StatCard({ icon: Icon, label, value, loading, color = 'indigo', hint }) {
  return (
    <Card padded interactive className="flex items-center gap-4">
      <div
        className={`flex h-12 w-12 flex-none items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-sm ${
          COLORS[color] || COLORS.indigo
        }`}
      >
        <Icon className="h-5 w-5" />
      </div>
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-gray-500">{label}</p>
        {loading ? (
          <Spinner className="mt-1 h-4 w-4 text-gray-400" />
        ) : (
          <p className="text-2xl font-semibold tracking-tight text-gray-900">{value}</p>
        )}
        {hint && !loading && <p className="mt-0.5 truncate text-xs text-gray-400">{hint}</p>}
      </div>
    </Card>
  );
}
