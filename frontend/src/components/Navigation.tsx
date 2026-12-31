import { NavLink } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { Logo } from './Logo';

const links = [
  { to: '/dashboard', label: 'Home' },
  { to: '/backlog', label: 'Log drinks', primary: true },
  { to: '/stats', label: 'Stats' },
  { to: '/history', label: 'History' },
];

export function Navigation() {
  const tab = (primary?: boolean) => ({ isActive }: { isActive: boolean }) =>
    primary
      ? `flex-1 sm:flex-none text-center px-3 py-3 sm:py-2 rounded-lg text-sm font-semibold border border-amber-500 ${isActive ? 'btn-primary' : 'text-amber-300'}`
      : `flex-1 sm:flex-none text-center px-3 py-3 sm:py-2 rounded-lg text-sm font-medium transition-colors ${
      isActive ? 'bg-gray-700 text-amber-300' : 'text-gray-300 hover:text-white'
    }`;

  return (
    <>
      <header className="border-b border-gray-800 bg-gray-900">
        <div className="max-w-5xl mx-auto px-4 py-3 flex justify-between items-center gap-4">
          <Logo />
          <nav className="fixed sm:static bottom-0 inset-x-0 z-50 flex gap-1 p-2 sm:p-0 bg-gray-900 border-t sm:border-0 border-gray-800 sm:ml-auto">
            {links.map(link => (
              <NavLink key={link.to} to={link.to} className={tab(link.primary)}>{link.label}</NavLink>
            ))}
          </nav>
          <button onClick={() => supabase.auth.signOut()} className="text-sm text-gray-400 hover:text-white">
            Sign out
          </button>
        </div>
      </header>
    </>
  );
}
