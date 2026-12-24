import { useState, useEffect } from 'react';
import {
    Sheet,
    SheetContent,
    SheetHeader,
    SheetTitle,
    SheetTrigger,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/contexts/AuthContext";
import { API_BASE_URL } from '@/config';
import { Pill, Plus, Trash2, Edit2, Download, Loader2, Save, X, FileDown } from "lucide-react";
import { formatDate, formatTime } from "@/lib/vitals";
import { useToast } from "@/components/ui/use-toast";
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

interface Prescription {
    prescription_id: number;
    patient_id: number;
    doctor_id: number;
    doctor_name: string;
    medication_name: string;
    dosage: string;
    frequency: string;
    instructions: string;
    image_url: string | null;
    created_at: string;
}

interface PrescriptionSheetProps {
    patientId: string | number;
    patientName: string;
    hospitalName: string;
    customButton?: React.ReactNode;
}

export const PrescriptionView = ({ patientId, patientName, hospitalName }: { patientId: string | number; patientName: string; hospitalName: string }) => {
    const { user, token } = useAuth();
    const { toast } = useToast();
    const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
    const [loading, setLoading] = useState(false);
    const [isAdding, setIsAdding] = useState(false);
    const [editingId, setEditingId] = useState<number | null>(null);
    const [exporting, setExporting] = useState(false);
    const [downloading, setDownloading] = useState(false);

    // Form State
    const [formData, setFormData] = useState({
        medication_name: '',
        dosage: '',
        frequency: '',
        instructions: '',
        image_url: ''
    });

    const isDoctor = user?.role === 'doctor' || user?.role === 'admin';

    useEffect(() => {
        if (patientId) {
            fetchPrescriptions();
        }
    }, [patientId]);

    const fetchPrescriptions = async () => {
        setLoading(true);
        try {
            const response = await fetch(`${API_BASE_URL}/api/prescriptions/${patientId}`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (response.ok) {
                const data = await response.json();
                setPrescriptions(data);
            }
        } catch (error) {
            console.error("Failed to fetch prescriptions", error);
        } finally {
            setLoading(false);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!formData.medication_name) return;

        try {
            const url = editingId
                ? `${API_BASE_URL}/api/prescriptions/${editingId}`
                : `${API_BASE_URL}/api/prescriptions`;

            const method = editingId ? 'PUT' : 'POST';

            const response = await fetch(url, {
                method,
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({
                    patient_id: patientId,
                    ...formData
                })
            });

            if (response.ok) {
                toast({
                    title: editingId ? "Prescription Updated" : "Prescription Added",
                    description: `${formData.medication_name} has been saved.`
                });
                resetForm();
                fetchPrescriptions();
            }
        } catch (error) {
            console.error("Save failed", error);
        }
    };

    const handleDelete = async (id: number) => {
        if (!confirm("Are you sure you want to delete this prescription?")) return;
        try {
            const response = await fetch(`${API_BASE_URL}/api/prescriptions/${id}`, {
                method: 'DELETE',
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (response.ok) {
                toast({ title: "Deleted", description: "Prescription removed successfully" });
                fetchPrescriptions();
            }
        } catch (error) {
            console.error("Delete failed", error);
        }
    };

    const handleEdit = (p: Prescription) => {
        setEditingId(p.prescription_id);
        setFormData({
            medication_name: p.medication_name,
            dosage: p.dosage,
            frequency: p.frequency,
            instructions: p.instructions,
            image_url: p.image_url || ''
        });
        setIsAdding(true);
    };

    const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        if (file.size > 5 * 1024 * 1024) {
            toast({
                variant: "destructive",
                title: "File too large",
                description: "Images must be smaller than 5MB",
            });
            return;
        }

        const reader = new FileReader();
        reader.onloadend = () => {
            setFormData(prev => ({ ...prev, image_url: reader.result as string }));
        };
        reader.readAsDataURL(file);
    };

    const resetForm = () => {
        setFormData({ medication_name: '', dosage: '', frequency: '', instructions: '', image_url: '' });
        setIsAdding(false);
        setEditingId(null);
    };

    const handleExportFHIR = async () => {
        setExporting(true);
        try {
            const response = await fetch(`${API_BASE_URL}/api/patients/${patientId}/fhir`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (response.ok) {
                const data = await response.json();
                const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
                const url = window.URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `EHR_${patientName.replace(/\s+/g, '_')}_FHIR.json`;
                a.click();
                toast({ title: "Export Successful", description: "HL7 FHIR Record downloaded." });
            }
        } catch (error) {
            console.error("Export failed", error);
        } finally {
            setExporting(false);
        }
    };

    const handleDownloadPDF = () => {
        if (prescriptions.length === 0) {
            toast({ title: "No Prescriptions", description: "There are no medications to download." });
            return;
        }
        setDownloading(true);
        try {
            const doc = new jsPDF();
            const pageWidth = doc.internal.pageSize.getWidth();

            // Professional Header
            doc.setFillColor(16, 185, 129); // Emerald 500
            doc.rect(0, 0, pageWidth, 40, 'F');

            doc.setTextColor(255, 255, 255);
            doc.setFontSize(22);
            doc.setFont("helvetica", "bold");
            doc.text(hospitalName.toUpperCase(), 15, 20);

            doc.setFontSize(10);
            doc.setFont("helvetica", "normal");
            doc.text("e-Vilochan Clinical Management System", 15, 30);

            doc.setTextColor(51, 65, 85); // Slate 700
            doc.setFontSize(16);
            doc.setFont("helvetica", "bold");
            doc.text("MEDICAL PRESCRIPTION", 15, 55);

            // Patient Info
            doc.setFontSize(11);
            doc.setFont("helvetica", "normal");
            doc.text(`Patient Name: ${patientName}`, 15, 65);
            doc.text(`Date & Time: ${new Date().toLocaleString(undefined, { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' })}`, pageWidth - 15, 65, { align: "right" });

            // Prescription Table
            const tableData = prescriptions.map(p => [
                p.medication_name,
                p.dosage,
                p.frequency,
                p.instructions || "-",
                `Dr. ${p.doctor_name}`
            ]);

            autoTable(doc, {
                startY: 75,
                head: [['Medication', 'Dosage', 'Frequency', 'Instructions', 'Prescribed By']],
                body: tableData,
                theme: 'striped',
                headStyles: { fillColor: [16, 185, 129], textColor: [255, 255, 255], fontStyle: 'bold' },
                alternateRowStyles: { fillColor: [248, 250, 252] },
                margin: { left: 15, right: 15 }
            });

            // Footer
            const finalY = (doc as any).lastAutoTable.finalY + 30;
            doc.setFontSize(10);
            doc.setFont("helvetica", "italic");
            doc.text("This is an electronically generated prescription from e-Vilochan.", 15, finalY);
            doc.text("No signature required.", 15, finalY + 5);

            doc.save(`Prescription_${patientName.replace(/\s+/g, '_')}.pdf`);
            toast({ title: "PDF Downloaded", description: "Prescription file is ready." });
        } catch (error) {
            console.error("PDF generation failed", error);
            toast({ title: "Error", description: "Could not generate PDF", variant: "destructive" });
        } finally {
            setDownloading(false);
        }
    };

    const prescriber = (name?: string) => (!name ? '—' : /^dr\b/i.test(name) ? name : `Dr. ${name}`);

    return (
        <div className="flex h-full flex-col overflow-hidden rounded-lg border bg-card">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
                <div>
                    <h2 className="text-base font-semibold">Prescriptions</h2>
                    <p className="text-xs text-muted-foreground">{patientName}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <Button variant="outline" size="sm" onClick={handleDownloadPDF} disabled={downloading}>
                        {downloading ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> : <FileDown className="mr-2 h-3.5 w-3.5" />}
                        PDF
                    </Button>
                    <Button variant="outline" size="sm" onClick={handleExportFHIR} disabled={exporting}>
                        {exporting ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> : <Download className="mr-2 h-3.5 w-3.5" />}
                        Export FHIR
                    </Button>
                    {isDoctor && !isAdding && (
                        <Button size="sm" onClick={() => setIsAdding(true)}>
                            <Plus className="mr-2 h-3.5 w-3.5" /> Add medication
                        </Button>
                    )}
                </div>
            </div>

            <div className="flex min-h-0 flex-1 flex-col overflow-auto">
                {isAdding && isDoctor && (
                    <form onSubmit={handleSubmit} className="space-y-3 border-b bg-muted p-4">
                        <div className="flex items-center justify-between">
                            <h3 className="text-sm font-semibold">{editingId ? 'Edit medication' : 'New medication'}</h3>
                            <Button type="button" variant="ghost" size="icon" onClick={resetForm} className="h-8 w-8" aria-label="Close form">
                                <X className="h-4 w-4" />
                            </Button>
                        </div>
                        <div className="grid gap-3 sm:grid-cols-4">
                            <div className="space-y-1.5 sm:col-span-2">
                                <label htmlFor="rx-name" className="text-sm font-medium">Medication</label>
                                <Input
                                    id="rx-name"
                                    placeholder="e.g. Paracetamol"
                                    className="bg-card"
                                    value={formData.medication_name}
                                    onChange={e => setFormData({ ...formData, medication_name: e.target.value })}
                                    required
                                />
                            </div>
                            <div className="space-y-1.5">
                                <label htmlFor="rx-dose" className="text-sm font-medium">Dose</label>
                                <Input
                                    id="rx-dose"
                                    placeholder="500 mg"
                                    className="bg-card"
                                    value={formData.dosage}
                                    onChange={e => setFormData({ ...formData, dosage: e.target.value })}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <label htmlFor="rx-frequency" className="text-sm font-medium">Frequency</label>
                                <Input
                                    id="rx-frequency"
                                    placeholder="1-0-1"
                                    className="bg-card"
                                    value={formData.frequency}
                                    onChange={e => setFormData({ ...formData, frequency: e.target.value })}
                                />
                            </div>
                        </div>
                        <div className="space-y-1.5">
                            <label htmlFor="rx-instructions" className="text-sm font-medium">Instructions</label>
                            <Textarea
                                id="rx-instructions"
                                placeholder="e.g. After meals"
                                className="min-h-[72px] resize-none bg-card"
                                value={formData.instructions}
                                onChange={e => setFormData({ ...formData, instructions: e.target.value })}
                            />
                        </div>
                        <div className="space-y-1.5">
                            <label htmlFor="rx-image" className="text-sm font-medium">Reference image <span className="font-normal text-muted-foreground">(optional)</span></label>
                            <div className="flex items-center gap-3">
                                <Input id="rx-image" type="file" accept="image/*" onChange={handleImageUpload} className="bg-card" />
                                {formData.image_url && (
                                    <div className="flex shrink-0 items-center gap-1">
                                        <img src={formData.image_url} alt="Reference" className="h-10 w-10 rounded-md border object-cover" />
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon"
                                            className="h-8 w-8"
                                            aria-label="Remove image"
                                            onClick={() => setFormData({ ...formData, image_url: '' })}
                                        >
                                            <X className="h-4 w-4" />
                                        </Button>
                                    </div>
                                )}
                            </div>
                        </div>
                        <div className="flex justify-end gap-2">
                            <Button type="button" variant="outline" onClick={resetForm}>Cancel</Button>
                            <Button type="submit">
                                <Save className="mr-2 h-4 w-4" />
                                {editingId ? 'Update medication' : 'Save prescription'}
                            </Button>
                        </div>
                    </form>
                )}

                {loading ? (
                    <div className="flex h-40 items-center justify-center">
                        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                    </div>
                ) : prescriptions.length === 0 ? (
                    <p className="px-4 py-12 text-center text-sm text-muted-foreground">No medications recorded for this patient.</p>
                ) : (
                    <table className="w-full text-sm">
                        <thead className="border-b text-left text-xs text-muted-foreground">
                            <tr>
                                <th className="px-4 py-2 font-medium">Medication</th>
                                <th className="px-4 py-2 font-medium">Dose</th>
                                <th className="px-4 py-2 font-medium">Frequency</th>
                                <th className="hidden px-4 py-2 font-medium md:table-cell">Prescribed</th>
                                {isDoctor && <th className="px-4 py-2"><span className="sr-only">Actions</span></th>}
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {prescriptions.map((p) => (
                                <tr key={p.prescription_id} className="align-top">
                                    <td className="px-4 py-3">
                                        <div className="font-medium">{p.medication_name}</div>
                                        {p.instructions && <div className="text-xs text-muted-foreground">{p.instructions}</div>}
                                        {p.image_url && (
                                            <button type="button" onClick={() => window.open(p.image_url!, '_blank')} className="mt-1 text-xs font-medium text-primary hover:underline">
                                                View reference image
                                            </button>
                                        )}
                                    </td>
                                    <td className="px-4 py-3">{p.dosage || '—'}</td>
                                    <td className="px-4 py-3">{p.frequency || '—'}</td>
                                    <td className="hidden px-4 py-3 text-muted-foreground md:table-cell">
                                        <div>{formatDate(p.created_at)}, {formatTime(p.created_at)}</div>
                                        <div className="text-xs">{prescriber(p.doctor_name)}</div>
                                    </td>
                                    {isDoctor && (
                                        <td className="px-2 py-2">
                                            <div className="flex justify-end gap-1">
                                                <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`Edit ${p.medication_name}`} onClick={() => handleEdit(p)}>
                                                    <Edit2 className="h-4 w-4" />
                                                </Button>
                                                <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:bg-destructive/10 hover:text-destructive" aria-label={`Delete ${p.medication_name}`} onClick={() => handleDelete(p.prescription_id)}>
                                                    <Trash2 className="h-4 w-4" />
                                                </Button>
                                            </div>
                                        </td>
                                    )}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>
        </div>
    );
};

const PrescriptionSheet = ({ patientId, patientName, hospitalName, customButton }: PrescriptionSheetProps) => {
    return (
        <Sheet>
            <SheetTrigger asChild>
                {customButton ? customButton : (
                    <Button variant="outline" className="w-full flex items-center justify-center gap-4 bg-white/40 backdrop-blur-xl border border-white/20 hover:bg-white/60 hover:border-emerald-500/50 hover:shadow-2xl transition-all duration-500 shadow-sm rounded-lg h-14 px-6 text-slate-700 group">
                        <div className="p-2.5 bg-emerald-500/10 rounded-xl group-hover:bg-emerald-500/20 transition-all duration-500">
                            <Pill className="w-4 h-4 text-emerald-600" />
                        </div>
                        <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-600 group-hover:text-slate-900 transition-colors whitespace-nowrap">
                            Prescription
                        </span>
                    </Button>
                )}
            </SheetTrigger>
            <SheetContent className="w-[450px] sm:w-[650px] p-0 bg-transparent border-none">
                <PrescriptionView patientId={patientId} patientName={patientName} hospitalName={hospitalName} />
            </SheetContent>
        </Sheet>
    );
};

export default PrescriptionSheet;
