import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-gray-50 text-center">
      <h1 className="text-3xl font-semibold text-gray-900">Page introuvable</h1>
      <Link to="/" className="text-indigo-600 hover:underline">
        Retour à l'accueil
      </Link>
    </div>
  );
}
