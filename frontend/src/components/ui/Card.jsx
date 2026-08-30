export default function Card({ children, className = '', padded = false, interactive = false }) {
  return (
    <div
      className={`overflow-hidden rounded-2xl border border-gray-200/70 bg-white shadow-sm shadow-gray-200/60 transition-all duration-200 ${
        interactive ? 'hover:-translate-y-0.5 hover:shadow-lg hover:shadow-gray-200/70' : ''
      } ${padded ? 'p-6' : ''} ${className}`}
    >
      {children}
    </div>
  );
}
