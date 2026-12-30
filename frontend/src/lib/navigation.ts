export interface NavItem {
  label: string;
  href: string;
}

export const navItems: readonly NavItem[] = [
  { label: 'Inicio', href: '/' },
  { label: 'La escuela', href: '/la-escuela' },
  { label: 'Niveles', href: '/niveles' },
  { label: 'Actividades', href: '/actividades' },
  { label: 'Noticias', href: '/noticias' },
  { label: 'Galería', href: '/galeria' },
  { label: 'Admisiones', href: '/admisiones' },
  { label: 'Contacto', href: '/contacto' },
];

const withoutTrailingSlash = (path: string) => path.replace(/(?<=.)\/+$/, '');

/** Whether `href` is the menu section that contains the `current` path. */
export function isCurrentPath(current: string, href: string): boolean {
  const path = withoutTrailingSlash(current);
  const target = withoutTrailingSlash(href);
  if (target === '/') return path === '/';
  return path === target || path.startsWith(`${target}/`);
}
