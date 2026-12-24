import { useEffect, useState } from 'react';
import { Download, RefreshCw, Trash2 } from 'lucide-react';
import { connectSocket } from '@/lib/socket';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ReferenceArea, ReferenceLine, ResponsiveContainer } from 'recharts';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import VitalCard from './VitalCard';
import { useAuth } from '@/contexts/AuthContext';
import { API_BASE_URL } from '@/config';
import { VITALS, VitalKey, axisTicks, flagTextClass, formatDateTime, formatTime, minutesSince, referenceText, timeSince, vitalFlag } from '@/lib/vitals';

interface VitalRecord {
  vital_id?: number;
  created_at: string;
  hr: number | null;
  pulse: number | null;
  spo2: number | null;
  etco2: number | null;
  abp: string | null;
  pap: string | null;
  awrr: number | null;
  source?: string;
  patient_id?: number;
  additional_data?: Record<string, any>;
}

interface DashboardProps {
  patientId: string | null;
}

/** A "latest" reading this old is called out so it isn't read as current. */
const STALE_AFTER_MINUTES = 15;

const READINGS: { key: VitalKey; field: 'hr' | 'spo2' | 'abp' | 'awrr' | 'etco2' | 'pulse' | 'pap' }[] = [
  { key: 'HR', field: 'hr' },
  { key: 'SpO2', field: 'spo2' },
  { key: 'ABP', field: 'abp' },
  { key: 'awRR', field: 'awrr' },
  { key: 'EtCO2', field: 'etco2' },
  { key: 'Pulse', field: 'pulse' },
  { key: 'PAP', field: 'pap' },
];

const axisProps = {
  stroke: 'hsl(var(--muted-foreground))',
  fontSize: 11,
  tickLine: false,
} as const;

const tooltipProps = {
  contentStyle: {
    background: 'hsl(var(--popover))',
    border: '1px solid hsl(var(--border))',
    borderRadius: 6,
    fontSize: 12,
  },
  labelFormatter: (_: unknown, payload: any[]) => (payload?.[0] ? formatDateTime(payload[0].payload.at) : ''),
};

