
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
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { API_BASE_URL } from '@/config';

interface DeleteICUDialogProps {
    icuId: number;
    icuName: string;
    onICUDeleted: () => void;
}

const DeleteICUDialog = ({ icuId, icuName, onICUDeleted }: DeleteICUDialogProps) => {
    const [loading, setLoading] = useState(false);
    const { authFetch } = useAuth();

    const handleDelete = async () => {
        setLoading(true);
        try {
            const response = await authFetch(`${API_BASE_URL}/api/icus/${icuId}`, {
                method: "DELETE",
            });

            if (response.ok) {
                toast.success(`ICU "${icuName}" deleted successfully`);
                onICUDeleted();
            } else {
                const error = await response.json();
                toast.error(`Failed to delete ICU: ${error.error}`);
            }
        } catch (error) {
            console.error("Error deleting ICU:", error);
            toast.error("An unexpected error occurred");
        } finally {
            setLoading(false);
        }
    };

    return (
        <AlertDialog>
            <AlertDialogTrigger asChild>
                <Button
                    variant="ghost"
                    size="icon"
                    className="h-9 w-9 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                    aria-label={`Delete ${icuName}`}
                    onClick={(e) => e.stopPropagation()}
                >
                    <Trash2 className="h-4 w-4" />
                </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>Delete {icuName}?</AlertDialogTitle>
                    <AlertDialogDescription>
                        This permanently deletes the unit and its bed assignments. Any patients still in it will disappear from the census. This cannot be undone.
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel onClick={(e) => e.stopPropagation()}>Cancel</AlertDialogCancel>
                    <AlertDialogAction
                        onClick={(e) => {
                            e.stopPropagation();
                            handleDelete();
                        }}
                        className="bg-destructive hover:bg-destructive/90 text-destructive-foreground"
                        disabled={loading}
                    >
                        {loading ? "Deleting..." : "Delete ICU"}
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
};

export default DeleteICUDialog;
