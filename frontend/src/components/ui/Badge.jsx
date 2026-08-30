const VARIANTS = {
  gray: 'bg-gray-100 text-gray-600 ring-1 ring-inset ring-gray-500/10',
  green: 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/15',
  red: 'bg-red-50 text-red-700 ring-1 ring-inset ring-red-600/15',
  indigo: 'bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-600/15',
  amber: 'bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-600/15',
};

export default function Badge({ children, variant = 'gray', className = '' }) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${VARIANTS[variant]} ${className}`}
    >
      {children}
    </span>
  );
}
