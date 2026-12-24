import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Plus, X } from "lucide-react";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
    DialogDescription,
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import AppHeader from "@/components/AppHeader";
import { bedLabel } from "@/lib/vitals";
import CameraFeed from "@/components/CameraFeed";
import { useAuth } from "@/contexts/AuthContext";
import { API_BASE_URL } from '@/config';

interface ICU {
    icu_id: number;
    icu_name: string;
}

interface Patient {
    patient_id: number;
    patient_name: string;
    bed_number?: string;
    icu_id: number | null;
}

interface MonitorSlot {
    id: number;
    icuId: string | null;
    patientId: string | null;
    status: 'active';
}

const MultiCameraView = () => {
    const [monitors, setMonitors] = useState<MonitorSlot[]>([]);
    const [icus, setIcus] = useState<ICU[]>([]);
    const [patients, setPatients] = useState<Patient[]>([]);
    const [loading, setLoading] = useState(true);
    const { authFetch } = useAuth();

    // Dialog State
    const [isSelectionOpen, setIsSelectionOpen] = useState(false);
    const [selectedPatients, setSelectedPatients] = useState<string[]>([]);

    // Fetch initial data
    useEffect(() => {
        const fetchData = async () => {
            try {
                const [icusRes, patientsRes] = await Promise.all([
                    authFetch(`${API_BASE_URL}/api/icus`),
                    authFetch(`${API_BASE_URL}/api/patients`)
                ]);

                const icusData = await icusRes.json();
                const patientsData = await patientsRes.json();

                setIcus(icusData);
                setPatients(patientsData);

                // Auto-add patient if URL param exists
                const searchParams = new URLSearchParams(window.location.search);
                const autoPatientId = searchParams.get('autoPatient');

                if (autoPatientId && patientsData.length > 0) {
                    const patient = patientsData.find((p: any) => p.patient_id.toString() === autoPatientId);
                    if (patient) {
                        setMonitors(prev => {
                            if (prev.some(m => m.patientId === autoPatientId)) return prev;
                            return [...prev, {
                                id: Date.now(),
                                icuId: patient.icu_id?.toString() || null,
                                patientId: autoPatientId,
                                status: 'active'
                            }];
                        });
                        window.history.replaceState({}, '', '/multicamera');
                    }
                }

                setLoading(false);
            } catch (error) {
                console.error("Error fetching data:", error);
                setLoading(false);
            }
        };

        fetchData();
    }, []);

    const removeMonitor = (id: number) => {
        setMonitors(prev => prev.filter(m => m.id !== id));
    };

    const handlePatientToggle = (patientId: string) => {
        setSelectedPatients(prev =>
            prev.includes(patientId)
                ? prev.filter(id => id !== patientId)
                : [...prev, patientId]
        );
    };

    const handleAddSelectedMonitors = () => {
        const newMonitors: MonitorSlot[] = selectedPatients.map(patientId => {
            const patient = patients.find(p => p.patient_id.toString() === patientId);
            return {
                id: Date.now() + Math.random(), // Ensure unique ID
                icuId: patient?.icu_id?.toString() || null,
                patientId: patientId,
                status: 'active'
            };
        });

        // Filter out patients that are already monitored to avoid duplicates
        const uniqueNewMonitors = newMonitors.filter(nm =>
            !monitors.some(m => m.patientId === nm.patientId)
        );

        setMonitors(prev => [...prev, ...uniqueNewMonitors]);
        setIsSelectionOpen(false);
        setSelectedPatients([]);
    };

    // Filter patients who are not yet monitored for the list
    const availablePatients = patients.filter(p => !monitors.some(m => m.patientId === p.patient_id.toString()));

    const handleSelectAll = () => {
        if (selectedPatients.length === availablePatients.length) {
            setSelectedPatients([]);
        } else {
            setSelectedPatients(availablePatients.map(p => p.patient_id.toString()));
        }
    }

    const patientFor = (id: string | null) => patients.find(p => p.patient_id.toString() === id);

    return (
        <div className="min-h-screen bg-background">
            <AppHeader />

            <main className="px-4 py-5 md:px-6">
                <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                    <div>
                        <h1 className="text-xl font-semibold">Multi-view monitoring</h1>
                        <p className="text-sm text-muted-foreground">
                            {monitors.length} bed{monitors.length === 1 ? '' : 's'} on screen
                        </p>
                    </div>
                    <Button size="sm" onClick={() => setIsSelectionOpen(true)}>
                        <Plus className="mr-2 h-4 w-4" /> Add patients
                    </Button>
                </div>

                {monitors.length === 0 ? (
                    <Card className="px-4 py-20 text-center">
                        <h2 className="text-base font-semibold">No beds on screen</h2>
                        <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
                            Add one or more patients to start reading their bedside monitors.
                        </p>
                        <Button onClick={() => setIsSelectionOpen(true)} className="mt-4">
                            Add patients
                        </Button>
                    </Card>
                ) : (
                    <div className="grid grid-cols-1 gap-4 xl:grid-cols-2 2xl:grid-cols-3">
                        {monitors.map((monitor) => {
                            const patient = patientFor(monitor.patientId);
                            return (
                                <section key={monitor.id} aria-label={patient?.patient_name} className="min-w-0">
                                    <div className="flex items-center justify-between gap-2 rounded-t-lg border border-b-0 bg-card px-4 py-2.5">
                                        <div className="min-w-0">
                                            <div className="truncate text-sm font-semibold">{patient?.patient_name}</div>
                                            <div className="text-xs text-muted-foreground">
                                                Bed {bedLabel(patient?.bed_number)} · {icus.find(i => i.icu_id.toString() === monitor.icuId)?.icu_name ?? 'No unit'}
                                            </div>
                                        </div>
                                        <div className="flex shrink-0 items-center gap-1">
                                            <Button asChild variant="outline" size="sm">
                                                <Link to={`/dashboard?patientId=${monitor.patientId}&tab=dashboard`} target="_blank">
                                                    Open chart
                                                </Link>
                                            </Button>
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                className="h-9 w-9"
                                                aria-label={`Remove ${patient?.patient_name} from view`}
                                                onClick={() => removeMonitor(monitor.id)}
                                            >
                                                <X className="h-4 w-4" />
                                            </Button>
                                        </div>
                                    </div>
                                    <div className="[&_.camera-panel]:rounded-t-none">
                                        <CameraFeed patientId={monitor.patientId} />
                                    </div>
                                </section>
                            );
                        })}
                    </div>
                )}
            </main>

            {/* Monitor Selection Dialog */}
            <Dialog open={isSelectionOpen} onOpenChange={setIsSelectionOpen}>
                <DialogContent className="sm:max-w-[500px]">
                    <DialogHeader>
                        <DialogTitle>Add patients to the view</DialogTitle>
                        <DialogDescription>
                            Each patient gets their own camera panel.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="max-h-[300px] overflow-y-auto space-y-2 py-4 pr-2">
                        {availablePatients.length > 0 && (
                            <div className="mb-2 flex items-center space-x-3 rounded-md border bg-muted p-3">
                                <Checkbox
                                    id="select-all-patients"
                                    checked={selectedPatients.length === availablePatients.length}
                                    onCheckedChange={handleSelectAll}
                                />
                                <Label
                                    htmlFor="select-all-patients"
                                    className="text-sm font-medium leading-none cursor-pointer block"
                                >
                                    Select all
                                </Label>
                            </div>
                        )}
                        {availablePatients.length === 0 ? (
                            <div className="text-center py-8 text-muted-foreground">
                                <p>No patients available to add.</p>
                                <p className="text-xs mt-1">All patients are currently being monitored or none exist.</p>
                            </div>
                        ) : (
                            availablePatients.map(patient => (
                                <div key={patient.patient_id} className="flex items-center space-x-3 rounded-md border bg-card p-3 hover:bg-muted">
                                    <Checkbox
                                        id={`patient-${patient.patient_id}`}
                                        checked={selectedPatients.includes(patient.patient_id.toString())}
                                        onCheckedChange={() => handlePatientToggle(patient.patient_id.toString())}
                                    />
                                    <div className="flex-1">
                                        <Label
                                            htmlFor={`patient-${patient.patient_id}`}
                                            className="text-sm font-medium leading-none cursor-pointer block"
                                        >
                                            {patient.patient_name}
                                            <span className="ml-2 text-xs font-normal text-muted-foreground">
                                                (ID: {patient.patient_id})
                                            </span>
                                        </Label>
                                        <p className="text-xs text-muted-foreground mt-1">
                                            {icus.find(i => i.icu_id === patient.icu_id)?.icu_name || 'No ICU Assigned'}
                                        </p>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>

                    <DialogFooter>
                        <Button variant="outline" onClick={() => setIsSelectionOpen(false)}>
                            Cancel
                        </Button>
                        <Button
                            onClick={handleAddSelectedMonitors}
                            disabled={selectedPatients.length === 0}
                        >
                            Add to view ({selectedPatients.length})
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
};

export default MultiCameraView;

