import { RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

interface CaptchaFieldProps {
    challenge: string;
    value: string;
    onChange: (value: string) => void;
    onRefresh: () => void;
}

/** The sign-in and registration CAPTCHA. The pages still generate and check it. */
const CaptchaField = ({ challenge, value, onChange, onRefresh }: CaptchaFieldProps) => (
    <div className="space-y-2">
        <label htmlFor="captcha" className="text-sm font-medium">Security check</label>
        <div className="flex items-center gap-2">
            <div className="relative flex h-11 flex-1 select-none items-center justify-center overflow-hidden rounded-md border bg-muted">
                <span
                    className="text-xl font-bold italic tracking-[0.3em] text-foreground"
                    style={{
                        fontFamily: "'Courier New', Courier, monospace",
                        textShadow: '1px 1px 2px rgba(0,0,0,0.1)',
                        transform: 'skewX(-15deg)',
                    }}
                >
                    {challenge}
                </span>
                <div
                    className="pointer-events-none absolute inset-0 opacity-10"
                    style={{ backgroundImage: 'radial-gradient(circle, #000 1px, transparent 1px)', backgroundSize: '4px 4px' }}
                />
            </div>
            <Button type="button" variant="outline" size="icon" onClick={onRefresh} className="h-11 w-11" aria-label="New characters">
                <RefreshCw className="h-4 w-4" />
            </Button>
        </div>
        <Input
            id="captcha"
            type="text"
            autoComplete="off"
            placeholder="Type the characters shown"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            required
        />
    </div>
);

export default CaptchaField;
