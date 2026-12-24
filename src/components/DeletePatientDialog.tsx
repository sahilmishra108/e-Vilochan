import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { API_BASE_URL } from '@/config';

import { patientCode } from '@/lib/vitals';
interface DeletePatientDialogProps {
    patientId: number;
    patientName: string;
    onPatientDeleted: () => void;
}

const DeletePatientDialog = ({ patientId, patientName, onPatientDeleted }: DeletePatientDialogProps) => {
    const [open, setOpen] = useState(false);
    const [loading, setLoading] = useState(false);
    const { authFetch } = useAuth();

    const handleDelete = async () => {
        setLoading(true);

        try {
            const response = await authFetch(`${API_BASE_URL}/api/patients/${patientId}`, {
                method: 'DELETE',
            });

            if (response.ok) {
                const data = await response.json();
                toast.success('Patient Discharged', {
                    description: data.message,
                });
                setOpen(false);
                onPatientDeleted();
            } else {
                const error = await response.json();
                toast.error('Failed to discharge patient', {
                    description: error.message || 'Please try again.',
                });
            }
        } catch (error) {
            console.error('Error deleting patient:', error);
            toast.error('Failed to delete patient', {
                description: 'Network error. Please check your connection.',
            });
        } finally {
            setLoading(false);
        }
    };

    return (
        <AlertDialog open={open} onOpenChange={setOpen}>
            <AlertDialogTrigger asChild>
                <Button
                    variant="ghost"
                    size="sm"
                    className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                >
                    Discharge
                </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>Discharge and delete record?</AlertDialogTitle>
                    <AlertDialogDescription asChild>
                        <div className="space-y-3 text-sm text-muted-foreground">
                            <p>
                                <span className="font-semibold text-foreground">{patientName}</span> · {patientCode(patientId)}
                            </p>
                            <p className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-destructive">
                                Discharging here permanently deletes the patient's details, all vital sign readings, the bed
                                assignment and the medical history. This cannot be undone. Export anything you need first.
                            </p>
                        </div>
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel disabled={loading}>Cancel</AlertDialogCancel>
                    <AlertDialogAction
                        onClick={(e) => {
                            e.preventDefault();
                            handleDelete();
                        }}
                        disabled={loading}
                        className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    >
                        {loading ? 'Deleting…' : 'Discharge and delete'}
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
};

export default DeletePatientDialog;
