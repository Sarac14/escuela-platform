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
  { label: 'Admisiones', href: '/admisiones' },
  { label: 'Contacto', href: '/contacto' },
];

/** The build adds .html to the path of each page. */
const cleanPath = (path: string) =>
  path.replace(/(\/index)?\.html$/, '').replace(/(?<=.)\/+$/, '') || '/';

/** Whether `href` is the menu section that contains the `current` path. */
export function isCurrentPath(current: string, href: string): boolean {
  const path = cleanPath(current);
  const target = cleanPath(href);
  if (target === '/') return path === '/';
  return path === target || path.startsWith(`${target}/`);
}
