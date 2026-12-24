import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ChevronRight, Search } from "lucide-react";
import AppHeader from "@/components/AppHeader";
import AddPatientDialog from "@/components/AddPatientDialog";
import DeletePatientDialog from "@/components/DeletePatientDialog";
import AddICUDialog from "@/components/AddICUDialog";
import DeleteICUDialog from "@/components/DeleteICUDialog";
import { useAuth } from "@/contexts/AuthContext";
import { API_BASE_URL } from '@/config';
import { bedLabel, formatDate, patientCode } from "@/lib/vitals";

interface Patient {
    patient_id: number;
    patient_name: string;
    age: number;
    gender: string;
    diagnosis: string;
    admission_date: string;
    bed_id: number | null;
    bed_number?: string;
    icu_id: number | null;
}

interface ICU {
    icu_id: number;
    icu_name: string;
    location: string;
    created_at: string;
}

const PatientRecords = () => {
    const [viewMode, setViewMode] = useState<'icus' | 'patients'>('icus');
    const [icus, setIcus] = useState<ICU[]>([]);
    const [selectedICU, setSelectedICU] = useState<ICU | null>(null);

    const [patients, setPatients] = useState<Patient[]>([]);
    const [filteredPatients, setFilteredPatients] = useState<Patient[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState("");
    const [icuSearchQuery, setIcuSearchQuery] = useState("");
    const [dateFilter, setDateFilter] = useState({ start: "", end: "" });
    const { authFetch, user } = useAuth();
    const isStaff = user?.role === 'staff';

    const fetchICUs = async () => {
        try {
            const res = await authFetch(`${API_BASE_URL}/api/icus`);
            const data = await res.json();
            // Sort ICUs by name in ascending order
            const sortedICUs = data.sort((a: ICU, b: ICU) => a.icu_name.localeCompare(b.icu_name));
            setIcus(sortedICUs);

            if (isStaff && user?.icu_id) {
                const assignedICU = data.find((icu: ICU) => icu.icu_id === user.icu_id);
                if (assignedICU) {
                    setSelectedICU(assignedICU);
                    setViewMode('patients');
                }
            }
        } catch (error) {
            console.error("Error fetching ICUs:", error);
        }
    };

    const fetchPatients = async () => {
        try {
            const res = await authFetch(`${API_BASE_URL}/api/patients`);
            const data = await res.json();
            setPatients(data);
        } catch (error) {
            console.error("Error fetching patients:", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchICUs();
        fetchPatients();
    }, [isStaff, user?.icu_id]);

    const filteredIcus = icus.filter(icu =>
        icu.icu_name.toLowerCase().includes(icuSearchQuery.toLowerCase()) ||
        icu.location.toLowerCase().includes(icuSearchQuery.toLowerCase())
    );

    useEffect(() => {
        if (selectedICU) {
            const filtered = patients.filter(patient => {
                const matchesICU = patient.icu_id === selectedICU.icu_id;
                const matchesSearch = (
                    patient.patient_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                    patient.patient_id.toString().includes(searchQuery) ||
                    patient.diagnosis.toLowerCase().includes(searchQuery.toLowerCase())
                );

                let matchesDate = true;
                if (dateFilter.start) {
                    matchesDate = matchesDate && new Date(patient.admission_date) >= new Date(dateFilter.start);
                }
                if (dateFilter.end) {
                    matchesDate = matchesDate && new Date(patient.admission_date) <= new Date(dateFilter.end);
                }

                return matchesICU && matchesSearch && matchesDate;
            });
            // Ward order: by bed number, patients without a bed last
            const bedOrder = (p: Patient) => parseInt(bedLabel(p.bed_number), 10) || Number.MAX_SAFE_INTEGER;
            const sorted = filtered.sort((a, b) => bedOrder(a) - bedOrder(b) || a.patient_id - b.patient_id);
            setFilteredPatients(sorted);
        }
    }, [searchQuery, patients, selectedICU, dateFilter]);

    const handleICUClick = (icu: ICU) => {
        setSelectedICU(icu);
        setViewMode('patients');
    };

    const handleBackToICUs = () => {
        if (isStaff) return;
        setSelectedICU(null);
        setViewMode('icus');
        setSearchQuery("");
        setIcuSearchQuery("");
        setDateFilter({ start: "", end: "" });
    };

    const patientsIn = (icuId: number) => patients.filter((p) => p.icu_id === icuId).length;
    const hasFilters = Boolean(searchQuery || dateFilter.start || dateFilter.end);

    return (
        <div className="min-h-screen bg-background">
            <AppHeader />

            <main className="mx-auto max-w-7xl px-4 py-5 md:px-6">
                {viewMode === 'patients' && !isStaff && (
                    <nav aria-label="Breadcrumb" className="mb-1 flex items-center gap-1 text-xs text-muted-foreground">
                        <button type="button" onClick={handleBackToICUs} className="hover:text-foreground hover:underline">
                            ICU census
                        </button>
                        <ChevronRight className="h-3 w-3" />
                        <span>{selectedICU?.icu_name}</span>
                    </nav>
                )}

                <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                    <div>
                        <h1 className="text-xl font-semibold">
                            {viewMode === 'icus' ? 'Intensive care units' : selectedICU?.icu_name}
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            {viewMode === 'icus'
                                ? `${icus.length} unit${icus.length === 1 ? '' : 's'} · ${patients.length} patient${patients.length === 1 ? '' : 's'}`
                                : `${selectedICU?.location ? `${selectedICU.location} · ` : ''}${selectedICU ? patientsIn(selectedICU.icu_id) : 0} admitted`}
                        </p>
                    </div>
                    {viewMode === 'icus' ? (
                        <AddICUDialog onICUAdded={fetchICUs} />
                    ) : (
                        <AddPatientDialog onPatientAdded={fetchPatients} icuId={selectedICU?.icu_id} />
                    )}
                </div>

                {viewMode === 'icus' ? (
                    <Card className="overflow-hidden">
                        <div className="border-b p-3">
                            <div className="relative max-w-sm">
                                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                                <Input
                                    placeholder="Search by unit or location"
                                    aria-label="Search units"
                                    className="h-9 pl-9"
                                    value={icuSearchQuery}
                                    onChange={(e) => setIcuSearchQuery(e.target.value)}
                                />
                            </div>
                        </div>
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Unit</TableHead>
                                    <TableHead className="hidden sm:table-cell">Location</TableHead>
                                    <TableHead className="text-right">Patients</TableHead>
                                    <TableHead className="w-0"><span className="sr-only">Actions</span></TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {filteredIcus.map((icu) => (
                                    <TableRow key={icu.icu_id} className="cursor-pointer" onClick={() => handleICUClick(icu)}>
                                        <TableCell className="py-3 font-medium">{icu.icu_name}</TableCell>
                                        <TableCell className="hidden py-3 text-muted-foreground sm:table-cell">{icu.location || '—'}</TableCell>
                                        <TableCell className="py-3 text-right tabular-nums">{patientsIn(icu.icu_id)}</TableCell>
                                        <TableCell className="py-2">
                                            <div className="flex justify-end gap-1">
                                                <Button variant="outline" size="sm" onClick={(e) => { e.stopPropagation(); handleICUClick(icu); }}>
                                                    Open
                                                </Button>
                                                <div onClick={(e) => e.stopPropagation()}>
                                                    <DeleteICUDialog icuId={icu.icu_id} icuName={icu.icu_name} onICUDeleted={fetchICUs} />
                                                </div>
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                ))}
                                {filteredIcus.length === 0 && (
                                    <TableRow>
                                        <TableCell colSpan={4} className="py-12 text-center text-muted-foreground">
                                            {icus.length === 0 ? 'No units yet. Add an ICU to start admitting patients.' : 'No unit matches your search.'}
                                        </TableCell>
                                    </TableRow>
                                )}
                            </TableBody>
                        </Table>
                    </Card>
                ) : (
                    <Card className="overflow-hidden">
                        <div className="flex flex-wrap items-center gap-3 border-b p-3">
                            <div className="relative min-w-[200px] max-w-sm flex-1">
                                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                                <Input
                                    placeholder="Search by name, ID or diagnosis"
                                    aria-label="Search patients"
                                    className="h-9 pl-9"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                />
                            </div>
                            <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                                <label htmlFor="admitted-from">Admitted from</label>
                                <Input
                                    id="admitted-from"
                                    type="date"
                                    className="h-9 w-auto"
                                    value={dateFilter.start}
                                    onChange={(e) => setDateFilter(prev => ({ ...prev, start: e.target.value }))}
                                />
                                <label htmlFor="admitted-to">to</label>
                                <Input
                                    id="admitted-to"
                                    type="date"
                                    className="h-9 w-auto"
                                    value={dateFilter.end}
                                    onChange={(e) => setDateFilter(prev => ({ ...prev, end: e.target.value }))}
                                />
                            </div>
                            {hasFilters && (
                                <Button variant="ghost" size="sm" onClick={() => { setSearchQuery(""); setDateFilter({ start: "", end: "" }); }}>
                                    Clear
                                </Button>
                            )}
                        </div>

                        {loading ? (
                            <div className="space-y-2 p-3">
                                {[1, 2, 3].map((i) => <Skeleton key={i} className="h-10 w-full" />)}
                            </div>
                        ) : (
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead className="w-16">Bed</TableHead>
                                        <TableHead>Patient</TableHead>
                                        <TableHead className="hidden sm:table-cell">Age / sex</TableHead>
                                        <TableHead className="hidden md:table-cell">Diagnosis</TableHead>
                                        <TableHead className="hidden lg:table-cell">Admitted</TableHead>
                                        <TableHead className="w-0"><span className="sr-only">Actions</span></TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {filteredPatients.map((patient) => (
                                        <TableRow key={patient.patient_id}>
                                            <TableCell className="py-2.5 text-base font-semibold tabular-nums">{bedLabel(patient.bed_number)}</TableCell>
                                            <TableCell className="py-2.5">
                                                <Link to={`/dashboard?patientId=${patient.patient_id}`} className="font-medium text-primary hover:underline">
                                                    {patient.patient_name}
                                                </Link>
                                                <div className="whitespace-nowrap text-xs text-muted-foreground">{patientCode(patient.patient_id)}</div>
                                            </TableCell>
                                            <TableCell className="hidden py-2.5 sm:table-cell">{patient.age} y · {patient.gender}</TableCell>
                                            <TableCell className="hidden py-2.5 md:table-cell">{patient.diagnosis}</TableCell>
                                            <TableCell className="hidden whitespace-nowrap py-2.5 text-muted-foreground lg:table-cell">{formatDate(patient.admission_date)}</TableCell>
                                            <TableCell className="py-2">
                                                <div className="flex justify-end gap-1">
                                                    <Button asChild variant="outline" size="sm" className="hidden whitespace-nowrap sm:inline-flex">
                                                        <Link to={`/dashboard?patientId=${patient.patient_id}`}>Open chart</Link>
                                                    </Button>
                                                    <DeletePatientDialog
                                                        patientId={patient.patient_id}
                                                        patientName={patient.patient_name}
                                                        onPatientDeleted={fetchPatients}
                                                    />
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                    {filteredPatients.length === 0 && (
                                        <TableRow>
                                            <TableCell colSpan={6} className="py-12 text-center text-muted-foreground">
                                                {hasFilters ? 'No patient matches these filters.' : 'No patients admitted to this unit.'}
                                            </TableCell>
                                        </TableRow>
                                    )}
                                </TableBody>
                            </Table>
                        )}
                    </Card>
                )}
            </main>
        </div>
    );
};

export default PatientRecords;
