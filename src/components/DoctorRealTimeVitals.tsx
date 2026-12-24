import { useState, useEffect, useRef } from 'react';
import { RefreshCw } from 'lucide-react';
import { connectSocket } from '@/lib/socket';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { useAuth } from '@/contexts/AuthContext';
import { API_BASE_URL } from '@/config';
import { VITALS, VitalKey, axisTicks, formatTime, isOutOfRange, minutesSince, referenceText, timeSince, vitalFlag } from '@/lib/vitals';

/** Cameras send every 3-30 s, so two quiet minutes means the values are old. */
const STALE_AFTER_MINUTES = 2;

// Channel colours as on a bedside monitor. Out-of-range values get a label as well.
const CHANNELS: { key: VitalKey; fields: [string, string]; colour: string }[] = [
    { key: 'HR', fields: ['hr', 'HR'], colour: 'text-rose-400' },
    { key: 'SpO2', fields: ['spo2', 'SpO2'], colour: 'text-cyan-400' },
    { key: 'ABP', fields: ['abp', 'ABP'], colour: 'text-emerald-400' },
    { key: 'awRR', fields: ['awrr', 'awRR'], colour: 'text-purple-400' },
    { key: 'EtCO2', fields: ['etco2', 'EtCO2'], colour: 'text-emerald-400' },
    { key: 'Pulse', fields: ['pulse', 'Pulse'], colour: 'text-slate-200' },
    { key: 'PAP', fields: ['pap', 'PAP'], colour: 'text-amber-400' },
];

interface DoctorRealTimeVitalsProps {
    patientId: string | null;
    patientData?: any;
}

