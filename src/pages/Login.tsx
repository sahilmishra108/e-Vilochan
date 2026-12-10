import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/components/ui/use-toast';
import { LogIn, ShieldCheck, RefreshCw, Eye } from 'lucide-react';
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
                title: "CAPTCHA Failed",
                description: "Please enter the characters correctly.",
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
                    title: "Login Successful",
                    description: `Welcome back, ${data.user.name}`,
                });
                if (data.user.role === 'staff') {
                    navigate('/patients');
                } else {
                    navigate('/');
                }
            } else {
                toast({
                    variant: "destructive",
                    title: "Login Failed",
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
        <div className="min-h-screen flex items-center justify-center bg-slate-50 p-3 md:p-4 relative overflow-hidden">

            <Card className="w-full max-w-md relative bg-white border-slate-200/60 shadow-md">
                <CardHeader className="space-y-3 pb-6">
                    <div className="flex items-center justify-center mb-2">
                        <div className="relative">
                            <div className="relative bg-primary/5 p-4 rounded-lg border border-primary/20">
                                <img src="/eye logo.png" alt="e-Vilochan" className="w-10 h-10" />
                            </div>
                        </div>
                    </div>
                    <div className="text-center space-y-1">
                        <h2 className="text-sm font-bold text-primary tracking-[0.3em]"><span className="text-[11px]">e</span>-Vilochan</h2>
                        <CardTitle className="text-3xl text-center font-bold tracking-tight text-slate-900">
                            Clinical Login
                        </CardTitle>
                    </div>
                    <CardDescription className="text-center text-slate-600 font-medium">
                        Enter your credentials to access the ICU management system
                    </CardDescription>
                </CardHeader>
                <form onSubmit={handleSubmit}>
                    <CardContent className="space-y-6">
                        <div className="space-y-2">
                            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Email Address</label>
                            <Input
                                type="email"
                                placeholder="doctor@hospital.com"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                className="h-12 bg-white border-slate-200 focus:border-primary focus:ring-primary/20 shadow-sm"
                                required
                            />
                        </div>
                        <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Password</label>
                                <Link
                                    to="/forgot-password"
                                    className="text-xs text-primary hover:text-primary/80 font-bold hover:underline transition-colors"
                                >
                                    Forgot password?
                                </Link>
                            </div>
                            <Input
                                type="password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                className="h-12 bg-white border-slate-200 focus:border-primary focus:ring-primary/20 shadow-sm"
                                required
                            />
                        </div>
                        <div className="space-y-4 pt-2">
                            <div className="bg-slate-50 p-4 rounded-lg border border-slate-200/80 shadow-sm">
                                <span className="text-xs font-bold text-slate-500 flex items-center gap-2 mb-3 uppercase tracking-wider">
                                    <ShieldCheck className="w-4 h-4 text-primary" />
                                    Security Verification
                                </span>
                                <div className="flex items-center gap-3">
                                    <div className="flex-1 bg-white h-14 rounded-xl flex items-center justify-center border-2 border-slate-200 overflow-hidden relative select-none shadow-sm">
                                        <div className="absolute inset-0 flex items-center justify-center">
                                            <span
                                                className="text-2xl font-bold tracking-[0.3em] text-slate-700 italic"
                                                style={{
                                                    fontFamily: "'Courier New', Courier, monospace",
                                                    textShadow: "1px 1px 2px rgba(0,0,0,0.1)",
                                                    transform: "skewX(-15deg)"
                                                }}
                                            >
                                                {captchaChallenge.q}
                                            </span>
                                        </div>
                                        <div className="absolute inset-0 opacity-10 pointer-events-none" style={{ backgroundImage: 'radial-gradient(circle, #000 1px, transparent 1px)', backgroundSize: '4px 4px' }}></div>
                                    </div>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="icon"
                                        onClick={generateCaptcha}
                                        className="h-14 w-14 border-2 border-slate-200 hover:border-primary hover:bg-primary/5 transition-all shadow-sm"
                                        title="Refresh CAPTCHA"
                                    >
                                        <RefreshCw className="w-5 h-5 text-slate-600" />
                                    </Button>
                                </div>
                            </div>
                            <div className="space-y-2">
                                <Input
                                    type="text"
                                    placeholder="Type the characters above"
                                    value={captchaInput}
                                    onChange={(e) => setCaptchaInput(e.target.value)}
                                    className="text-center font-bold text-lg h-12 bg-white border-slate-200 focus:border-primary focus:ring-primary/20 shadow-sm"
                                    required
                                />
                                <p className="text-xs text-slate-500 text-center font-medium">
                                    Please enter the characters to verify you're human
                                </p>
                            </div>
                        </div>
                    </CardContent>
                    <CardFooter className="flex flex-col space-y-5 pt-2">
                        <Button
                            type="submit"
                            className="w-full h-12 bg-primary hover:bg-primary text-white font-bold text-base hover:shadow-sm transition-all"
                            disabled={isLoading}
                        >
                            {isLoading ? (
                                <span className="flex items-center gap-2">
                                    <RefreshCw className="w-4 h-4 animate-spin" />
                                    Logging in...
                                </span>
                            ) : (
                                <span className="flex items-center gap-2">
                                    <LogIn className="w-4 h-4" />
                                    Login to Dashboard
                                </span>
                            )}
                        </Button>
                        <p className="text-sm text-center text-slate-600 font-medium">
                            Don't have an account?{" "}
                            <Link to="/register" className="text-primary hover:text-primary/80 font-bold hover:underline transition-colors">
                                Register your Account
                            </Link>
                        </p>
                    </CardFooter>
                </form>
            </Card>
        </div>
    );
};

export default Login;