const Dashboard = ({ patientId }: DashboardProps) => {
  const [vitalsHistory, setVitalsHistory] = useState<VitalRecord[]>([]);
  const [filteredVitals, setFilteredVitals] = useState<VitalRecord[]>([]);
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');
  const [, setClock] = useState(0);
  const { authFetch, token, user, logout } = useAuth();
  const [extremes, setExtremes] = useState({
    hr: { min: 0, minTime: '', max: 0, maxTime: '' },
    pulse: { min: 0, minTime: '', max: 0, maxTime: '' },
    spo2: { min: 0, minTime: '', max: 0, maxTime: '' },
    abp: { sysMin: 0, sysMinTime: '', sysMax: 0, sysMaxTime: '', diaMin: 0, diaMinTime: '', diaMax: 0, diaMaxTime: '' },
    pap: { sysMin: 0, sysMinTime: '', sysMax: 0, sysMaxTime: '', diaMin: 0, diaMinTime: '', diaMax: 0, diaMaxTime: '' },
    etco2: { min: 0, minTime: '', max: 0, maxTime: '' },
    awrr: { min: 0, minTime: '', max: 0, maxTime: '' }
  });

  // Re-render every half minute so "3 min ago" and the stale warning stay true.
  useEffect(() => {
    const timer = setInterval(() => setClock((n) => n + 1), 30_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    fetchVitalsHistory();

    // Connect to Socket.io server
    const socket = connectSocket(token, logout);

    socket.on('connect', () => {
      if (patientId) socket.emit('join-patient', patientId);
      else socket.emit('join-hospital', user?.hospital_id); // every patient's readings
    });

    socket.on('vital-update', () => {
      fetchVitalsHistory();
    });

    return () => {
      socket.disconnect();
    };
  }, [patientId, token]);

  useEffect(() => {
    applyDateFilter();
  }, [vitalsHistory, dateFrom, dateTo]);

  const fetchVitalsHistory = async () => {
    try {
      const url = patientId
        ? `${API_BASE_URL}/api/vitals/${patientId}`
        : `${API_BASE_URL}/api/vitals?limit=1000`;

      const response = await authFetch(url);
      if (response.ok) {
        const data: VitalRecord[] = await response.json();
        // Newest first: index 0 is the latest reading everywhere below.
        data.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
        setVitalsHistory(data);
      }
    } catch (error) {
      console.error('Error fetching history:', error);
    }
  };

  const applyDateFilter = () => {
    let filtered = [...vitalsHistory];
    const isFiltered = dateFrom || dateTo;

    if (dateFrom) {
      const fromDate = new Date(`${dateFrom}T00:00:00`);
      filtered = filtered.filter(
        (v) => new Date(v.created_at) >= fromDate
      );
    }

    if (dateTo) {
      const toDate = new Date(`${dateTo}T23:59:59`);
      filtered = filtered.filter(
        (v) => new Date(v.created_at) <= toDate
      );
    }

    setFilteredVitals(isFiltered ? filtered : vitalsHistory);
    calculateExtremes(isFiltered ? filtered : vitalsHistory);
  };
  const clearAllVitals = async () => {
    if (!confirm('Are you sure you want to clear ALL vital history? This cannot be undone.')) return;

    try {
      const url = patientId
        ? `${API_BASE_URL}/api/vitals?patientId=${patientId}`
        : `${API_BASE_URL}/api/vitals`;

      const response = await authFetch(url, {
        method: 'DELETE',
      });

      if (response.ok) {
        setVitalsHistory([]);
        setFilteredVitals([]);
      } else {
        console.error('Failed to clear vitals');
        alert('Failed to clear vitals');
      }
    } catch (error) {
      console.error('Error clearing vitals:', error);
    }
  };

  const clearFilters = () => {
    setDateFrom('');
    setDateTo('');
  };

  const calculateExtremes = (data: VitalRecord[]) => {
    // Camera reads are often partial: keep any reading that has at least one value.
    const validData = data.filter(d => [d.hr, d.pulse, d.spo2, d.abp, d.pap, d.etco2, d.awrr].some(v => v != null));
    if (validData.length === 0) {
      setExtremes({
        hr: { min: 0, minTime: '', max: 0, maxTime: '' },
        pulse: { min: 0, minTime: '', max: 0, maxTime: '' },
        spo2: { min: 0, minTime: '', max: 0, maxTime: '' },
        abp: { sysMin: 0, sysMinTime: '', sysMax: 0, sysMaxTime: '', diaMin: 0, diaMinTime: '', diaMax: 0, diaMaxTime: '' },
        pap: { sysMin: 0, sysMinTime: '', sysMax: 0, sysMaxTime: '', diaMin: 0, diaMinTime: '', diaMax: 0, diaMaxTime: '' },
        etco2: { min: 0, minTime: '', max: 0, maxTime: '' },
        awrr: { min: 0, minTime: '', max: 0, maxTime: '' }
      });
      return;
    };

    const initial = {
      hr: { min: Infinity, minTime: '', max: -Infinity, maxTime: '' },
      pulse: { min: Infinity, minTime: '', max: -Infinity, maxTime: '' },
      spo2: { min: Infinity, minTime: '', max: -Infinity, maxTime: '' },
      abp: { sysMin: Infinity, sysMinTime: '', sysMax: -Infinity, sysMaxTime: '', diaMin: Infinity, diaMinTime: '', diaMax: -Infinity, diaMaxTime: '' },
      pap: { sysMin: Infinity, sysMinTime: '', sysMax: -Infinity, sysMaxTime: '', diaMin: Infinity, diaMinTime: '', diaMax: -Infinity, diaMaxTime: '' },
      etco2: { min: Infinity, minTime: '', max: -Infinity, maxTime: '' },
      awrr: { min: Infinity, minTime: '', max: -Infinity, maxTime: '' }
    };

    const ex = validData.reduce((acc, curr) => {
      const update = (accRange: { min: number, minTime: string, max: number, maxTime: string }, val: number, time: string) => {
        if (val === 0) return accRange;
        return {
          min: Math.min(accRange.min, val),
          minTime: val < accRange.min ? time : accRange.minTime,
          max: Math.max(accRange.max, val),
          maxTime: val > accRange.max ? time : accRange.maxTime
        };
      };

      const parsePressure = (val: string | null) => {
        if (!val || !val.includes('/')) return { sys: 0, dia: 0 };
        const [s, d] = val.split('/').map(n => parseInt(n) || 0);
        return { sys: s || 0, dia: d || 0 };
      };

      const abpVals = parsePressure(curr.abp);
      const papVals = parsePressure(curr.pap);
      const time = curr.created_at;

      return {
        hr: update(acc.hr, curr.hr || 0, time),
        pulse: update(acc.pulse, curr.pulse || 0, time),
        spo2: update(acc.spo2, curr.spo2 || 0, time),
        abp: {
          sysMin: abpVals.sys && abpVals.sys < acc.abp.sysMin ? abpVals.sys : acc.abp.sysMin,
          sysMinTime: abpVals.sys && abpVals.sys < acc.abp.sysMin ? time : acc.abp.sysMinTime,
          sysMax: abpVals.sys && abpVals.sys > acc.abp.sysMax ? abpVals.sys : acc.abp.sysMax,
          sysMaxTime: abpVals.sys && abpVals.sys > acc.abp.sysMax ? time : acc.abp.sysMaxTime,
          diaMin: abpVals.dia && abpVals.dia < acc.abp.diaMin ? abpVals.dia : acc.abp.diaMin,
          diaMinTime: abpVals.dia && abpVals.dia < acc.abp.diaMin ? time : acc.abp.diaMinTime,
          diaMax: abpVals.dia && abpVals.dia > acc.abp.diaMax ? abpVals.dia : acc.abp.diaMax,
          diaMaxTime: abpVals.dia && abpVals.dia > acc.abp.diaMax ? time : acc.abp.diaMaxTime,
        },
        pap: {
          sysMin: papVals.sys && papVals.sys < acc.pap.sysMin ? papVals.sys : acc.pap.sysMin,
          sysMinTime: papVals.sys && papVals.sys < acc.pap.sysMin ? time : acc.pap.sysMinTime,
          sysMax: papVals.sys && papVals.sys > acc.pap.sysMax ? papVals.sys : acc.pap.sysMax,
          sysMaxTime: papVals.sys && papVals.sys > acc.pap.sysMax ? time : acc.pap.sysMaxTime,
          diaMin: papVals.dia && papVals.dia < acc.pap.diaMin ? papVals.dia : acc.pap.diaMin,
          diaMinTime: papVals.dia && papVals.dia < acc.pap.diaMin ? time : acc.pap.diaMinTime,
          diaMax: papVals.dia && papVals.dia > acc.pap.diaMax ? papVals.dia : acc.pap.diaMax,
          diaMaxTime: papVals.dia && papVals.dia > acc.pap.diaMax ? time : acc.pap.diaMaxTime,
        },
        etco2: update(acc.etco2, curr.etco2 || 0, time),
        awrr: update(acc.awrr, curr.awrr || 0, time)
      };
    }, initial);

    const formatTimestamp = (time: string) => (time ? formatDateTime(time) : '');

    setExtremes({
      hr: {
        min: ex.hr.min === Infinity ? 0 : ex.hr.min,
        minTime: formatTimestamp(ex.hr.minTime),
        max: ex.hr.max === -Infinity ? 0 : ex.hr.max,
        maxTime: formatTimestamp(ex.hr.maxTime)
      },
      pulse: {
        min: ex.pulse.min === Infinity ? 0 : ex.pulse.min,
        minTime: formatTimestamp(ex.pulse.minTime),
        max: ex.pulse.max === -Infinity ? 0 : ex.pulse.max,
        maxTime: formatTimestamp(ex.pulse.maxTime)
      },
      spo2: {
        min: ex.spo2.min === Infinity ? 0 : ex.spo2.min,
        minTime: formatTimestamp(ex.spo2.minTime),
        max: ex.spo2.max === -Infinity ? 0 : ex.spo2.max,
        maxTime: formatTimestamp(ex.spo2.maxTime)
      },
      abp: {
        sysMin: ex.abp.sysMin === Infinity ? 0 : ex.abp.sysMin,
        sysMinTime: formatTimestamp(ex.abp.sysMinTime),
        sysMax: ex.abp.sysMax === -Infinity ? 0 : ex.abp.sysMax,
        sysMaxTime: formatTimestamp(ex.abp.sysMaxTime),
        diaMin: ex.abp.diaMin === Infinity ? 0 : ex.abp.diaMin,
        diaMinTime: formatTimestamp(ex.abp.diaMinTime),
        diaMax: ex.abp.diaMax === -Infinity ? 0 : ex.abp.diaMax,
        diaMaxTime: formatTimestamp(ex.abp.diaMaxTime),
      },
      pap: {
        sysMin: ex.pap.sysMin === Infinity ? 0 : ex.pap.sysMin,
        sysMinTime: formatTimestamp(ex.pap.sysMinTime),
        sysMax: ex.pap.sysMax === -Infinity ? 0 : ex.pap.sysMax,
        sysMaxTime: formatTimestamp(ex.pap.sysMaxTime),
        diaMin: ex.pap.diaMin === Infinity ? 0 : ex.pap.diaMin,
        diaMinTime: formatTimestamp(ex.pap.diaMinTime),
        diaMax: ex.pap.diaMax === -Infinity ? 0 : ex.pap.diaMax,
        diaMaxTime: formatTimestamp(ex.pap.diaMaxTime),
      },
      etco2: {
        min: ex.etco2.min === Infinity ? 0 : ex.etco2.min,
        minTime: formatTimestamp(ex.etco2.minTime),
        max: ex.etco2.max === -Infinity ? 0 : ex.etco2.max,
        maxTime: formatTimestamp(ex.etco2.maxTime)
      },
      awrr: {
        min: ex.awrr.min === Infinity ? 0 : ex.awrr.min,
        minTime: formatTimestamp(ex.awrr.minTime),
        max: ex.awrr.max === -Infinity ? 0 : ex.awrr.max,
        maxTime: formatTimestamp(ex.awrr.maxTime)
      }
    });
  };

  const exportToCSV = () => {
    const headers = ['Timestamp', 'Source', 'HR (bpm)', 'Pulse (bpm)', 'SpO2 (%)', 'ABP (mmHg)', 'PAP (mmHg)', 'EtCO2 (mmHg)', 'awRR (/min)'];
    const rows = filteredVitals
      .slice()
      .map(record => [
        new Date(record.created_at).toLocaleString(),
        record.source || 'N/A',
        record.hr ?? 'N/A',
        record.pulse ?? 'N/A',
        record.spo2 ?? 'N/A',
        record.abp ? ` ${record.abp}` : 'N/A',
        record.pap ? ` ${record.pap}` : 'N/A',
        record.etco2 ?? 'N/A',
        record.awrr ?? 'N/A'
      ]);

    // Format as proper CSV with quoted values to handle commas in timestamps
    const csvContent = [headers, ...rows]
      .map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vitals-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const latest = vitalsHistory[0];
  const isStale = latest ? minutesSince(latest.created_at) >= STALE_AFTER_MINUTES : false;
  const extraKeys = Array.from(new Set(filteredVitals.flatMap(v => Object.keys(v.additional_data || {}))));
  const latestExtras = Object.entries(latest?.additional_data || {});

  // Charts read left to right, oldest to newest. A missing value stays a gap
  // (null), never a zero.
  const chartData = [...filteredVitals].reverse().map((record) => ({
    at: record.created_at,
    time: formatTime(record.created_at),
    HR: record.hr ?? null,
    Pulse: record.pulse ?? null,
    SpO2: record.spo2 ?? null,
  }));
  const hrTicks = axisTicks(chartData.flatMap((d) => [d.HR, d.Pulse]), 50, 110, 20);
  const spo2Ticks = axisTicks(chartData.map((d) => d.SpO2), 85, 100, 5);

  const rangeRows = [
    { key: 'HR' as VitalKey, label: 'Heart rate', unit: 'bpm', low: extremes.hr.min, lowAt: extremes.hr.minTime, high: extremes.hr.max, highAt: extremes.hr.maxTime, limits: true },
    { key: 'SpO2' as VitalKey, label: 'SpO₂', unit: '%', low: extremes.spo2.min, lowAt: extremes.spo2.minTime, high: extremes.spo2.max, highAt: extremes.spo2.maxTime, limits: true },
    { key: 'ABP' as VitalKey, label: 'Arterial BP, systolic', unit: 'mmHg', low: extremes.abp.sysMin, lowAt: extremes.abp.sysMinTime, high: extremes.abp.sysMax, highAt: extremes.abp.sysMaxTime, limits: true },
    { key: 'ABP' as VitalKey, label: 'Arterial BP, diastolic', unit: 'mmHg', low: extremes.abp.diaMin, lowAt: extremes.abp.diaMinTime, high: extremes.abp.diaMax, highAt: extremes.abp.diaMaxTime, limits: false },
    { key: 'awRR' as VitalKey, label: 'Resp. rate', unit: '/min', low: extremes.awrr.min, lowAt: extremes.awrr.minTime, high: extremes.awrr.max, highAt: extremes.awrr.maxTime, limits: true },
    { key: 'EtCO2' as VitalKey, label: 'EtCO₂', unit: 'mmHg', low: extremes.etco2.min, lowAt: extremes.etco2.minTime, high: extremes.etco2.max, highAt: extremes.etco2.maxTime, limits: true },
    { key: 'Pulse' as VitalKey, label: 'Pulse', unit: 'bpm', low: extremes.pulse.min, lowAt: extremes.pulse.minTime, high: extremes.pulse.max, highAt: extremes.pulse.maxTime, limits: true },
    { key: 'PAP' as VitalKey, label: 'Pulmonary artery, systolic', unit: 'mmHg', low: extremes.pap.sysMin, lowAt: extremes.pap.sysMinTime, high: extremes.pap.sysMax, highAt: extremes.pap.sysMaxTime, limits: false },
    { key: 'PAP' as VitalKey, label: 'Pulmonary artery, diastolic', unit: 'mmHg', low: extremes.pap.diaMin, lowAt: extremes.pap.diaMinTime, high: extremes.pap.diaMax, highAt: extremes.pap.diaMaxTime, limits: true },
  ];

  // The extremes use 0 to mean "nothing recorded".
  const rangeCell = (value: number, key: VitalKey, limits: boolean) =>
    value ? <span className={limits ? flagTextClass(vitalFlag(key, value)) : ''}>{value}</span> : <span className="text-muted-foreground">—</span>;

  return (
    <div className="space-y-6">
      {/* Latest readings */}
      <section aria-labelledby="latest-heading">
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 id="latest-heading" className="text-sm font-semibold">Latest readings</h2>
          <p className="text-xs text-muted-foreground">
            {latest
              ? `Recorded ${formatDateTime(latest.created_at)} · ${timeSince(latest.created_at)}${latest.source ? ` · source: ${latest.source}` : ''}`
              : 'No readings recorded yet'}
          </p>
        </div>
        {isStale && (
          <p role="status" className="mb-2 rounded-md border border-warning/40 bg-warning/10 px-3 py-2 text-sm text-warning">
            The last reading was {timeSince(latest.created_at)}. Check the bedside monitor before acting on these values.
          </p>
        )}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-7">
          {READINGS.map(({ key, field }) => (
            <VitalCard key={key} label={key} value={latest?.[field] ?? null} />
          ))}
        </div>
        {latestExtras.length > 0 && (
          <dl className="mt-2 flex flex-wrap gap-x-6 gap-y-1 rounded-lg border bg-card px-3 py-2 text-sm">
            {latestExtras.map(([key, value]) => (
              <div key={key} className="flex gap-1.5">
                <dt className="text-muted-foreground">{key}</dt>
                <dd className="font-medium tabular-nums">{String(value)}</dd>
              </div>
            ))}
          </dl>
        )}
      </section>

      {/* Period filter: applies to trends, ranges and the log */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
        <h2 className="text-sm font-semibold">{dateFrom || dateTo ? 'Selected period' : 'All recorded data'}</h2>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <label htmlFor="vitals-from" className="text-muted-foreground">From</label>
          <Input id="vitals-from" type="date" value={dateFrom} max={dateTo} onChange={(e) => setDateFrom(e.target.value)} className="h-9 w-auto bg-card" />
          <label htmlFor="vitals-to" className="text-muted-foreground">to</label>
          <Input id="vitals-to" type="date" value={dateTo} min={dateFrom} onChange={(e) => setDateTo(e.target.value)} className="h-9 w-auto bg-card" />
          {(dateFrom || dateTo) && (
            <Button variant="ghost" size="sm" onClick={clearFilters}>Clear</Button>
          )}
        </div>
      </div>

      {/* Trends */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">Heart rate and pulse <span className="font-normal text-muted-foreground">(bpm)</span></h3>
            <div className="flex gap-4 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 bg-primary" />HR</span>
              <span className="flex items-center gap-1.5"><span className="w-4 border-t-2 border-dashed border-muted-foreground" />Pulse</span>
              <span className="flex items-center gap-1.5"><span className="h-3 w-4 rounded-sm bg-primary/10" />60–100</span>
            </div>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 4, right: 8, bottom: 0, left: -20 }}>
                <CartesianGrid stroke="hsl(var(--border))" vertical={false} />
                <ReferenceArea y1={VITALS.HR.low} y2={VITALS.HR.high} fill="hsl(var(--primary))" fillOpacity={0.07} />
                <XAxis dataKey="time" {...axisProps} minTickGap={40} />
                <YAxis {...axisProps} ticks={hrTicks} domain={[hrTicks[0], hrTicks[hrTicks.length - 1]]} />
                <Tooltip {...tooltipProps} />
                <Line type="linear" dataKey="HR" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} isAnimationActive={false} />
                <Line type="linear" dataKey="Pulse" stroke="hsl(var(--muted-foreground))" strokeWidth={1.5} strokeDasharray="4 3" dot={false} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">SpO₂ <span className="font-normal text-muted-foreground">(%)</span></h3>
            <div className="flex gap-4 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 bg-primary" />SpO₂</span>
              <span className="flex items-center gap-1.5"><span className="w-4 border-t-2 border-dashed border-destructive" />Alert limit 90</span>
            </div>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 4, right: 8, bottom: 0, left: -20 }}>
                <CartesianGrid stroke="hsl(var(--border))" vertical={false} />
                <XAxis dataKey="time" {...axisProps} minTickGap={40} />
                <YAxis {...axisProps} ticks={spo2Ticks} domain={[spo2Ticks[0], spo2Ticks[spo2Ticks.length - 1]]} />
                <ReferenceLine y={VITALS.SpO2.low} stroke="hsl(var(--destructive))" strokeDasharray="4 3" />
                <Tooltip {...tooltipProps} />
                <Line type="linear" dataKey="SpO2" name="SpO₂" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Range over the period */}
      <Card className="overflow-hidden">
        <h3 className="border-b px-4 py-3 text-sm font-semibold">Lowest and highest</h3>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Parameter</TableHead>
              <TableHead className="text-right">Lowest</TableHead>
              <TableHead className="hidden sm:table-cell">Recorded</TableHead>
              <TableHead className="text-right">Highest</TableHead>
              <TableHead className="hidden sm:table-cell">Recorded</TableHead>
              <TableHead className="hidden md:table-cell">Reference</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rangeRows.map((row) => (
              <TableRow key={row.label}>
                <TableCell className="py-2 font-medium">
                  {row.label} <span className="font-normal text-muted-foreground">({row.unit})</span>
                </TableCell>
                <TableCell className="py-2 text-right">{rangeCell(row.low, row.key, row.limits)}</TableCell>
                <TableCell className="hidden py-2 text-muted-foreground sm:table-cell">{row.low ? row.lowAt : ''}</TableCell>
                <TableCell className="py-2 text-right">{rangeCell(row.high, row.key, row.limits)}</TableCell>
                <TableCell className="hidden py-2 text-muted-foreground sm:table-cell">{row.high ? row.highAt : ''}</TableCell>
                <TableCell className="hidden py-2 text-muted-foreground md:table-cell">{row.limits ? referenceText(row.key) : '—'}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      {/* Readings log */}
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
          <div>
            <h3 className="text-sm font-semibold">Readings log</h3>
            <p className="text-xs text-muted-foreground">
              Showing {Math.min(100, filteredVitals.length)} of {filteredVitals.length} readings, newest first
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={fetchVitalsHistory}>
              <RefreshCw className="mr-2 h-3.5 w-3.5" /> Refresh
            </Button>
            <Button variant="outline" size="sm" onClick={exportToCSV}>
              <Download className="mr-2 h-3.5 w-3.5" /> Export CSV
            </Button>
            <Button variant="outline" size="sm" onClick={clearAllVitals} className="text-destructive hover:bg-destructive/10 hover:text-destructive">
              <Trash2 className="mr-2 h-3.5 w-3.5" /> Delete all
            </Button>
          </div>
        </div>

        <div className="max-h-[480px] overflow-auto">
          <table className="w-full caption-bottom text-sm">
            <TableHeader className="sticky top-0 z-10 bg-muted">
              <TableRow>
                <TableHead className="h-9">Time</TableHead>
                <TableHead className="h-9">Source</TableHead>
                {READINGS.map(({ key }) => (
                  <TableHead key={key} className="h-9 whitespace-nowrap text-right">{key === 'SpO2' ? 'SpO₂' : key === 'EtCO2' ? 'EtCO₂' : key}</TableHead>
                ))}
                {extraKeys.map((key) => (
                  <TableHead key={key} className="h-9 text-right">{key}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredVitals.slice(0, 100).map((record, index) => (
                <TableRow key={record.vital_id || index}>
                  <TableCell className="whitespace-nowrap py-2">{formatDateTime(record.created_at)}</TableCell>
                  <TableCell className="py-2 capitalize text-muted-foreground">{record.source || '—'}</TableCell>
                  {READINGS.map(({ key, field }) => (
                    <TableCell key={key} className={`whitespace-nowrap py-2 text-right ${flagTextClass(vitalFlag(key, record[field]))}`}>
                      {record[field] ?? '—'}
                    </TableCell>
                  ))}
                  {extraKeys.map((key) => (
                    <TableCell key={key} className="py-2 text-right">{record.additional_data?.[key] ?? '—'}</TableCell>
                  ))}
                </TableRow>
              ))}
              {filteredVitals.length === 0 && (
                <TableRow>
                  <TableCell colSpan={2 + READINGS.length} className="py-10 text-center text-muted-foreground">
                    {vitalsHistory.length === 0
                      ? 'No readings for this patient yet. Start analysis on the live monitoring tab.'
                      : 'No readings in the selected period.'}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </table>
        </div>
      </Card>
    </div>
  );
};

export default Dashboard;
