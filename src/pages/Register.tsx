import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/use-toast';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AuthShell from '@/components/AuthShell';
import CaptchaField from '@/components/CaptchaField';
import { API_BASE_URL } from '@/config';

const Register = () => {
    const [registrationType, setRegistrationType] = useState('hospital'); // 'hospital' | 'staff'
    const [formData, setFormData] = useState({
        hospital_name: '',
        address: '',
        name: '',
        email: '',
        password: '',
        confirmPassword: '',
        hospital_id: '',
        assigned_icu_id: '' // Optional for staff, but good to have
    });
    const [hospitals, setHospitals] = useState<any[]>([]);
    const [icus, setIcus] = useState<any[]>([]);

    const [isLoading, setIsLoading] = useState(false);
    const [captchaInput, setCaptchaInput] = useState('');
    const [captchaChallenge, setCaptchaChallenge] = useState({ q: '', a: '' });
    const navigate = useNavigate();
    const { toast } = useToast();

    // Fetch Hospitals on Mount
    useEffect(() => {
        const fetchHospitals = async () => {
            try {
                const res = await fetch(`${API_BASE_URL}/api/public/hospitals`);
                if (res.ok) {
                    const data = await res.json();
                    setHospitals(data);
                }
            } catch (error) {
                console.error("Failed to fetch hospitals", error);
            }
        };
        fetchHospitals();
        generateCaptcha();
    }, []);

    // Fetch ICUs when Hospital Selected
    useEffect(() => {
        if (formData.hospital_id) {
            const fetchIcus = async () => {
                try {
                    const res = await fetch(`${API_BASE_URL}/api/public/hospitals/${formData.hospital_id}/icus`);
                    if (res.ok) {
                        const data = await res.json();
                        setIcus(data);
                    }
                } catch (error) {
                    console.error("Failed to fetch ICUs", error);
                }
            };
            fetchIcus();
        } else {
            setIcus([]);
        }
    }, [formData.hospital_id]);

    const generateCaptcha = () => {
        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
        let result = '';
        for (let i = 0; i < 6; i++) {
            result += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        setCaptchaChallenge({ q: result, a: result });
        setCaptchaInput('');
    };

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleValueChange = (name: string, value: string) => {
        setFormData({ ...formData, [name]: value });
    };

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

        if (formData.password !== formData.confirmPassword) {
            return toast({
                variant: "destructive",
                title: "Passwords mismatch",
                description: "Please ensure both passwords match",
            });
        }

        setIsLoading(true);

        try {
            const payload = {
                ...formData,
                registrationType
            };

            const response = await fetch(`${API_BASE_URL}/api/auth/register`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });

            const data = await response.json();

            if (response.ok) {
                toast({
                    title: "Registration Successful",
                    description: `${registrationType === 'staff' ? 'Staff' : 'Hospital'} account created. Please login.`,
                });
                navigate('/login');
            } else {
                toast({
                    variant: "destructive",
                    title: "Registration Failed",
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

    const field = (name: 'hospital_name' | 'address' | 'name' | 'email' | 'password' | 'confirmPassword', label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
        <div className="space-y-1.5">
            <label htmlFor={name} className="text-sm font-medium">{label}</label>
            <Input id={name} name={name} value={formData[name]} onChange={handleChange} required {...props} />
        </div>
    );

    return (
        <AuthShell wide title="Create account" description="Register a hospital, or join one as ward staff">
            <Tabs value={registrationType} onValueChange={setRegistrationType}>
                <TabsList className="mb-5 grid h-10 w-full grid-cols-2">
                    <TabsTrigger value="hospital">New hospital</TabsTrigger>
                    <TabsTrigger value="staff">Join as staff</TabsTrigger>
                </TabsList>

                <form onSubmit={handleSubmit} className="space-y-5">
                    <TabsContent value="hospital" className="mt-0 space-y-3">
                        <h2 className="text-sm font-semibold">Hospital</h2>
                        <div className="grid gap-3 sm:grid-cols-2">
                            {field('hospital_name', 'Hospital name', { required: registrationType === 'hospital' })}
                            {field('address', 'Address', { required: registrationType === 'hospital' })}
                        </div>
                    </TabsContent>

                    <TabsContent value="staff" className="mt-0 space-y-3">
                        <h2 className="text-sm font-semibold">Workplace</h2>
                        <div className="grid gap-3 sm:grid-cols-2">
                            <div className="space-y-1.5">
                                <label className="text-sm font-medium">Hospital</label>
                                <Select onValueChange={(val) => handleValueChange('hospital_id', val)}>
                                    <SelectTrigger>
                                        <SelectValue placeholder="Choose your hospital" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {hospitals.map((h) => (
                                            <SelectItem key={h.hospital_id} value={h.hospital_id.toString()}>
                                                {h.hospital_name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            {formData.hospital_id && (
                                <div className="space-y-1.5">
                                    <label className="text-sm font-medium">ICU <span className="font-normal text-muted-foreground">(optional)</span></label>
                                    <Select onValueChange={(val) => handleValueChange('assigned_icu_id', val)}>
                                        <SelectTrigger>
                                            <SelectValue placeholder="Choose your ICU" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {icus.map((icu) => (
                                                <SelectItem key={icu.icu_id} value={icu.icu_id.toString()}>
                                                    {icu.icu_name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                            )}
                        </div>
                    </TabsContent>

                    <div className="space-y-3 border-t pt-4">
                        <h2 className="text-sm font-semibold">{registrationType === 'hospital' ? 'Administrator' : 'Your details'}</h2>
                        <div className="grid gap-3 sm:grid-cols-2">
                            {field('name', 'Full name', { autoComplete: 'name' })}
                            {field('email', 'Email', { type: 'email', autoComplete: 'email', placeholder: 'name@hospital.org' })}
                            {field('password', 'Password', { type: 'password', autoComplete: 'new-password' })}
                            {field('confirmPassword', 'Confirm password', { type: 'password', autoComplete: 'new-password' })}
                        </div>
                    </div>

                    <div className="border-t pt-4">
                        <CaptchaField challenge={captchaChallenge.q} value={captchaInput} onChange={setCaptchaInput} onRefresh={generateCaptcha} />
                    </div>

                    <Button type="submit" className="w-full" disabled={isLoading}>
                        {isLoading ? 'Creating account…' : registrationType === 'hospital' ? 'Register hospital' : 'Register as staff'}
                    </Button>
                    <p className="text-center text-sm text-muted-foreground">
                        Already registered?{' '}
                        <Link to="/login" className="font-medium text-primary hover:underline">Sign in</Link>
                    </p>
                </form>
            </Tabs>
        </AuthShell>
    );
};

export default Register;
