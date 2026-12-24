import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/use-toast';
import AuthShell from '@/components/AuthShell';
import CaptchaField from '@/components/CaptchaField';
import { API_BASE_URL } from '@/config';

const Login = () => {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [captchaInput, setCaptchaInput] = useState('');
    const [captchaChallenge, setCaptchaChallenge] = useState({ q: '', a: '' });
    const [isLoading, setIsLoading] = useState(false);
    const { login } = useAuth();
    const navigate = useNavigate();
    const { toast } = useToast();

    const generateCaptcha = () => {
        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
        let result = '';
        for (let i = 0; i < 6; i++) {
            result += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        setCaptchaChallenge({ q: result, a: result });
        setCaptchaInput('');
    };

    useEffect(() => {
        generateCaptcha();
    }, []);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (captchaInput.toLowerCase() !== captchaChallenge.a.toLowerCase()) {
            toast({
                variant: "destructive",
                title: "Security check failed",
                description: "The characters did not match. Try the new ones.",
            });
            generateCaptcha();
            return;
        }

        setIsLoading(true);

        try {
            const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password }),
            });

            const data = await response.json();

            if (response.ok) {
                login(data.token, data.user);
                toast({
                    title: "Signed in",
                    description: data.user.name,
                });
                if (data.user.role === 'staff') {
                    navigate('/patients');
                } else {
                    navigate('/');
                }
            } else {
                toast({
                    variant: "destructive",
                    title: "Sign-in failed",
                    description: data.error || "Invalid credentials",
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
        <AuthShell title="Sign in" description="ICU monitoring and patient records">
            <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1.5">
                    <label htmlFor="email" className="text-sm font-medium">Email</label>
                    <Input
                        id="email"
                        type="email"
                        autoComplete="username"
                        placeholder="name@hospital.org"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                    />
                </div>
                <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                        <label htmlFor="password" className="text-sm font-medium">Password</label>
                        <Link to="/forgot-password" className="text-xs font-medium text-primary hover:underline">
                            Forgot password?
                        </Link>
                    </div>
                    <Input
                        id="password"
                        type="password"
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                    />
                </div>
                <CaptchaField challenge={captchaChallenge.q} value={captchaInput} onChange={setCaptchaInput} onRefresh={generateCaptcha} />
                <Button type="submit" className="w-full" disabled={isLoading}>
                    {isLoading ? 'Signing in…' : 'Sign in'}
                </Button>
                <p className="text-center text-sm text-muted-foreground">
                    No account?{' '}
                    <Link to="/register" className="font-medium text-primary hover:underline">Register</Link>
                </p>
            </form>
        </AuthShell>
    );
};

export default Login;
