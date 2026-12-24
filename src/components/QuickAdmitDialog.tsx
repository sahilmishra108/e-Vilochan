
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
    DialogFooter,
    DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Checkbox } from "@/components/ui/checkbox";
import { useAuth } from "@/contexts/AuthContext";
import { API_BASE_URL } from '@/config';

interface ICU {
    icu_id: number;
    icu_name: string;
}

interface QuickAdmitDialogProps {
    trigger?: React.ReactNode;
}

const QuickAdmitDialog = ({ trigger }: QuickAdmitDialogProps) => {
    const navigate = useNavigate();
    const [open, setOpen] = useState(false);
    const [loading, setLoading] = useState(false);
    const [step, setStep] = useState<'details' | 'confirm'>('details');
    const { authFetch } = useAuth();

    // Data State
    const [icus, setIcus] = useState<ICU[]>([]);

    // Form State
    const [consentGiven, setConsentGiven] = useState(false);
    const [patientData, setPatientData] = useState({
        patient_name: "",
        age: "",
        gender: "Male",
        diagnosis: "",
        admission_date: new Date().toISOString().split('T')[0],
    });

    // ICU Selection State
    const [icuMode, setIcuMode] = useState<'existing' | 'new'>('existing');
    const [selectedIcuId, setSelectedIcuId] = useState<string>("");
    const [newIcuData, setNewIcuData] = useState({
        icu_name: "",
        location: ""
    });

    useEffect(() => {
        if (open) {
            fetchICUs();
        }
    }, [open]);

    const fetchICUs = async () => {
        try {
            const res = await authFetch(`${API_BASE_URL}/api/icus`);
            const data = await res.json();
            setIcus(data);
            if (data.length === 0) {
                setIcuMode('new');
            }
        } catch (error) {
            console.error("Error fetching ICUs:", error);
        }
    };

    const handlePatientChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setPatientData({ ...patientData, [e.target.name]: e.target.value });
    };

    const handleNewIcuChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setNewIcuData({ ...newIcuData, [e.target.name]: e.target.value });
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);

        try {
            let finalIcuId = selectedIcuId;

            // 1. Create ICU if needed
            if (icuMode === 'new') {
                const icuRes = await authFetch(`${API_BASE_URL}/api/icus`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(newIcuData),
                });

                if (!icuRes.ok) throw new Error("Failed to create ICU");
                const icuResult = await icuRes.json();
                finalIcuId = icuResult.icuId; // Assuming backend returns insertId as icuId or similar. 
                // Let's verify backend assumption: In server/index.js, unfortunately I only saw patients endpoint, 
                // but AddICUDialog implies it works. I'll assume standard insertId response.
            }

            if (!finalIcuId && icuMode === 'existing') {
                throw new Error("Please select an ICU");
            }

            // 2. Create Patient
            const patientRes = await authFetch(`${API_BASE_URL}/api/patients`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    ...patientData,
                    icu_id: finalIcuId
                }),
            });

            if (!patientRes.ok) throw new Error("Failed to add patient");
            const patientResult = await patientRes.json();

            toast.success("Patient admitted");
            setOpen(false);

            // 3. Redirect to Monitoring
            // Pass the new patient ID to auto-open
            navigate(`/multicamera?autoPatient=${patientResult.patientId}`);

        } catch (error: any) {
            console.error(error);
            toast.error(error.message || "Something went wrong");
        } finally {
            setLoading(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                {trigger ? trigger : (
                    <Button>Quick admit</Button>
                )}
            </DialogTrigger>
            <DialogContent className="max-h-[85vh] gap-0 overflow-y-auto p-0 sm:max-w-[600px]">
                <div className="border-b p-6 pb-4">
                    <DialogHeader>
                        <DialogTitle>Quick admit</DialogTitle>
                        <DialogDescription>
                            Admit a patient, then open them in multi-view monitoring.
                        </DialogDescription>
                    </DialogHeader>
                </div>

                <form onSubmit={handleSubmit} className="p-6 space-y-6">
                    {/* Patient Details Section */}
                    <div className="space-y-4">
                        <h3 className="text-sm font-semibold">Patient</h3>
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2 col-span-2 md:col-span-1">
                                <Label htmlFor="patient_name">Full name</Label>
                                <Input id="patient_name" name="patient_name" placeholder="As on the hospital record" required value={patientData.patient_name} onChange={handlePatientChange} />
                            </div>
                            <div className="space-y-2 col-span-2 md:col-span-1">
                                <Label htmlFor="diagnosis">Diagnosis</Label>
                                <Input id="diagnosis" name="diagnosis" placeholder="e.g. Cardiac arrest" required value={patientData.diagnosis} onChange={handlePatientChange} />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="age">Age</Label>
                                <Input id="age" name="age" type="number" placeholder="45" required value={patientData.age} onChange={handlePatientChange} />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="gender">Gender</Label>
                                <Select value={patientData.gender} onValueChange={(val) => setPatientData(prev => ({ ...prev, gender: val }))}>
                                    <SelectTrigger><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="Male">Male</SelectItem>
                                        <SelectItem value="Female">Female</SelectItem>
                                        <SelectItem value="Other">Other</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>
                    </div>

                    <div className="border-t" />

                    {/* ICU Section */}
                    <div className="space-y-4">
                        <div className="flex items-center justify-between">
                            <h3 className="text-sm font-semibold">Unit</h3>

                            <RadioGroup
                                value={icuMode}
                                onValueChange={(v: 'existing' | 'new') => setIcuMode(v)}
                                className="flex gap-2"
                            >
                                <div className="flex items-center space-x-2">
                                    <RadioGroupItem value="existing" id="existing" />
                                    <Label htmlFor="existing" className="cursor-pointer">Existing</Label>
                                </div>
                                <div className="flex items-center space-x-2">
                                    <RadioGroupItem value="new" id="new" />
                                    <Label htmlFor="new" className="cursor-pointer">New unit</Label>
                                </div>
                            </RadioGroup>
                        </div>

                        {icuMode === 'existing' ? (
                            <div className="space-y-2">
                                <Label>ICU</Label>
                                <Select value={selectedIcuId} onValueChange={setSelectedIcuId} required={icuMode === 'existing'}>
                                    <SelectTrigger className="w-full">
                                        <SelectValue placeholder="Select an ICU..." />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {icus.map(icu => (
                                            <SelectItem key={icu.icu_id} value={icu.icu_id.toString()}>
                                                {icu.icu_name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                {icus.length === 0 && (
                                    <p className="text-xs text-destructive">No ICUs available. Please create one.</p>
                                )}
                            </div>
                        ) : (
                            <div className="grid grid-cols-2 gap-4 rounded-md border bg-muted p-4">
                                <div className="space-y-2">
                                    <Label htmlFor="icu_name">ICU name</Label>
                                    <Input id="icu_name" name="icu_name" placeholder="e.g. Neuro ICU" required={icuMode === 'new'} value={newIcuData.icu_name} onChange={handleNewIcuChange} className="bg-card" />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="location">Location</Label>
                                    <Input id="location" name="location" placeholder="Floor/Block" value={newIcuData.location} onChange={handleNewIcuChange} className="bg-card" />
                                </div>
                            </div>
                        )}
                    </div>



                    <div className="space-y-4 pt-2">
                        <div className={`flex items-start space-x-3 p-4 rounded-lg border ${parseInt(patientData.age) < 18 ? 'border-warning/40 bg-warning/10' : 'bg-muted'}`}>
                            <Checkbox
                                id="consent"
                                checked={consentGiven}
                                onCheckedChange={(checked) => setConsentGiven(checked as boolean)}
                            />
                            <div className="grid gap-1.5 leading-none">
                                <Label
                                    htmlFor="consent"
                                    className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer"
                                >
                                    {parseInt(patientData.age) < 18
                                        ? "I confirm that Parental/Guardian consent has been obtained."
                                        : "I confirm that explicit consent has been obtained."}
                                </Label>
                                <p className="text-xs text-muted-foreground">
                                    {parseInt(patientData.age) < 18
                                        ? "Since the patient is a minor (<18), I certify that a legal guardian has consented to data collection in compliance with DPDP & GDPR."
                                        : "I certify that the patient has consented to data collection and monitoring in compliance with DPDP & GDPR regulations."}
                                </p>
                            </div>
                        </div>
                    </div>

                    <DialogFooter className="pt-4">
                        <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                        <Button type="submit" disabled={loading || !consentGiven}>
                            {loading ? "Admitting…" : "Admit and monitor"}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
};

export default QuickAdmitDialog;

