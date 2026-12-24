import { Link, useLocation, useNavigate } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';

const links = [
  { to: '/patients', label: 'ICU census', matches: ['/patients', '/dashboard'] },
  { to: '/multicamera', label: 'Multi-view', matches: ['/multicamera', '/monitor'] },
];

export const Brand = ({ className }: { className?: string }) => (
  <Link to="/" className={cn('flex items-center gap-2.5', className)} aria-label="e-Vilochan home">
    <img src="/eye logo.png" alt="" className="h-7 w-7 object-contain" />
    <span className="leading-tight">
      <span className="block text-[15px] font-semibold tracking-tight text-foreground">e-Vilochan</span>
      <span className="block text-[11px] text-muted-foreground">ICU tele-monitoring</span>
    </span>
  </Link>
);

/** The one top bar used on every signed-in screen. */
const AppHeader = () => {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();

  return (
    <header className="sticky top-0 z-40 shrink-0 border-b bg-card">
      <div className="flex h-14 items-center gap-3 px-3 sm:gap-8 sm:px-6">
        <Brand className="[&>span]:hidden sm:[&>span]:block" />

        <nav className="flex h-full items-stretch gap-1">
          {links.map((link) => {
            const active = link.matches.includes(pathname);
            return (
              <Link
                key={link.to}
                to={link.to}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex items-center whitespace-nowrap border-b-2 px-2 text-sm font-medium sm:px-3',
                  active ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground',
                )}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-3">
          {user && (
            <div className="hidden text-right leading-tight md:block">
              <div className="text-sm font-medium">{user.name}</div>
              <div className="text-xs capitalize text-muted-foreground">{user.role}</div>
            </div>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              logout();
              navigate('/');
            }}
          >
            <LogOut className="h-4 w-4 sm:mr-2" />
            <span className="sr-only sm:not-sr-only">Sign out</span>
          </Button>
        </div>
      </div>
    </header>
  );
};

export default AppHeader;
