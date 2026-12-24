import type { ReactNode } from 'react';
import { Card } from '@/components/ui/card';
import { Brand } from '@/components/AppHeader';
import { cn } from '@/lib/utils';

interface AuthShellProps {
    title: string;
    description: string;
    children: ReactNode;
    wide?: boolean;
}

/** Shared frame for sign-in, registration and password screens. */
const AuthShell = ({ title, description, children, wide }: AuthShellProps) => (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-10">
        <Brand className="mb-6" />
        <Card className={cn('w-full', wide ? 'max-w-xl' : 'max-w-sm')}>
            <div className="border-b px-6 py-4">
                <h1 className="text-lg font-semibold">{title}</h1>
                <p className="text-sm text-muted-foreground">{description}</p>
            </div>
            <div className="p-6">{children}</div>
        </Card>
        <p className="mt-6 max-w-sm text-center text-xs text-muted-foreground">
            For use by authorised clinical staff.
        </p>
    </div>
);

export default AuthShell;
