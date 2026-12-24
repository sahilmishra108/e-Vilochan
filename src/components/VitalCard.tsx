import { ArrowDown, ArrowUp } from 'lucide-react';
import { cn } from '@/lib/utils';
import { VITALS, VitalKey, flagTextClass, isOutOfRange, referenceText, vitalFlag } from '@/lib/vitals';

interface VitalCardProps {
  label: VitalKey;
  value: string | number | null;
  unit?: string;
}

/**
 * One vital sign: name, value, unit and reference range. An out-of-range value
 * is marked with a word and an arrow as well as colour.
 */
const VitalCard = ({ label, value, unit }: VitalCardProps) => {
  const spec = VITALS[label];
  const shown = value === null || value === undefined || value === '' || value === 'N/A' ? null : value;
  const flag = vitalFlag(label, shown);

  return (
    <div
      className={cn(
        'rounded-lg border bg-card p-3',
        isOutOfRange(flag) && 'border-destructive/50 bg-destructive/[0.04]',
      )}
    >
      <div className="flex min-h-5 items-center justify-between gap-2">
        <span className="truncate text-xs font-medium text-muted-foreground">{spec.name}</span>
        {isOutOfRange(flag) && (
          <span className="flex shrink-0 items-center gap-0.5 text-[11px] font-semibold text-destructive">
            {flag === 'high' ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />}
            {flag === 'high' ? 'High' : 'Low'}
          </span>
        )}
      </div>
      <div className="mt-1 flex items-baseline gap-1">
        <span className={cn('text-2xl font-semibold tabular-nums', shown === null && 'text-muted-foreground', flagTextClass(flag))}>
          {shown ?? '—'}
        </span>
        <span className="text-xs text-muted-foreground">{unit ?? spec.unit}</span>
      </div>
      <div className="mt-1 text-[11px] text-muted-foreground">Ref {referenceText(label)}</div>
    </div>
  );
};

export default VitalCard;
