import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { connectSocket } from "@/lib/socket";
import { Card } from "@/components/ui/card";
import AppHeader from "@/components/AppHeader";
import { useAuth } from "@/contexts/AuthContext";
import { API_BASE_URL } from '@/config';
import { VitalKey, VITALS, bedLabel, flagTextClass, formatTime, isOutOfRange, vitalFlag } from "@/lib/vitals";

interface Patient {
    patient_id: number;
    patient_name: string;
    bed_number?: string;
    icu_name?: string;
    icu_id: number;
}

interface Vitals {
    hr: number | null;
    pulse: number | null;
    spo2: number | null;
    abp: string | null;
    pap: string | null;
    etco2: number | null;
    awrr: number | null;
    updated_at: Date;
}

const MultiPatientMonitor = () => {
    const [patients, setPatients] = useState<Patient[]>([]);
    const [patientVitals, setPatientVitals] = useState<Record<number, Vitals>>({});
    const { authFetch, user, token, logout } = useAuth();

    useEffect(() => {
        // Fetch patients
        const fetchPatients = async () => {
            try {
                const res = await authFetch(`${API_BASE_URL}/api/patients`);
                const data = await res.json();
                setPatients(data);


            } catch (error) {
                console.error("Error fetching patients:", error);
            }
        };

        fetchPatients();

        const socket = connectSocket(token, logout);

        socket.on('connect', () => {
            if (user?.hospital_id) {
                socket.emit('join-hospital', user.hospital_id);
            }
        });

        // Socket.IO listeners
        socket.on("vital-update", (data: any) => {
            setPatientVitals((prev) => ({
                ...prev,
                [data.patient_id]: {
                    // Camera clients send HR / SpO2 / ..., the API sends hr / spo2 / ...
                    hr: data.hr ?? data.HR ?? null,
                    pulse: data.pulse ?? data.Pulse ?? null,
                    spo2: data.spo2 ?? data.SpO2 ?? null,
                    abp: data.abp ?? data.ABP ?? null,
                    pap: data.pap ?? data.PAP ?? null,
                    etco2: data.etco2 ?? data.EtCO2 ?? null,
                    awrr: data.awrr ?? data.awRR ?? null,
                    updated_at: new Date()
                }
            }));
        });

        socket.on("monitoring-stopped", (data: any) => {
            setPatientVitals((prev) => {
                const newState = { ...prev };
                delete newState[data.patient_id];
                return newState;
            });
        });

        return () => {
            socket.disconnect();
        };
    }, [user, token]);

    const tiles: { key: VitalKey; field: 'hr' | 'spo2' | 'abp' | 'awrr' }[] = [
        { key: 'HR', field: 'hr' },
        { key: 'SpO2', field: 'spo2' },
        { key: 'ABP', field: 'abp' },
        { key: 'awRR', field: 'awrr' },
    ];

    // Unit, then bed number: the order staff walk the ward.
    const ordered = [...patients].sort((a, b) =>
        (a.icu_name ?? '').localeCompare(b.icu_name ?? '') ||
        bedLabel(a.bed_number).localeCompare(bedLabel(b.bed_number), undefined, { numeric: true })
    );

    return (
        <div className="min-h-screen bg-background">
            <AppHeader />
            <main className="px-4 py-5 md:px-6">
                <div className="mb-4">
                    <h1 className="text-xl font-semibold">Monitor wall</h1>
                    <p className="text-sm text-muted-foreground">Values appear as cameras send them. A dash means no live data.</p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {ordered.map((patient) => {
                        const vitals = patientVitals[patient.patient_id];
                        const alarm = vitals && tiles.some(({ key, field }) => isOutOfRange(vitalFlag(key, vitals[field])));

                        return (
                            <Card key={patient.patient_id} className={alarm ? 'border-destructive' : ''}>
                                <Link to={`/dashboard?patientId=${patient.patient_id}`} className="block rounded-lg p-3 hover:bg-muted/60">
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="min-w-0">
                                            <div className="truncate text-sm font-semibold">{patient.patient_name}</div>
                                            <div className="text-xs text-muted-foreground">
                                                Bed {bedLabel(patient.bed_number)} · {patient.icu_name || 'ICU'}
                                            </div>
                                        </div>
                                        {alarm && <span className="shrink-0 rounded bg-destructive px-1.5 py-0.5 text-[11px] font-semibold text-destructive-foreground">Out of range</span>}
                                    </div>

                                    <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2">
                                        {tiles.map(({ key, field }) => (
                                            <div key={key}>
                                                <dt className="text-xs text-muted-foreground">{VITALS[key].name} <span className="text-[10px]">{VITALS[key].unit}</span></dt>
                                                <dd className={`text-2xl font-semibold tabular-nums ${flagTextClass(vitalFlag(key, vitals?.[field]))}`}>
                                                    {vitals?.[field] ?? '—'}
                                                </dd>
                                            </div>
                                        ))}
                                    </dl>

                                    <div className="mt-2 border-t pt-2 text-xs text-muted-foreground">
                                        {vitals ? `Updated ${formatTime(vitals.updated_at)}` : 'No live data'}
                                    </div>
                                </Link>
                            </Card>
                        );
                    })}
                    {patients.length === 0 && (
                        <p className="col-span-full py-20 text-center text-sm text-muted-foreground">No patients admitted.</p>
                    )}
                </div>
            </main>
        </div>
    );
};

export default MultiPatientMonitor;