const DoctorRealTimeVitals = ({ patientId, patientData }: DoctorRealTimeVitalsProps) => {
    const [latestVitals, setLatestVitals] = useState<any>(null);
    const [vitalsHistory, setVitalsHistory] = useState<any[]>([]);
    const [isConnected, setIsConnected] = useState(false);
    const { authFetch, token, logout } = useAuth();
    const socketRef = useRef<any>(null);
    const [, setClock] = useState(0);

    useEffect(() => {
        const timer = setInterval(() => setClock((n) => n + 1), 15_000);
        return () => clearInterval(timer);
    }, []);

    useEffect(() => {
        if (!patientId) return;

        const socket = connectSocket(token, logout, {
            reconnectionAttempts: 5,
            timeout: 10000
        });
        socketRef.current = socket;

        socket.on('connect', () => {
            console.log("DoctorRealTimeVitals: Connected!", socket.id);
            setIsConnected(true);
            socket.emit('join-patient', patientId);
        });

        socket.on('vital-update', (newVital: any) => {
            if (newVital.patient_id?.toString() === patientId?.toString()) {
                console.log("DoctorRealTimeVitals: Received update", newVital);
                setLatestVitals({ ...newVital, receivedAt: Date.now() });
                setVitalsHistory(prev => {
                    const newHistory = [...prev, {
                        time: new Date().toLocaleTimeString('en-GB'),
                        HR: newVital.hr || newVital.HR,
                        SpO2: newVital.spo2 || newVital.SpO2
                    }];
                    return newHistory.slice(-30); // Show more history for "ECG" look
                });
            }
        });

        socket.on('monitoring-stopped', (data) => {
            if (data.patient_id?.toString() === patientId?.toString()) {
                console.log("DoctorRealTimeVitals: Monitoring stopped");
                setLatestVitals(null);
                setVitalsHistory([]);
            }
        });

        socket.on('disconnect', () => {
            setIsConnected(false);
        });

        return () => {
            socket.disconnect();
        };
    }, [patientId, token]);

    const fetchInitialData = async () => {
        if (!patientId) return;
        try {
            const response = await authFetch(`${API_BASE_URL}/api/vitals/${patientId}`);
            if (response.ok) {
                const data = await response.json();
                if (data.length > 0) {
                    const latest = data[0];
                    // Check if the latest data is recent (within last 30 seconds) to avoid showing "dead" data
                    const lastUpdateTime = new Date(latest.created_at).getTime();
                    const now = new Date().getTime();

                    if (now - lastUpdateTime < 30000) {
                        setLatestVitals(latest);
                        const history = data.slice(0, 30).reverse().map((v: any) => ({
                            time: new Date(v.created_at).toLocaleTimeString('en-GB'),
                            HR: v.hr || v.HR,
                            SpO2: v.spo2 || v.SpO2
                        }));
                        setVitalsHistory(history);
                    } else {
                        setLatestVitals(null);
                        setVitalsHistory([]);
                    }
                }
            }
        } catch (err) {
            console.error("Failed to fetch initial vitals", err);
        }
    }

    useEffect(() => {
        fetchInitialData();
    }, [patientId]);

    if (!patientId) {
        return <p className="py-12 text-center text-sm text-muted-foreground">Select a patient to see live readings.</p>;
    }

    const updatedAt = latestVitals ? latestVitals.receivedAt ?? latestVitals.created_at : null;
    const isStale = updatedAt ? minutesSince(updatedAt) >= STALE_AFTER_MINUTES : false;
    const status = !isConnected ? 'Disconnected' : !latestVitals ? 'Waiting for the bedside camera' : isStale ? 'No recent data' : 'Live';
    const liveTicks = axisTicks(vitalsHistory.flatMap((v) => [v.HR, v.SpO2]), 60, 100, 20);

    return (
        <section aria-label={`Live readings for ${patientData?.patient_name ?? 'patient'}`} className="overflow-hidden rounded-lg border bg-slate-950 text-slate-100">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-4 py-2.5">
                <div className="flex items-center gap-2 text-sm font-medium" role="status">
                    <span className={`h-2 w-2 rounded-full ${status === 'Live' ? 'bg-emerald-500' : isStale || !isConnected ? 'bg-amber-500' : 'bg-slate-500'}`} />
                    {status}
                </div>
                <div className="flex items-center gap-3 text-xs text-slate-400">
                    {updatedAt && <span>Updated {formatTime(updatedAt)} · {timeSince(updatedAt)}</span>}
                    <button type="button" onClick={fetchInitialData} className="rounded p-1.5 hover:bg-slate-800 hover:text-slate-100" aria-label="Refresh">
                        <RefreshCw className="h-4 w-4" />
                    </button>
                </div>
            </div>

            {isStale && (
                <p className="border-b border-amber-500/30 bg-amber-500/10 px-4 py-2 text-sm text-amber-300">
                    These values are old. Check the bedside monitor.
                </p>
            )}

            {!latestVitals ? (
                <p className="px-4 py-20 text-center text-sm text-slate-400">
                    Readings appear here when ward staff start analysis at the bedside.
                </p>
            ) : (
                <>
                    <div className="grid grid-cols-2 gap-px bg-slate-800 md:grid-cols-4">
                        {CHANNELS.map(({ key, fields, colour }) => {
                            const value = latestVitals[fields[0]] ?? latestVitals[fields[1]] ?? null;
                            const flag = vitalFlag(key, value);
                            return (
                                <div key={key} className="bg-slate-950 p-4">
                                    <div className="flex min-h-5 items-center justify-between gap-2 text-xs text-slate-400">
                                        <span>{VITALS[key].name} <span className="text-slate-500">{VITALS[key].unit}</span></span>
                                        {isOutOfRange(flag) && (
                                            <span className="rounded bg-red-600 px-1.5 py-0.5 text-[11px] font-semibold text-white">
                                                {flag === 'high' ? 'High' : 'Low'}
                                            </span>
                                        )}
                                    </div>
                                    <div className={`mt-1 text-4xl font-semibold tabular-nums ${colour}`}>{value ?? '—'}</div>
                                    <div className="mt-1 text-[11px] text-slate-500">Ref {referenceText(key)}</div>
                                </div>
                            );
                        })}
                        <div className="bg-slate-950" />
                    </div>

                    <div className="border-t border-slate-800 p-4">
                        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                            <span>Recent heart rate and SpO₂ readings</span>
                            <span className="flex gap-4">
                                <span className="text-rose-400">HR</span>
                                <span className="text-cyan-400">SpO₂</span>
                            </span>
                        </div>
                        <div className="h-52">
                            <ResponsiveContainer width="100%" height="100%">
                                <LineChart data={vitalsHistory} margin={{ top: 4, right: 8, bottom: 0, left: -20 }}>
                                    <CartesianGrid stroke="#1e293b" vertical={false} />
                                    <XAxis dataKey="time" stroke="#64748b" fontSize={11} tickLine={false} minTickGap={40} />
                                    <YAxis stroke="#64748b" fontSize={11} tickLine={false} ticks={liveTicks} domain={[liveTicks[0], liveTicks[liveTicks.length - 1]]} />
                                    <Tooltip contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #334155', borderRadius: 6, fontSize: 12, color: '#f8fafc' }} />
                                    <Line type="linear" dataKey="HR" stroke="#fb7185" strokeWidth={2} dot={false} isAnimationActive={false} />
                                    <Line type="linear" dataKey="SpO2" name="SpO₂" stroke="#22d3ee" strokeWidth={2} dot={false} isAnimationActive={false} />
                                </LineChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                </>
            )}
        </section>
    );
};

export default DoctorRealTimeVitals;
