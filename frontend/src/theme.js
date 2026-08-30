export const ROLE_THEME = {
  admin: {
    label: 'Administration',
    badge: 'indigo',
    statColor: 'indigo',
    button: 'bg-indigo-600 hover:bg-indigo-700 focus-visible:outline-indigo-600',
    activeLink: 'bg-indigo-50 text-indigo-700',
    iconChip: 'bg-indigo-50 text-indigo-600',
    ring: 'focus:border-indigo-500 focus:ring-indigo-500/10',
    gradient: 'from-indigo-500 to-purple-600',
    softText: 'text-indigo-600',
    dot: 'bg-indigo-500',
  },
  teacher: {
    label: 'Espace enseignant',
    badge: 'green',
    statColor: 'emerald',
    button: 'bg-emerald-600 hover:bg-emerald-700 focus-visible:outline-emerald-600',
    activeLink: 'bg-emerald-50 text-emerald-700',
    iconChip: 'bg-emerald-50 text-emerald-600',
    ring: 'focus:border-emerald-500 focus:ring-emerald-500/10',
    gradient: 'from-emerald-500 to-teal-600',
    softText: 'text-emerald-600',
    dot: 'bg-emerald-500',
  },
  parent: {
    label: 'Espace parent',
    badge: 'amber',
    statColor: 'amber',
    button: 'bg-amber-600 hover:bg-amber-700 focus-visible:outline-amber-600',
    activeLink: 'bg-amber-50 text-amber-700',
    iconChip: 'bg-amber-50 text-amber-600',
    ring: 'focus:border-amber-500 focus:ring-amber-500/10',
    gradient: 'from-amber-500 to-orange-600',
    softText: 'text-amber-600',
    dot: 'bg-amber-500',
  },
};

export function themeFor(role) {
  return ROLE_THEME[role] || ROLE_THEME.admin;
}
