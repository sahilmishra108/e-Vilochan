import React, { useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/use-toast';
import AuthShell from '@/components/AuthShell';
import { API_BASE_URL } from '@/config';

const ResetPassword = () => {
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const { token } = useParams();
    const { toast } = useToast();
    const navigate = useNavigate();

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (password !== confirmPassword) {
            return toast({
                variant: "destructive",
                title: "Passwords mismatch",
                description: "Please ensure both passwords match",
            });
        }

        setIsLoading(true);

        try {
            const response = await fetch(`${API_BASE_URL}/api/auth/reset-password`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ token, password }),
            });

            const data = await response.json();

            if (response.ok) {
                toast({
                    title: "Success",
                    description: data.message,
                });
                navigate('/login');
            } else {
                toast({
                    variant: "destructive",
                    title: "Reset failed",
                    description: data.error || "Something went wrong",
                });
            }
        } catch (error) {
            toast({
                variant: "destructive",
                title: "Error",
                description: "Could not connect to the server",
            });
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <AuthShell title="Set a new password" description="Enter it twice to confirm">
            <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1.5">
                    <label htmlFor="new-password" className="text-sm font-medium">New password</label>
                    <Input id="new-password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
                </div>
                <div className="space-y-1.5">
                    <label htmlFor="confirm-password" className="text-sm font-medium">Confirm new password</label>
                    <Input id="confirm-password" type="password" autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required />
                </div>
                <Button type="submit" className="w-full" disabled={isLoading}>
                    {isLoading ? 'Saving…' : 'Save new password'}
                </Button>
                <p className="text-center text-sm">
                    <Link to="/login" className="font-medium text-primary hover:underline">Back to sign in</Link>
                </p>
            </form>
        </AuthShell>
    );
};

export default ResetPassword;
